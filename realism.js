// Stable room lighting and soft contact shading.
(function () {
  const walls = [], add = Game.addWall;
  Game.addWall = (m) => { walls.push(m); add(m); };

  addEventListener("load", () => {
    const S = Game.scene, renderer = Game.renderer;

    // Lightweight graphics registry used by the in-game settings panel.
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
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratio));
        renderer.setSize(window.innerWidth, window.innerHeight);
        this.quality = name;
      }
    };

    const applyRoomLighting = (enabled) => {
      // map.js owns the physical switch state and fixture placement. Reuse that
      // controller so the graphics setting cannot overwrite wall-switch values.
      if (typeof Game.setRoomLights === "function") {
        Game.setRoomLights(enabled);
        return;
      }
      S.traverse((o) => {
        if (o.isHemisphereLight) o.intensity = enabled ? 1.6 : 0.9;
        if (o.isDirectionalLight) o.intensity = enabled ? 0.3 : 0.12;
        if (o.isPointLight) {
          o.intensity = enabled ? 4.5 : 0;
          o.distance = 12;
          o.decay = 2;
          o.color.set(0xffc98b);
        }
      });
    };
    graphics.register("roomLighting", "Room lighting", true, applyRoomLighting);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    applyRoomLighting(true);

    S.traverse((o) => {
      [].concat(o.material || []).forEach((m) => {
        if (m && m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.needsUpdate = true;
        }
        if (m) m.needsUpdate = true;
      });
    });

    // Soft contact shading under structural walls only; no extra light sources.
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const gradient = g.createRadialGradient(32, 32, 3, 32, 32, 30);
    gradient.addColorStop(0, "rgba(0,0,0,0.18)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
    const mat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(c),
      transparent: true,
      opacity: 0.35,
      depthWrite: false
    });
    const geo = new THREE.PlaneGeometry(1, 1);
    const bounds = new THREE.Box3();
    walls.forEach((wall) => {
      if (wall.parent && wall.parent !== S) return;
      bounds.setFromObject(wall);
      if (bounds.min.y > 0.1 || Math.min(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) < 0.08) return;
      const shadow = new THREE.Mesh(geo, mat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.set((bounds.min.x + bounds.max.x) / 2, 0.015, (bounds.min.z + bounds.max.z) / 2);
      shadow.scale.set(bounds.max.x - bounds.min.x + 0.6, bounds.max.z - bounds.min.z + 0.6, 1);
      S.add(shadow);
    });
  });

  const vignette = document.createElement("div");
  vignette.style.cssText = "position:fixed;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse at center,transparent 62%,rgba(0,0,0,.22))";
  document.body.appendChild(vignette);
})();
