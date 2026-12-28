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
    S.traverse((o) => {
      if (o.isHemisphereLight) o.intensity = 0.8;
      if (o.isDirectionalLight) o.intensity = 0.12;
      if (o.isPointLight) { o.intensity = 16; o.distance = 14; o.color.set(0xffc383); }
      [].concat(o.material || []).forEach((m) => {
        if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.needsUpdate = true; }
        m.needsUpdate = true;
      });
    });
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
