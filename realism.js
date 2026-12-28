// Lighting polish: filmic tone, stronger lamps, soft contact shadows.
(function () {
  // Wrap wall registration so this visual pass can identify room surfaces for contact shadows.
  const walls = [], add = Game.addWall;
  Game.addWall = (m) => { walls.push(m); add(m); };
  // Post-load visual polish: filmic tone mapping, soft contact shading and renderer adjustments.
  addEventListener("load", () => {
    const S = Game.scene, r = Game.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    // Pass 3 — soft, low-angle directional shadows.
    // Reuse the existing key light to keep one coherent shadow direction.
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    let keyLight = null;
    S.traverse((o) => { if (!keyLight && o.isDirectionalLight) keyLight = o; });
    if (keyLight) {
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
      if (o.isHemisphereLight) o.intensity = 0.8;
      if (o.isDirectionalLight) o.intensity = 0.12;
      if (o.isPointLight) { o.intensity = 16; o.distance = 14; o.color.set(0xffc383); }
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
    const indirectFill = new THREE.AmbientLight(0xffe3c2, 0.16);
    indirectFill.name = "IndirectAmbientFill";
    S.add(indirectFill);

    const bounceProbe = new THREE.LightProbe();
    bounceProbe.name = "DiffuseBounceLightProbe";
    bounceProbe.intensity = 0.32;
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
          skyColor += vec3(1.0, 0.72, 0.42) * sunGlow * mieStrength * 16.0;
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
  });

  // Screen-space vignette gently darkens the edges and focuses attention on the playable room.
  const v = document.createElement("div");
  v.style.cssText = "position:fixed;inset:0;z-index:1;pointer-events:none;" +
    "background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.45))";
  document.body.appendChild(v);
})();
