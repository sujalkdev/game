// map.js: apartment, corridors, working lift and clubhouse.
(function () {
  // World-building shortcuts and dimensions. Room props use a shared world-space coordinate grid.
  const S = Game.scene, V3 = THREE.Vector3, PI = Math.PI;
  const H = 3.2, T = 0.2;

  // ---------- Textures and materials ----------
  function canvasTex(w, h, draw, rx, ry) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    if ("colorSpace" in t) t.colorSpace = THREE.SRGBColorSpace;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    return t;
  }
  const wood = (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = ["#8b5a33", "#966238", "#7f512e", "#a06c40"][i % 4];
      g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = "#4a2c18";
      g.fillRect(0, i * 32, 256, 1); g.fillRect((i * 97) % 256, i * 32, 2, 32);
      g.globalAlpha = 0.25;
      for (let j = 0; j < 6; j++) g.fillRect((j * 71 + i * 37) % 200, i * 32 + 4 + j * 4, 60, 1);
      g.globalAlpha = 1;
    }
  };
  const marble = (g) => {
    g.fillStyle = "#e9e2d6"; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(120,105,90,.35)";
    for (let i = 0; i < 9; i++) {
      let x = Math.random() * 256, y = 0;
      g.lineWidth = Math.random() * 2 + 0.5;
      g.beginPath(); g.moveTo(x, y);
      while (y < 256) { x += Math.random() * 50 - 25; y += 24; g.lineTo(x, y); }
      g.stroke();
    }
    g.strokeStyle = "#b9ad9c"; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
  };
  // Procedural PBR data maps: subtle roughness grain and a restrained micro-normal.
  const surfaceMaps = (() => {
    const size = 128, rough = new Uint8Array(size * size * 4), normal = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = (Math.random() - 0.5) * 22;
      const grain = Math.sin(x * 0.19 + Math.sin(y * 0.11) * 2) * 5 + (Math.random() - 0.5) * 12;
      const r = Math.max(0, Math.min(255, 190 + grain + n));
      rough[i] = rough[i + 1] = rough[i + 2] = r; rough[i + 3] = 255;
      normal[i] = Math.max(0, Math.min(255, 128 + n * 0.35));
      normal[i + 1] = Math.max(0, Math.min(255, 128 + grain * 0.25));
      normal[i + 2] = 252; normal[i + 3] = 255;
    }
    const make = (data) => {
      const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.needsUpdate = true;
      return t;
    };
    return { roughnessMap: make(rough), normalMap: make(normal) };
  })();
  const lambert = (o) => new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.02, ...surfaceMaps, ...o });
  const speckle = (g, base, cols, n, r) => {
    g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(Math.random() * 256, Math.random() * 256, r * Math.random() + 1, r * Math.random() + 1);
    }
  };
  // Texture is placed by world position, so it keeps the same size on every object. size = metres per image.
  function textured(draw, size, color, finish) {
    const materialOptions = { map: canvasTex(256, 256, draw, 1, 1), color: color || 0xffffff, roughness: 0.88, metalness: 0.01 };
    const m = finish
      ? new THREE.MeshPhysicalMaterial({ ...surfaceMaps, ...materialOptions, ...finish })
      : lambert({ ...materialOptions });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
        #ifdef USE_MAP
          vec4 wp = vec4(transformed, 1.0); vec3 wn = objectNormal;
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
          #endif
          wp = modelMatrix * wp; wn = abs(normalize(mat3(modelMatrix) * wn));
          vMapUv = (wn.y > 0.5 ? wp.xz : vec2(wp.x + wp.z, wp.y)) / ${size.toFixed(2)};
        #endif`);
    };
    m.customProgramCacheKey = () => "world" + size;
    return m;
  }
  // Cache materials by colour so repeated furniture and architecture reuse GPU resources.
  const cache = {};
  const M = (c) => cache[c] || (cache[c] = lambert({ color: c }));
  const G = (c) => cache["g" + c] || (cache["g" + c] = new THREE.MeshBasicMaterial({ color: c }));
  // Physical materials are reserved for varnished wood and polished stone.
  const woodM = textured(wood, 1.2, undefined, { clearcoat: 0.16, clearcoatRoughness: 0.32 });
  const marbleM = textured(marble, 1.2, undefined, { clearcoat: 0.28, clearcoatRoughness: 0.2 });
  const tileM = textured((g) => {
    speckle(g, "#e6ded0", ["#d9d0c0", "#f1ebe0"], 2500, 2);
    g.strokeStyle = "#b3a996"; g.lineWidth = 2;
    [0, 128].forEach((x) => [0, 128].forEach((y) => g.strokeRect(x, y, 128, 128)));
  }, 1.6);
  const graniteM = textured((g) => speckle(g, "#24211f", ["#5a524a", "#0c0b0a", "#8d8072"], 4000, 3), 0.8);
  const plasterM = textured((g) => speckle(g, "#eee4d2", ["#e8ddc9", "#f3ebdc"], 420, 2), 2.2);
  // Keep wall plaster clean; the global wear shader made its fine texture look blotchy.
  plasterM.userData.materialWearExcluded = true;
  const weave = (g) => {
    g.fillStyle = "#ddd"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) {
      g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(i, 0, 2, 256);
      g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(0, i, 256, 2);
    }
  };
  const F = (c) => cache["f" + c] || (cache["f" + c] = textured(weave, 0.4, c));
  const checkM = lambert({ map: canvasTex(128, 128, (g) => {
    for (let i = 0; i < 64; i++) {
      g.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#6b4226" : "#f0d9b5";
      g.fillRect((i % 8) * 16, Math.floor(i / 8) * 16, 16, 16);
    }
  }) });
  const hidden = new THREE.MeshBasicMaterial({ visible: false });

  // ---------- Shapes (repeated items are drawn with InstancedMesh) ----------
  const geo = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    ball: new THREE.SphereGeometry(0.5, 10, 8)
  };
  // Box with rounded edges.
  geo.soft = new THREE.BoxGeometry(1, 1, 1, 6, 6, 6);
  const at = geo.soft.attributes.position, nm = geo.soft.attributes.normal, v = new V3(), core = new V3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    core.copy(v).clampScalar(-0.34, 0.34);
    v.sub(core).normalize();
    nm.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(0.16).add(core);
    at.setXYZ(i, v.x, v.y, v.z);
  }
  // Instanced batches reduce draw calls for repeated geometry and decorative props.
  const batches = new Map(), dummy = new THREE.Object3D();
  function put(shape, m, x, y, z, w, h, d, ry) {
    const key = shape + m.uuid;
    if (!batches.has(key)) batches.set(key, { shape, m, list: [] });
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, ry || 0, 0);
    dummy.updateMatrix();
    batches.get(key).list.push(dummy.matrix.clone());
  }
  const box = (c, x, y, z, w, h, d, ry) => put("box", M(c), x, y, z, w, h, d, ry);
  const cyl = (c, x, y, z, w, h) => put("cyl", M(c), x, y, z, w, h, w);
  const ball = (c, x, y, z, s) => put("ball", M(c), x, y, z, s, s, s);

  const soft = (m, x, y, z, w, h, d, ry) => put("soft", m, x, y, z, w, h, d, ry);
  function mesh(m, x, y, z, w, h, d, parent) {
    const o = new THREE.Mesh(geo.box, m);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    (parent || S).add(o);
    return o;
  }
  function collide(x, z, w, d, h, parent) {
    Game.addWall(mesh(hidden, x, h / 2, z, w, h, d, parent));
  }
  // Large furniture: a visible block that also stops the player.
  function solid(m, x, z, w, h, d) {
    put("box", m, x, h / 2, z, w, h, d);
    collide(x, z, w, d, h);
  }
  function group(name, x, y, z) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    S.add(g);
    return g;
  }

  // ---------- Walls ----------
  // wall(true, z, x1, x2, doors) runs along x. wall(false, x, z1, z2, doors) runs along z.
  // Each door is [centre, width].
  // Split a wall around its door openings, then build the remaining wall sections and trim.
  function wall(alongX, at, a, b, doors, T = 0.2) {
    const ext = alongX ? T / 2 : -T / 2;
    let from = a - ext;
    const end = b + ext;
    const piece = (p, q, y, h, m, extra, trim) => {
      const c = (p + q) / 2, len = q - p - trim;
      put("box", m, alongX ? c : at, y, alongX ? at : c, alongX ? len : T + extra, h, alongX ? T + extra : len);
    };
    const run = (p, q) => {
      piece(p, q, H / 2, H, plasterM, 0, 0);
      collide(alongX ? (p + q) / 2 : at, alongX ? at : (p + q) / 2, alongX ? q - p : T, alongX ? T : q - p, H);
      const th = alongX ? 0.12 : 0.119;
      piece(p, q, th / 2, th, woodM, 0.04, 0.004);              // skirting
      
    };
    (doors || []).forEach(([c, w]) => {
      run(from, c - w / 2);
      piece(c - w / 2, c + w / 2, 2.85, 0.7, plasterM, 0, 0);
      piece(c - w / 2, c + w / 2, 2.47, 0.06, M(0xc7a873), 0.05, 0.004);
      from = c + w / 2;
    });
    run(from, end);
  }
  const wetFloorOverlays = [];
  const wetFloorMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xc8d2d8,
    roughness: 0.24,
    metalness: 0.025,
    clearcoat: 0.42,
    clearcoatRoughness: 0.18,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    side: THREE.DoubleSide
  });
  function floor(m, x1, x2, z1, z2) {
    mesh(m, (x1 + x2) / 2, -0.05, (z1 + z2) / 2, x2 - x1, 0.1, z2 - z1);
    const sheen = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), wetFloorMaterial);
    sheen.rotation.x = -Math.PI / 2;
    sheen.position.set((x1 + x2) / 2, 0.004, (z1 + z2) / 2);
    sheen.name = "WetFloorSheen";
    sheen.userData.isWetFloorSheen = true;
    S.add(sheen);
    wetFloorOverlays.push(sheen);
    box(0xf6f1e6, (x1 + x2) / 2, H + 0.05, (z1 + z2) / 2, x2 - x1, 0.1, z2 - z1);
  }
  Game.wetFloorOverlays = wetFloorOverlays;
  Game.volumetricBeams = volumetricBeams;

  const shirtColour = (i) => [0xd6457a, 0x3f6fb5, 0xe09a2d, 0x3d8a5c, 0x7a4fd1][i % 5];

  // ---------- Walls ----------
  const OUT = 0.35, IN = 0.25;
  wall(true, -9, -18, 0, [], OUT);
  wall(true, 9, -18, 0, [], OUT);
  wall(false, -18, -9, 9, [], OUT);
  wall(false, 0, -9, 9, [[0, 1.6]], OUT);
  wall(true, -1.5, -18, 0, [[-12, 1.4], [-8, 1.4], [-4.9, 1.4], [-2, 1.4]], IN);
  wall(true, 1.5, -18, 0, [[-15.5, 1.4], [-8, 5], [-1.5, 1.4]], IN);
  wall(false, -15.5, -9, -4.5, [[-6.5, 1.4]], IN);
  wall(true, -4.5, -18, -15.5, [], IN);
  wall(false, -10.5, -9, -1.5, [], IN);
  wall(false, -6, -9, -1.5, [[-7.3, 1.4]], IN);
  wall(true, -5.5, -6, -3.8, [], IN);
  wall(false, -3.8, -9, -1.5, [], IN);
  wall(false, -13.5, 1.5, 9, [], IN);
  wall(true, 6, -18, -13.5, [[-16.5, 1.4]], IN);
  wall(false, -3, 1.5, 9, [[6.5, 1.4]], IN);
  wall(true, 4, -3, 0, [], IN);
  // Corridor and club
  wall(true, -9, 0.275, 3, [[1.5, 1.6]]);
  wall(true, 9, 0.275, 3);
  wall(false, 3, -9, 9);
  wall(true, -9, 30, 49, [[31.5, 1.6]]);
  wall(true, 9, 30, 49);
  wall(false, 30, -9, 9);
  wall(false, 33, -9, 9, [[0, 1.6]]);
  wall(false, 49, -9, 9);

  floor(tileM, -18, 0, -1.5, 9);
  floor(woodM, -18, -10.5, -9, -1.5);
  floor(woodM, -10.5, -6, -9, -1.5);
  floor(marbleM, -6, -3.8, -9, -1.5);
  floor(woodM, -3.8, 0, -9, -1.5);
  floor(marbleM, 0, 3, -9, 9);
  floor(marbleM, 30, 33, -9, 9);
  floor(woodM, 33, 49, -9, 9);

  // ---------- Decoration helpers ----------
  const rug = (c, x, z, w, d) => { box(0xc7a873, x, 0.006, z, w, 0.012, d); put("box", F(c), x, 0.012, z, w - 0.2, 0.016, d - 0.2); };
  function plant(x, z) {
    cyl(0x9c5b3c, x, 0.2, z, 0.4, 0.4);
    for (let i = 0; i < 9; i++)
      put("ball", M(i % 2 ? 0x3f7d44 : 0x55964f), x + Math.cos(i * 2.4) * 0.17, 0.5 + i * 0.075, z + Math.sin(i * 2.4) * 0.17, 0.32, 0.1, 0.18, -i * 2.4);
  }
  // A flat picture drawn on a canvas. ry turns it to face into the room.
  function sign(x, y, z, ry, w, h, draw) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: canvasTex(256, Math.round(256 * h / w), draw) }));
    p.position.set(x, y, z);
    p.rotation.y = ry;
    S.add(p);
  }
  const family = (g, w, h) => {
    g.fillStyle = "#6b4a2b"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#cfe0e6"; g.fillRect(14, 14, w - 28, h - 28);
    ["#8e2f3c", "#2b5d8a", "#d9a441"].forEach((c, i) => {
      const x = w * (0.28 + i * 0.22), y = h * (i === 2 ? 0.55 : 0.42);
      g.fillStyle = c; g.fillRect(x - 24, y + 18, 48, h - y - 32);
      g.fillStyle = "#c98f66"; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill();
      g.fillStyle = "#23160d"; g.beginPath(); g.arc(x, y - 7, 20, 3.1, 6.3); g.fill();
    });
  };
  function painting(x, z, alongX, face, c) {
    const layer = (col, off, w, h) => box(col, x + (alongX ? 0 : off * face), 1.85, z + (alongX ? off * face : 0),
      alongX ? w : 0.02, h, alongX ? 0.02 : w);
    layer(0xb8923f, 0.13, 1.1, 0.8);
    layer(c, 0.15, 0.94, 0.64);
  }
  function switchboard(x, z, alongX) {
    const b = (c, w, h, d, o) => box(c, x + (alongX ? o : 0), 1.3, z + (alongX ? 0 : o), alongX ? w : d, h, alongX ? d : w);
    b(0xf4f4f0, 0.34, 0.2, 0.03, 0);
    [-0.1, -0.03, 0.04, 0.11].forEach((o) => b(0x8a8a85, 0.04, 0.08, 0.05, o));
  }
  const chandelierLights = [];
  const volumetricBeams = [];
  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd6a0,
    transparent: true,
    opacity: 0.028,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  function addLightShaft(x, y, z, radius, length) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(radius, length, 24, 1, true), beamMaterial);
    beam.position.set(x, y - length / 2, z);
    beam.name = "VolumetricLightShaft";
    beam.renderOrder = 2;
    S.add(beam);
    volumetricBeams.push(beam);
  }
  function chandelier(x, z) {
    cyl(0xc7a873, x, 2.95, z, 0.05, 0.5);
    cyl(0xc7a873, x, 2.7, z, 0.7, 0.04);
    for (let i = 0; i < 8; i++)
      put("ball", G(0xffe3a3), x + Math.cos(i * PI / 4) * 0.35, 2.65, z + Math.sin(i * PI / 4) * 0.35, 0.12, 0.16, 0.12);
    // The warm point light is physically placed at the chandelier, not at an unrelated room coordinate.
    const bulbLight = new THREE.PointLight(0xffd19a, 1.8, 5.5, 2);
    bulbLight.position.set(x, 2.58, z);
    bulbLight.name = "ChandelierLight";
    S.add(bulbLight);
    chandelierLights.push(bulbLight);
    addLightShaft(x, 2.58, z, 1.05, 2.15);
  }
  function fan(x, z) {
    cyl(0x6b5640, x, 3.02, z, 0.04, 0.36);
    cyl(0x6b5640, x, 2.83, z, 0.28, 0.1);
    for (let i = 0; i < 3; i++) {
      const a = i * 2 * PI / 3;
      soft(M(0x7d654b), x + Math.cos(a) * 0.45, 2.83, z - Math.sin(a) * 0.45, 0.62, 0.02, 0.15, a);
    }
  }
  // False ceiling with cove light and beams around a room.
  function ceiling(x1, x2, z1, z2) {
    const x = (x1 + x2) / 2, z = (z1 + z2) / 2, w = x2 - x1 - 0.25, d = z2 - z1 - 0.25;
    [-1, 1].forEach((s) => {
      box(0xfbf7ee, x, 3.09, z + s * (d / 2 - 0.2), w, 0.12, 0.4);
      box(0xfbf7ee, x + s * (w / 2 - 0.2), 3.091, z, 0.4, 0.119, d - 0.8);
      put("box", G(0xffd99a), x, 3.14, z + s * (d / 2 - 0.42), w - 0.84, 0.03, 0.03);
      put("box", G(0xffd99a), x + s * (w / 2 - 0.42), 3.14, z, 0.03, 0.029, d - 0.84);
    });
  }
  const tubeLights = [];
  const tube = (x, z) => {
    box(0xdddddd, x, 2.62, z, 1.25, 0.1, 0.05);
    put("cyl", G(0xfffbe8), x, 2.55, z, 0.05, 1.2, 0.05);
    for (let i = -5; i <= 5; i++) put("ball", G(0xfffbe8), x + i * 0.11, 2.55, z, 0.12, 0.08, 0.08);
    const practical = new THREE.PointLight(0xfff0d8, 0.75, 4.2, 2);
    practical.position.set(x, 2.48, z);
    practical.name = "TubeLight";
    S.add(practical);
    tubeLights.push(practical);
    addLightShaft(x, 2.48, z, 0.72, 1.65);
  };
  function ac(x, z, face) {
    soft(M(0xf5f5f2), x, 2.55, z + face * 0.14, 1.1, 0.34, 0.26);
    box(0x555a60, x, 2.43, z + face * 0.27, 0.9, 0.03, 0.02);
    put("ball", G(0x55ff88), x + 0.42, 2.57, z + face * 0.27, 0.03, 0.03, 0.02);
  }
  function curtain(x, z, face) {
    box(0x22303f, x, 1.65, z + face * 0.11, 2.2, 2, 0.02);
    [-1.12, 0, 1.12].forEach((o) => box(0xf1ece2, x + o, 1.65, z + face * 0.13, 0.08, 2.1, 0.04));
    [0.62, 2.68].forEach((y) => box(0xf1ece2, x, y, z + face * 0.131, 2.32, 0.08, 0.04));
    for (let i = 0; i < 18; i++)
      put("cyl", F(i % 2 ? 0x9a4450 : 0xb35561), x - 1.27 + i * 0.15, 1.45, z + face * 0.23, 0.17, 2.7, 0.13);
    box(0xc7a873, x, 2.85, z + face * 0.23, 2.8, 0.08, 0.2);
  }
  const legs = (x, z, w, d, h) => [-1, 1].forEach((i) => [-1, 1].forEach((j) => cyl(0x3a2414, x + i * w / 2, h / 2, z + j * d / 2, 0.07, h)));
  // Furniture builders create reusable room props; chair/sofa builders also register usable seats.
  function sofa(x, z, w, face, c) {
    (Game.seats || (Game.seats = [])).push({ x, z: z + face * 0.1, face });
    collide(x, z, w, 0.9, 0.45);
    legs(x, z, w - 0.2, 0.7, 0.12);
    soft(F(c), x, 0.26, z, w, 0.3, 0.9);
    soft(F(c), x, 0.65, z - face * 0.34, w, 0.7, 0.24);
    const n = Math.round(w / 0.9), cw = (w - 0.4) / n;
    for (let i = 0; i < n; i++) {
      const cx = x - (w - 0.4) / 2 + cw * (i + 0.5);
      soft(F(c), cx, 0.47, z + face * 0.08, cw - 0.02, 0.18, 0.66);
      soft(F(c), cx, 0.74, z - face * 0.18, cw - 0.04, 0.44, 0.2);
    }
    [-1, 1].forEach((s) => soft(F(c), x + s * (w / 2 - 0.1), 0.5, z, 0.24, 0.42, 0.92));
    soft(F(0xe9c46a), x - w / 2 + 0.45, 0.72, z - face * 0.04, 0.38, 0.34, 0.14);
  }
  function chair(x, z, face) {
    (Game.seats || (Game.seats = [])).push({ x, z, face });
    legs(x, z, 0.36, 0.36, 0.43);
    soft(woodM, x, 0.45, z, 0.46, 0.07, 0.46);
    soft(F(0xa8505a), x, 0.5, z, 0.4, 0.07, 0.4);
    [-0.18, 0.18].forEach((o) => cyl(0x3a2414, x + o, 0.72, z - face * 0.2, 0.05, 0.55));
    soft(woodM, x, 0.92, z - face * 0.2, 0.44, 0.18, 0.06);
  }
  function person(x, z, c, sitting, turn) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn || 0;
    S.add(g);
    const y = sitting ? 0.48 : 0.8;
    const part = (geo, color, px, py, pz) => {
      const m = new THREE.Mesh(geo, M(color));
      m.position.set(px, py, pz);
      g.add(m);
    };
    [-0.09, 0.09].forEach((o) => {
      part(new THREE.CylinderGeometry(0.065, 0.065, sitting ? 0.5 : 0.8, 8), 0x2d3748, o, sitting ? 0.25 : 0.4, sitting ? 0.3 : 0);
      if (sitting) part(new THREE.BoxGeometry(0.14, 0.13, 0.4), 0x2d3748, o, 0.5, 0.12);
      part(new THREE.CylinderGeometry(0.045, 0.04, 0.55, 8), c, o * 2.6, y + 0.3, 0);
      part(new THREE.SphereGeometry(0.045, 8, 6), 0xc98f66, o * 2.6, y, 0);
    });
    part(new THREE.CylinderGeometry(0.19, 0.16, 0.6, 12), c, 0, y + 0.33, 0);
    part(new THREE.SphereGeometry(0.13, 16, 12), 0xc98f66, 0, y + 0.8, 0);
    part(new THREE.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, 0, 1.5), 0x23160d, 0, y + 0.83, -0.01);
    [-0.045, 0.045].forEach((o) => part(new THREE.SphereGeometry(0.014, 6, 4), 0x1a1a1a, o, y + 0.82, 0.125));
  }
  function books(x, y, z, n) {
    for (let i = 0; i < n; i++)
      box([0x9b2d30, 0x2b5d8a, 0x3d7a4e, 0xd9a441][i % 4], x + i * 0.08, y + (i % 3) * 0.015, z, 0.065, 0.26 + (i % 3) * 0.03, 0.18);
  }
  function shelf(x, z) {
    [1.6, 2.05].forEach((y) => { box(0x5a3d2b, x, y, z, 1.6, 0.05, 0.25); books(x - 0.7, y + 0.16, z, 12); });
  }
  // Wardrobe or shoe rack. front: which way the doors face along x.
  function wardrobe(x, z, len, h, front) {
    solid(woodM, x, z, 0.6, h, len);
    const n = Math.max(2, Math.round(len / 0.65));
    for (let i = 0; i < n; i++) {
      const cz = z - len / 2 + (i + 0.5) * len / n;
      soft(woodM, x + front * 0.31, h / 2, cz, 0.04, h - 0.1, len / n - 0.03);
      cyl(0xd9b44a, x + front * 0.35, h * 0.55, cz + (i % 2 ? -0.2 : 0.2) * len / n, 0.03, 0.22);
    }
  }
  function bedParts(x, z, w, c, parent) {
    // Parts are placed around the bed centre (x, z); headboard is on the north side.
    legs(x, z, w - 0.15, 2.2, 0.15);
    soft(woodM, x, 0.26, z, w, 0.28, 2.4);
    soft(F(0xf7f3ea), x, 0.47, z, w - 0.1, 0.22, 2.3);
    soft(F(c), x, 0.59, z + 0.4, w - 0.04, 0.14, 1.55);
    soft(F(0xe9c46a), x, 0.665, z + 0.75, w, 0.05, 0.4);
    soft(woodM, x, 0.75, z - 1.22, w + 0.15, 1.1, 0.14);
    [-w / 4, w / 4].forEach((o) => soft(F(0xffffff), x + o, 0.66, z - 0.8, w / 2 - 0.2, 0.18, 0.45));
  }
  function bathroom(x1, x2, z1, z2, side) {
    const x = (x1 + x2) / 2;
    // commode and flush tank
    put("cyl", M(0xffffff), x1 + 0.5, 0.2, z1 + 0.65, 0.3, 0.4, 0.4);
    put("cyl", M(0xffffff), x1 + 0.5, 0.42, z1 + 0.68, 0.44, 0.07, 0.56);
    soft(M(0xffffff), x1 + 0.5, 0.66, z1 + 0.28, 0.48, 0.46, 0.2);
    // basin, tap, mirror, toiletries
    soft(graniteM, x2 - 0.4, 0.8, z1 + 0.42, 0.55, 0.08, 0.55);
    put("cyl", M(0xffffff), x2 - 0.4, 0.88, z1 + 0.45, 0.4, 0.1, 0.34);
    cyl(0xcfd6da, x2 - 0.4, 0.96, z1 + 0.22, 0.04, 0.2);
    box(0xcfd6da, x2 - 0.4, 1.05, z1 + 0.29, 0.04, 0.03, 0.16);
    box(0xbfe3ee, x2 - 0.4, 1.6, z1 + 0.15, 0.55, 0.75, 0.02);
    [0x3d8a5c, 0xd6457a, 0x3f6fb5].forEach((c, i) => cyl(c, x2 - 0.62 + i * 0.09, 0.93, z1 + 0.62, 0.06, 0.18));
    // shower, towel, bucket and mug on a side wall (left if side is 1, right if -1)
    const wx = side > 0 ? x1 : x2, sz = z2 - 0.8;
    cyl(0xcfd6da, wx + side * 0.05, 1.7, sz, 0.03, 1.1);
    box(0xcfd6da, wx + side * 0.16, 2.25, sz, 0.24, 0.03, 0.03);
    cyl(0xcfd6da, wx + side * 0.27, 2.2, sz, 0.2, 0.04);
    soft(F(0x5fa8a0), wx + side * 0.06, 1.3, sz + 0.5, 0.05, 0.65, 0.35);
    cyl(0x3f6fb5, wx + side * 0.3, 0.18, sz - 0.1, 0.36, 0.36);
    cyl(0xd6457a, wx + side * 0.6, 0.08, sz + 0.1, 0.14, 0.16);
  }

  // Private bedroom: bed, desk, chair, laptop, bookshelf and wardrobe.
  // ---------- Boy's room ----------
  const bed = group("Bed", -9.4, 0, -7.4);
  collide(0, 0, 1.5, 2.4, 0.5, bed);
  bedParts(-9.4, -7.4, 1.5, 0x3f6fb5);
  solid(woodM, -7.2, -8.45, 1.6, 0.75, 0.65);
  chair(-7.2, -7.7, -1);
  // Invisible interaction target lets the player look at/click the desk chair to sit down.
  const deskSeat = Game.seats[Game.seats.length - 1];
  const deskChairTarget = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 1.05, 0.58),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  deskChairTarget.name = "Desk Chair";
  deskChairTarget.position.set(-7.2, 0.55, -7.7);
  S.add(deskChairTarget);
  Game.use("Desk Chair", "Sit", () => {
    Game.crouch = false;
    Game.sit(deskSeat);
  });
  books(-7.9, 0.89, -8.55, 5);
  shelf(-7.2, -8.74);
  const laptop = group("Laptop", -7.22, 0.76, -8.35);
  laptop.scale.set(0.54, 0.54, 0.54); // 1.5x the previous laptop size; all chassis, display, keys and trackpad scale together
  // Compact, believable laptop: aluminium base, hinge, display bezel and a lit screen.
  const laptopBody = new THREE.MeshStandardMaterial({ color: 0x343a43, metalness: 0.72, roughness: 0.28 });
  const laptopEdge = new THREE.MeshStandardMaterial({ color: 0x89939e, metalness: 0.78, roughness: 0.32 });
  const screenGlass = new THREE.MeshStandardMaterial({ color: 0x182638, metalness: 0.25, roughness: 0.18 });
  mesh(laptopBody, 0, 0.025, 0.02, 1.08, 0.045, 0.72, laptop);
  mesh(laptopEdge, 0, 0.052, 0.02, 0.94, 0.008, 0.57, laptop); // brushed aluminium keyboard deck
  // Small, inset keycaps make the 3D prop read as a real laptop without looking bulky.
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 13; col++) {
      mesh(M(0x252a31), -0.405 + col * 0.0675, 0.061, -0.205 + row * 0.067, 0.047, 0.009, 0.043, laptop);
    }
  }
  mesh(M(0x252a31), 0, 0.061, 0.185, 0.31, 0.009, 0.13, laptop); // subtle trackpad
  // Larger 16:9 display: 15.6-inch visible panel with a slim, balanced bezel.
  mesh(laptopBody, 0, 0.39, -0.32, 1.02, 0.64, 0.045, laptop);
  mesh(screenGlass, 0, 0.39, -0.292, 0.98, 0.58, 0.008, laptop);
  mesh(G(0x8fd0ff), 0, 0.39, -0.286, 0.96, 0.54, 0.004, laptop);
  mesh(M(0x343a43), 0, 0.075, -0.32, 0.82, 0.025, 0.045, laptop); // hinge
  wardrobe(-10.07, -3.6, 2, 2.4, 1);
  curtain(-9.1, -8.92, 1);
  rug(0x31597a, -8.4, -4.6, 2.4, 1.8);
  switchboard(-9, -1.64, true);
  ac(-9.35, -1.625, -1);
  soft(F(0x2b5d8a), -6.45, 0.12, -2.2, 0.5, 0.24, 0.6); // school bag and clothes
  soft(F(0xd6457a), -9.6, 0.75, -6.4, 0.45, 0.07, 0.35);

  // Parents' bedroom: bed, menu, dresser and room decorations.
  // ---------- Parents' room ----------
  collide(-12.6, -7.4, 2.2, 2.4, 0.55);
  bedParts(-12.6, -7.4, 2.2, 0x7d2f45);
  [-14.25, -10.95].forEach((x) => {
    solid(woodM, x, -8.45, 0.5, 0.55, 0.5);
    cyl(0xc7a873, x, 0.66, -8.45, 0.05, 0.22);
    put("cyl", G(0xffdf9e), x, 0.85, -8.45, 0.26, 0.2, 0.26);
  });
  const menu = group("Menu", -12.6, 0.69, -6.7);
  mesh(M(0xfff4d6), 0, 0, 0, 0.3, 0.02, 0.4, menu);
  [-0.1, 0, 0.1].forEach((z) => mesh(M(0xc0392b), 0, 0.012, z, 0.22, 0.006, 0.03, menu));
  wardrobe(-17.5, -3, 2.4, 2.5, 1);
  curtain(-12.6, -8.92, 1);
  ac(-13.8, -1.625, -1);
  switchboard(-10.95, -1.64, true);
  sign(-10.64, 1.8, -4.5, -PI / 2, 1, 0.7, family);
  solid(woodM, -10.9, -3.4, 0.5, 0.8, 1.2); // dresser
  box(0xbfe3ee, -10.66, 1.5, -3.4, 0.02, 1, 0.8);
  for (let i = 0; i < 5; i++) cyl(shirtColour(i), -10.9, 0.88, -3.8 + i * 0.18, 0.07, 0.14 + (i % 2) * 0.06);

  // Guest bedroom and adjacent bathroom areas.
  // ---------- Guest room ----------
  collide(-1.9, -7.5, 1.7, 2.4, 0.5);
  bedParts(-1.9, -7.5, 1.7, 0x3d6b5c);
  wardrobe(-3.37, -3.8, 1.8, 2.3, 1);
  curtain(-1.9, -8.92, 1);
  sign(-0.19, 1.8, -4.5, -PI / 2, 0.9, 0.65, family);

  // ---------- Bathrooms ----------
  bathroom(-17.82, -15.62, -8.82, -4.62, 1);
  bathroom(-5.87, -3.92, -8.82, -5.62, -1);
  bathroom(-5.87, -3.92, -5.38, -1.62, -1);

  // ---------- Entrance and passage ----------
  solid(woodM, -0.75, -1.15, 1, 0.8, 0.45); // shoe rack
  [0.3, 0.6].forEach((y) => { for (let i = 0; i < 4; i++) soft(M(shirtColour(i)), -1.1 + i * 0.23, y, -0.92, 0.2, 0.09, 0.08); });
  sign(-0.19, 1.7, 1.15, -PI / 2, 0.6, 0.3, (g, w, h) => {
    g.fillStyle = "#4a2c18"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#e8c872"; g.textAlign = "center"; g.font = "bold 40px serif"; g.fillText("KULKARNI", w / 2, h / 2 + 14);
  });
  [-16.5, -14.5, -6.3].forEach((x, i) => sign(x, 1.8, -1.36, 0, 0.8, 0.6, family));
  sign(-10.2, 1.7, -1.36, 0, 0.55, 0.75, (g, w, h) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#b3261e"; g.fillRect(0, 0, w, 74);
    g.fillStyle = "#fff"; g.font = "bold 34px sans-serif"; g.textAlign = "center"; g.fillText("DECEMBER 2026", w / 2, 48);
    g.fillStyle = "#222"; g.font = "22px sans-serif";
    for (let d = 1; d <= 31; d++) g.fillText(d, 26 + ((d + 1) % 7) * 34, 120 + Math.floor((d + 1) / 7) * 40);
  });
  sign(-3.3, 2.3, -1.36, 0, 0.45, 0.45, (g) => {
    g.fillStyle = "#6b4a2b"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#fffaf0"; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill();
    g.strokeStyle = "#222"; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 40); g.lineTo(128, 128); g.lineTo(185, 150); g.stroke();
    for (let i = 0; i < 12; i++) g.fillRect(125 + Math.sin(i * PI / 6) * 100, 125 - Math.cos(i * PI / 6) * 100, 6, 6);
  });
  rug(0x6e2f36, -9, 0, 12, 1.4);
  switchboard(-0.5, 1.36, true);
  plant(-17.4, 0);

  // Kitchen counters, appliances, utility fixtures and food props.
  // ---------- Kitchen and utility ----------
  solid(woodM, -17.5, 3.75, 0.65, 0.85, 3.9);
  put("box", graniteM, -17.47, 0.89, 3.75, 0.72, 0.08, 3.94);
  for (let i = 0; i < 6; i++) {
    soft(woodM, -17.16, 0.43, 2.13 + i * 0.65, 0.04, 0.74, 0.62);
    cyl(0xcfd6da, -17.12, 0.7, 2.13 + i * 0.65, 0.03, 0.14);
    if (i !== 2 && i !== 3) soft(woodM, -17.65, 2.2, 2.13 + i * 0.65, 0.34, 0.7, 0.62);
  }
  box(0x111111, -17.45, 0.95, 3.75, 0.5, 0.04, 0.75); // stove
  [3.55, 3.95].forEach((z) => cyl(0x777777, -17.45, 0.99, z, 0.2, 0.03));
  cyl(0xb9c0c5, -17.45, 1.08, 3.55, 0.3, 0.18);
  soft(M(0xb9c0c5), -17.52, 1.85, 3.75, 0.55, 0.16, 0.9); // chimney
  box(0xb9c0c5, -17.67, 2.55, 3.75, 0.25, 1.25, 0.3);
  soft(M(0xf4f6f7), -17.7, 1.55, 2.2, 0.22, 0.6, 0.4); // water purifier
  box(0x3f6fb5, -17.58, 1.62, 2.2, 0.02, 0.2, 0.28);
  box(0x8d969c, -17.45, 0.94, 4.9, 0.45, 0.02, 0.6); // sink and tap
  cyl(0xcfd6da, -17.7, 1.08, 4.9, 0.04, 0.3); box(0xcfd6da, -17.6, 1.22, 4.9, 0.22, 0.03, 0.04);
  for (let i = 0; i < 6; i++) { cyl(0xc9ced2, -17.62, 1.07, 2.65 + i * 0.13, 0.11, 0.24); cyl(0x8a5a36, -17.62, 1.2, 2.65 + i * 0.13, 0.12, 0.03); }
  collide(-14.05, 4.9, 0.8, 0.85, 2);
  soft(M(0xd5dbde), -14.05, 1, 4.9, 0.8, 2, 0.85);
  [1.5, 0.7].forEach((y) => box(0x70767a, -14.48, y, 4.6, 0.04, 0.4, 0.04));
  tube(-15.75, 1.66);
  collide(-17.4, 8, 0.7, 0.75, 0.9);
  soft(M(0xf1f3f4), -17.4, 0.45, 8, 0.7, 0.9, 0.75); // washing machine
  put("cyl", M(0x555a60), -17.4, 0.91, 8, 0.45, 0.02, 0.45);
  [0x3f6fb5, 0xd6457a].forEach((c, i) => cyl(c, -15 - i * 0.5, 0.2, 8.4, 0.4, 0.4));
  [0xe09a2d, 0x3d8a5c, 0xffffff].forEach((c, i) => soft(F(c), -16.6 + i * 0.6, 1.5, 8.7, 0.45, 0.7, 0.04));
  box(0x777777, -16, 1.87, 8.7, 2, 0.02, 0.02);

  // ---------- Pooja room ----------
  solid(marbleM, -1.5, 3.55, 1.4, 0.7, 0.5);
  soft(woodM, -1.5, 1.25, 3.75, 1.1, 1, 0.08);
  [-0.5, 0.5].forEach((o) => cyl(0xc7a873, -1.5 + o, 1.2, 3.62, 0.08, 1));
  put("ball", M(0xd9a441), -1.5, 1.8, 3.65, 0.9, 0.5, 0.2);
  put("ball", M(0xe09a2d), -1.5, 0.98, 3.6, 0.26, 0.4, 0.2); ball(0xe09a2d, -1.5, 1.22, 3.57, 0.2);
  [-0.4, 0.4].forEach((o) => { cyl(0xc7a873, -1.5 + o, 0.78, 3.45, 0.14, 0.14); put("ball", G(0xffb020), -1.5 + o, 0.9, 3.45, 0.05, 0.1, 0.05); });
  for (let i = 0; i < 17; i++) ball(i % 2 ? 0xf28c28 : 0xf2c230, -2 + i * 0.062, 1.75 - Math.sin(i / 16 * PI) * 0.15, 3.58, 0.07);

  // Shared family space: living room, dining area and balcony access.
  // ---------- Living and dining ----------
  const dining = group("DiningTable", -11.5, 0, 4.8);
  collide(0, 0, 1.2, 2.2, 0.8, dining);
  soft(woodM, -11.5, 0.77, 4.8, 1.25, 0.08, 2.25);
  legs(-11.5, 4.8, 0.95, 1.9, 0.75);
  [4.15, 5.45].forEach((z) => [-1, 1].forEach((s) => {
    legs(-11.5 + s * 0.9, z, 0.36, 0.36, 0.43);
    soft(woodM, -11.5 + s * 0.9, 0.46, z, 0.46, 0.08, 0.46);
    soft(F(0xa8505a), -11.5 + s * 1.11, 0.8, z, 0.08, 0.6, 0.44);
    cyl(0xf4f4f0, -11.5 + s * 0.32, 0.82, z, 0.28, 0.015);
    cyl(0x9fd3e6, -11.5 + s * 0.32, 0.88, z + 0.22, 0.07, 0.12);
  }));
  cyl(0xb9c0c5, -11.5, 0.9, 4.8, 0.26, 0.18);
  rug(0x2e4e63, -6.8, 6.6, 4.4, 2.6);
  sofa(-6.8, 5.3, 3, 1, 0xd8cbb2);
  soft(woodM, -6.8, 0.4, 6.8, 1.3, 0.08, 0.7); legs(-6.8, 6.8, 1.1, 0.5, 0.38); collide(-6.8, 6.8, 1.3, 0.7, 0.45);
  books(-7.2, 0.45, 6.8, 2);
  solid(woodM, -6.8, 8.55, 2.4, 0.45, 0.5); // TV unit
  soft(M(0x0c0c0e), -6.8, 1.45, 8.75, 1.9, 1.08, 0.07);
  put("box", G(0x1d3550), -6.8, 1.45, 8.708, 1.76, 0.96, 0.005);
  [-7.8, -5.8].forEach((x) => soft(M(0x222222), x, 0.62, 8.55, 0.18, 0.34, 0.18));
  curtain(-10.4, 8.92, -1);
  curtain(-4.45, 8.92, -1);
  sign(-13.36, 1.8, 7.4, PI / 2, 1.2, 0.85, family);
  sign(-3.14, 1.8, 3.6, -PI / 2, 1, 0.7, family);
  ac(-8, 1.625, 1);
  switchboard(-13.36, 2.5, false);
  plant(-13, 8.4); plant(-3.5, 8.4); plant(-3.5, 2.1);

  // ---------- Balcony (hidden behind full curtains) ----------
  curtain(-1.5, 8.92, -1);
  chair(-1.9, 7.4, 1);
  plant(-0.6, 8); plant(-0.6, 4.6);

  // ---------- Ceilings, fans and tube lights ----------
  [[-15.5, -10.5, -9, -1.5], [-10.5, -6, -9, -1.5], [-3.8, 0, -9, -1.5], [-13.5, -3, 1.5, 9]].forEach((r) => ceiling(...r));
  [[-12.8, -4.8], [-8.3, -4.8], [-1.9, -4.8], [-11.5, 4.8], [-6.5, 5.3]].forEach(([x, z]) => fan(x, z));
  [[-12, -8.75], [-6.8, -1.655], [-1.9, -1.655]].forEach(([x, z]) => tube(x, z));
  [[-11.2, -1.64], [-6.7, -1.64]].forEach(([x, z]) => switchboard(x, z, true));

  // ---------- Corridor doors ----------
  const plane = new THREE.PlaneGeometry(0.7, 0.35);
  function plate(line1, line2, x, z, face, y) {
    const t = canvasTex(256, 128, (g) => {
      g.fillStyle = "#c7a873"; g.fillRect(0, 0, 256, 128);
      g.fillStyle = "#24180d"; g.textAlign = "center";
      g.font = "bold 54px sans-serif"; g.fillText(line1, 128, 58);
      g.font = "30px sans-serif"; g.fillText(line2, 128, 105);
    });
    const p = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: t }));
    p.position.set(x + face * 0.14, y || 1.65, z);
    p.rotation.y = face * PI / 2;
    S.add(p);
  }
  function fakeDoor(x, z, face, color, num, label) {
    box(0xc7a873, x + face * 0.12, 1.21, z, 0.05, 2.42, 1.54);
    box(color, x + face * 0.14, 1.17, z, 0.05, 2.34, 1.4);
    ball(0xd9b44a, x + face * 0.2, 1.05, z + 0.52, 0.09);
    plate(num, label, x + face * 0.04, z, face);
  }
  plate("1201", "Your flat", 0.05, 1.35, 1);
  [["1202", "Mehta"], ["1203", "Sharma"], ["1204", "D'Souza"], ["1205", "Iyer"]].forEach(([n, who], i) =>
    fakeDoor(3, [-6.5, -3, 3, 6.5][i], -1, [0x5a3424, 0x2f4a3f][i % 2], n, who));
  [-4.8, 0, 4.8].forEach((z) => { plant(2.55, z); });

  const toast = document.createElement("div");
  toast.style.cssText = "position:fixed;left:50%;top:65%;transform:translateX(-50%);z-index:6;display:none;" +
    "padding:10px 16px;border-radius:10px;background:rgba(0,0,0,.75);color:#fff;white-space:nowrap";
  document.body.appendChild(toast);
  let timer;
  function locked() {
    toast.textContent = "This door is locked.";
    toast.style.display = "block";
    clearTimeout(timer);
    timer = setTimeout(() => (toast.style.display = "none"), 1800);
  }
  [[30, -6, 1, "Gym"], [30, -2, 1, "Spa"], [30, 2, 1, "Library"], [30, 6, 1, "Cinema"],
   [33, -5.5, -1, "Office"], [33, 5.5, -1, "Store"]].forEach(([x, z, f, label], i) => {
    fakeDoor(x, z, f, [0x3b3f58, 0x6b2f2f, 0x2f4a3f][i % 3], "C" + (i + 1), label);
    group("Locked" + i, x + f * 0.2, 1.1, z).add(new THREE.Mesh(geo.box, hidden));
    S.getObjectByName("Locked" + i).scale.set(0.1, 1, 1);
    Game.use("Locked" + i, "Try door", locked);
  });
  plate("CLUB", "Clubhouse", 33.03, 0, -1, 2.82);

  // ---------- Smooth animation ----------
  // Time-based animation helper used for doors, lifts and other moving world objects.
  function tween(ms, step, done) {
    const t0 = performance.now();
    (function frame(now) {
      const k = Math.min(1, Math.max(0, ((now || t0) - t0) / ms));
      step(k * k * (3 - 2 * k));
      if (k < 1) requestAnimationFrame(frame);
      else if (done) done();
    })();
  }
  // Hinged door with frame and handles. alongX: the wall runs along x. dir: which way it opens.
  // Door builder creates its frame, hinged panel, handles and open/close interaction.
  function swingDoor(name, x, z, alongX, dir, w, wallT) {
    const g = group(name, alongX ? x - w / 2 : x, 0, alongX ? z : z - w / 2);
    const local = (m, along, y, side, len, h, t) =>
      mesh(m, alongX ? along : side, y, alongX ? side : along, alongX ? len : t, h, alongX ? t : len, g);
    Game.addWall(local(woodM, w / 2, 1.22, 0, w - 0.04, 2.42, 0.08));
    [0.6, 1.75].forEach((y) => [-0.045, 0.045].forEach((s) => local(M(0x6e4526), w / 2, y, s, w - 0.4, 0.8, 0.012)));
    [-0.09, 0.09].forEach((s) => local(M(0xd9b44a), w - 0.18, 1.05, s, 0.18, 0.04, 0.04));
    [-1, 1].forEach((s) => box(0x4a2c18, x + (alongX ? s * w / 2 : 0), 1.24, z + (alongX ? 0 : s * w / 2),
      alongX ? 0.08 : wallT + 0.04, 2.48, alongX ? wallT + 0.04 : 0.08));
    box(0x4a2c18, x, 2.47, z, alongX ? w : wallT + 0.06, 0.07, alongX ? wallT + 0.06 : w);
    const off = Math.max(0, wallT / 2 - 0.04);
    if (alongX) g.position.z -= dir * off; else g.position.x += dir * off;
    let open = false, moving = false;
    Game.use(name, "Open / close door", () => {
      if (moving) return;
      moving = true;
      const a = g.rotation.y;
      open = !open;
      const b = open ? dir * PI * 0.47 : 0;
      tween(700, (k) => (g.rotation.y = a + (b - a) * k), () => (moving = false));
    });
  }
  swingDoor("MainDoor", 0, 0, false, 1, 1.6, 0.35);
  swingDoor("ClubDoor", 33, 0, false, 1, 1.6, 0.2);
  [["ParentsDoor", -12, -1.5, true, 1], ["BoyDoor", -8, -1.5, true, 1], ["WashDoor", -4.9, -1.5, true, 1],
   ["GuestDoor", -2, -1.5, true, 1], ["KitchenDoor", -15.5, 1.5, true, -1], ["PoojaDoor", -1.5, 1.5, true, -1],
   ["ParentsBathDoor", -15.5, -6.5, false, -1], ["BoyBathDoor", -6, -7.3, false, 1],
   ["UtilityDoor", -16.5, 6, true, -1], ["BalconyDoor", -3, 6.5, false, 1]]
    .forEach(([n, x, z, ax, d]) => swingDoor(n, x, z, ax, d, 1.4, 0.25));

  const parcel = group("FoodParcel", 0.55, 0, 1.4);
  mesh(M(0xc8975a), 0, 0.15, 0, 0.4, 0.3, 0.4, parcel);
  mesh(M(0xc0392b), 0, 0.15, 0, 0.41, 0.31, 0.08, parcel);
  parcel.visible = false;

  // Lighting setup for the apartment and clubhouse, including floor-specific illumination.
  // ---------- Lights ----------
  const old = Number(THREE.REVISION) < 155;
  S.children.forEach((l) => {
    if (l.isHemisphereLight) { l.color.set(0xfff0df); l.groundColor.set(0x75685c); l.intensity = old ? 0.4 : 0.55; }
    if (l.isDirectionalLight) l.intensity = old ? 0.06 : 0.12;
  });
  // Only the chandeliers on the active floor illuminate the room.
  function lightFloor(club) {
    chandelierLights.forEach((light) => {
      light.visible = club ? light.position.x > 20 : light.position.x < 20;
    });
    tubeLights.forEach((light) => { light.visible = !club; });
  }
  [[-9.2, 6.9], [1.5, -4], [1.5, 4],
   [31.5, -4], [31.5, 4], [37, -4], [37, 4], [45, -4], [45, 4]].forEach(([x, z]) => chandelier(x, z));
  lightFloor(false);

  // Lift system moves the player between the apartment and clubhouse floors.
  // ---------- Lifts (both floors are identical, 30 apart) ----------
  function lift(name, ox, targetX, prompt) {
    const x = ox + 1.5;
    wall(true, -11, ox + 0.5, ox + 2.5);
    wall(false, ox + 0.5, -11, -9);
    wall(false, ox + 2.5, -11, -9);
    box(0x8d7760, x, -0.05, -10, 2.2, 0.1, 2);
    box(0xf3ead8, x, H + 0.05, -10, 2.2, 0.1, 2);
    put("box", G(0xfff0c8), x, 3.18, -10, 0.8, 0.03, 0.8);
    box(0xc7a873, x, 1, -10.86, 1.7, 0.08, 0.06);
    box(0xbfd4da, x - 0.45, 1.75, -10.89, 0.7, 1.1, 0.02);
    const panel = group(name, x + 0.45, 1.35, -10.86);
    mesh(M(0x555a60), 0, 0, 0, 0.3, 0.5, 0.05, panel);
    mesh(G(0xffc04d), 0, 0.08, 0.04, 0.1, 0.1, 0.03, panel);
    const doors = [-1, 1].map((s) => {
      const d = mesh(M(0xaeb6bd), x + s * 0.4, 1.22, -9.14, 0.8, 2.44, 0.06);
      Game.addWall(d);
      return { d, s };
    });
    let amount = 0;
    const set = (v) => {
      amount = v;
      doors.forEach(({ d, s }) => {
        const w = 0.8 - 0.77 * v;
        d.scale.x = w;
        d.position.x = x + s * (0.8 - w / 2);
      });
    };
    const lf = { x, busy: false, set, get amount() { return amount; } };
    Game.use(name, prompt, () => {
      if (Game.locked || lf.busy) return;
      lifts[0].busy = lifts[1].busy = true;
      const p = Game.camera.position, up = targetX > ox;
      if (p.z > -9.6) p.z = -9.8;
      p.x = Math.max(x - 0.6, Math.min(x + 0.6, p.x));
      const sign = document.createElement("div");
      sign.style.cssText = "position:fixed;top:18%;left:50%;transform:translateX(-50%);z-index:6;padding:8px 18px;" +
        "border-radius:8px;background:#000;color:#ffc04d;font-size:20px;pointer-events:none";
      document.body.appendChild(sign);
      const from = amount;
      tween(1200, (k) => set(from * (1 - k)), () => tween(8000, (k) => {
        sign.textContent = (up ? "\u25B2 Floor " : "\u25BC Floor ") + Math.round(up ? 2 + 10 * k : 12 - 10 * k);
      }, () => {
        sign.remove();
        p.x += targetX - ox;
        const other = lifts[up ? 1 : 0];
        other.set(0);
        lightFloor(up);
        tween(1200, other.set, () => { lifts[0].busy = lifts[1].busy = false; });
      }));
    });
    return lf;
  }
  const lifts = [lift("LiftFlat", 0, 30, "Go to club floor"), lift("LiftClub", 30, 0, "Go home")];
  [0, 30].forEach((o) => put("box", G(0xffc04d), o + 1.5, 2.65, -8.88, 0.4, 0.12, 0.03));

  // Doors open by themselves when you are near, so you can never be shut in.
  let last = performance.now();
  (function watch(now) {
    const dt = Math.min(0.05, ((now || last) - last) / 1000);
    last = now || last;
    const p = Game.camera.position;
    lifts.forEach((l) => {
      if (l.busy) return;
      const near = Math.abs(p.x - l.x) < 1.4 && p.z < -6.8;
      const v = Math.max(0, Math.min(1, l.amount + (near ? dt : -dt) * 1.6));
      if (v !== l.amount) l.set(v);
    });
    requestAnimationFrame(watch);
  })();

  // Upper-floor social area containing club rooms, seating, chess area and decorations.
  // ---------- Clubhouse ----------
  function table(x, z, w, d, h, top) {
    collide(x, z, w, d, h);
    box(top, x, h - 0.04, z, w, 0.08, d);
    cyl(0x4a2c18, x, (h - 0.08) / 2, z, 0.2, h - 0.08);
  }
  const shirts = [0xd6457a, 0x3f6fb5, 0xe09a2d, 0x3d8a5c, 0x7a4fd1];
  [35.6, 38.4, 41.2].forEach((x, i) => [-7, -4.2].forEach((z, j) => {
    table(x, z, 0.9, 0.9, 0.7, 0x6b4a30);
    const real = i === 0 && j === 1;
    if (!real) {
      if (i === 1) for (let k = 0; k < 4; k++) box(shirts[k], x + (k % 2 ? 0.14 : -0.14), 0.72, z + (k < 2 ? 0.14 : -0.14), 0.27, 0.02, 0.27); // ludo
      else if (i === 2) for (let k = 0; k < 9; k++) box(0xc99a5b, x, 0.73 + k * 0.05, z, k % 2 ? 0.08 : 0.24, 0.048, k % 2 ? 0.24 : 0.08); // tumbling blocks
      else for (let k = 0; k < 8; k++) box(0xffffff, x - 0.28 + k * 0.08, 0.705 + k * 0.001, z + (k % 2) * 0.1, 0.09, 0.004, 0.13); // cards
    }
    chair(x, z - 0.75, 1); chair(x, z + 0.75, -1);
    if (i === 1 && j === 0) { person(x, z - 0.75, shirts[0], true, 0); person(x, z + 0.75, shirts[1], true, PI); }
  }));
  const chess = group("Chessboard", 35.6, 0.72, -4.2);
  mesh(checkM, 0, 0, 0, 0.56, 0.04, 0.56, chess);
  [-0.18, 0, 0.18].forEach((x) => {
    mesh(M(0x222222), x, 0.07, -0.2, 0.05, 0.1, 0.05, chess);
    mesh(M(0xffffff), x, 0.07, 0.2, 0.05, 0.1, 0.05, chess);
  });
  person(35.6, -4.95, 0x3f6fb5, true, 0);
  [36, 40.5].forEach((x) => { // table tennis
    solid(M(0x1f6f5c), x, 5.6, 1.5, 0.76, 2.7);
    box(0xffffff, x, 0.77, 5.6, 0.03, 0.01, 2.7);
    box(0xdddddd, x, 0.85, 5.6, 1.7, 0.16, 0.02);
    if (x === 36) { person(x - 0.4, 3.8, 0xe09a2d, false, 0); person(x + 0.4, 7.5, 0x7a4fd1, false, PI); }
  });
  [1.6, 4.4].forEach((d) => { // carrom
    const x = 42.5 + d;
    table(x, -7, 0.9, 0.9, 0.7, 0xe2bd7e);
    [-1, 1].forEach((s) => { box(0x4a2c18, x + s * 0.43, 0.72, -7, 0.06, 0.05, 0.92); box(0x4a2c18, x, 0.72, -7 + s * 0.43, 0.8, 0.05, 0.06); });
    for (let i = 0; i < 7; i++) cyl(i % 2 ? 0x222222 : 0xffffff, x + Math.cos(i) * 0.12, 0.72, -7 + Math.sin(i) * 0.12, 0.05, 0.02);
    chair(x, -7.75, 1); if (d < 2) person(x, -7.75, shirts[1], true, 0.2);
  });
  solid(M(0x4a2c18), 44, 0, 2.8, 0.78, 1.5); // pool
  box(0x1e7a45, 44, 0.79, 0, 2.6, 0.02, 1.3);
  for (let i = 0; i < 10; i++) ball(shirts[i % 5], 43.4 + (i % 4) * 0.16, 0.85, -0.3 + Math.floor(i / 4) * 0.18, 0.09);
  person(44, 1.25, 0xd6457a, false, PI - 0.3);
  sofa(45.5, 8.1, 3, -1, 0x6e3b52); sofa(45.5, 5.1, 3, 1, 0x35506e);
  solid(marbleM, 45.5, 6.6, 1.3, 0.45, 0.7);
  solid(woodM, 47.6, -2.8, 0.7, 1.1, 3); // snack bar
  box(0xf1ece2, 47.6, 1.13, -2.8, 0.85, 0.06, 3.1);
  shelf(46.5, -8.76);
  person(48.3, -2.8, 0xffffff, false, -PI / 2);
  [-4, -3.2, -2.4, -1.6].forEach((z, i) => { cyl(0x333333, 46.8, 0.35, z, 0.35, 0.7); cyl(shirts[i], 47.6, 1.26, z, 0.14, 0.2); });
  curtain(37, 9, -1); curtain(43, 9, -1); curtain(37, -9, 1); curtain(43, -9, 1);
  painting(49, 2.5, false, -1, 0x2f6f8f); painting(33, -3, false, 1, 0xb5793a);
  [[33.6, -8.4], [33.6, 8.4], [48.4, 8.4], [48.4, -8.4]].forEach(([x, z]) => plant(x, z));

  // Pass 10 — GPU-animated dust motes, kept subtle so they read as atmosphere rather than sparks.
  const moteCount = 180;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    // Scatter motes through both the apartment and clubhouse footprints.
    const inClub = i % 3 === 0;
    motePositions[i * 3] = inClub ? 30 + Math.random() * 20 : -17 + Math.random() * 35;
    motePositions[i * 3 + 1] = 0.35 + Math.random() * 2.65;
    motePositions[i * 3 + 2] = -9 + Math.random() * 18;
    moteSeeds[i] = Math.random() * Math.PI * 2;
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  moteGeometry.setAttribute("aSeed", new THREE.BufferAttribute(moteSeeds, 1));
  const moteMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      attribute float aSeed;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = uTime * 0.22 + aSeed;
        p.x += sin(t * 0.7) * 0.16;
        p.y += sin(t + aSeed * 0.3) * 0.22 + mod(uTime * (0.035 + fract(aSeed) * 0.025), 0.65);
        p.z += cos(t * 0.55) * 0.14;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp((1.4 + fract(aSeed * 7.13) * 2.2) * (90.0 / max(1.0, -mvPosition.z)), 1.0, 4.0);
        vAlpha = 0.12 + fract(aSeed * 3.7) * 0.2;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float soft = (1.0 - smoothstep(0.05, 0.5, d));
        gl_FragColor = vec4(1.0, 0.82, 0.62, vAlpha * soft);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  const dustMotes = new THREE.Points(moteGeometry, moteMaterial);
  dustMotes.name = "GPUDustMotes";
  dustMotes.frustumCulled = false;
  dustMotes.onBeforeRender = () => { moteMaterial.uniforms.uTime.value = performance.now() * 0.001; };
  S.add(dustMotes);
  Game.dustMotes = dustMotes;

  // Finalize instanced geometry after all rooms and props have been registered.
  // ---------- Build the instanced meshes ----------
  batches.forEach(({ shape, m, list }) => {
    const im = new THREE.InstancedMesh(geo[shape], m, list.length);
    list.forEach((mx, i) => im.setMatrixAt(i, mx));
    im.frustumCulled = false;
    S.add(im);
  });

  Game.camera.position.set(-8.4, 1.6, -5);
  Game.objective("Look around your room");
})();
