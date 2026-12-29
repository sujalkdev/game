// polish.js: reflective materials, surface relief, grain, darker skirting line, auto speed-up.
(function () {
  addEventListener("load", () => {
    const S = Game.scene, R = Game.renderer;

    // A tiny "room" of soft lights that shiny surfaces can reflect.
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x3a2f27);
    [[0xfff2dc, 2.2, 0, 4.9, 0, 5, 5], [0xffc27d, 1.4, -4.9, 1, 0, 2, 3], [0x8fa3c4, 0.7, 4.9, 1, 0, 3, 3]].forEach(([c, i, x, y, z, w, h]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      env.add(p);
    });
    const envMap = new THREE.PMREMGenerator(R).fromScene(env, 0.04).texture;

    const done = new Map();
    function upgrade(old) {
      if (!old || !old.isMeshLambertMaterial) return old;
      if (done.has(old)) return done.get(old);
      const m = new THREE.MeshStandardMaterial({
        color: old.color, map: old.map, emissive: old.emissive, emissiveIntensity: old.emissiveIntensity,
        transparent: old.transparent, opacity: old.opacity, side: old.side, depthWrite: old.depthWrite,
        roughness: old.map ? 0.42 : 0.72, metalness: 0, envMap, envMapIntensity: old.map ? 0.25 : 0.1
      });
      if (old.map) { m.bumpMap = old.map; m.bumpScale = 1.5; old.map.anisotropy = 8; }
      const before = old.onBeforeCompile, key = old.customProgramCacheKey();
      m.onBeforeCompile = (sh, r) => {
        before.call(old, sh, r);
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vPw; varying float vSide;")
          .replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
            #ifdef USE_BUMPMAP
              vBumpMapUv = vMapUv;
            #endif
            { vec4 p = vec4(transformed, 1.0); vec3 n = objectNormal;
              #ifdef USE_INSTANCING
                p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
              #endif
              vPw = (modelMatrix * p).xyz; vSide = 1.0 - abs(normalize(mat3(modelMatrix) * n).y); }`);
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", `#include <common>
            varying vec3 vPw; varying float vSide;
            float grain(vec3 p) { return fract(sin(dot(floor(p), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
          .replace("#include <color_fragment>", `#include <color_fragment>
            diffuseColor.rgb *= 0.945 + 0.11 * grain(vPw * 70.0);
            diffuseColor.rgb *= mix(1.0, mix(0.68, 1.0, smoothstep(0.0, 0.45, vPw.y)), vSide);`);
      };
      m.customProgramCacheKey = () => "polish" + key + !!old.map;
      done.set(old, m);
      return m;
    }
    S.traverse((o) => {
      if (o.material) o.material = Array.isArray(o.material) ? o.material.map(upgrade) : upgrade(o.material);
    });

    R.toneMappingExposure = 0.85;

    // Soft shadows under chairs and sofas so they sit on the floor.
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const fade = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    fade.addColorStop(0, "rgba(0,0,0,0.65)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
    const shade = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
    (Game.seats || []).forEach((s) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), shade);
      m.rotation.x = -Math.PI / 2;
      m.position.set(s.x, 0.022, s.z);
      S.add(m);
    });

    // Slow phone: lower the resolution, at most twice.
    let frames = 0, start = performance.now(), steps = 0;
    (function watch(now) {
      frames++;
      if (now - start > 4000) {
        if (!document.hidden && frames / ((now - start) / 1000) < 30 && steps < 2) {
          R.setPixelRatio(Math.max(0.7, R.getPixelRatio() * 0.75));
          R.setSize(innerWidth, innerHeight);
          steps++;
        }
        frames = 0;
        start = now;
      }
      requestAnimationFrame(watch);
    })(start);
  });
})();
