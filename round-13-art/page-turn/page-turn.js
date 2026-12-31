// The page turn from the drawings, as a small class with no library. A guide, not finished code: the
// app can build it its own way, as long as it looks and feels like this.
//   box, shade, under: the elements in demo.html    picture(i): a picture of screen i
//   show(i): puts screen i on the page              audio: page-sound.mp3
// The page is 36 thin strips that bend around a moving fold. A forward turn lifts the old screen off
// the new one (900 ms, the page lands at 620 ms). A backward turn plays it in reverse.
class PageTurn {
state = { page: 0, turning: false, pt: true, ps: true };
raf = 0; N = 36; leaf = [];
MOVE = 900; LAND = 620;
constructor(o) { Object.assign(this, o); this.build(this.box); }
build(el) {
const w = 390 / this.N; let into = el; const put = (p, css) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;' + css; p.appendChild(d); return d; };
for (let i = 0; i < this.N; i++) {
const s = put(into, 'top:0;left:' + (i ? w : 0) + 'px;width:' + (w + 0.7) + 'px;height:844px;transform-origin:0 50%;transform-style:preserve-3d;'), x = -i * w;
const f = put(s, 'inset:0;backface-visibility:hidden;background:url(../page/vellum.jpg) ' + x + 'px -41px / 390px 844px;'), pic = put(f, 'left:0;right:0;top:0;height:762px;background-size:390px 844px;background-position:' + x + 'px 0;'), d = put(f, 'inset:0;'), g = put(f, 'inset:0;');
const b = put(s, 'inset:0;transform:rotateY(180deg);backface-visibility:hidden;background:linear-gradient(rgba(196,150,96,0.07),rgba(196,150,96,0.07)),url(../page/vellum.jpg) ' + (x * 0.8) + 'px -20px / 390px 900px;'), bo = put(b, 'left:0;right:0;top:0;height:762px;opacity:0.6;background:url(../page/border-phone.webp) ' + (-390 + (i + 1) * w) + 'px 0 / 390px 762px;'), bd = put(b, 'inset:0;'), bg = put(b, 'inset:0;');
if (i === this.N - 1) { put(f, 'top:0;bottom:0;right:0;width:2.5px;background:linear-gradient(90deg,#6d5224,#f1d79c);'); put(b, 'top:0;bottom:0;left:0;width:2.5px;background:linear-gradient(90deg,#f1d79c,#6d5224);'); }
into = s; this.leaf.push({ s, f, b, pic, d, g, bd, bg });
}
}
sm(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
pose(c) {
const W = 0.46, A = 172, w = 390 / this.N, th = (u) => A * this.sm((u - c + W) / (2 * W)), cl = (v) => Math.max(0, Math.min(1, v));
const dk = (t) => 0.66 * Math.pow(Math.sin(Math.min(t, 90) * Math.PI / 180), 1.5), gl = (t) => 0.17 * Math.exp(-Math.pow((t - 24) / 13, 2)), bk = (t) => 0.10 + 0.62 * Math.max(0, Math.sin(t * Math.PI / 180)), bl = (t) => 0.11 * Math.exp(-Math.pow((t - 146) / 16, 2));
const grad = (col, a, b) => 'linear-gradient(90deg,rgba(' + col + ',' + cl(a).toFixed(3) + '),rgba(' + col + ',' + cl(b).toFixed(3) + '))';
let last = 0, x = 0, z = 0, far = 0, high = 0, up0 = 0;
this.leaf.forEach((l, i) => {
const t = th((i + 0.5) / this.N), t0 = th(i / this.N), t1 = th((i + 1) / this.N), r = t * Math.PI / 180; l.s.style.transform = 'rotateY(' + (last - t).toFixed(3) + 'deg)'; last = t;
x += w * Math.cos(r); z += w * Math.sin(r); far = Math.max(far, x * 1500 / Math.max(500, 1500 - z)); high = Math.max(high, z);
const up1 = this.sm(z / 22), y0 = (762 + 82 * up0).toFixed(1), y1 = (762 + 82 * up1).toFixed(1); l.f.style.clipPath = 'polygon(0 0,100% 0,100% ' + y1 + 'px,0 ' + y0 + 'px)'; l.b.style.clipPath = 'polygon(0 0,100% 0,100% ' + y0 + 'px,0 ' + y1 + 'px)'; up0 = up1;
if (t < 92) { l.d.style.background = grad('0,0,0', dk(t0), dk(t1)); l.g.style.background = grad('255,220,156', gl(t0), gl(t1)); }
if (t > 80) { l.bd.style.background = grad('0,0,0', bk(t1), bk(t0)); l.bg.style.background = grad('255,223,166', bl(t1), bl(t0)); }
});
if (this.shade) { this.shade.style.transform = 'translateX(' + (far - 24).toFixed(1) + 'px)'; this.shade.style.opacity = (Math.min(1, high / 70) * cl(far / 110)).toFixed(3); }
}
bump(k) { if (this.under) this.under.style.transform = k ? 'translateY(' + (2.2 * k).toFixed(2) + 'px) scale(' + (1 - 0.006 * k).toFixed(4) + ')' : 'none'; }
play() { if (this.audio) { this.audio.currentTime = 0; this.audio.play().catch(() => {}); } }
at(p) { p = Math.max(0, Math.min(1, p)); return 1.46 - 1.76 * (0.5 * p + 0.5 * this.sm(p)); }
turn(to) {
const from = this.state.page; if (to === from || this.state.turning) return;
const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!this.state.pt || calm || !this.box) { this.state.page = to; this.show(to); return; }
const fwd = to > from, pic = this.picture(fwd ? from : to); this.leaf.forEach((l) => { l.pic.style.backgroundImage = 'url(' + pic + ')'; });
this.pose(fwd ? 1.46 : -0.30); this.box.style.visibility = 'visible'; this.LAND = fwd ? 620 : 750; this.state.page = to; this.state.turning = true; this.show(fwd ? to : from); if (this.state.ps) this.play();
let felt = false; const t0 = performance.now(), move = this.MOVE, step = () => {
const t = performance.now() - t0, p = Math.min(1, t / move), after = (t - this.LAND) / 280; 
if (p < 1) this.pose(this.at(fwd ? p : 1 - p)); else if (!fwd) this.pose(1.46);
if (after > 0) { if (!felt) { felt = true; try { if (navigator.vibrate) navigator.vibrate(14); } catch (err) {} } this.bump(after < 1 ? Math.exp(-3.2 * after) * Math.sin(after * 8) : 0); }
if (after < 1.1 || p < 1) { this.raf = requestAnimationFrame(step); return; }
this.bump(0); this.state.turning = false; this.show(to); requestAnimationFrame(() => requestAnimationFrame(() => { if (this.box) this.box.style.visibility = 'hidden'; if (this.shade) this.shade.style.opacity = 0; }));
}; this.raf = requestAnimationFrame(step);
}
}
