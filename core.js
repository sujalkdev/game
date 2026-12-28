// core.js: walking, looking, collision, the Use button and the shared Game functions.
(function () {
  // Player tuning: eye height, collision radius, walk speed and interaction distance.
  const EYE = 1.6, RADIUS = 0.3, SPEED = 3, REACH = 1.8;

  // Shared Three.js world, camera and renderer used by every other game module.
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x202830);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(3, 8, 5);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 200);
  camera.position.set(0, EYE, 0);
  camera.rotation.order = "YXZ";

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  document.body.appendChild(renderer.domElement);
  const canvas = renderer.domElement;

  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // ---------- Shared functions ----------
  const walls = [], uses = {}, doneSteps = new Set(), listeners = [];
  const el = (id) => document.getElementById(id);

  window.Game = {
    scene,
    renderer,
    camera,          // move the player with Game.camera.position.set(x, 1.6, z)
    locked: false,   // true = player cannot move, look or use
    objective(text) { el("objective").textContent = text; },
    done(id) { return doneSteps.has(id); },
    complete(id) {
      if (doneSteps.has(id)) return;
      doneSteps.add(id);
      listeners.forEach((fn) => {
        try { fn(id); } catch (err) { console.error(err); }
      });
    },
    onComplete(fn) { listeners.push(fn); },
    // A wall stops blocking if it is hidden (visible = false) or removed from the scene.
    addWall(mesh) { walls.push(mesh); },
    use(objectName, promptText, fn) { uses[objectName] = { promptText, fn }; }
  };

  // ---------- Collision ----------
  const box = new THREE.Box3();

  function shown(obj) {
    while (obj) {
      if (!obj.visible) return false;
      if (obj === scene) return true;
      obj = obj.parent;
    }
    return false;
  }

  function touches(wall, x, z) {
    box.setFromObject(wall);
    if (box.max.y < 0.2 || box.min.y > EYE) return false;
    const dx = x - Math.max(box.min.x, Math.min(x, box.max.x));
    const dz = z - Math.max(box.min.z, Math.min(z, box.max.z));
    return dx * dx + dz * dz < RADIUS * RADIUS;
  }

  // Resolve movement against visible collision meshes; test axes separately so the player can slide along walls.
  function tryMove(x, z) {
    const p = camera.position;
    const blocked = walls.some((w) => shown(w) && touches(w, x, z) && !touches(w, p.x, p.z));
    if (!blocked) { p.x = x; p.z = z; }
  }

  // ---------- Finding the nearby object ----------
  let current = null;
  const ray = new THREE.Ray(), point = new THREE.Vector3(), hit = new THREE.Vector3();
  const forward = new THREE.Vector3();

  function belongsTo(child, parent) {
    while (child) {
      if (child === parent) return true;
      child = child.parent;
    }
    return false;
  }

  // Find a nearby named object that is in front of the camera and not blocked by a wall.
  function findUsable() {
    let best = null, bestDist = REACH;
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    for (const name in uses) {
      const obj = scene.getObjectByName(name);
      if (!obj || !shown(obj)) continue;

      box.setFromObject(obj);
      box.clampPoint(camera.position, point);
      const dx = point.x - camera.position.x, dz = point.z - camera.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist) continue;

      // Must be roughly in front of the player
      box.getCenter(point);
      const cx = point.x - camera.position.x, cz = point.z - camera.position.z;
      const len = Math.hypot(cx, cz) || 1;
      if ((cx * forward.x + cz * forward.z) / len < 0.5) continue;

      // Must not be behind a wall
      const full = camera.position.distanceTo(point);
      ray.origin.copy(camera.position);
      ray.direction.copy(point).sub(camera.position).normalize();
      const behindWall = walls.some((w) => {
        if (!shown(w) || belongsTo(w, obj) || belongsTo(obj, w)) return false;
        box.setFromObject(w);
        return ray.intersectBox(box, hit) && hit.distanceTo(camera.position) < full - 0.1;
      });
      if (behindWall) continue;

      best = uses[name];
      bestDist = dist;
    }
    return best;
  }

  // Run the currently highlighted interaction and keep input locked while its UI is open.
  function doUse() {
    if (!Game.locked && current) current.fn();
  }

  // ---------- Controls ----------
  // Keyboard, mouse-look and touch controls share the same movement state.
  const keys = {};
  const touch = matchMedia("(pointer: coarse)").matches;
  // Start aimed into the bedroom toward the desk/laptop instead of straight into the outer wall.
  let yaw = -0.34, pitch = -0.08;
  let moveId = null, lookId = null, startX = 0, startY = 0, lastX = 0, lastY = 0;
  let joyX = 0, joyY = 0;

  function look(dx, dy, speed) {
    if (Game.locked) return;
    yaw -= dx * speed;
    pitch = Math.max(-1.4, Math.min(1.4, pitch - dy * speed));
  }

  addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyE" && !e.repeat) doUse();
  });
  addEventListener("keyup", (e) => { keys[e.code] = false; });
  addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

  canvas.addEventListener("pointerdown", (e) => {
    if (Game.locked) return;
    if (e.pointerType === "mouse") {
      const request = canvas.requestPointerLock && canvas.requestPointerLock();
      if (request && request.catch) request.catch(() => {});
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth / 2 && moveId === null) {
      moveId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      el("stick").style.cssText = `display:block;left:${startX - 57}px;top:${startY - 57}px;bottom:auto`;
    } else if (lookId === null) {
      lookId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      if (document.pointerLockElement === canvas || e.buttons & 1) look(e.movementX, e.movementY, 0.0025);
    } else if (e.pointerId === moveId) {
      joyX = Math.max(-1, Math.min(1, (e.clientX - startX) / 45));
      joyY = Math.max(-1, Math.min(1, (e.clientY - startY) / 45));
      knob(joyX * 33, joyY * 33);
    } else if (e.pointerId === lookId) {
      look(e.clientX - lastX, e.clientY - lastY, 0.005);
      lastX = e.clientX;
      lastY = e.clientY;
    }
  });

  function knob(x, y) {
    const k = el("stick").firstElementChild;
    if (k) k.style.transform = `translate(${x}px, ${y}px)`;
  }

  function stopMoving() {
    knob(0, 0);
    moveId = null;
    joyX = joyY = 0;
    el("stick").style.display = "none";
  }

  function release(e) {
    if (e.pointerId === moveId) stopMoving();
    if (e.pointerId === lookId) lookId = null;
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  const taps = new Map();
  canvas.addEventListener("pointerdown", (e) => taps.set(e.pointerId, { t: performance.now(), x: e.clientX, y: e.clientY }));
  canvas.addEventListener("pointerup", (e) => {
    const a = taps.get(e.pointerId);
    taps.delete(e.pointerId);
    if (a && performance.now() - a.t < 300 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 12) doUse();
  });
  // Move the camera to a seat and remember the previous position so Stand can restore it.
  Game.sit = (s) => {
    Game.back = { x: camera.position.x, z: camera.position.z };
    Game.seat = s;
    camera.position.x = s.x;
    camera.position.z = s.z;
    yaw = s.face > 0 ? Math.PI : 0;
    pitch = -0.2;
  };
  Game.stand = () => {
    if (!Game.seat) return;
    camera.position.x = Game.back.x;
    camera.position.z = Game.back.z;
    Game.seat = null;
  };

  // ---------- Game loop ----------
  const clock = new THREE.Clock();

  // Main update/render loop: input, collision, camera height, interaction prompt and drawing.
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    camera.rotation.set(pitch, yaw, 0);

    if (Game.locked) {
      stopMoving();
      lookId = null;
      for (const k in keys) keys[k] = false;
      if (document.pointerLockElement) document.exitPointerLock(); // free the mouse for menus
    } else if (!Game.seat && !Game.riding) {
      let side = joyX + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
      let ahead = -joyY + (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
      const length = Math.max(1, Math.hypot(side, ahead));
      side *= SPEED * dt / length;
      ahead *= SPEED * dt / length;
      // x and z are moved separately so the player slides along walls
      tryMove(camera.position.x + Math.cos(yaw) * side - Math.sin(yaw) * ahead, camera.position.z);
      tryMove(camera.position.x, camera.position.z - Math.sin(yaw) * side - Math.cos(yaw) * ahead);
    }

    scene.updateMatrixWorld();
    current = Game.locked ? null : findUsable() || (Game.priority && Game.priority()) || (Game.extra && Game.extra());

    // standing, crouching or sitting height
    if (Game.seat && (joyX || joyY || keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD)) Game.stand();
    const eye = Game.seat ? 1.15 : Game.crouch ? 0.95 : EYE;
    camera.position.y += (eye - camera.position.y) * Math.min(1, dt * 10);
    const button = el("use");
    button.style.display = current ? "block" : "none";
    if (current) button.textContent = (touch ? "Tap: " : "Click: ") + current.promptText;

    renderer.render(scene, camera);
  });
})();
