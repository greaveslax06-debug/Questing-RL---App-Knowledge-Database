// A guide from the design sketches, not finished code. DCLogic is the sketch tool's own component, much like a React class.
// Build it the app's way, as long as it looks and feels the same. The names, times and gains here are samples.
// Times are in milliseconds from the tap. FREEZE is only for still pictures.
class Component extends DCLogic {
state = { mode: 'full', key: '', on: false, ev: -1, door: 0, lit: 0, all: false, words: false, scene: 'day', done: false };
cv = null; pan = null; root = null; tm = 0; f = 0; t0 = 0; raf = 0; FREEZE = -1;
SPOTS = [[63.1, 581.7], [104.0, 542.0], [161.5, 520.4], [228.5, 520.4], [286.0, 542.0], [326.9, 581.7]];
COL = { Strength: [255, 74, 54], Endurance: [40, 214, 110], Dexterity: [255, 140, 40], Knowledge: [70, 140, 255], Focus: [158, 92, 255], Charisma: [255, 206, 84] };
ORDER = ['Strength', 'Endurance', 'Dexterity', 'Knowledge', 'Focus', 'Charisma'];
DAYS = { full: [
{ u: 0.12, time: '7:10 AM', name: 'Running, 30 minutes', a: 'Endurance', n: 2 },
{ u: 0.27, time: '9:30 AM', name: 'Reading to learn, 30 pages', a: 'Knowledge', n: 3 },
{ u: 0.42, time: '12:30 PM', name: 'Weight training, 45 minutes', a: 'Strength', n: 3, level: true, more: 'Level 13' },
{ u: 0.58, time: '3:05 PM', name: 'Meditation, 10 minutes', a: 'Focus', n: 1 },
{ u: 0.72, time: '5:40 PM', name: 'Run 3 times this week', quest: true, prize: true, more: 'Achievement: Two Roads' },
{ u: 0.90, time: '8:00 PM', name: 'Dinner with friends', a: 'Charisma', n: 2 }
], one: [{ u: 0.52, time: '1:15 PM', name: 'Guitar, 30 minutes', a: 'Dexterity', n: 2 }] };
get DAY() { return this.DAYS[this.state.mode]; }
BEFORE = [4, 5, 3, 5, 3, 3];
AFTER = { full: [5, 6, 3, 6, 4, 4], one: [4, 5, 4, 5, 3, 3] };
GO = 500; TRAVEL = 6300; DOOR = 6800; HALL = 8500; SPLIT = 8950; END = 11000;
clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
ease(x) { x = this.clamp(x); return x * x * (3 - 2 * x); }
rnd(i) { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }
rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, a) + ')'; }
u(t) { const x = this.clamp((t - this.GO) / this.TRAVEL); return x * 0.8 + 0.2 * this.ease(x); }
when(u) { let a = this.GO, b = this.GO + this.TRAVEL; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (this.u(m) < u) a = m; else b = m; } return a; }
worldX(u) { return 46 + u * 850; }
ROAD = [[0, 703], [90, 716], [140, 720], [230, 704], [300, 692], [400, 683], [480, 672], [560, 674], [640, 667], [720, 654], [860, 645], [960, 660], [1040, 680]];
road(x) { const p = this.ROAD; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const k = this.clamp((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * this.ease(k); } return 680; }
camX(u) { return Math.max(0, Math.min(650, this.worldX(u) - 195)); }
orbAt(t) {
const u = this.u(t), bob = Math.sin(t / 480) * 7;
const wx = this.worldX(u), fly = this.road(wx) - 128; if (t < this.DOOR) return [wx - this.camX(u), fly + bob, 0.82];
if (t < this.HALL) { const k = this.ease((t - this.DOOR) / 1500); return [wx - this.camX(1) + (195 - wx + this.camX(1)) * k, fly + bob * (1 - k) - 34 * Math.sin(Math.PI * k) + (590 - fly) * k, 0.82 - 0.17 * k]; }
const k = this.ease((t - this.HALL) / 450); return [195, 590 - 14 * k, 0.65 + 0.35 * k];
}
glow(g, x, y, r, c, a) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, this.rgba(c, a)); q.addColorStop(0.35, this.rgba(c, a * 0.45)); q.addColorStop(1, this.rgba(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
gains(t) { const o = {}; this.DAY.forEach((e) => { if (e.a) { const k = this.ease((t - this.when(e.u) - 60) / 520); if (k > 0) o[e.a] = (o[e.a] || 0) + e.n * k; } }); return o; }
orb(g, x, y, s, t, fade) {
const got = this.gains(t), keys = Object.keys(got), sum = keys.reduce((n, k) => n + got[k], 0), R = (27 + Math.min(11, sum)) * s;
g.save(); g.globalAlpha = fade; g.globalCompositeOperation = 'lighter';
keys.forEach((k, i) => { const an = t / 900 + i * 2 * Math.PI / keys.length; this.glow(g, x + Math.cos(an) * R * 0.5, y + Math.sin(an) * R * 0.5, R * (1.9 + got[k] * 0.28), this.COL[k], 0.26 + 0.10 * got[k]); });
if (t < this.DOOR + 400 && keys.length) for (let q = 1; q < 20; q++) { const k = keys[q % keys.length], f = 1 - q / 20; this.glow(g, x - R * 0.55 - q * 6.5, y + Math.sin((t - q * 45) / 480) * 7 - Math.sin(t / 480) * 7 + Math.sin(q * 1.9 + t / 210) * 7 * (1 - f), (15 * f + 5) * s, this.COL[k], 0.62 * f * Math.min(1, sum / 5 + 0.4)); }
g.globalCompositeOperation = 'source-over';
let q = g.createRadialGradient(x - R * 0.3, y - R * 0.35, R * 0.1, x, y, R); q.addColorStop(0, 'rgba(86,104,126,0.96)'); q.addColorStop(0.45, 'rgba(34,44,60,0.97)'); q.addColorStop(1, 'rgba(9,12,20,0.98)');
g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
g.save(); g.clip();
for (let j = 0; j < 2; j++) { g.globalCompositeOperation = j ? 'lighter' : 'source-over'; keys.forEach((k, i) => { const n = got[k], an = t / (j ? -760 : 640) + i * 2 * Math.PI / keys.length + j * 0.9, d = R * (keys.length < 2 ? 0.12 : j ? 0.34 : 0.56); this.glow(g, x + Math.cos(an) * d, y + Math.sin(an) * d, R * ((j ? 0.42 : 0.82) + 0.09 * n), this.COL[k], j ? 0.22 + 0.05 * n : Math.min(1, 0.72 + 0.12 * n)); }); }
if (sum > 0) this.glow(g, x, y, R * 0.5, [255, 246, 226], Math.min(0.5, sum * 0.045));
g.restore();
q = g.createRadialGradient(x, y, R * 0.72, x, y, R); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(232,240,255,0.42)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
g.fillStyle = 'rgba(255,255,255,0.62)'; g.beginPath(); g.ellipse(x - R * 0.36, y - R * 0.46, R * 0.24, R * 0.12, -0.7, 0, 7); g.fill();
g.restore(); return R;
}
streams(g, t) {
g.save(); g.globalCompositeOperation = 'lighter';
this.DAY.forEach((e, k) => {
const te = this.when(e.u), cam = this.camX(this.u(t)), sx = this.worldX(e.u) - cam, sy = this.road(this.worldX(e.u)), c = e.quest ? [255, 214, 120] : this.COL[e.a];
const wait = 1 - this.ease((t - te + 100) / 500), beat = 0.8 + 0.2 * Math.sin(t / 260 + k * 1.7), show = this.clamp((t + 200) / 500); g.save(); g.globalAlpha = show; this.glow(g, sx, sy, (e.quest ? 26 : 16 + 3 * e.n) * (0.6 + 0.4 * wait), c, (0.22 + 0.7 * wait) * beat); if (wait > 0.02) this.glow(g, sx, sy, 8, [255, 252, 240], 0.9 * wait); g.restore();
const ring = (t - te + 420) / 1300; if (ring > 0 && ring < 1) this.glow(g, sx, sy, 60, c, 0.75 * Math.sin(Math.PI * ring));
const n = e.quest ? 54 : 16 + e.n * 16;
for (let i = 0; i < n; i++) {
const born = te - 420 + i * (560 / n), life = 520 + 160 * this.rnd(i + k * 97), p = (t - born) / life; if (p <= 0 || p >= 1) continue;
for (let q = 0; q < 4; q++) {
const pp = p - q * 0.035; if (pp <= 0) continue; const o = this.orbAt(t), m = pp * pp * (1.6 - 0.6 * pp), side = (this.rnd(i * 3 + k) - 0.5) * 104 * Math.sin(Math.PI * pp), x0 = sx + (this.rnd(i * 7 + k) - 0.5) * 30;
this.glow(g, x0 + (o[0] - x0) * m + side, sy + (o[1] - sy) * m, (e.quest ? 7 : 5 + e.n * 0.6) * (1 - 0.17 * q), c, 0.9 * (1 - q * 0.22));
}
}
if (e.level) {
const b = (t - te - 40) / 1500; if (b > 0 && b < 1) {
const o = this.orbAt(t), f = 1 - b, w = 34 + 26 * this.ease(b * 3), up = this.ease(b * 4), q = g.createLinearGradient(o[0] - w, 0, o[0] + w, 0); q.addColorStop(0, 'rgba(255,226,150,0)'); q.addColorStop(0.5, 'rgba(255,248,220,' + 0.85 * f * up + ')'); q.addColorStop(1, 'rgba(255,226,150,0)'); g.fillStyle = q; g.fillRect(o[0] - w, 0, 2 * w, o[1] + 118); this.glow(g, o[0], o[1] + 118, w * 1.7, [255, 244, 210], 0.8 * f * up);
this.glow(g, o[0], o[1], 120 + 260 * this.ease(b), [255, 236, 180], 0.9 * f * f);
for (let r = 0; r < 3; r++) { const p = this.clamp(b * 1.5 - r * 0.16); if (p <= 0 || p >= 1) continue; g.strokeStyle = this.rgba([255, 240, 196], 0.9 * (1 - p)); g.lineWidth = 3.5 - r; g.beginPath(); g.ellipse(o[0], o[1] + 118, 26 + 190 * this.ease(p), 8 + 46 * this.ease(p), 0, 0, 7); g.stroke(); }
for (let i = 0; i < 56; i++) { const s = this.rnd(i + 11), y = o[1] + 130 - (b * 1.25 + s * 0.3) * 520 * (0.5 + 0.5 * this.rnd(i + 60)); this.glow(g, o[0] + (s - 0.5) * 130 + Math.sin(t / 160 + i) * 6, y, 3 + 4 * this.rnd(i + 90), [255, 244, 208], 0.9 * f); }
}
}
if (e.prize) {
const b = (t - te - 160) / 1400; if (b > 0 && b < 1) {
const o = this.orbAt(t), f = 1 - b, L = 60 + 170 * this.ease(b * 2.2), sp = t / 2600; this.glow(g, o[0], o[1], 150, [214, 70, 52], 0.7 * f);
for (let r = 0; r < 12; r++) { const an = sp + r * Math.PI / 6, w = r % 2 ? 0.045 : 0.085, l = r % 2 ? L * 0.66 : L; const q = g.createRadialGradient(o[0], o[1], 20, o[0], o[1], l); q.addColorStop(0, 'rgba(255,222,150,' + 0.8 * f + ')'); q.addColorStop(1, 'rgba(236,120,60,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(o[0], o[1]); g.lineTo(o[0] + Math.cos(an - w) * l, o[1] + Math.sin(an - w) * l); g.lineTo(o[0] + Math.cos(an + w) * l, o[1] + Math.sin(an + w) * l); g.closePath(); g.fill(); }
for (let i = 0; i < 44; i++) { const an = i * 2.399, d = 40 + 170 * this.rnd(i + 3) * this.ease(b * 1.8); this.glow(g, o[0] + Math.cos(an) * d, o[1] + Math.sin(an) * d + 170 * b * b * this.rnd(i + 8), 3 + 4 * f, i % 3 ? [255, 196, 96] : [232, 92, 70], 0.95 * f); }
}
}
if (e.quest) {
const b = (t - te - 60) / 950; if (b > 0 && b < 1) {
const o = this.orbAt(t), f = 1 - b; this.glow(g, o[0], o[1], 70 + 190 * b, c, 0.85 * f * f);
for (let r = 0; r < 2; r++) { g.strokeStyle = this.rgba([255, 232, 170], 0.85 * f * f); g.lineWidth = 3 - r; g.beginPath(); g.arc(o[0], o[1], 34 + (150 - 45 * r) * this.ease(b), 0, 7); g.stroke(); }
for (let i = 0; i < 40; i++) { const an = i * 2.399, d = 34 + (70 + 130 * this.rnd(i + 5)) * (1 - f * f); this.glow(g, o[0] + Math.cos(an) * d, o[1] + Math.sin(an) * d + 46 * b * b, 6 * f + 2, i % 3 ? c : [255, 250, 232], 0.95 * f); }
}
}
});
g.restore();
}
line(g, t, fade) {
const x0 = 34, x1 = 356, y = 808, u = this.u(t); g.save(); g.globalAlpha = fade; g.lineCap = 'round';
g.strokeStyle = 'rgba(8,6,5,0.62)'; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
g.strokeStyle = 'rgba(199,154,85,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
g.strokeStyle = '#f2d08a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (x1 - x0) * u, y); g.stroke();
this.DAY.forEach((e) => { const k = this.ease((t - this.when(e.u)) / 260); if (k <= 0) return; const x = x0 + (x1 - x0) * e.u, c = e.quest ? [255, 226, 150] : this.COL[e.a], r = (e.quest ? 8 : 5 + e.n) * k; g.globalCompositeOperation = 'lighter'; this.glow(g, x, y, r * 3, c, 0.7); g.globalCompositeOperation = 'source-over'; g.fillStyle = this.rgba(c, 1); g.strokeStyle = '#140d08'; g.lineWidth = 2; g.beginPath(); if (e.quest) { g.moveTo(x, y - r - 2); g.lineTo(x + r + 2, y); g.lineTo(x, y + r + 2); g.lineTo(x - r - 2, y); g.closePath(); } else g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); });
g.restore();
}
paint(t) {
if (this.pan) this.pan.style.transform = 'translateX(' + (-this.camX(this.u(t))).toFixed(2) + 'px)';
if (this.cv) {
const g = this.cv.getContext('2d'), d = this.cv.width / 390; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, 390, 844);
if (t < this.DOOR + 300) { this.streams(g, t); this.line(g, t, 1 - this.clamp((t - this.DOOR) / 300)); }
const o = this.orbAt(t), gone = this.ease((t - this.SPLIT) / 260);
if (t > this.SPLIT - 350 && t < this.SPLIT + 600) { const b = (t - this.SPLIT + 350) / 950; g.save(); g.globalCompositeOperation = 'lighter'; this.glow(g, o[0], o[1], 60 + 130 * b, [255, 240, 205], 0.8 * Math.sin(Math.PI * b)); g.restore(); }
if (gone < 1) this.orb(g, o[0], o[1], o[2], t, this.clamp(t / 350) * (1 - gone));
const got = this.gains(99999);
this.SPOTS.forEach((s, i) => {
const st = this.SPLIT + i * 90, p = (t - st) / 760, name = this.ORDER[i], c = this.COL[name], n = got[name] || 0; if (p <= 0 || p > 1.7) return;
g.save(); g.globalCompositeOperation = 'lighter';
for (let q = 0; q < 9; q++) { const pp = this.ease(p - q * 0.028); if (p - q * 0.028 <= 0 || p >= 1) continue; const x = 195 + (s[0] - 195) * pp + (s[0] < 195 ? -1 : 1) * 34 * Math.sin(Math.PI * pp), y = 576 + (s[1] - 576) * pp + 46 * Math.sin(Math.PI * pp); this.glow(g, x, y, (n ? 24 : 11) * (1 - q * 0.08), c, (n ? 0.9 : 0.35) * (1 - q * 0.1)); }
if (p >= 0.9) { const b = (p - 0.9) / 0.8; this.glow(g, s[0], s[1], (n ? 50 : 20) + 40 * b, c, (n ? 0.95 : 0.25) * (1 - b)); }
g.restore();
});
}
const fired = this.DAY.filter((e) => t >= this.when(e.u) - 330).length - 1;
const door = t < this.DOOR ? 0 : Math.min(9, Math.floor((t - this.DOOR - 260) / 115)), lit = this.SPOTS.filter((s, i) => t >= this.SPLIT + i * 90 + 720).length;
const next = { on: true, scene: t < this.DOOR ? 'day' : t < this.HALL ? 'door' : 'hall', ev: fired, door: Math.max(0, door), lit, all: t >= this.SPLIT + 1500, words: t >= this.SPLIT + 1250, done: t >= this.END };
const key = JSON.stringify(next); if (key !== this.state.key) this.setState({ ...next, key });
}
tick = () => { const t = performance.now() - this.t0; this.paint(Math.min(t, this.END)); if (t < this.END) this.raf = requestAnimationFrame(this.tick); };
start = () => {
if (this.state.on) return; cancelAnimationFrame(this.raf);
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { this.paint(this.END); return; }
this.t0 = performance.now(); this.tick();
};
skip = () => { cancelAnimationFrame(this.raf); this.paint(this.END); };
again = () => { cancelAnimationFrame(this.raf); if (this.FREEZE >= 0) return; this.setState({ key: '', on: false, ev: -1, door: 0, lit: 0, all: false, words: false, scene: 'day', done: false }); this.rest(); };
rest() { if (this.pan) this.pan.style.transform = 'translateX(0px)'; if (this.cv) { const g = this.cv.getContext('2d'), d = this.cv.width / 390; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, 390, 844); this.streams(g, 0); this.line(g, 0, 1); const o = this.orbAt(0); this.orb(g, o[0], o[1], o[2], 0, 1); } }
setCv = (el) => { this.cv = el; }; setRoot = (el) => { this.root = el; clearInterval(this.tm); if (el && this.FREEZE < 0 && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) this.tm = setInterval(() => { this.f = (this.f + 1) % 24; this.burn(); }, 72); if (el) this.burn(); }; burn() { if (this.root) this.root.querySelectorAll('[data-fire]').forEach((el) => { const i = (this.f + (+el.dataset.fire)) % 24; el.style.backgroundPosition = (i % 6) * 20 + '% ' + Math.floor(i / 6) * 100 / 3 + '%'; }); }
setPan = (el) => { this.pan = el; };
componentDidMount() { if (this.FREEZE >= 0) this.paint(this.FREEZE); else this.rest(); }
componentDidUpdate() { this.burn(); if (!this.state.on && this.FREEZE < 0) this.rest(); }
componentWillUnmount() { clearInterval(this.tm); cancelAnimationFrame(this.raf); }
renderVals() {
const s = this.state, e = this.DAY[s.ev], out = { setRoot: this.setRoot, a_guard: true, a_scout: false, a_scholar: false, plain: true, even: false, s3: true, s7: true, shut: this.again, setCv: this.setCv, setPan: this.setPan, start: this.start, skip: this.skip, again: this.again };
out.idle = !s.on; out.running = s.on && !s.done && this.FREEZE < 0; out.day = s.scene === 'day' || s.scene === 'door'; out.dayOp = s.scene === 'day' ? 1 : 0; out.doors = s.scene === 'door' || s.scene === 'hall'; out.doorOp = s.scene === 'door' ? 1 : 0; out.zoom = s.scene === 'hall' || s.door >= 6 ? 'scale(2.7)' : 'scale(1)'; out.hall = s.scene !== 'day';
for (let i = 0; i < 10; i++) out['g' + i] = i >= s.door ? 1 : 0;
for (let i = 0; i < 6; i++) { const bg = (v) => ((v - 1) * 100 / 6) + '% ' + (i * 20) + '%'; out['o' + i] = i < s.lit ? 1 : 0; out['ob' + i] = bg(this.BEFORE[i]); out['oa' + i] = bg(this.AFTER[s.mode][i]); } ['full', 'one'].forEach((m) => { out['m_' + m] = s.mode === m ? 'true' : 'false'; out['k_' + m] = () => { cancelAnimationFrame(this.raf); this.setState({ mode: m, key: '', on: false, ev: -1, door: 0, lit: 0, all: false, words: false, scene: 'day', done: false }); }; }); out.more = e && e.more ? e.more : ''; out.hasMore = !!(e && e.more);
out.all = s.all ? 1 : 0; out.words = s.words ? 1 : 0; out.click = s.words ? 'auto' : 'none';
out.card = !!e && s.scene === 'day'; out.time = e ? e.time : ''; out.name = e ? e.name : ''; out.gain = e ? (e.quest ? 'Quest complete' : e.a + ' +' + e.n) : '';
out.tint = !e ? '#fff' : { Strength: '#ff9384', Endurance: '#7fe0a8', Knowledge: '#9cc4ff', Focus: '#cdabff', Charisma: '#ffd97a' }[e.a] || '#ffe39a';
return out;
}
}
