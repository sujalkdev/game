// Lighting polish: filmic tone, stronger lamps, soft contact shadows.
(function () {
  const walls = [], add = Game.addWall;
  Game.addWall = (m) => { walls.push(m); add(m); };
  addEventListener("load", () => {
    const S = Game.scene, r = Game.renderer;
    // Keep the existing in-game settings menu functional without re-enabling
    // experimental rendering effects. The original lighting remains the default.
    const savedLights = [];
    S.traverse((o) => {
      if (o.isHemisphereLight || o.isDirectionalLight || o.isPointLight) {
        savedLights.push({ light: o, intensity: o.intensity, color: o.color && o.color.clone(), distance: o.distance });
      }
    });
    const graphics = Game.graphics = {
      entries: {},
      register(id, label, enabled, apply, implemented = true) {
        this.entries[id] = { id, label, enabled: !!enabled, apply, implemented };
      },
      set(id, value) {
        const entry = this.entries[id];
        if (!entry || !entry.implemented) return;
        entry.enabled = !!value;
        if (entry.apply) entry.apply(entry.enabled);
      },
      preset(name) {
        const ratio = name === "Low" ? 0.85 : name === "Medium" ? 1.15 : name === "High" ? 1.5 : 2;
        r.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
        r.setSize(window.innerWidth, window.innerHeight);
        this.quality = name;
      }
    };
    graphics.register("roomLighting", "Original room lighting", true, (on) => {
      savedLights.forEach(({ light, intensity, color, distance }) => {
        light.intensity = on ? intensity : 0;
        if (color && light.color) light.color.copy(color);
        if (distance !== undefined) light.distance = distance;
      });
    });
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
  const v = document.createElement("div");
  v.style.cssText = "position:fixed;inset:0;z-index:1;pointer-events:none;" +
    "background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.45))";
  document.body.appendChild(v);
})();