// food.js: Mom asks for dinner -> read menu -> send prices -> get money -> order.
// Uses the popup styles from phone.js.
(function () {
  // Menu catalogue and prices used by the ordering conversation and checkout total.
  const items = [["Veg fried rice", 180], ["Paneer roll", 140], ["Margherita pizza", 250], ["Chicken biryani", 280]];

  // If the menu is still on the kitchen counter, move it onto the parents' bed.
  const menu = Game.scene.getObjectByName("Menu");
  if (menu && menu.position.x > 2) menu.position.set(0.5, 0.66, -3.2);

  // Reusable modal for menu, price summary and food-order confirmation screens.
  function panel(title, lines, buttons) {
    const wasLocked = Game.locked;
    Game.locked = true;
    const overlay = document.createElement("div");
    overlay.className = "ovl";
    const card = document.createElement("div");
    card.className = "panel";
    card.style.overflowY = "auto";
    overlay.appendChild(card);

    function add(tag, text, className) {
      const node = document.createElement(tag);
      node.textContent = text;
      node.className = className || "";
      card.appendChild(node);
      return node;
    }
    add("div", title, "head");
    lines.forEach((line) => add("div", line, "msg"));
    buttons.forEach(([label, fn]) => add("button", label).addEventListener("click", () => {
      overlay.remove();
      Game.locked = wasLocked;
      if (fn) fn();
    }));
    document.body.appendChild(overlay);
  }

  // Menu interaction: show dishes, collect the player's selection and send prices to Mom.
  function readMenu() {
    if (Game.locked) return;
    if (!Game.done("chat_done")) {
      Game.objective("Check the laptop first");
      return;
    }
    if (Game.done("food_ordered")) {
      Phone.show("Food app", "Your order is already on the way.");
      return;
    }
    const prices = items.map(([name, price]) => name + ": ₹" + price);
    if (Game.done("menu_found")) {
      orderScreen();
      return;
    }
    panel("📋 Menu", prices, [
      ["Send prices to Mom", () => {
        Game.complete("menu_found");
        Phone.show("Mom", "Got the prices. I've sent you ₹300. Order something nice.", orderScreen);
      }],
      ["Put menu down"]
    ]);
  }

  // Checkout flow: confirm the selected food and advance the delivery/payment story flags.
  function orderScreen() {
    panel("🛵 Order food (you have ₹300)", ["What do you want for dinner?"], items.map(([name, price]) => [
      name + " (₹" + price + ")",
      () => {
        Game.complete("food_ordered");
        Phone.show("Food app", name + " ordered! It will take a little while.", () => {
          Game.objective("Take the lift to the club while you wait");
        });
      }
    ]));
  }

  Game.use("Menu", "Read menu", readMenu);

  Game.onComplete((id) => {
    if (id !== "chat_done") return;
    Phone.show("Mom", "We'll be late tonight. Order food for yourself. The menu is in our room. Send me the prices.", () => {
      Game.objective("Find the menu in your parents' room");
    });
  });
})();
