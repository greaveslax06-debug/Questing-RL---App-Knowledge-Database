// A guide from the design sketches, not finished code. DCLogic is the sketch tool's own component, much like a React class.
// Build it the app's way, as long as it looks and feels the same. The names, times and gains here are samples.
// See pose(k): k runs from 0 to 1 over 3 seconds.
class Component extends DCLogic {
state = { night: false, streak: 23, av: 'guard', st: [6, 4, 2, 7, 5, 3], shelf: 7, hall: false, open: false, n: 0 };
root = null; tm = 0; raf = 0; f = 0; live = true; moving = false;
setRoot = (el) => { this.root = el; clearInterval(this.tm); if (!el) { cancelAnimationFrame(this.raf); return; } this.burn(); this.pose(this.state.open ? 1 : 0); if (this.live && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) this.tm = setInterval(() => { this.f = (this.f + 1) % 24; this.burn(); }, 72); };
q(k) { return this.root ? Array.from(this.root.querySelectorAll('[data-' + k + ']')) : []; }
burn() { this.q('fire').forEach((el) => { const i = (this.f + (+el.dataset.fire)) % 24; el.style.backgroundPosition = (i % 6) * 20 + '% ' + Math.floor(i / 6) * 100 / 3 + '%'; }); }
sm(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
pose(k) {
const s = (n, o) => this.q(n).forEach((el) => Object.assign(el.style, o)), d = Math.pow(this.sm(k / 0.62), 1.15) * 9, z = this.sm((k - 0.42) / 0.5);
this.q('door').forEach((el) => { const i = +el.dataset.door, o = Math.max(0, Math.min(1, i + 1 - d)); el.style.opacity = i < Math.floor(d) ? 0 : i === Math.floor(d) ? Math.min(1, o * 1.0) : i === Math.floor(d) + 1 || i === 9 && d >= 9 ? 1 : 0; });
s('gate', { transform: 'scale(' + (1 + 1.7 * z * z) + ')', opacity: 1 - this.sm((k - 0.78) / 0.2), display: k >= 1 ? 'none' : 'block' });
s('beyond', { transform: 'scale(' + (0.95 + 0.05 * this.sm((k - 0.2) / 0.8)) + ')' });
s('tap', { opacity: 1 - this.sm(k / 0.1) }); s('late', { opacity: this.sm((k - 0.86) / 0.14) });
}
go = () => { if (this.state.open) return; this.moving = true; this.setState({ open: true }); cancelAnimationFrame(this.raf); if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { this.moving = false; this.pose(1); return; } const t0 = performance.now(), T = 3000, f = (n) => { const k = Math.min(1, (n - t0) / T); this.pose(k); if (k < 1 && this.root) this.raf = requestAnimationFrame(f); else this.moving = false; }; this.raf = requestAnimationFrame(f); };
shut = () => { this.moving = false; cancelAnimationFrame(this.raf); this.setState({ open: false }); this.pose(0); };
componentDidUpdate() { this.burn(); if (!this.moving) this.pose(this.state.open ? 1 : 0); }
renderVals() {
const s = this.state, o = { again: () => {}, setRoot: this.setRoot, go: this.go, shut: this.shut }, B = [0, 1, 3, 7, 30, 100], lv = s.streak <= 0 ? 0 : s.streak < 3 ? 1 : s.streak < 7 ? 2 : s.streak < 30 ? 3 : s.streak < 100 ? 4 : 5;
o.dayOn = !s.night; o.nightOn = s.night; o.dayP = s.night ? 'false' : 'true'; o.nightP = s.night ? 'true' : 'false'; o.day = () => this.setState({ night: false }); o.dusk = () => this.setState({ night: true });
for (let i = 0; i < 6; i++) { o['f' + i] = lv === i; o['fp' + i] = lv === i ? 'true' : 'false'; o['fk' + i] = () => this.setState({ streak: [0, 2, 5, 23, 64, 128][i] }); }
o.closed = !s.open; o.lit = lv > 0; o.dead = lv === 0; o.days = s.streak + ' days'; const nx = B.find((b) => b > s.streak && b > 1); o.next = !nx ? 'Your flame burns at its brightest' : (nx - s.streak) + (nx - s.streak === 1 ? ' day' : ' days') + ' to a brighter flame';
['guard', 'scout', 'scholar'].forEach((a) => { o['a_' + a] = s.av === a; o['p_' + a] = s.av === a ? 'true' : 'false'; o['k_' + a] = () => this.setState({ av: a }); });
const even = Math.min(...s.st) >= 4; o.even = even; o.plain = !even; for (let i = 0; i < 6; i++) { const v = s.st[i] - 1; o['ob' + i] = (v * 100 / 6) + '% ' + (i * 20) + '%'; }
[[1, 1, 1, 1, 1, 1], [6, 4, 2, 7, 5, 3], [6, 5, 4, 7, 5, 4]].forEach((p, i) => { const on = JSON.stringify(p) === JSON.stringify(s.st); o['op' + i] = on ? 'true' : 'false'; o['ok' + i] = () => this.setState({ st: p }); });
[0, 3, 7].forEach((n) => { o['s' + n] = s.shelf >= n && n > 0; o['sp' + n] = s.shelf === n ? 'true' : 'false'; o['sk' + n] = () => this.setState({ shelf: n }); });
return o;
}
}
