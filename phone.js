// phone.js: phone message popup and the laptop chat with friends.
(function () {
  const style = document.createElement("style");
  style.textContent = `
    .ovl { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,.6); }
    .panel { display: flex; flex-direction: column; width: min(92vw, 420px); max-height: 85%; box-sizing: border-box; padding: 14px;
             border: 3px solid #444b57; border-radius: 16px; background: #161a21; color: #fff; }
    .head { font-weight: bold; margin-bottom: 10px; color: #ffc97a; }
    .log { overflow-y: auto; flex: 1; min-height: 0; }
    .msg { width: fit-content; max-width: 85%; margin: 0 0 8px; padding: 8px 12px; border-radius: 12px; background: #2b313c; line-height: 1.4; }
    .msg b { display: block; font-size: 13px; color: #8fd0ff; }
    .me { margin-left: auto; background: #2f6b4f; }
    .panel button { margin-top: 8px; padding: 12px; font-size: 16px; border: 0; border-radius: 10px; background: #3b82f6; color: #fff; }
    .chat-status { flex: none; padding: 0 24px 12px; color: #788396; background: #fff; font-size: 11px; letter-spacing: .02em; }
    .chat-status:first-letter { color: #35a878; }
    .chat-log { scroll-behavior: smooth; }
    .chat-log:empty::before { content: "Today"; align-self: center; padding: 5px 11px; border-radius: 20px; background: #e5eaf2; color: #738097; font-size: 10px; }
  `;
  document.head.appendChild(style);

  function add(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  function openPanel(title) {
    const wasLocked = Game.locked;
    Game.locked = true;
    const laptop = title.includes("💻");
    const overlay = add(document.body, "div", laptop ? "ovl lapchat" : "ovl msgpop");
    if (!laptop) {
      const panel = add(overlay, "div", "panel");
      add(panel, "div", "head", title);
      const log = add(panel, "div", "log");
      const choices = add(panel, "div", "panel-actions");
      choices.style.cssText = "display:flex;flex-direction:column";
      return { log, choices, close() { overlay.remove(); Game.locked = wasLocked; } };
    }
    const shell = add(overlay, "div", "desktop-shell");
    const topbar = add(shell, "div", "desktop-topbar");
    add(topbar, "span", "desktop-brand", "◈  THE UNRANKED");
    add(topbar, "span", "desktop-date", "SATURDAY  ·  10:42 PM");
    const area = add(shell, "div", "desktop-area");
    const shortcuts = add(area, "div", "desktop-shortcuts");
    const win = add(area, "section", "desktop-window chat-window");
    const titlebar = add(win, "div", "window-titlebar");
    add(titlebar, "span", "window-app-icon", "▣");
    add(titlebar, "strong", "window-caption", "Messages");
    const controls = add(titlebar, "div", "window-controls");
    const minimize = add(controls, "button", "window-control", "—");
    const maximize = add(controls, "button", "window-control", "□");
    const closeButton = add(controls, "button", "window-control close-window", "×");
    const tabs = add(win, "div", "window-tabs");
    const chatTab = add(tabs, "button", "window-tab active", "Friends group");
    const chatTabClose = add(chatTab, "span", "tab-close", " ×");
    add(win, "div", "chat-status", "●  3 friends · Class 10 group");
    const log = add(win, "div", "log chat-log");
    const choices = add(win, "div", "chat-actions");
    const taskbar = add(shell, "div", "desktop-taskbar");
    const startButton = add(taskbar, "button", "taskbar-start", "⊞");
    add(taskbar, "div", "taskbar-divider");
    const taskApps = add(taskbar, "div", "taskbar-apps");
    add(taskbar, "div", "taskbar-clock", "ENG  ·  10:42 PM");
    const appData = {
      Browser: { icon: "◎", title: "Browser", html: '<div class="browser-toolbar">‹　 ›　 ↻　<div>https://school-portal.local/results</div></div><div class="browser-page"><small>SCHOOL PORTAL</small><h2>Welcome back</h2><p>Your school updates and notices will appear here.</p><div class="browser-card"><b>Class 10 result notice</b><p>Results will be available tomorrow.</p></div></div>' },
      Files: { icon: "▰", title: "File Explorer", html: '<div class="file-toolbar">⌂　 This PC　›　Documents</div><div class="file-grid"><div>📁　School</div><div>📁　Photos</div><div>📁　Minecraft</div><div>📄　homework.txt</div><div>📄　timetable.pdf</div></div>' },
      Notes: { icon: "✎", title: "Notepad", html: '<div class="notes-page"><h2>Things to remember</h2><p>• Check the school results tomorrow</p><p>• Finish the maths homework</p><p>• Message the group after dinner</p></div>' },
      Calendar: { icon: "▦", title: "Calendar", html: '<div class="calendar-page"><small>DECEMBER</small><h2>28</h2><b>Sunday</b><p>Tomorrow — Class 10 results</p></div>' }
    };
    const openApps = new Map();
    function openApp(name) {
      if (openApps.has(name)) { const existing = openApps.get(name); existing.style.display = "flex"; existing.style.zIndex = "25"; return; }
      const data = appData[name];
      const appWin = add(area, "section", "desktop-window utility-window");
      const bar = add(appWin, "div", "window-titlebar");
      add(bar, "span", "window-app-icon", data.icon);
      add(bar, "strong", "window-caption", data.title);
      const close = add(bar, "button", "window-control close-window", "×");
      const tab = add(tabs, "button", "window-tab", data.title);
      const tabClose = add(tab, "span", "tab-close", " ×");
      const body = add(appWin, "div", "utility-content");
      body.innerHTML = data.html;
      function shut() { appWin.remove(); tab.remove(); openApps.delete(name); }
      close.addEventListener("click", shut);
      tab.addEventListener("click", () => { appWin.style.display = "flex"; appWin.style.zIndex = "25"; });
      tabClose.addEventListener("click", (event) => { event.stopPropagation(); shut(); });
      openApps.set(name, appWin);
      appWin.style.zIndex = String(20 + openApps.size);
    }
    Object.keys(appData).forEach((name) => {
      const shortcut = add(shortcuts, "button", "desktop-shortcut", appData[name].icon + "\n" + name);
      shortcut.addEventListener("click", () => openApp(name));
      const task = add(taskApps, "button", "taskbar-app", appData[name].icon);
      task.title = "Open " + name;
      task.addEventListener("click", () => openApp(name));
    });
    const chatTask = add(taskApps, "button", "taskbar-app active", "▣");
    chatTask.title = "Messages";
    chatTask.addEventListener("click", () => { win.style.display = "flex"; win.style.zIndex = "30"; });
    chatTab.addEventListener("click", () => { win.style.display = "flex"; win.style.zIndex = "30"; });
    chatTabClose.addEventListener("click", (event) => { event.stopPropagation(); win.style.display = "none"; });
    const ui = { log, choices, close() { overlay.remove(); Game.locked = wasLocked; }, openApp };
    closeButton.addEventListener("click", ui.close);
    minimize.addEventListener("click", () => { win.style.display = "none"; });
    maximize.addEventListener("click", () => win.classList.toggle("maximized"));
    startButton.addEventListener("click", () => shortcuts.classList.toggle("show"));
    return ui;
  }

  function bubble(log, sender, text) {
    const mine = sender === "You";
    const msg = add(log, "div", mine ? "msg me" : "msg");
    if (!mine) add(msg, "b", "", sender);
    msg.appendChild(document.createTextNode(text));
    log.scrollTop = log.scrollHeight;
  }

  function button(parent, label, fn) {
    add(parent, "button", "", label).addEventListener("click", fn);
  }

  // ---------- Phone popup ----------
  // Messages wait in a queue so two never overlap.
  const queue = [];
  let busy = false;

  function next() {
    if (busy || !queue.length) return;
    busy = true;
    const item = queue.shift();
    const ui = openPanel("📱 New message");
    bubble(ui.log, item.sender, item.message);
    button(ui.choices, "OK", () => {
      ui.close();
      busy = false;
      if (item.onClose) item.onClose();
      next();
    });
  }

  window.Phone = {
    show(sender, message, onClose) {
      queue.push({ sender, message, onClose });
      next();
    }
  };

  // ---------- Laptop chat ----------
  // Each part: friends' messages, then the replies you can choose from.
  const chat = [
    {
      lines: [["Rohan", "GUYS. Class 10 results are TOMORROW."], ["Sneha", "Don't remind me. I can't stop checking the time."]],
      replies: ["I'm so nervous.", "Relax, we'll be fine."]
    },
    {
      lines: [["Aditya", "My dad already asked me three times what I'm expecting."], ["Sneha", "What did you say?"], ["Aditya", "\"Marks.\" He didn't laugh."]],
      replies: ["Haha, brave answer.", "My parents keep asking too."]
    },
    {
      lines: [["Rohan", "Whatever happens, we meet after the results. Deal?"]],
      replies: ["Deal!", "Only if Rohan pays."]
    },
    {
      lines: [["Sneha", "Deal. Now eat something, you always forget when you're stressed."], ["Rohan", "Order food and stop refreshing the website. Bye!"]],
      replies: ["Okay, ordering now. Bye!"]
    }
  ];

  function openChat() {
    const ui = openPanel("💻 Friends group");

    if (Game.done("chat_done")) {
      bubble(ui.log, "Rohan", "See you all tomorrow. Good luck!");
      button(ui.choices, "Close laptop", ui.close);
      return;
    }

    let part = 0;
    function play() {
      const { lines, replies } = chat[part];
      let i = 0;
      (function typeNext() {
        if (i < lines.length) {
          bubble(ui.log, lines[i][0], lines[i][1]);
          i++;
          setTimeout(typeNext, 900);
          return;
        }
        replies.forEach((reply) => button(ui.choices, reply, () => {
          ui.choices.textContent = "";
          bubble(ui.log, "You", reply);
          part++;
          if (part < chat.length) setTimeout(play, 600);
          else button(ui.choices, "Close laptop", finish);
        }));
        ui.log.scrollTop = ui.log.scrollHeight;
      })();
    }

    function finish() {
      ui.close();
      Game.objective("Find the food menu in your parents' room");
      Game.complete("chat_done");
    }

    play();
  }

  Game.openChat = openChat;
  Game.use("Laptop", "Use laptop", () => {
    if (!Game.locked) openChat();
  });

  Game.objective("Check the laptop in your room");
})();
