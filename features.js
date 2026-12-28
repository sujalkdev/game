// features.js: sitting, crouching, phone, laptop desktop and on/off switches.
(function () {
  // Inject styles for the phone, laptop desktop, HUD and device windows.
  const style = document.createElement("style");
  style.textContent = `
    #objective { right: 130px !important; }
    /* A single, wide laptop silhouette: screen, hinge and integrated keyboard deck. */
    .lapchat { flex-direction: column; gap: 0; padding: 4vh 3vw 7vh; }
    .lapchat .panel { width: min(88vw, 940px); height: min(68vh, 620px); min-height: 360px; max-height: 68vh;
      padding: 0; border: 11px solid #171a20; border-bottom-width: 13px; border-radius: 15px 15px 5px 5px;
      background: #f5f6f8; color: #202733; box-shadow: 0 18px 55px #0009, inset 0 0 0 1px #ffffff30; overflow: hidden; }
    .lapchat .panel::before { content: ""; position: absolute; top: 5px; left: 50%; width: 5px; height: 5px;
      transform: translateX(-50%); border-radius: 50%; background: #343a43; box-shadow: 0 0 0 2px #252a31; }
    .lapchat .head { flex: none; margin: 0; padding: 18px 22px 13px; min-height: 56px; box-sizing: border-box;
      background: #fff; color: #202733; border-bottom: 1px solid #e7e9ee; font-size: 16px; font-weight: 700; }
    .lapchat .head::before { content: "●"; display: inline-grid; place-items: center; width: 30px; height: 30px; margin-right: 11px;
      border-radius: 9px; background: #e9efff; color: #5277d8; font-size: 17px; vertical-align: middle; }
    .lapchat .head::after { content: "−   □   ×"; float: right; color: #89919d; font-size: 15px; letter-spacing: 5px; font-weight: 500; }
    .lapchat .log { display: flex; flex-direction: column; gap: 12px; padding: 26px clamp(18px, 5vw, 58px);
      margin: 0; background: linear-gradient(135deg, #f5f7fb, #edf1f7); color: #202733; }
    .lapchat .msg { max-width: min(70%, 570px); margin: 0; padding: 12px 16px; border: 1px solid #e2e6ee;
      border-radius: 5px 17px 17px 17px; background: #fff; color: #263142; box-shadow: 0 3px 12px #24324a0b;
      font-size: 14px; line-height: 1.55; }
    .lapchat .msg b { margin-bottom: 4px; color: #5270b8; font-size: 12px; letter-spacing: .02em; }
    .lapchat .msg.me { align-self: flex-end; border-color: #d5e2ff; border-radius: 17px 5px 17px 17px; background: #dce8ff; color: #1d3154; }
    .lapchat .chat-actions { display: flex; flex-wrap: wrap; gap: 9px; padding: 14px 22px 18px; margin: 0;
      border-top: 1px solid #e7e9ee; background: #fff; }
    .lapchat .chat-actions button { flex: 0 0 auto; display: block; width: 100%; min-height: 40px; height: auto; max-height: 56px; margin: 0; padding: 10px 15px;
      border: 1px solid #d8e0ef; border-radius: 11px; background: #f5f8ff; color: #31538f;
      font-size: 13px; font-weight: 650; text-align: left; transition: background .15s, transform .15s; }
    .lapchat .chat-actions button:hover { background: #e8efff; transform: translateY(-1px); }
    .lapchat .chat-actions button:last-child { background: #315caa; border-color: #315caa; color: #fff; }
    .lapchat .panel > div:last-child { flex: 0 0 auto; }
    .lapchat .chat-actions { flex-direction: column; align-items: stretch; justify-content: flex-start; }
    .lapchat .chat-actions button { line-height: 1.35; white-space: normal; }
    .lapchat ~ .hud, body:has(.ovl) .hud, body:has(.ovl) #stick { display: none !important; }
    @media (max-width: 640px) {
      .lapchat { padding: 3vh 2vw 5vh; }
      .lapchat .panel { width: 94vw; height: 68vh; min-height: 300px; border-width: 7px; }
      .lapchat .head { padding: 15px 13px 10px; }
      .lapchat .log { padding: 18px 12px; }
      .lapchat .msg { max-width: 88%; }
      .lapchat .chat-actions { padding: 10px; }
    }
    .lapchat ~ .hud, body:has(.ovl) .hud, body:has(.ovl) #stick { display: none !important; }
    .msgpop .panel { width: min(74vw, 290px); height: min(90vh, 540px); max-height: 90vh; border: 9px solid #08080a; border-radius: 36px;
      background: linear-gradient(160deg, #24365e, #4a2d5c); }
    .msgpop .panel::before { content: ""; flex: none; align-self: center; width: 90px; height: 18px; margin: -14px 0 8px;
      border-radius: 0 0 14px 14px; background: #08080a; }
    .hud { position: fixed; z-index: 6; top: calc(10px + env(safe-area-inset-top)); width: 52px; height: 44px; font-size: 20px;
           border: 1px solid #fff8; border-radius: 10px; background: rgba(0,0,0,.6); color: #fff; }
    .device { position: relative; box-sizing: border-box; display: flex; flex-direction: column; color: #fff; overflow: hidden; }
    .mobile { width: min(80vw, 300px); height: min(88vh, 560px); border: 8px solid #0b0b0d; border-radius: 34px; background: linear-gradient(160deg, #24365e, #4a2d5c); }
    .laptop { width: min(90vw, 760px); height: min(76vh, 620px); min-height: 340px; border: 10px solid #0b0b0d; border-radius: 12px 12px 0 0; background: linear-gradient(135deg, #1d4e7a, #6a3d7c); }
    .laptop .body { display:grid; grid-template-columns:repeat(auto-fill,minmax(76px,1fr)); grid-auto-rows:94px; align-content:start; justify-items:center; overflow:auto; }
    .laptop .app { width:76px; max-width:100%; }
    .laptop .back { flex:0 0 auto; }
    .bar { display: flex; justify-content: space-between; padding: 6px 14px; font-size: 13px; background: rgba(0,0,0,.35); }
    .body { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 12px; }
    .app { width: 72px; padding: 0; border: 0; background: none; color: #fff; font-size: 12px; }
    .app span { display: flex; align-items: center; justify-content: center; width: 54px; height: 54px; margin: 0 auto 4px;
      border-radius: 14px; font-size: 30px; background: linear-gradient(#fff, #cfd6e6); box-shadow: 0 3px 8px #0006; }
    .mobile .body { justify-content: center; padding-top: 24px; }
    .mobile::before { content: ""; position: absolute; top: 0; left: 50%; width: 90px; height: 18px; margin-left: -45px; border-radius: 0 0 14px 14px; background: #0b0b0d; }
    .note { width: 100%; padding: 10px 12px; border-radius: 12px; background: rgba(0,0,0,.45); font-size: 14px; line-height: 1.4; }
    .back { margin: 8px; padding: 10px; border: 0; border-radius: 10px; background: #ffffff30; color: #fff; }

    /* Laptop desktop shell and app windows */
    .lapchat { padding:0; background:rgba(5,9,16,.76); }
    .lapchat .desktop-shell { position:relative; display:flex; flex-direction:column; width:min(58vw,780px); height:min(58vh,520px);
      aspect-ratio:1.5; min-height:340px; overflow:hidden; border:10px solid #10151c; border-bottom-width:12px; border-radius:14px 14px 6px 6px;
      background:#17283a; box-shadow:0 28px 90px #000b,inset 0 0 0 1px #ffffff26; color:#172333; }
    .lapchat .desktop-topbar { height:32px; flex:0 0 32px; display:flex; align-items:center; gap:10px; padding:0 15px;
      color:#e8eef8; background:#172638e8; font-size:10px; letter-spacing:.08em; }
    .lapchat .desktop-date { margin-left:auto; white-space:nowrap; }
    .lapchat .desktop-fullscreen { width:26px; height:24px; margin:0 0 0 auto; padding:0; border:1px solid #ffffff30; border-radius:5px;
      background:#ffffff12; color:#f4f7fb; font-size:17px; line-height:1; cursor:pointer; }
    .lapchat .desktop-fullscreen:hover { background:#ffffff28; }
    .lapchat .desktop-shell:fullscreen { width:100vw; height:100vh; max-width:none; max-height:none; border:0; border-radius:0; }
    .lapchat .desktop-shell.desktop-fullscreen-fallback { position:fixed; inset:0; z-index:99999; width:100vw; height:100vh; max-width:none; border:0; border-radius:0; }
    .lapchat .desktop-brand { font-weight:800; }
    .lapchat .desktop-area { position:relative; flex:1; min-height:0; overflow:hidden;
      background:radial-gradient(ellipse at 75% 20%,#547b91 0%,transparent 38%),linear-gradient(135deg,#244a68,#25324d 55%,#172538); }
    .lapchat .desktop-shortcuts { position:absolute; top:14px; left:12px; z-index:2; display:grid;
      grid-template-columns:repeat(auto-fit,minmax(72px,84px)); grid-auto-rows:88px; gap:8px;
      width:min(468px,calc(100% - 24px)); max-height:calc(100% - 20px); overflow-y:auto; align-content:start; justify-content:start; }
    .lapchat .desktop-shortcut { box-sizing:border-box; width:100%; min-width:0; min-height:80px; margin:0; padding:7px 4px;
      display:flex; flex-direction:column; align-items:center; justify-content:flex-start; gap:6px;
      border:1px solid transparent; border-radius:7px; background:transparent; color:#f6f8fb;
      font-size:10px; line-height:1.2; white-space:normal; text-align:center; cursor:pointer; }
    .lapchat .desktop-shortcut svg { display:block; flex:0 0 38px; width:38px; height:38px; max-width:100%; }
    .lapchat .desktop-shortcut span { display:block; width:100%; overflow-wrap:anywhere; }
    .lapchat .desktop-shortcut:hover { background:#ffffff22; border-color:#ffffff40; }
    .lapchat .desktop-window { position:absolute; left:50%; top:50%; transform:translate(-50%,-50%); z-index:10; display:flex; flex-direction:column;
      width:min(76%,850px); height:82%; min-height:0; overflow:hidden; border:1px solid #cbd3de; border-radius:9px;
      background:#f7f9fc; box-shadow:0 14px 38px #07111f66; }
    .lapchat .desktop-window.maximized { width:calc(100% - 24px); height:calc(100% - 20px); }
    .lapchat .window-titlebar { height:39px; flex:0 0 39px; display:flex; align-items:center; gap:10px; padding:0 10px;
      background:#f5f7fa; border-bottom:1px solid #dfe4eb; color:#273346; font-size:12px; }
    .lapchat .window-app-icon { display:grid; place-items:center; width:22px; height:22px; border-radius:6px; background:#e4ebfa; color:#4169ad; }
    .lapchat .window-caption { font-weight:650; }
    .lapchat .window-controls { display:flex; gap:3px; margin-left:auto; }
    .lapchat .window-control { width:30px; height:26px; margin:0; padding:0; border:0; border-radius:4px; background:transparent; color:#5d6877; font-size:14px; cursor:pointer; }
    .lapchat .window-control:hover { background:#e4e9f0; }
    .lapchat .window-control.close-window:hover { background:#d94b52; color:white; }
    .lapchat .window-tabs { height:32px; flex:0 0 32px; display:flex; align-items:end; gap:5px; padding:0 10px; background:#e9edf3; border-bottom:1px solid #d9e0e9; }
    .lapchat .window-tab { max-width:180px; height:27px; margin:0; padding:0 12px; border:1px solid #d8dee8; border-bottom:0; border-radius:6px 6px 0 0;
      background:#f7f9fc; color:#40516b; font-size:10px; cursor:pointer; }
    .lapchat .chat-status { padding:8px 16px; background:white; border-bottom:1px solid #edf0f4; font-size:10px; }
    .lapchat .chat-log { flex:1; min-height:0; padding:18px clamp(12px,3vw,32px); gap:9px; overflow-y:auto; background:#f0f3f8; }
    .lapchat .msg { max-width:75%; padding:9px 12px; font-size:12px; }
    .lapchat .msg b { font-size:10px; }
    .lapchat .chat-actions { flex:0 0 auto; display:flex; flex-direction:row; flex-wrap:wrap; gap:7px; padding:10px 14px; border-top:1px solid #e1e6ed; }
    .lapchat .chat-actions button { width:auto; flex:1 1 42%; min-height:34px; max-height:none; margin:0; padding:8px 11px; border-radius:8px; font-size:11px; text-align:center; }
    .lapchat .desktop-taskbar { height:43px; flex:0 0 43px; display:flex; align-items:center; gap:10px; padding:0 12px; background:#e7edf5ed; border-top:1px solid #ffffff66; }
    .lapchat .taskbar-start { width:30px; height:30px; margin:0; padding:0; border:0; border-radius:7px; background:#d6e4fa; color:#315caa; font-size:21px; }
    .lapchat .taskbar-divider { width:1px; height:22px; background:#c5cedb; }
    .lapchat .taskbar-apps { display:flex; align-items:center; gap:5px; }
    .lapchat .taskbar-app { width:31px; height:30px; margin:0; padding:0; border:0; border-radius:6px; background:transparent; color:#354a67; font-size:17px; }
    .lapchat .taskbar-app:hover,.lapchat .taskbar-app.active { background:#d2deee; }
    .lapchat .taskbar-clock { margin-left:auto; color:#46546a; font-size:9px; }
    .lapchat .utility-window { width:min(72%,760px); height:78%; left:52%; top:50%; }
    .lapchat .utility-window.maximized { left:50%; top:50%; width:calc(100% - 24px); height:calc(100% - 20px); }
    .lapchat .utility-content { flex:1; overflow:auto; background:#fff; color:#29384d; font-size:12px; }
    .lapchat .browser-toolbar,.lapchat .file-toolbar { display:flex; align-items:center; gap:12px; padding:10px; background:#edf1f6; border-bottom:1px solid #dce2ea; }
    .lapchat .browser-toolbar div { flex:1; padding:6px 10px; border:1px solid #d4dce7; border-radius:14px; background:white; font-size:10px; }
    .lapchat .browser-page,.lapchat .notes-page,.lapchat .calendar-page { padding:24px; }
    .lapchat .browser-page h2,.lapchat .notes-page h2,.lapchat .calendar-page h2 { margin:8px 0; font-size:22px; }
    .lapchat .browser-card { margin-top:18px; padding:15px; border:1px solid #dce3ed; border-radius:8px; background:#f7f9fc; }
    .lapchat .file-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; padding:22px; }
    .lapchat .calendar-page h2 { font-size:48px; color:#426db2; }
    .lapchat .desktop-shortcuts.show { display:flex; }
    @media(max-width:640px) {
      .lapchat .desktop-shell { width:92vw; height:62vh; min-height:300px; aspect-ratio:auto; border-width:6px; }
      .lapchat .desktop-shortcuts { display:none; }
      .lapchat .desktop-window { width:94%; height:84%; }
      .lapchat .utility-window { width:92%; height:84%; }
      .lapchat .desktop-taskbar { height:38px; flex-basis:38px; }
      .lapchat .taskbar-clock { display:none; }
    }
  `;
  document.head.appendChild(style);
  // Small DOM helper used by the legacy phone/laptop fallback UI.
  const make = (parent, tag, cls, text) => {
    const n = document.createElement(tag);
    n.className = cls || "";
    n.textContent = text || "";
    parent.appendChild(n);
    return n;
  };

  // A phone or laptop screen with app icons.
  // Legacy device shell: simple app launcher and content area used as a fallback.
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
    home();
  }

  // Phone overlay keeps a message history and exposes an on-screen phone button.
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

  Game.use("Laptop", "Use laptop", () => {
    if (Game.openLaptop) Game.openLaptop();
    else device("laptop", "My laptop", [
      ["💬", "Friends", (s, close) => { close(); Game.openChat(); }],
      ["🌐", "Results", (s) => s(["CBSE Class 10 results", "Results will be declared tomorrow. Please check back."])],
      ["📝", "Notes", (s) => s(["Things to do after boards: sleep, play, don't think about JEE yet."])],
      ["♟️", "Chess", (s) => s(["Rohan: rated 812", "You: rated 1034"])]
    ]);
  });

  // Sitting
  const busy = [[38.4, -7.75], [38.4, -6.25], [35.6, -4.95], [44.1, -7.75]];
  const free = (s) => !busy.some(([x, z]) => Math.hypot(s.x - x, s.z - z) < 0.4);
  const forward = new THREE.Vector3();
  const ray = new THREE.Ray(), point = new THREE.Vector3();
  // Offer Sit only when a free chair is nearby and falls under the player's gaze.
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
  // Opening sequence: wait for the desk chair, seat the player, then launch the Friends conversation.
  addEventListener("load", () => {
    // The world is built by map.js before this starts. Retry briefly in case the desk chair
    // has not been registered yet; never launch the opening conversation before seating succeeds.
    let attempts = 0;
    const seatAndStart = () => {
      const desk = (Game.seats || []).find((s) => Math.hypot(s.x + 7.2, s.z + 7.7) < 0.3);
      if (!desk) {
        if (attempts++ < 120) requestAnimationFrame(seatAndStart);
        return;
      }

      // Place the player at the desk, then use the shared seating function before showing any UI.
      Game.camera.position.set(-8.2, 1.6, -6.7);
      Game.sit(desk);
      Game.camera.position.y = 1.15;

      // Let the seated camera render once, then launch the automatic opening Friends conversation.
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (Game.seat === desk && typeof Game.openChat === "function") Game.openChat();
        }, 700);
      });
    };
    seatAndStart();
  });

  // Crouching
  const crouch = make(document.body, "button", "hud", "⤓");
  crouch.style.cssText = "right:calc(24px + env(safe-area-inset-right));bottom:calc(28px + env(safe-area-inset-bottom));top:auto;width:60px;height:60px;border-radius:50%;font-size:28px";
  // The on-screen crouch control is mobile-only; desktop players use the C key if needed.
  if (!matchMedia("(pointer: coarse)").matches) crouch.remove();
  // Crouch key/button also stands the player up when currently seated.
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

    // Shared switch handler for interactive room objects such as the desk lamp and television.
  function toggleUse(name, on, apply) {
      apply(on);
      Game.use(name, on ? "Turn off" : "Turn on", () => toggleUse(name, !on, apply));
    }
    toggleUse("DeskLamp", true, (on) => { bulb.intensity = on ? 3 : 0; glow.color.set(on ? 0xffd28a : 0x55504a); });
    toggleUse("TV", false, (on) => { off.visible = !on; });
  });

  // Temporary in-game settings UI: gear button, graphics presets and individual effect switches.
  addEventListener("load", () => {
    const graphics = Game.graphics;
    if (!graphics) return;
    const button = make(document.body, "button", "hud", "⚙");
    button.title = "Settings"; button.setAttribute("aria-label", "Open settings");
    button.style.cssText = "right:70px;top:10px;width:48px;height:44px;cursor:pointer";
    const overlay = make(document.body, "div", "game-settings-overlay");
    overlay.innerHTML = `
      <section class="game-settings">
        <header><div><small>GAME MENU</small><h2>Settings</h2></div><button class="settings-close" aria-label="Close settings">×</button></header>
        <nav><button class="settings-tab active" data-tab="graphics">Graphics</button><button class="settings-tab" data-tab="display">Display</button></nav>
        <div class="settings-page" data-page="graphics">
          <label class="quality-label" for="graphics-quality">Graphics quality</label>
          <select id="graphics-quality"><option>Low</option><option>Medium</option><option selected>High</option><option>Ultra</option></select>
          <p class="settings-note">Choose a preset, then fine-tune individual effects.</p><div class="graphics-options"></div>
        </div>
        <div class="settings-page" data-page="display" hidden><p>Display settings</p><p class="settings-note">Resolution scaling follows the selected graphics preset. Fullscreen is controlled by your browser.</p></div>
        <footer><span>Temporary settings menu</span><button class="settings-done">Done</button></footer>
      </section>`;
    const css = document.createElement("style");
    css.textContent = `
      .game-settings-overlay{position:fixed;inset:0;z-index:100000;display:none;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;background:#050912c9;backdrop-filter:blur(8px);font-family:system-ui,sans-serif;color:#eaf0fa}
      .game-settings-overlay.open{display:flex}.game-settings{width:min(560px,94vw);max-height:88vh;overflow:auto;border:1px solid #ffffff24;border-radius:16px;background:linear-gradient(145deg,#182538,#101722);box-shadow:0 24px 90px #000b}
      .game-settings header{display:flex;align-items:center;justify-content:space-between;padding:22px 24px 16px;border-bottom:1px solid #ffffff18}
      .game-settings header small{color:#8ca6ca;letter-spacing:.18em;font-size:10px}.game-settings h2{margin:3px 0 0;font-size:25px}
      .game-settings button,.game-settings select{font:inherit}.game-settings button{cursor:pointer}
      .settings-close{width:34px;height:34px;border:1px solid #ffffff25;border-radius:9px;background:#ffffff0d;color:white;font-size:24px}
      .game-settings nav{display:flex;gap:8px;padding:14px 24px 0}.settings-tab{padding:8px 15px;border:0;border-radius:8px;background:transparent;color:#aebbd0}
      .settings-tab.active{background:#29466b;color:#fff}.settings-page{padding:20px 24px 24px}.quality-label{display:block;margin-bottom:8px;font-size:12px;color:#aebbd0}
      #graphics-quality{width:100%;padding:11px 12px;border:1px solid #ffffff25;border-radius:9px;background:#0d1725;color:#fff}
      .settings-note{font-size:11px;line-height:1.5;color:#8e9db2}.graphics-options{display:grid;gap:7px;margin-top:16px}
      .graphics-option{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 12px;border:1px solid #ffffff14;border-radius:9px;background:#ffffff08;font-size:12px}
      .graphics-option small{display:block;margin-top:3px;color:#8495ad;font-size:10px}.graphics-option input{width:17px;height:17px;accent-color:#78a8ef}
      .graphics-option input:disabled{opacity:.35}.game-settings footer{display:flex;justify-content:space-between;align-items:center;padding:14px 24px;border-top:1px solid #ffffff18;color:#8191a8;font-size:10px}
      .settings-done{padding:9px 20px;border:0;border-radius:8px;background:#477cc1;color:white;font-weight:650}
    `;
    document.head.appendChild(css);
    const options = overlay.querySelector(".graphics-options");
    Object.values(graphics.entries).forEach((entry) => {
      const row = make(options, "label", "graphics-option");
      const copy = make(row, "span", "", entry.label);
      if (!entry.implemented) make(copy, "small", "", "Available in a later graphics pass");
      const input = make(row, "input"); input.type = "checkbox"; input.checked = entry.enabled; input.disabled = !entry.implemented;
      input.addEventListener("change", () => graphics.set(entry.id, input.checked)); entry.uiInput = input;
    });
    const open = () => { overlay.classList.add("open"); Game.locked = true; };
    const close = () => { overlay.classList.remove("open"); Game.locked = false; };
    button.addEventListener("click", open);
    overlay.querySelector(".settings-close").addEventListener("click", close);
    overlay.querySelector(".settings-done").addEventListener("click", close);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
    overlay.querySelectorAll(".settings-tab").forEach((tab) => tab.addEventListener("click", () => {
      overlay.querySelectorAll(".settings-tab").forEach((t) => t.classList.toggle("active", t === tab));
      overlay.querySelectorAll(".settings-page").forEach((p) => { p.hidden = p.dataset.page !== tab.dataset.tab; });
    }));
    overlay.querySelector("#graphics-quality").addEventListener("change", (e) => {
      graphics.preset(e.target.value);
      Object.values(graphics.entries).forEach((entry) => { if (entry.uiInput) entry.uiInput.checked = entry.enabled; });
    });
    addEventListener("keydown", (e) => { if (e.code === "Escape" && overlay.classList.contains("open")) close(); });
  });
})();

