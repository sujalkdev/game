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
    const overlay = add(document.body, "div", title.includes("💻") ? "ovl lapchat" : "ovl msgpop");
    const laptop = title.includes("💻");
    const panel = add(overlay, "div", laptop ? "panel laptop-screen" : "panel");
    add(panel, "div", laptop ? "head laptop-head" : "head", laptop ? "Friends group" : title);
    if (laptop) {
      const status = add(panel, "div", "chat-status", "●  3 friends · Class 10 group");
      status.setAttribute("aria-label", "Three friends in the group");
    }
    const log = add(panel, "div", laptop ? "log chat-log" : "log");
    const choices = add(panel, "div", laptop ? "chat-actions" : "panel-actions");
    choices.style.cssText = "display:flex;flex-direction:column";
    return {
      log,
      choices,
      close() {
        overlay.remove();
        Game.locked = wasLocked;
      }
    };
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
