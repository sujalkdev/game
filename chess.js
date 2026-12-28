// chess.js: friends need help with a mate-in-one. Uses the popup styles from phone.js.
(function () {
  // Move the board to a table in the club room if it is still in the living room.
  const board = Game.scene.getObjectByName("Chessboard");
  if (board && board.position.x < 10) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0x6b4a30 }));
    table.position.set(15.2, 0.35, 2);
    Game.scene.add(table);
    Game.addWall(table);
    board.position.set(15.2, 0.72, 2);
  }

  // White: capital letters. Black: small letters. White to move: rook e1 to e8 is mate.
  // Fixed chess puzzle position; the player must find the intended mate-in-one move.
  const start = { g1: "K", e1: "R", c3: "N", a2: "P", f2: "P", g2: "P", h2: "P",
                  g8: "k", a5: "n", a7: "p", b7: "p", f7: "p", g7: "p", h7: "p" };
  const symbols = { k: "♚", r: "♜", n: "♞", p: "♟" };

  const style = document.createElement("style");
  style.textContent = `
    .board { display: grid; grid-template-columns: repeat(8, 1fr); width: 100%; max-width: 55vh; margin: 0 auto; flex: none; }
    .panel .board button { margin: 0; padding: 0; aspect-ratio: 1; border-radius: 0; font-size: min(8vw, 34px, 6vh); line-height: 1; background: #b58863; }
    .panel .board button.light { background: #f0d9b5; }
    .panel .board button.white { color: #fff; text-shadow: 0 0 2px #000, 0 0 2px #000; }
    .panel .board button.black { color: #000; }
    .panel .board button.picked { background: #7bc96f; }
  `;
  document.head.appendChild(style);

  function make(parent, tag, className, text) {
    const node = document.createElement(tag);
    node.className = className || "";
    node.textContent = text || "";
    parent.appendChild(node);
    return node;
  }

  // Build the chess overlay, track the selected square and validate the player's move.
  function openPuzzle() {
    const wasLocked = Game.locked;
    Game.locked = true;
    const overlay = make(document.body, "div", "ovl");
    const panel = make(overlay, "div", "panel");
    panel.style.cssText = "overflow-y:auto;max-height:95%";
    make(panel, "div", "head", "♟ White to move: mate in one");
    const text = make(panel, "div", "msg", "Tap a white piece, then the square to move it to.");
    const grid = make(panel, "div", "board");
    const pieces = Object.assign({}, start);
    let picked = null, solved = false;

    function draw() {
      grid.textContent = "";
      for (let rank = 8; rank >= 1; rank--) {
        for (let file = 0; file < 8; file++) {
          const square = "abcdefgh"[file] + rank;
          const piece = pieces[square];
          const cell = make(grid, "button", (file + rank) % 2 === 0 ? "light" : "",
                            piece ? symbols[piece.toLowerCase()] + "\uFE0E" : "");
          if (piece) cell.classList.add(piece === piece.toUpperCase() ? "white" : "black");
          if (square === picked) cell.classList.add("picked");
          cell.addEventListener("click", () => tap(square));
        }
      }
    }

    function tap(square) {
      if (solved) return;
      const piece = pieces[square];
      if (piece && piece === piece.toUpperCase()) {
        picked = square;
      } else if (picked === "e1" && square === "e8") {
        delete pieces.e1;
        pieces.e8 = "R";
        picked = null;
        solved = true;
        text.textContent = "Checkmate! Rohan: \"No way, you saw it!\"";
        close.textContent = "Done";
      } else if (picked) {
        picked = null;
        text.textContent = "That isn't checkmate. Try again. Hint: look at the black king's back row.";
      }
      draw();
    }

    const close = make(panel, "button", "", "Leave");
    close.addEventListener("click", () => {
      overlay.remove();
      Game.locked = wasLocked;
      if (solved) {
        Game.objective("Go home and check the main door for your food");
        Game.complete("chess_solved");
      }
    });
    draw();
  }

  Game.use("Chessboard", "Help with puzzle", () => {
    if (Game.locked) return;
    if (!Game.done("food_ordered")) {
      Phone.show("Rohan", "We're still setting up the board. Come back after you've eaten... or at least ordered!");
    } else if (Game.done("chess_solved")) {
      Phone.show("Rohan", "You already cracked it. Go get your food!");
    } else {
      openPuzzle();
    }
  });

  Game.onComplete((id) => {
    if (id !== "food_ordered") return;
    // The short delay lets the food app message appear first.
    setTimeout(() => {
      Phone.show("Rohan", "We're stuck on a chess puzzle at the club. Come help!", () => {
        Game.objective("Take the lift to the club and help with the chess puzzle");
      });
    }, 0);
  });
})();
