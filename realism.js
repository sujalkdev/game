// Lighting polish: filmic tone, stronger lamps, soft contact shadows.
(function () {
  // Wrap wall registration so this visual pass can identify room surfaces for contact shadows.
  const walls = [], add = Game.addWall;
  Game.addWall = (m) => { walls.push(m); add(m); };
  // Post-load visual polish: filmic tone mapping, soft contact shading and renderer adjustments.
  addEventListener("load", () => {
    const S = Game.scene, r = Game.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    // Pass 4 — lightweight screen-space ambient occlusion (SSAO).
    // Render the scene with a depth texture, then darken pixels near nearby depth discontinuities.
    // This is a compact custom SSAO pass rather than a full multi-sample GTAO implementation.
    const aoTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true
    });
    aoTarget.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    aoTarget.depthTexture.format = THREE.DepthFormat;
    const aoScene = new THREE.Scene();
    const aoCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    aoCamera.position.z = 1;
    const aoMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: aoTarget.texture },
        tDepth: { value: aoTarget.depthTexture },
        resolution: { value: new THREE.Vector2(1, 1) },
        cameraNear: { value: Game.camera.near },
        cameraFar: { value: Game.camera.far },
        aoStrength: { value: 0.42 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 resolution;
        uniform float cameraNear;
        uniform float cameraFar;
        uniform float aoStrength;
        varying vec2 vUv;
        float viewDepth(float depth) {
          float z = depth * 2.0 - 1.0;
          return (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
        }
        void main() {
          vec4 base = texture2D(tDiffuse, vUv);
          float centerDepth = texture2D(tDepth, vUv).x;
          if (centerDepth >= 0.99999) { gl_FragColor = base; return; }
          float center = viewDepth(centerDepth);
          float occlusion = 0.0;
          vec2 texel = 1.0 / resolution;
          vec2 dirs[8];
          dirs[0] = vec2(1.0, 0.0); dirs[1] = vec2(-1.0, 0.0);
          dirs[2] = vec2(0.0, 1.0); dirs[3] = vec2(0.0, -1.0);
          dirs[4] = vec2(0.707, 0.707); dirs[5] = vec2(-0.707, 0.707);
          dirs[6] = vec2(0.707, -0.707); dirs[7] = vec2(-0.707, -0.707);
          for (int i = 0; i < 8; i++) {
            float sampleDepth = texture2D(tDepth, vUv + dirs[i] * texel * 3.0).x;
            if (sampleDepth < 0.99999) {
              float sampleView = viewDepth(sampleDepth);
              float delta = center - sampleView;
              occlusion += smoothstep(0.025, 0.32, delta) * step(0.0, delta);
            }
          }
          float ao = 1.0 - (occlusion / 8.0) * aoStrength;
          gl_FragColor = vec4(base.rgb * ao, base.a);
        }
      `,
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });
    const aoQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aoMaterial);
    aoScene.add(aoQuad);
    const originalRender = r.render.bind(r);
    let renderingAO = false;
    const aoSize = new THREE.Vector2();
    r.render = function (scene, camera) {
      if (renderingAO || !scene || !camera || Game.ssaoEnabled === false) return originalRender(scene, camera);
      renderingAO = true;
      try {
        r.getDrawingBufferSize(aoSize);
        const width = Math.max(1, Math.floor(aoSize.x));
        const height = Math.max(1, Math.floor(aoSize.y));
        if (aoTarget.width !== width || aoTarget.height !== height) aoTarget.setSize(width, height);
        aoMaterial.uniforms.resolution.value.set(width, height);
        aoMaterial.uniforms.cameraNear.value = camera.near;
        aoMaterial.uniforms.cameraFar.value = camera.far;
        r.setRenderTarget(aoTarget);
        r.clear();
        originalRender(scene, camera);
        r.setRenderTarget(null);
        r.clear();
        originalRender(aoScene, aoCamera);
      } finally {
        r.setRenderTarget(null);
        renderingAO = false;
      }
    };
    Game.ssao = { target: aoTarget, material: aoMaterial };
    Game.ssaoEnabled = true;
    // Central graphics registry used by the temporary in-game settings menu.
    const graphics = Game.graphics = Game.graphics || (() => {
      const entries = {};
      return {
        entries,
        register(id, label, enabled, apply, implemented = true) { entries[id] = { id, label, enabled: !!enabled, apply, implemented }; },
        get(id) { return !!(entries[id] && entries[id].enabled); },
        set(id, value) {
          const entry = entries[id];
          if (!entry || !entry.implemented) return;
          entry.enabled = !!value;
          if (entry.apply) entry.apply(entry.enabled);
        },
        preset(name) {
          const presets = {
            Low: { sky:false, gi:false, shadows:false, ssao:false, pbr:false },
            Medium: { sky:true, gi:true, shadows:false, ssao:false, pbr:true },
            High: { sky:true, gi:true, shadows:true, ssao:true, pbr:true },
            Ultra: { sky:true, gi:true, shadows:true, ssao:true, pbr:true }
          };
          Object.keys(presets[name] || presets.High).forEach((id) => this.set(id, (presets[name] || presets.High)[id]));
          const ratio = name === "Low" ? 0.85 : name === "Medium" ? 1.15 : name === "High" ? 1.5 : 2;
          r.setPixelRatio(Math.min(devicePixelRatio, ratio)); r.setSize(innerWidth, innerHeight);
          this.quality = name;
        }
      };
    })();
    graphics.register("sky", "Atmospheric sky", true, (on) => { if (Game.atmosphericSky) Game.atmosphericSky.visible = on; });
    graphics.register("gi", "Global illumination", true, (on) => {
      S.traverse((o) => { if (o.name === "IndirectAmbientFill" || o.name === "DiffuseBounceLightProbe") o.visible = on; });
    });
    graphics.register("shadows", "Soft directional shadows", true, (on) => {
      r.shadowMap.enabled = on;
      S.traverse((o) => { if (o.isMesh) { o.castShadow = on; o.receiveShadow = on; } });
      if (Game.shadowKeyLight) Game.shadowKeyLight.castShadow = on;
    });
    graphics.register("ssao", "Screen-space ambient occlusion", true, (on) => { Game.ssaoEnabled = on; });
    const pbrMaterials = [];
    S.traverse((o) => [].concat(o.material || []).forEach((m) => {
      if (m && m.isMeshStandardMaterial && (m.normalMap || m.roughnessMap)) pbrMaterials.push(m);
    }));
    graphics.register("pbr", "PBR roughness and normal maps", true, (on) => {
      pbrMaterials.forEach((m) => {
        if (!m.userData.graphicsPbrMaps) m.userData.graphicsPbrMaps = { normalMap: m.normalMap, roughnessMap: m.roughnessMap };
        m.normalMap = on ? m.userData.graphicsPbrMaps.normalMap : null;
        m.roughnessMap = on ? m.userData.graphicsPbrMaps.roughnessMap : null;
        m.normalScale.setScalar(on ? 0.22 : 0);
        m.roughness = on ? 0.86 : 1;
        m.needsUpdate = true;
      });
    });
    // Pass 10 — GPU vertex-shader dust motes.
    graphics.register("particles", "GPU particles", true, (on) => {
      if (Game.dustMotes) Game.dustMotes.visible = on;
    });

    // Pass 9 — lightweight practical-light shafts plus restrained distance haze.
    // This is a low-cost volumetric impression, not a ray-marched volumetric renderer.
    // Keep scene fog disabled: exponential haze was flattening the apartment at normal play distances.
    // The optional light-shaft meshes remain available, but start disabled until visually tuned in-game.
    graphics.register("volumetrics", "Volumetric fog and light shafts", false, (on) => {
      (Game.volumetricBeams || []).forEach((beam) => { beam.visible = on; });
      S.fog = null;
    });

    // Pass 8 — restrained wet-floor sheen. This is a specular surface approximation,
    // not a true mirrored-camera planar reflection; keep it subtle until SSR/reflection
    // support can be added without disrupting the existing SSAO render pipeline.
    graphics.register("wetfloor", "Wet floor sheen", true, (on) => {
      (Game.wetFloorOverlays || []).forEach((surface) => { surface.visible = on; });
    });

    // Pass 7 — restrained clear coat on varnished wood and polished stone only.
    const clearcoatMaterials = [];
    S.traverse((o) => [].concat(o.material || []).forEach((m) => {
      if (!m || !m.isMeshPhysicalMaterial || !(m.clearcoat > 0)) return;
      if (!m.userData.clearcoatBase) m.userData.clearcoatBase = { amount: m.clearcoat, roughness: m.clearcoatRoughness };
      clearcoatMaterials.push(m);
    }));
    graphics.register("clearcoat", "Clear coat materials", true, (on) => {
      clearcoatMaterials.forEach((m) => {
        const base = m.userData.clearcoatBase;
        m.clearcoat = on ? base.amount : 0;
        m.clearcoatRoughness = base.roughness;
        m.needsUpdate = true;
      });
    });

    // Pass 6 — subtle procedural wear: fine surface breakup, edge scuffing and floor-level grime.
    // The shader uses world position so the pattern stays attached to the room as the camera moves.
    const wearMaterials = [];
    S.traverse((o) => [].concat(o.material || []).forEach((m) => {
      if (!m || !m.isMeshStandardMaterial || m.userData.materialWearInstalled || m.userData.materialWearExcluded) return;
      m.userData.materialWearInstalled = true;
      const previousCompile = m.onBeforeCompile;
      const previousKey = m.customProgramCacheKey;
      m.onBeforeCompile = (shader, renderer) => {
        if (previousCompile) previousCompile.call(m, shader, renderer);
        shader.vertexShader = shader.vertexShader.replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vMaterialWearWorld;"
        );
        shader.vertexShader = shader.vertexShader.replace(
          "#include <project_vertex>",
          `#include <project_vertex>
            vec4 wearWorld = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              wearWorld = instanceMatrix * wearWorld;
            #endif
            vMaterialWearWorld = (modelMatrix * wearWorld).xyz;
          `
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <common>",
          `#include <common>
            varying vec3 vMaterialWearWorld;
            uniform float uMaterialWear;
            float wearHash(vec3 p) {
              p = fract(p * 0.1031);
              p += dot(p, p.yzx + 33.33);
              return fract((p.x + p.y) * p.z);
            }
          `
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
            float wearNoise = wearHash(floor(vMaterialWearWorld * 13.0));
            float wearFine = wearHash(floor(vMaterialWearWorld * 47.0));
            float floorGrime = 1.0 - smoothstep(0.04, 0.62, max(vMaterialWearWorld.y, 0.0));
            float scuff = smoothstep(0.72, 0.98, wearNoise) * 0.10;
            float grime = floorGrime * (0.025 + wearFine * 0.035);
            diffuseColor.rgb *= 1.0 - uMaterialWear * (scuff + grime);
          `
        );
        m.userData.wearUniform = shader.uniforms.uMaterialWear = { value: m.userData.wearEnabled === false ? 0 : 0.72 };
      };
      m.customProgramCacheKey = () => (previousKey ? previousKey.call(m) : "") + "|material-wear-v1";
      m.userData.wearEnabled = true;
      wearMaterials.push(m);
      m.needsUpdate = true;
    }));
    graphics.register("wear", "Procedural material wear", true, (on) => {
      wearMaterials.forEach((m) => {
        m.userData.wearEnabled = on;
        if (m.userData.wearUniform) m.userData.wearUniform.value = on ? 0.72 : 0;
      });
    });
    [
      ["motionblur","Per-object motion blur"],["bloom","HDR emissive bloom"]
    ].forEach(([id,label]) => graphics.register(id,label,false,null,false));

    // Pass 3 — soft, low-angle directional shadows.
    // Reuse the existing key light to keep one coherent shadow direction.
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    let keyLight = null;
    S.traverse((o) => { if (!keyLight && o.isDirectionalLight) keyLight = o; });
    if (keyLight) {
      Game.shadowKeyLight = keyLight;
      keyLight.position.set(-12, 9, 10);
      keyLight.target.position.set(0, 0, 0);
      S.add(keyLight.target);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -55;
      keyLight.shadow.camera.right = 55;
      keyLight.shadow.camera.top = 55;
      keyLight.shadow.camera.bottom = -55;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 100;
      keyLight.shadow.bias = -0.00018;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.radius = 4;
      keyLight.shadow.camera.updateProjectionMatrix();
    }
    S.traverse((o) => {
      if (o.isMesh && o.name !== "AtmosphericSkyDome") { o.castShadow = true; o.receiveShadow = true; }
      if (o.isHemisphereLight) o.intensity = 0.55;
      if (o.isDirectionalLight) o.intensity = 0.12;
      [].concat(o.material || []).forEach((m) => {
        if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.needsUpdate = true; }
        m.needsUpdate = true;
      });
    });
    // Pass 2 — low-cost diffuse global-illumination approximation.
    // The ambient term represents light scattered many times by room surfaces;
    // the hemisphere term adds a gentle warm floor bounce and cooler upper fill.
    // A low-order spherical-harmonics LightProbe adds directional diffuse fill without
    // introducing dozens of expensive real-time bounce lights.
    const indirectFill = new THREE.AmbientLight(0xffe8d6, 0.07);
    indirectFill.name = "IndirectAmbientFill";
    S.add(indirectFill);

    const bounceProbe = new THREE.LightProbe();
    bounceProbe.name = "DiffuseBounceLightProbe";
    bounceProbe.intensity = 0.12;
    bounceProbe.sh.coefficients[0].set(0.42, 0.36, 0.29);
    bounceProbe.sh.coefficients[1].set(0.015, 0.018, 0.02);
    bounceProbe.sh.coefficients[2].set(0.035, 0.028, 0.018);
    bounceProbe.sh.coefficients[3].set(0.01, 0.012, 0.014);
    bounceProbe.sh.coefficients[4].set(0.008, 0.007, 0.005);
    bounceProbe.sh.coefficients[5].set(0.012, 0.01, 0.008);
    bounceProbe.sh.coefficients[6].set(0.018, 0.014, 0.009);
    bounceProbe.sh.coefficients[7].set(0.006, 0.007, 0.008);
    bounceProbe.sh.coefficients[8].set(0.004, 0.004, 0.003);
    S.add(bounceProbe);
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    g.filter = "blur(8px)";
    g.fillRect(12, 12, 40, 40);
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true,
      opacity: 0.5, depthWrite: false });
    const geo = new THREE.PlaneGeometry(1, 1), box = new THREE.Box3();
    function shade(y, down) {
      const p = new THREE.Mesh(geo, mat);
      p.rotation.x = down ? Math.PI / 2 : -Math.PI / 2;
      p.position.set((box.min.x + box.max.x) / 2, y, (box.min.z + box.max.z) / 2);
      p.scale.set(box.max.x - box.min.x + 0.6, box.max.z - box.min.z + 0.6, 1);
      S.add(p);
    }
    walls.forEach((w) => {
      if (w.parent && w.parent !== S) return; // skip moving doors
      box.setFromObject(w);
      if (box.min.y > 0.1 || Math.min(box.max.x - box.min.x, box.max.z - box.min.z) < 0.08) return;
      shade(0.015);
      if (box.max.y > 2.9) shade(box.max.y - 0.015, true);
    });
  });
  // Pass 1 — procedural atmospheric sky dome.
  // This gives outdoor openings a physically-inspired sky gradient and sun scattering.
  // It is intentionally procedural (not a photographic HDRI asset); an HDR panorama can
  // replace this later without changing the rest of the renderer pipeline.
  addEventListener("load", () => {
    const skyGeometry = new THREE.SphereGeometry(95, 48, 24);
    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        sunDirection: { value: new THREE.Vector3(-0.45, 0.72, -0.52).normalize() },
        rayleighStrength: { value: 0.85 },
        mieStrength: { value: 0.035 }
      },
      vertexShader: `
        varying vec3 vWorldDirection;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldDirection = normalize(worldPosition.xyz - cameraPosition);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 sunDirection;
        uniform float rayleighStrength;
        uniform float mieStrength;
        varying vec3 vWorldDirection;
        void main() {
          vec3 direction = normalize(vWorldDirection);
          float height = max(direction.y, -0.08);
          float horizon = exp(-max(height, 0.0) * 5.0);
          float rayleigh = 0.35 + 0.65 * pow(max(0.0, 1.0 - abs(dot(direction, sunDirection))), 2.0);
          float sunGlow = pow(max(dot(direction, normalize(sunDirection)), 0.0), 48.0);
          float haze = exp(-abs(height) * 10.0);
          vec3 zenith = vec3(0.12, 0.31, 0.58);
          vec3 horizonColor = vec3(0.88, 0.68, 0.48);
          vec3 skyColor = mix(zenith * rayleigh, horizonColor, clamp(horizon + haze * 0.28, 0.0, 1.0));
          // Keep the sun scattering restrained: a bright disc was leaking through the apartment's open ceiling geometry.
          skyColor += vec3(1.0, 0.78, 0.58) * sunGlow * mieStrength * 1.5;
          skyColor *= rayleighStrength;
          gl_FragColor = vec4(skyColor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    const sky = new THREE.Mesh(skyGeometry, skyMaterial);
    sky.name = "AtmosphericSkyDome";
    sky.renderOrder = -1000;
    sky.frustumCulled = false;
    Game.scene.add(sky);
    Game.atmosphericSky = sky;
    if (Game.graphics && Game.graphics.entries.sky) Game.graphics.set("sky", Game.graphics.get("sky"));
  });

  // Screen-space vignette gently darkens the edges and focuses attention on the playable room.
  const v = document.createElement("div");
  v.style.cssText = "position:fixed;inset:0;z-index:1;pointer-events:none;" +
    "background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.45))";
  document.body.appendChild(v);
})();
