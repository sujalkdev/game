// features.js: sitting, crouching, phone, laptop desktop and on/off switches.
(function () {
  const style = document.createElement("style");
  style.textContent = `
    #objective { right: 70px !important; }
    .lapchat, .device.laptop { --deck: repeating-linear-gradient(90deg, #0000 0 4px, #222 4px 30px); }
    .lapchat { flex-direction: column; }
    .lapchat::after, .deck { content: ""; flex: none; width: min(98vw, 700px); height: 13vh; border-radius: 0 0 14px 14px;
      background: repeating-linear-gradient(90deg, #0000 0 22px, #b9bcc2 22px 27px), repeating-linear-gradient(#2a2c31 0 9px, #b9bcc2 9px 13px);
      border: 6px solid #b9bcc2; border-top: 6px solid #55585e; box-sizing: border-box; box-shadow: 0 8px 20px #000a; }
    .lapchat .panel { width: min(90vw, 620px); height: 76vh; max-height: 76vh; padding: 0 0 8px; border: 10px solid #0b0b0d;
      border-radius: 12px 12px 0 0; background: linear-gradient(135deg, #1d4e7a, #6a3d7c); }
    .lapchat .head { margin: 0; padding: 6px 12px; background: #e8e8ec; color: #222; font-size: 13px; }
    .lapchat .head::after { content: "—  ▢  ✕"; float: right; }
    .lapchat .log { padding: 10px; margin: 0 8px; background: #161a21ee; }
    .lapchat .panel > div:last-child { margin: 0 8px; flex: none; flex-direction: row !important; gap: 8px; }
    .lapchat .panel > div:last-child button { flex: 1; }
    .lapchat ~ .hud, body:has(.ovl) .hud, body:has(.ovl) #stick { display: none !important; }
    .msgpop .panel { width: min(74vw, 290px); height: min(90vh, 540px); max-height: 90vh; border: 9px solid #08080a; border-radius: 36px;
      background: linear-gradient(160deg, #24365e, #4a2d5c); }
    .msgpop .panel::before { content: ""; flex: none; align-self: center; width: 90px; height: 18px; margin: -14px 0 8px;
      border-radius: 0 0 14px 14px; background: #08080a; }
    .hud { position: fixed; z-index: 6; top: calc(10px + env(safe-area-inset-top)); width: 52px; height: 44px; font-size: 20px;
           border: 1px solid #fff8; border-radius: 10px; background: rgba(0,0,0,.6); color: #fff; }
    .device { position: relative; box-sizing: border-box; display: flex; flex-direction: column; color: #fff; overflow: hidden; }
    .mobile { width: min(80vw, 300px); height: min(88vh, 560px); border: 8px solid #0b0b0d; border-radius: 34px; background: linear-gradient(160deg, #24365e, #4a2d5c); }
    .laptop { width: min(90vw, 620px); height: 76vh; border: 10px solid #0b0b0d; border-radius: 12px 12px 0 0; background: linear-gradient(135deg, #1d4e7a, #6a3d7c); }
    .bar { display: flex; justify-content: space-between; padding: 6px 14px; font-size: 13px; background: rgba(0,0,0,.35); }
    .body { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 12px; }
    .app { width: 72px; padding: 0; border: 0; background: none; color: #fff; font-size: 12px; }
    .app span { display: flex; align-items: center; justify-content: center; width: 54px; height: 54px; margin: 0 auto 4px;
      border-radius: 14px; font-size: 30px; background: linear-gradient(#fff, #cfd6e6); box-shadow: 0 3px 8px #0006; }
    .mobile .body { justify-content: center; padding-top: 24px; }
    .mobile::before { content: ""; position: absolute; top: 0; left: 50%; width: 90px; height: 18px; margin-left: -45px; border-radius: 0 0 14px 14px; background: #0b0b0d; }
    .note { width: 100%; padding: 10px 12px; border-radius: 12px; background: rgba(0,0,0,.45); font-size: 14px; line-height: 1.4; }
    .back { margin: 8px; padding: 10px; border: 0; border-radius: 10px; background: #ffffff30; color: #fff; }
  `;
  document.head.appendChild(style);
  const make = (parent, tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls || "";
    n.textContent = text || "";
    parent.appendChild(n);
    return n;
  };

  // A phone or laptop screen with app icons.
  function device(kind, title, apps) {
    if (Game.locked) return;
    Game.locked = true;
    const overlay = make(document.body, "div", "ovl");
    if (kind === "laptop") overlay.style.flexDirection = "column";
    const d = make(overlay, "div", "device " + kind);
    const bar = make(d, "div", "bar");
    make(bar, "span", "", title);
    make(bar, "span", "", "9:41 PM  🔋");
    const body = make(d, "div", "body");
    const close = () => { overlay.remove(); Game.locked = false; };
    const exit = make(d, "button", "back");
    function home() {
      body.textContent = "";
      exit.textContent = kind === "mobile" ? "Put phone away" : "Close laptop";
      exit.onclick = close;
      apps.forEach(([icon, name, run]) => {
        const b = make(body, "button", "app");
        make(b, "span", "", icon);
        b.appendChild(document.createTextNode(name));
        b.onclick = () => run(show, close);
      });
    }
    function show(lines) {
      body.textContent = "";
      lines.forEach((t) => make(body, "div", "note", t));
      exit.textContent = "Back";
      exit.onclick = home;
    }
    if (kind === "laptop") make(overlay, "div", "deck");
    home();
  }

  const history = [], show = Phone.show;
  Phone.show = (sender, message, done) => { history.unshift(sender + ": " + message); show(sender, message, done); };
  const objective = () => document.getElementById("objective").textContent || "Nothing for now.";

  const phone = make(document.body, "button", "hud", "📱");
  phone.style.right = "10px";
  phone.onclick = () => device("mobile", "Phone", [
    ["💬", "Messages", (s) => s(history.length ? history : ["No messages yet."])],
    ["✅", "To do", (s) => s([objective()])],
    ["🛵", "Food", (s) => s([Game.done("food_collected") ? "Order delivered." : Game.done("food_ordered") ? "Your order is on the way." : "No active order."])],
    ["🖼️", "Photos", (s) => s(["School farewell", "Badminton in the society", "Trip with Mom and Dad"])]
  ]);

  Game.use("Laptop", "Use laptop", () => device("laptop", "My laptop", [
    ["💬", "Friends", (s, close) => { close(); Game.openChat(); }],
    ["🌐", "Results", (s) => s(["CBSE Class 10 results", "Results will be declared tomorrow. Please check back."])],
    ["📝", "Notes", (s) => s(["Things to do after boards: sleep, play, don't think about JEE yet."])],
    ["♟️", "Chess", (s) => s(["Rohan: rated 812", "You: rated 1034"])]
  ]));

  // Sitting
  const busy = [[38.4, -7.75], [38.4, -6.25], [35.6, -4.95], [44.1, -7.75]];
  const free = (s) => !busy.some(([x, z]) => Math.hypot(s.x - x, s.z - z) < 0.4);
  const forward = new THREE.Vector3();
  const ray = new THREE.Ray(), point = new THREE.Vector3();
  function seatInView() {
    const p = Game.camera.position;
    Game.camera.getWorldDirection(forward);
    ray.set(p, forward);
    return (Game.seats || []).find((s) => {
      point.set(s.x, 0.6, s.z);
      return Math.hypot(s.x - p.x, s.z - p.z) < 1.8 && ray.distanceToPoint(point) < 0.45 && free(s);
    });
  }
  const sit = (seat) => ({ promptText: "Sit", fn: () => { Game.crouch = false; Game.sit(seat); } });
  Game.priority = () => {
    if (Game.seat) return null;
    const s = seatInView();
    return s && sit(s);
  };
  Game.extra = () => (Game.seat ? { promptText: "Stand up", fn: Game.stand } : null);

  // The story opens with him at his desk, laptop open, friends texting
  addEventListener("load", () => {
    const desk = (Game.seats || []).find((s) => Math.hypot(s.x + 7.2, s.z + 7.7) < 0.3);
    if (!desk) return;
    Game.camera.position.set(-8.2, 1.6, -6.7);
    Game.sit(desk);
    Game.camera.position.y = 1.15;
    setTimeout(Game.openChat, 700);
  });

  // Crouching
  const crouch = make(document.body, "button", "hud", "⤓");
  crouch.style.cssText = "right:calc(24px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));top:auto;width:60px;height:60px;border-radius:50%;font-size:28px";
  const toggle = () => {
    if (Game.locked) return;
    if (Game.seat) Game.stand(); else Game.crouch = !Game.crouch;
  };
  crouch.onclick = () => { crouch.blur(); toggle(); };
  addEventListener("keydown", (e) => { if (e.code === "KeyC" && !e.repeat) toggle(); });

  // Desk lamp and TV (added after the lighting pass so it keeps its own brightness)
  addEventListener("load", () => {
    function thing(name, x, y, z) {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, y, z);
      Game.scene.add(g);
      return g;
    }
    const part = (g, geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
    const dark = new THREE.MeshLambertMaterial({ color: 0x222222 });
    const lamp = thing("DeskLamp", -6.6, 0.76, -8.5);
    part(lamp, new THREE.CylinderGeometry(0.09, 0.11, 0.03, 16), dark, 0);
    part(lamp, new THREE.CylinderGeometry(0.012, 0.012, 0.35, 8), dark, 0.18);
    const glow = new THREE.MeshBasicMaterial({ color: 0xffd28a });
    part(lamp, new THREE.CylinderGeometry(0.06, 0.12, 0.13, 16), glow, 0.38);
    const light = part(lamp, new THREE.BoxGeometry(0, 0, 0), dark, 0);
    const bulb = new THREE.PointLight(0xffb866, 3, 4, 2);
    bulb.position.y = 0.32;
    light.add(bulb);

    const tv = thing("TV", -6.8, 1.45, 8.69);
    const off = part(tv, new THREE.BoxGeometry(1.76, 0.96, 0.004), new THREE.MeshBasicMaterial({ color: 0x050506 }), 0);

    function toggleUse(name, on, apply) {
      apply(on);
      Game.use(name, on ? "Turn off" : "Turn on", () => toggleUse(name, !on, apply));
    }
    toggleUse("DeskLamp", true, (on) => { bulb.intensity = on ? 3 : 0; glow.color.set(on ? 0xffd28a : 0x55504a); });
    toggleUse("TV", false, (on) => { off.visible = !on; });
  });
})();
