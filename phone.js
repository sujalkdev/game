// phone.js: phone message popup and the laptop chat with friends.
(function () {
  // Styles for phone notifications, laptop shell, desktop, taskbar, chat and app windows.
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

  // DOM factory used by all message and laptop UI elements.
  function add(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    parent.appendChild(node);
    return node;
  }

  // Opens the laptop desktop shell (or a simple message panel) and returns story/UI controls.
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
    // Window-level controls: fullscreen and a dedicated close-laptop action stay in the top-right.
    const topControls = add(topbar, "div", "desktop-top-controls");
    const fullDesktop = add(topControls,"button","desktop-fullscreen","⛶");
    fullDesktop.type = "button";
    fullDesktop.title = "Toggle fullscreen desktop";
    fullDesktop.setAttribute("aria-label","Toggle fullscreen desktop");
    const closeLaptop = add(topControls, "button", "desktop-close-laptop", "×");
    closeLaptop.type = "button";
    closeLaptop.title = "Close laptop";
    closeLaptop.setAttribute("aria-label", "Close laptop");
    // Keep the laptop locked open while the chapter's opening conversation is in progress.
    let canCloseLaptop = Game.done("chat_done");
    closeLaptop.disabled = !canCloseLaptop;
    closeLaptop.setAttribute("aria-disabled", String(!canCloseLaptop));
    closeLaptop.addEventListener("click", () => {
      if (!canCloseLaptop) return;
      overlay.remove();
      Game.locked = wasLocked;
      if (document.fullscreenElement === shell && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    });
    fullDesktop.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === shell) await document.exitFullscreen();
        else if (shell.requestFullscreen) await shell.requestFullscreen();
        else shell.classList.toggle("desktop-fullscreen-fallback");
      } catch (_) { shell.classList.toggle("desktop-fullscreen-fallback"); }
    });
    const area = add(shell, "div", "desktop-area");
    const shortcuts = add(area, "div", "desktop-shortcuts");
    const taskbar = add(shell, "div", "desktop-taskbar");
    const startButton = add(taskbar, "button", "taskbar-start", "⊞");
    add(taskbar, "div", "taskbar-divider");
    const taskApps = add(taskbar, "div", "taskbar-apps");
    add(taskbar, "div", "taskbar-clock", "ENG  ·  10:42 PM");
    // Inline SVG icon set keeps desktop shortcuts and taskbar icons crisp at every screen size.
  const icons = {
      Messages:'<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-5 4v-4.7A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 8h8M8 11.5h5" stroke="currentColor" stroke-width="1.5"/></svg>',
      Browser:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 9h17M9 3.5c-2.5 3-2.5 14 0 17M15 3.5c2.5 3 2.5 14 0 17" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
      Files:'<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
      Notes:'<svg viewBox="0 0 24 24"><path d="M6 3.5h9l4 4V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM14.5 3.8V8H19M8 12h8M8 15.5h8" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
      Calendar:'<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7.5 3v4M16.5 3v4M4 9h16M8 13h2m4 0h2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>'
    };
    // Content for the lightweight local desktop apps; these are in-game mock apps, not external services.
  const appData = {
      Messages:{icon:"▣",title:"Messages"},
      Browser:{icon:"◎",title:"Browser",html:'<div class="browser-toolbar">‹　 ›　 ↻　<div>https://school-portal.local/results</div></div><div class="browser-page"><small>SCHOOL PORTAL</small><h2>Welcome back</h2><p>Your school updates and notices will appear here.</p><div class="browser-card"><b>Class 10 result notice</b><p>Results will be available tomorrow.</p></div></div>'},
      Files:{icon:"▰",title:"File Explorer",html:'<div class="file-toolbar">⌂　 This PC　›　Documents</div><div class="file-grid"><div>📁　School</div><div>📁　Photos</div><div>📁　Minecraft</div><div>📄　homework.txt</div></div>'},
      Notes:{icon:"✎",title:"Notepad",html:'<div class="notes-page"><h2>Things to remember</h2><p>• Check the school results tomorrow</p><p>• Finish the maths homework</p><p>• Message the group after dinner</p></div>'},
      Calendar:{icon:"▦",title:"Calendar",html:'<div class="calendar-page"><small>DECEMBER</small><h2>28</h2><b>Sunday</b><p>Tomorrow — Class 10 results</p></div>'}
    };
    const openApps=new Map();
    let chatLog=null,chatChoices=null,onMessagesOpen=null,messagesCloseButton=null;
    const enableConversationClose = () => {
      canCloseLaptop = true;
      closeLaptop.disabled = false;
      closeLaptop.setAttribute("aria-disabled", "false");
      if (messagesCloseButton) {
        messagesCloseButton.disabled = false;
        messagesCloseButton.setAttribute("aria-disabled", "false");
      }
    };
    let topZ=30;
    function focus(node){node.style.display="flex";node.style.zIndex=String(++topZ);}
    // Create or focus the Friends group window, including tabs and window controls.
  function openMessages(){
      if(openApps.has("Messages")){const v=openApps.get("Messages");focus(v.node);chatLog=v.log;chatChoices=v.choices;return;}
      const w=add(area,"section","desktop-window chat-window");
      const bar=add(w,"div","window-titlebar");
      add(bar,"span","window-app-icon","▣");add(bar,"strong","window-caption","Messages");
      const controls=add(bar,"div","window-controls");
      const min=add(controls,"button","window-control","—"),max=add(controls,"button","window-control","□"),close=add(controls,"button","window-control close-window","×");
      // The Friends chat cannot be dismissed until the opening conversation is complete.
      messagesCloseButton = close;
      close.disabled = !Game.done("chat_done");
      close.setAttribute("aria-disabled", String(close.disabled));
      const tabs=add(w,"div","window-tabs");add(tabs,"span","window-tab active","Friends group");
      add(w,"div","chat-status","●  3 friends · Class 10 group");
      const log=add(w,"div","log chat-log"),choices=add(w,"div","chat-actions");
      min.onclick=()=>w.style.display="none";max.onclick=()=>w.classList.toggle("maximized");
      close.onclick=()=>{if(!Game.done("chat_done"))return;w.remove();openApps.delete("Messages");chatLog=chatChoices=null;};
      openApps.set("Messages",{node:w,log,choices});chatLog=log;chatChoices=choices;focus(w);
      if(onMessagesOpen){const start=onMessagesOpen;onMessagesOpen=null;start();}
    }
    // Open/focus a utility app window and wire its minimise, maximise and close controls.
  function openApp(name){
      if(name==="Messages"){openMessages();return;}
      if(openApps.has(name)){focus(openApps.get(name).node);return;}
      const data=appData[name],w=add(area,"section","desktop-window utility-window"),bar=add(w,"div","window-titlebar");
      add(bar,"span","window-app-icon",data.icon);add(bar,"strong","window-caption",data.title);
      const controls=add(bar,"div","window-controls");
      const minimize=add(controls,"button","window-control","—");
      const maximize=add(controls,"button","window-control","□");
      const close=add(controls,"button","window-control close-window","×");
      const body=add(w,"div","utility-content");body.innerHTML=data.html;
      minimize.onclick=()=>{w.style.display="none";};
      maximize.onclick=()=>w.classList.toggle("maximized");
      close.onclick=()=>{w.remove();openApps.delete(name);};openApps.set(name,{node:w});focus(w);
    }
    Object.keys(appData).forEach(name=>{
      const shortcut=add(shortcuts,"button","desktop-shortcut","");
      shortcut.innerHTML=icons[name]+'<span>'+name+'</span>';shortcut.onclick=()=>openApp(name);
      const task=add(taskApps,"button","taskbar-app","");
      task.innerHTML=icons[name];task.title=name;task.setAttribute("aria-label",name);task.onclick=()=>openApp(name);
    });
    const ui={get log(){return chatLog;},get choices(){return chatChoices;},openMessages,set onMessagesOpen(fn){onMessagesOpen=fn;},enableClose:enableConversationClose,close(){if(!canCloseLaptop)return;overlay.remove();Game.locked=wasLocked;}};
    startButton.onclick=()=>shortcuts.classList.toggle("show");
    return ui;
  }

  // Render one chat bubble, styling the player's replies differently from friends' messages.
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

  // Phone notifications are queued so incoming messages appear one at a time.
  // ---------- Phone popup ----------
  // Messages wait in a queue so two never overlap.
  const queue = [];
  let busy = false;

  function next() {
    if (busy || !queue.length) return;
    busy = true;
    // A message would be invisible behind a fullscreen laptop.
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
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
  // Chapter-opening group conversation: each segment contains friend messages and reply choices.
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

  // Start or resume the Friends conversation; finishing it advances the objective and story flag.
  function openChat() {
    const ui = openPanel("💻 Friends group");

    // The opening conversation is a one-time story event. Reopening the laptop later
    // should show the desktop, not automatically reopen Messages or replay the chat.
    if (Game.done("chat_done")) return;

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
          else finish();
        }));
        ui.log.scrollTop = ui.log.scrollHeight;
      })();
    }

    function finish() {
      Game.complete("chat_done");
      ui.enableClose();
      Game.objective("Find the food menu in your parents' room");
    }

    ui.onMessagesOpen = play;
    // The opening story beat should launch directly into the Friends conversation.
    ui.openMessages();
  }

  Game.openLaptop = openChat;
  Game.openChat = openChat;
  Game.use("Laptop", "Use laptop", () => {
    if (!Game.locked) openChat();
  });

  Game.objective("Check the laptop in your room");
})();
