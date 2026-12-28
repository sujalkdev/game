// ending.js: food arrives -> collect -> eat -> sleep -> fade out.
(function () {
  const parcel = Game.scene.getObjectByName("FoodParcel");

  function make(parent, tag, css, text) {
    const node = document.createElement(tag);
    node.style.cssText = css;
    node.textContent = text || "";
    parent.appendChild(node);
    return node;
  }

  // Short hint that does not replace the current objective.
  const hint = make(document.body, "div", "position:fixed;left:50%;top:65%;transform:translateX(-50%);z-index:6;" +
    "display:none;max-width:85%;padding:10px 16px;border-radius:10px;background:rgba(0,0,0,.75);color:#fff;text-align:center");
  let timer;
  // Show a contextual hint without replacing the main objective text.
  function say(text) {
    hint.textContent = text;
    hint.style.display = "block";
    clearTimeout(timer);
    timer = setTimeout(() => { hint.style.display = "none"; }, 2500);
  }

  // Full-screen chapter-ending fade, called after the dinner and sleep steps are complete.
  function fadeOut() {
    Game.locked = true;
    Game.objective("");
    const screen = make(document.body, "div", "position:fixed;inset:0;z-index:20;background:#000;color:#fff;display:flex;" +
      "flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;padding:20px;" +
      "opacity:0;transition:opacity 3s");
    make(screen, "div", "font-size:28px", "End of Scene 1");
    make(screen, "div", "font-size:17px", "Tomorrow, the Class 10 results…");
    make(screen, "button", "padding:12px 22px;font-size:16px;border:0;border-radius:10px;background:#3b82f6;color:#fff",
      "Play again").addEventListener("click", () => location.reload());
    screen.getBoundingClientRect(); // makes the browser start from invisible
    screen.style.opacity = 1;
  }

  Game.onComplete((id) => {
    if (id !== "chess_solved") return;
    if (parcel) parcel.visible = true;
    Phone.show("Food app", "Your order has arrived. It's outside your main door.", () => {
      Game.objective("Go home and collect the food outside the main door");
    });
  });

  Game.use("FoodParcel", "Pick up food", () => {
    if (Game.locked || !Game.done("chess_solved") || Game.done("food_collected")) return;
    parcel.visible = false;
    Game.complete("food_collected");
    Game.objective("Eat at the dining table");
  });

  Game.use("DiningTable", "Eat dinner", () => {
    if (Game.locked) return;
    if (Game.done("ate")) return say("You're full.");
    if (!Game.done("food_collected")) return say("There's no food here yet.");
    Game.complete("ate");
    Phone.show("Mom", "Did you eat? Good. Now sleep, big day tomorrow.", () => {
      Game.objective("Go to bed in your room");
    });
  });

  // Bed interaction is gated by the dinner step; sleeping completes the chapter ending.
  Game.use("Bed", "Sleep", () => {
    if (Game.locked) return;
    if (!Game.done("ate")) return say("Not yet. Have dinner first.");
    Game.complete("slept");
    fadeOut();
  });
})();