// Laptop fit: a landscape rectangle that always fits inside the screen.
(function () {
  const s = document.createElement("style");
  s.textContent = `
    .lapchat { padding: 0 !important; }
    .lapchat .desktop-shell:not(:fullscreen):not(.desktop-fullscreen-fallback) {
      width: min(94vw, 900px, 150vh) !important; height: min(92vh, 600px) !important;
      min-height: 0 !important; aspect-ratio: auto !important; }
    @media (max-height: 480px) {
      .lapchat .window-tabs, .lapchat .chat-status { display: none !important; }
      .lapchat .desktop-window { width: 76% !important; height: calc(100% - 56px) !important; max-height: none !important; top: 46% !important; }
    }
    /* Small landscape screens: thinner bars, and windows fill the laptop screen. */
    @media (max-height: 480px) {
      .lapchat .desktop-shell:not(:fullscreen) { height: 96vh !important; border-width: 5px !important; }
      .lapchat .desktop-topbar { height: 28px; flex-basis: 28px; }
      .lapchat .desktop-taskbar { height: 32px; flex-basis: 32px; }
      .lapchat .desktop-window { width: 96% !important; height: calc(100% - 6px) !important; top: 50% !important; left: 50% !important; }
      .lapchat .window-titlebar { height: 30px; flex-basis: 30px; }
      .lapchat .chat-log { padding: 8px 12px; gap: 6px; }
      .lapchat .chat-actions { padding: 6px 10px; }
      .lapchat .desktop-shortcuts { top: 4px; grid-auto-rows: 70px; }
      .lapchat .desktop-shortcut { min-height: 66px; }
      .msgpop .panel { width: min(70vw, 360px); height: auto; min-height: 60vh; max-height: 96vh; border-width: 6px; border-radius: 24px; }
      .msgpop .log { min-height: 40px; }
      .panel button { flex-shrink: 0; padding: 8px; }
      .panel .board { max-width: 58vh; }
    }`;
  document.head.appendChild(s);
})();
