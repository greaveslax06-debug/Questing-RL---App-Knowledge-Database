// The burning edge of a filling bar (B-105, R13.6b). A guide from the approved sample, in plain JavaScript:
// build it the app's way, as long as it looks and feels the same. demo.html plays it.
//
// burn(canvas, { width, height, from, to, delay, onShare })
//   canvas   sits over the bar: 40 px wider on each side and 50 px taller above and below, no pointer events
//   width    the bar's inside width in CSS pixels, and `height` its inside height
//   from     where the bar was, and `to` where it is now, as shares of the bar from 0 to 1
//   delay    milliseconds before it starts
//   onShare  called each frame with how much of the gain is filled, 0 to 1. Draw the cream part and count the number with it
// Returns a function that stops it. Don't call it with reduced motion: show the final state instead.

export const FILL = 1000;
const SIDE = 40, ABOVE = 50;

/** A slow catch, a quick run and a soft landing. */
const curve = (p) => 0.35 * p + 0.65 * p * p * (3 - 2 * p);

export function burn(canvas, { width, height, from, to, delay = 0, onShare }) {
  const g = canvas.getContext("2d");
  const density = Math.min(2, window.devicePixelRatio || 1);
  const W = width + 2 * SIDE, H = height + 2 * ABOVE;
  canvas.width = W * density;
  canvas.height = H * density;
  g.setTransform(density, 0, 0, density, 0, 0);

  const start = SIDE + width * from, length = width * (to - from);
  const size = height < 14 ? 0.75 : 1; // smaller sparks on a thin bar
  const begins = performance.now() + delay;
  const sparks = [];
  let last = begins, landed = false, owed = 0, frame = 0;

  const spark = (x, burst) => {
    // Along the way they fly back and up. In the burst they fly everywhere.
    const angle = burst ? Math.random() * Math.PI * 2 : Math.PI * (1.02 + Math.random() * 0.62);
    const speed = (burst ? 50 + Math.random() * 150 : 40 + Math.random() * 130) * size;
    sparks.push({
      x, y: ABOVE + Math.random() * height,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - (burst ? 40 : 10),
      life: 0, max: 0.25 + Math.random() * (burst ? 0.6 : 0.45), width: (0.9 + Math.random() * 1.65) * size,
    });
  };

  const draw = (now) => {
    if (now < begins) { frame = requestAnimationFrame(draw); return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const p = Math.min(1, (now - begins) / FILL), share = curve(p), x = start + length * share;
    onShare(share);
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter";

    const after = Math.max(0, (now - begins - FILL) / 1000);
    const heat = p < 1 ? Math.min(1, p * 8) : Math.max(0, 1 - after / 0.55);
    if (p < 1) {
      for (owed += dt * (55 + 75 * p); owed > 1; owed--) spark(x);
    } else if (!landed) {
      landed = true;
      for (let i = 0; i < 22; i++) spark(x, true);
    }

    if (heat > 0) {
      const flicker = 0.82 + 0.18 * Math.random();
      // The hot trail behind the edge, never longer than the gain.
      const tail = Math.min(x - start, 18 + 52 * p);
      const trail = g.createLinearGradient(x - tail, 0, x, 0);
      trail.addColorStop(0, "rgba(255,90,20,0)");
      trail.addColorStop(0.55, `rgba(255,120,30,${0.35 * heat})`);
      trail.addColorStop(1, `rgba(255,214,140,${0.85 * heat})`);
      g.fillStyle = trail;
      g.fillRect(x - tail, ABOVE, tail, height);
      // The glow around it, which swells as it lands.
      const middle = ABOVE + height / 2, radius = (height * 0.9 + 14) * (p < 1 ? flicker : 1 + after * 1.6);
      const glow = g.createRadialGradient(x, middle, 0, x, middle, radius);
      glow.addColorStop(0, `rgba(255,236,190,${0.8 * heat})`);
      glow.addColorStop(0.3, `rgba(255,160,60,${0.42 * heat})`);
      glow.addColorStop(1, "rgba(255,90,20,0)");
      g.fillStyle = glow;
      g.fillRect(x - radius, middle - radius, 2 * radius, 2 * radius);
      // The white-hot, ragged edge itself.
      g.fillStyle = `rgba(255,252,240,${heat * flicker})`;
      g.beginPath();
      g.moveTo(x - 2.5, ABOVE);
      for (let i = 0; i <= 5; i++) g.lineTo(x + (p < 1 ? Math.random() * 3.5 * size : 0.5), ABOVE + (height * i) / 5);
      g.lineTo(x - 2.5, ABOVE + height);
      g.fill();
    }

    for (let i = sparks.length; i--; ) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.max) { sparks.splice(i, 1); continue; }
      const age = s.life / s.max, ox = s.x, oy = s.y;
      s.vy += 260 * dt;
      s.vx *= 1 - 1.6 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      g.strokeStyle = `rgba(255,${Math.round(235 - 130 * age)},${Math.round(180 - 150 * age)},${1 - age * age})`;
      g.lineWidth = s.width;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(ox - s.vx * 0.012, oy - s.vy * 0.012);
      g.lineTo(s.x, s.y);
      g.stroke();
    }
    if (p < 1 || heat > 0 || sparks.length) frame = requestAnimationFrame(draw);
    else g.clearRect(0, 0, W, H);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
