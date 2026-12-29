// people.js: rounded, jointed people with faces, hair, clothes and idle movement.
(function () {
  const cache = {};
  const M = (c) => cache[c] || (cache[c] = new THREE.MeshLambertMaterial({ color: c }));
  const V = THREE.Vector3, UP = new V(0, 1, 0);
  const skins = [0xc68c63, 0xb57a52, 0xd29b72, 0xa86f4a], hairs = [0x1a100a, 0x241710, 0x0f0c0b];
  const pants = [0x2c3a55, 0x3b3f46, 0x5a4a39, 0x23262d];
  const ball = new THREE.SphereGeometry(1, 18, 14);
  const people = [];
  let count = 0;

  Game.buildPerson = (g, shirt, sitting) => {
    const n = count++, woman = n % 3 === 1;
    const skin = skins[n % 4], hair = hairs[n % 3], trouser = pants[n % 4];
    const add = (parent, geo, color, x, y, z) => {
      const m = new THREE.Mesh(geo, M(color));
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    const oval = (parent, color, x, y, z, sx, sy, sz) => add(parent, ball, color, x, y, z).scale.set(sx, sy, sz);
    // a tapered limb between two points, with rounded joints
    const limb = (parent, color, a, b, r1, r2) => {
      const A = new V(...a), B = new V(...b), d = B.clone().sub(A);
      const m = add(parent, new THREE.CylinderGeometry(r2, r1, d.length(), 12, 1, true), color, 0, 0, 0);
      m.position.copy(A).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(UP, d.normalize());
      oval(parent, color, ...a, r1, r1, r1);
      oval(parent, color, ...b, r2, r2, r2);
    };

    const hip = sitting ? 0.56 : 0.92;
    [-1, 1].forEach((s) => {
      const knee = sitting ? [s * 0.11, 0.56, 0.4] : [s * 0.1, 0.5, 0.01];
      const ankle = sitting ? [s * 0.11, 0.09, 0.44] : [s * 0.11, 0.09, 0];
      limb(g, trouser, [s * 0.085, hip, 0], knee, 0.082, 0.058);
      limb(g, trouser, knee, ankle, 0.056, 0.042);
      oval(g, 0x17120f, ankle[0], 0.045, ankle[2] + 0.055, 0.06, 0.045, 0.12);
    });

    const body = new THREE.Group();          // everything above the hips breathes and sways
    body.position.y = hip;
    g.add(body);
    const shape = (woman
      ? [[0, -0.1], [0.17, -0.09], [0.15, 0.05], [0.112, 0.18], [0.148, 0.36], [0.15, 0.46], [0.11, 0.54], [0.05, 0.57]]
      : [[0, -0.07], [0.142, -0.05], [0.13, 0.12], [0.16, 0.32], [0.18, 0.46], [0.14, 0.54], [0.055, 0.57]]
    ).map(([r, y]) => new THREE.Vector2(r, y));
    add(body, new THREE.LatheGeometry(shape, 20), shirt, 0, 0, 0).scale.z = 0.66;
    if (!woman) oval(body, trouser, 0, 0, 0, 0.143, 0.075, 0.098);

    [-1, 1].forEach((s) => {
      const shoulder = [s * (woman ? 0.142 : 0.165), 0.48, 0];
      const elbow = sitting ? [s * 0.23, 0.22, 0.07] : [s * 0.225, 0.2, -0.01];
      const hand = sitting ? [s * 0.13, 0.19, 0.31] : [s * 0.24, -0.07, 0.04];
      limb(body, shirt, shoulder, elbow, 0.055, 0.038);
      limb(body, skin, elbow, hand, 0.034, 0.024);
      oval(body, skin, hand[0], hand[1] - (sitting ? 0 : 0.045), hand[2] + (sitting ? 0.04 : 0), 0.028, sitting ? 0.02 : 0.05, sitting ? 0.05 : 0.034);
    });
    limb(body, skin, [0, 0.55, 0], [0, 0.63, 0.004], 0.046, 0.042);

    const head = new THREE.Group();
    head.position.set(0, 0.71, 0.008);
    body.add(head);
    oval(head, skin, 0, 0.015, 0, 0.096, 0.118, 0.103);
    oval(head, skin, 0, -0.045, 0.022, 0.07, 0.058, 0.074);       // jaw
    oval(head, skin, 0, -0.005, 0.104, 0.016, 0.03, 0.022);       // nose
    oval(head, 0x9d5f54, 0, -0.048, 0.093, 0.026, 0.007, 0.008);  // lips
    [-1, 1].forEach((s) => {
      oval(head, 0xf1ebe4, s * 0.035, 0.022, 0.093, 0.016, 0.009, 0.008);
      oval(head, 0x2a170c, s * 0.035, 0.022, 0.101, 0.007, 0.008, 0.003);
      oval(head, hair, s * 0.036, 0.047, 0.095, 0.024, 0.006, 0.009);
      oval(head, skin, s * 0.097, 0.01, 0, 0.012, 0.028, 0.019);
    });
    const cap = add(head, new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, 1.62), hair, 0, 0.028, -0.008);
    cap.scale.set(0.107, 0.122, 0.114);
    cap.rotation.x = -0.38;
    if (woman) {
      oval(head, hair, 0, -0.06, -0.068, 0.092, 0.15, 0.05);
      [-1, 1].forEach((s) => oval(head, hair, s * 0.086, -0.04, -0.015, 0.027, 0.11, 0.05));
    }
    people.push({ body, head, seed: n * 1.7 });
  };

  (function idle(t) {
    people.forEach((p) => {
      const s = t / 1000 + p.seed;
      p.body.scale.z = 1 + Math.sin(s * 1.7) * 0.018;
      p.body.rotation.z = Math.sin(s * 0.45) * 0.015;
      p.head.rotation.y = Math.sin(s * 0.37) * 0.35 * Math.max(0, Math.sin(s * 0.19));
      p.head.rotation.x = Math.sin(s * 0.8) * 0.04;
    });
    requestAnimationFrame(idle);
  })(0);
})();
