// sound.js: every sound is made in code with WebAudio. No downloads.
(function () {
  let ac, out, noiseBuf, rideGain, muted = false;

  function start() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain();
    out.gain.value = muted ? 0 : 0.6;
    out.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loop(220, 0.09);                 // distant traffic
    loop(520, 0.025);                // ceiling fan air
    rideGain = loop(130, 0);         // lift motor
  }
  function source(freq, type, gain) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    f.type = type;
    f.frequency.value = freq;
    g.gain.value = gain;
    s.connect(f).connect(g).connect(out);
    return { s, g };
  }
  function loop(freq, gain) {
    const n = source(freq, "lowpass", gain);
    n.s.loop = true;
    n.s.start();
    return n.g;
  }
  function burst(freq, gain, len, type) {
    if (!ac) return;
    const n = source(freq, type || "lowpass", gain), t = ac.currentTime;
    n.g.gain.setValueAtTime(gain, t);
    n.g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.s.start(t, Math.random());
    n.s.stop(t + len);
  }
  function tone(freq, gain, len, delay, to) {
    if (!ac) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (delay || 0);
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.linearRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + len);
  }

  ["pointerdown", "keydown"].forEach((e) => addEventListener(e, start, true));
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("button")) tone(900, 0.08, 0.05); }, true);

  addEventListener("load", () => {
    const show = Phone.show;
    Phone.show = (...args) => { tone(880, 0.25, 0.18); tone(1320, 0.2, 0.3, 0.13); show(...args); };

    const doors = [];
    Game.scene.traverse((o) => { if (/Door$/.test(o.name)) doors.push({ o, was: o.rotation.y, moving: false }); });

    const p = Game.camera.position;
    let lx = p.x, lz = p.z, walked = 0, riding = false;
    (function tick() {
      doors.forEach((d) => {
        const moved = Math.abs(d.o.rotation.y - d.was) > 0.0005;
        if (moved && !d.moving) { tone(190, 0.07, 0.55, 0, 130); burst(900, 0.12, 0.06); }
        if (!moved && d.moving) burst(260, 0.5, 0.12);
        d.moving = moved;
        d.was = d.o.rotation.y;
      });

      const step = Math.hypot(p.x - lx, p.z - lz);
      lx = p.x;
      lz = p.z;
      if (step < 0.5 && !Game.seat) walked += step;      // ignore teleports
      if (walked > (Game.crouch ? 0.55 : 0.75)) {
        walked = 0;
        burst(350 + Math.random() * 250, Game.crouch ? 0.12 : 0.3, 0.09);
      }

      if (!!Game.riding !== riding) {
        riding = !!Game.riding;
        if (rideGain) rideGain.gain.setTargetAtTime(riding ? 0.35 : 0, ac.currentTime, 0.4);
        if (!riding) { tone(1046, 0.2, 0.6); tone(784, 0.2, 0.8, 0.25); }
      }
      requestAnimationFrame(tick);
    })();

    const b = document.createElement("button");
    b.className = "hud";
    b.textContent = "🔊";
    b.style.right = "130px";
    b.onclick = () => {
      muted = !muted;
      b.textContent = muted ? "🔇" : "🔊";
      if (out) out.gain.value = muted ? 0 : 0.6;
      b.blur();
    };
    document.body.appendChild(b);
    document.getElementById("objective").style.setProperty("right", "190px", "important");
  });
})();
