import {
  JOURNEY,
  QUEST_LIGHT,
  SCREEN,
  SPLIT_TAKES,
  alongPath,
  brightnessOf,
  ease,
  lightOf,
  orbAt,
  roadAt,
  slidAt,
  splitsAt,
  travelled,
  type Light,
} from "@/lib/journey";
import { ORB_ATTRIBUTES, type OrbAttribute } from "@/lib/guildHall";
import type { JourneyStop } from "@/lib/types";

// Draws the day's journey on a canvas (R13.7, after round-13-art/code/journey.js): the lights on the path,
// the color they pour into the orb, the bursts, the line of the day, and the six parts that fly to their
// orbs. lib/journey.ts says when and where. The painting, the doors and the hall are pictures behind it.

/** The middle of each orb's glass in the hall. */
const ORBS: Record<OrbAttribute, readonly [x: number, y: number]> = {
  STR: [63.1, 581.7],
  END: [104, 542],
  DEX: [161.5, 520.4],
  KNO: [228.5, 520.4],
  FOC: [286, 542],
  CHA: [326.9, 581.7],
};
const WHITE: Light = [255, 252, 240];
const WARM: Light = [255, 244, 210];
const EMBER: Light = [214, 70, 52];

const rgba = ([r, g, b]: Light, alpha: number) => `rgba(${r},${g},${b},${Math.max(0, alpha)})`;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** The same scatter every time, so watching again shows the same journey. */
const scatter = (i: number) => {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** An activity with its place on the path and the moment the orb gets there. */
export type PathStop = { stop: JourneyStop; place: number; reached: number };

/** A dot of light, drawn once for each color and then only copied, which keeps hundreds of them smooth. */
const DOT = 64;
const dots = new Map<string, HTMLCanvasElement>();
function dotOf(color: Light): HTMLCanvasElement {
  const key = color.join();
  const had = dots.get(key);
  if (had) return had;
  const dot = document.createElement("canvas");
  dot.width = dot.height = DOT * 2;
  const g = dot.getContext("2d")!;
  const fill = g.createRadialGradient(DOT, DOT, 0, DOT, DOT, DOT);
  fill.addColorStop(0, rgba(color, 1));
  fill.addColorStop(0.35, rgba(color, 0.45));
  fill.addColorStop(1, rgba(color, 0));
  g.fillStyle = fill;
  g.fillRect(0, 0, DOT * 2, DOT * 2);
  dots.set(key, dot);
  return dot;
}

export class JourneyPainter {
  private readonly g: CanvasRenderingContext2D;
  /** What every part drawn now is faded by. */
  private fade = 1;
  private readonly points: { light: Light; bright: number; stops: PathStop[] }[];

  constructor(
    canvas: HTMLCanvasElement,
    private readonly stops: readonly PathStop[],
    /** How much lower the hall hangs than on a full screen. */
    private readonly drop: number,
  ) {
    const sharp = Math.min(2, window.devicePixelRatio || 1) * (canvas.clientWidth / SCREEN.width);
    canvas.width = Math.round(SCREEN.width * sharp);
    canvas.height = Math.round(SCREEN.height * sharp);
    this.g = canvas.getContext("2d")!;
    this.g.scale(sharp, sharp);
    // The colors in the orb, one for each attribute.
    const attributes = [...new Set(stops.map((s) => s.stop.attribute))];
    this.points = attributes.map((attribute) => ({
      light: lightOf(attribute),
      bright: 0,
      stops: stops.filter((s) => s.stop.attribute === attribute),
    }));
  }

  paint(now: number): void {
    const { g, drop } = this;
    g.clearRect(0, 0, SCREEN.width, SCREEN.height);
    for (const point of this.points) {
      point.bright = Math.min(6, point.stops.reduce((sum, s) => sum + brightnessOf(s.stop.gain) * ease((now - s.reached - 60) / 520), 0));
    }
    const day = 1 - clamp((now - JOURNEY.doors) / 300);
    if (day > 0) {
      this.fade = day;
      this.stops.forEach((stop, i) => this.pour(stop, i, now));
      this.fade = 1;
    }
    this.stops.forEach((stop) => this.burst(stop, now));
    if (day > 0) this.line(now, day);

    const orb = orbAt(now, drop);
    const split = (now - JOURNEY.splits + 350) / 950;
    if (split > 0 && split < 1) this.glow(orb.x, orb.y, 60 + 130 * split, [255, 240, 205], 0.8 * Math.sin(Math.PI * split));
    const gone = ease((now - JOURNEY.splits) / 260);
    if (gone < 1) this.orb(orb.x, orb.y, orb.size, now, clamp(now / 350) * (1 - gone));
    ORB_ATTRIBUTES.forEach((attribute, i) => this.part(attribute, (now - splitsAt(i)) / SPLIT_TAKES));
  }

  /** A soft light that adds to what's under it, or covers it. */
  private glow(x: number, y: number, radius: number, color: Light, alpha: number, blend: "lighter" | "source-over" = "lighter"): void {
    const { g } = this;
    const shown = clamp(alpha * this.fade);
    if (shown <= 0 || radius <= 0) return;
    g.globalCompositeOperation = blend;
    g.globalAlpha = shown;
    g.drawImage(dotOf(color), x - radius, y - radius, 2 * radius, 2 * radius);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  /** The light that waits on the path, and its color streaming into the orb. */
  private pour({ stop, place, reached }: PathStop, seed: number, now: number): void {
    const x = alongPath(place) - slidAt(travelled(now));
    const y = roadAt(alongPath(place));
    const quest = stop.questsCompleted > 0;
    const light = lightOf(stop.attribute);
    const bright = brightnessOf(stop.gain);
    const waits = 1 - ease((now - reached + 100) / 500);
    if (x > -60 && x < SCREEN.width + 60) {
      const beat = (0.8 + 0.2 * Math.sin(now / 260 + seed * 1.7)) * clamp((now + 200) / 500);
      this.glow(x, y, (quest ? 26 : 16 + 3 * bright) * (0.6 + 0.4 * waits), quest ? QUEST_LIGHT : light, (0.22 + 0.7 * waits) * beat);
      this.glow(x, y, 8, WHITE, 0.9 * waits * beat);
      const flash = (now - reached + 420) / 1300;
      if (flash > 0 && flash < 1) this.glow(x, y, 60, light, 0.75 * Math.sin(Math.PI * flash));
    }

    const drops = Math.round(quest ? 54 : 16 + bright * 16);
    const orb = orbAt(now, this.drop);
    for (let i = 0; i < drops; i++) {
      const age = (now - (reached - 420 + i * (560 / drops))) / (520 + 160 * scatter(i + seed * 97));
      if (age <= 0 || age >= 1) continue;
      // A finished quest pours gold beside its attribute's own color.
      const gold = quest && i % 2 === 1;
      for (let tail = 0; tail < 4; tail++) {
        const at = age - tail * 0.035;
        if (at <= 0) continue;
        const near = at * at * (1.6 - 0.6 * at);
        const from = x + (scatter(i * 7 + seed) - 0.5) * 30;
        const side = (scatter(i * 3 + seed) - 0.5) * 104 * Math.sin(Math.PI * at);
        const size = (gold ? 7 : 5 + bright * 0.6) * (1 - 0.17 * tail);
        this.glow(from + (orb.x - from) * near + side, y + (orb.y - y) * near, size, gold ? QUEST_LIGHT : light, 0.9 * (1 - tail * 0.22));
      }
    }
  }

  /** A finished quest, a level-up and an achievement each have their own, and play together. */
  private burst({ stop, reached }: PathStop, now: number): void {
    const orb = orbAt(now, this.drop);
    const share = (after: number, takes: number) => (now - reached - after) / takes;
    if (stop.level !== null) this.levelUp(orb.x, orb.y, share(40, 1500), now);
    if (stop.achievements.length > 0) this.achievement(orb.x, orb.y, share(160, 1400), now);
    if (stop.questsCompleted > 0) this.questDone(orb.x, orb.y, share(60, 950));
  }

  /** A beam from the path to the sky, with rings on the ground. */
  private levelUp(x: number, y: number, b: number, now: number): void {
    if (b <= 0 || b >= 1) return;
    const { g } = this;
    const left = 1 - b;
    const wide = 34 + 26 * ease(b * 3);
    const ground = y + 118;
    const shown = 0.85 * left * ease(b * 4);
    const beam = g.createLinearGradient(x - wide, 0, x + wide, 0);
    beam.addColorStop(0, "rgba(255,226,150,0)");
    beam.addColorStop(0.5, rgba([255, 248, 220], shown));
    beam.addColorStop(1, "rgba(255,226,150,0)");
    g.globalCompositeOperation = "lighter";
    g.fillStyle = beam;
    g.fillRect(x - wide, 0, 2 * wide, ground);
    this.glow(x, ground, wide * 1.7, WARM, 0.94 * shown);
    this.glow(x, y, 120 + 260 * ease(b), [255, 236, 180], 0.9 * left * left);
    g.globalCompositeOperation = "lighter";
    for (let ring = 0; ring < 3; ring++) {
      const p = clamp(b * 1.5 - ring * 0.16);
      if (p <= 0 || p >= 1) continue;
      g.strokeStyle = rgba([255, 240, 196], 0.9 * (1 - p));
      g.lineWidth = 3.5 - ring;
      g.beginPath();
      g.ellipse(x, ground, 26 + 190 * ease(p), 8 + 46 * ease(p), 0, 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 56; i++) {
      const s = scatter(i + 11);
      const rise = (b * 1.25 + s * 0.3) * 520 * (0.5 + 0.5 * scatter(i + 60));
      this.glow(x + (s - 0.5) * 130 + Math.sin(now / 160 + i) * 6, y + 130 - rise, 3 + 4 * scatter(i + 90), WARM, 0.9 * left);
    }
    g.globalCompositeOperation = "source-over";
  }

  /** Twelve turning rays of gold and ember red. */
  private achievement(x: number, y: number, b: number, now: number): void {
    if (b <= 0 || b >= 1) return;
    const { g } = this;
    const left = 1 - b;
    const reach = 60 + 170 * ease(b * 2.2);
    this.glow(x, y, 150, EMBER, 0.7 * left);
    g.globalCompositeOperation = "lighter";
    for (let ray = 0; ray < 12; ray++) {
      const angle = now / 2600 + (ray * Math.PI) / 6;
      const long = ray % 2 === 0;
      const half = long ? 0.085 : 0.045;
      const length = long ? reach : reach * 0.66;
      const fill = g.createRadialGradient(x, y, 20, x, y, length);
      fill.addColorStop(0, rgba([255, 222, 150], 0.8 * left));
      fill.addColorStop(1, "rgba(236,120,60,0)");
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(angle - half) * length, y + Math.sin(angle - half) * length);
      g.lineTo(x + Math.cos(angle + half) * length, y + Math.sin(angle + half) * length);
      g.closePath();
      g.fill();
    }
    for (let i = 0; i < 44; i++) {
      const angle = i * 2.399;
      const far = 40 + 170 * scatter(i + 3) * ease(b * 1.8);
      const falls = 170 * b * b * scatter(i + 8);
      this.glow(x + Math.cos(angle) * far, y + Math.sin(angle) * far + falls, 3 + 4 * left, i % 3 ? [255, 196, 96] : [232, 92, 70], 0.95 * left);
    }
    g.globalCompositeOperation = "source-over";
  }

  /** Two gold rings and sparks. */
  private questDone(x: number, y: number, b: number): void {
    if (b <= 0 || b >= 1) return;
    const { g } = this;
    const left = 1 - b;
    this.glow(x, y, 70 + 190 * b, QUEST_LIGHT, 0.85 * left * left);
    g.globalCompositeOperation = "lighter";
    for (let ring = 0; ring < 2; ring++) {
      g.strokeStyle = rgba([255, 232, 170], 0.85 * left * left);
      g.lineWidth = 3 - ring;
      g.beginPath();
      g.arc(x, y, 34 + (150 - 45 * ring) * ease(b), 0, 7);
      g.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const angle = i * 2.399;
      const far = 34 + (70 + 130 * scatter(i + 5)) * (1 - left * left);
      this.glow(x + Math.cos(angle) * far, y + Math.sin(angle) * far + 46 * b * b, 6 * left + 2, i % 3 ? QUEST_LIGHT : WHITE, 0.95 * left);
    }
    g.globalCompositeOperation = "source-over";
  }

  /** The line of the day at the bottom, with a dot for each activity passed and a diamond for a quest. */
  private line(now: number, shown: number): void {
    const { g } = this;
    const [from, to, y] = [34, 356, 808];
    const across = (place: number) => from + (to - from) * place;
    const stroke = (end: number, width: number, style: string) => {
      g.strokeStyle = style;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(from, y);
      g.lineTo(end, y);
      g.stroke();
    };
    g.save();
    g.globalAlpha = shown;
    g.lineCap = "round";
    stroke(to, 9, "rgba(8,6,5,0.62)");
    stroke(to, 2, "rgba(199,154,85,0.55)");
    stroke(across(travelled(now)), 3, "rgb(242,208,138)");
    g.restore();
    for (const { stop, place, reached } of this.stops) {
      const grown = ease((now - reached) / 260);
      if (grown <= 0) continue;
      const quest = stop.questsCompleted > 0;
      const light = quest ? QUEST_LIGHT : lightOf(stop.attribute);
      const size = (quest ? 8 : 5 + Math.min(3, brightnessOf(stop.gain))) * grown;
      const x = across(place);
      this.glow(x, y, size * 3, light, 0.7 * shown);
      g.globalAlpha = shown;
      g.fillStyle = rgba(light, 1);
      g.strokeStyle = "rgb(20,13,8)";
      g.lineWidth = 2;
      g.beginPath();
      if (quest) {
        const corner = size + 2;
        g.moveTo(x, y - corner);
        g.lineTo(x + corner, y);
        g.lineTo(x, y + corner);
        g.lineTo(x - corner, y);
        g.closePath();
      } else {
        g.arc(x, y, size, 0, 7);
      }
      g.fill();
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  /** The orb of dark glass, with the day's colors turning inside it and trailing behind. */
  private orb(x: number, y: number, size: number, now: number, shown: number): void {
    const { g } = this;
    const colors = this.points.filter((p) => p.bright > 0);
    const sum = colors.reduce((total, p) => total + p.bright, 0);
    const radius = (27 + Math.min(11, sum)) * size;
    const turn = (i: number) => (i * 2 * Math.PI) / colors.length;
    this.fade = shown;
    colors.forEach(({ light, bright }, i) => {
      const angle = now / 900 + turn(i);
      this.glow(x + Math.cos(angle) * radius * 0.5, y + Math.sin(angle) * radius * 0.5, radius * (1.9 + bright * 0.28), light, 0.26 + 0.1 * bright);
    });
    if (now < JOURNEY.doors + 400 && colors.length > 0) {
      for (let i = 1; i < 20; i++) {
        const left = 1 - i / 20;
        const sway = Math.sin((now - i * 45) / 480) * 7 - Math.sin(now / 480) * 7 + Math.sin(i * 1.9 + now / 210) * 7 * (1 - left);
        const bright = 0.62 * left * Math.min(1, sum / 5 + 0.4);
        this.glow(x - radius * 0.55 - i * 6.5, y + sway, (15 * left + 5) * size, colors[i % colors.length].light, bright);
      }
    }

    g.save();
    g.globalAlpha = shown;
    g.beginPath();
    g.arc(x, y, radius, 0, 7);
    const glass = g.createRadialGradient(x - radius * 0.3, y - radius * 0.35, radius * 0.1, x, y, radius);
    glass.addColorStop(0, "rgba(86,104,126,0.96)");
    glass.addColorStop(0.45, "rgba(34,44,60,0.97)");
    glass.addColorStop(1, "rgba(9,12,20,0.98)");
    g.fillStyle = glass;
    g.fill();
    g.clip();
    for (const inner of [false, true]) {
      colors.forEach(({ light, bright }, i) => {
        const angle = now / (inner ? -760 : 640) + turn(i) + (inner ? 0.9 : 0);
        const out = radius * (colors.length < 2 ? 0.12 : inner ? 0.34 : 0.56);
        const wide = radius * ((inner ? 0.42 : 0.82) + 0.09 * bright);
        this.glow(x + Math.cos(angle) * out, y + Math.sin(angle) * out, wide, light, inner ? 0.22 + 0.05 * bright : 0.72 + 0.12 * bright, inner ? "lighter" : "source-over");
      });
    }
    this.glow(x, y, radius * 0.5, [255, 246, 226], Math.min(0.5, sum * 0.045));
    g.globalAlpha = shown;
    const rim = g.createRadialGradient(x, y, radius * 0.72, x, y, radius);
    rim.addColorStop(0, "rgba(255,255,255,0)");
    rim.addColorStop(1, "rgba(232,240,255,0.42)");
    g.fillStyle = rim;
    g.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    g.fillStyle = "rgba(255,255,255,0.62)";
    g.beginPath();
    g.ellipse(x - radius * 0.36, y - radius * 0.46, radius * 0.24, radius * 0.12, -0.7, 0, 7);
    g.fill();
    g.restore();
    this.fade = 1;
  }

  /** One of the six parts on its way to its orb in the hall: big for an attribute the day trained. */
  private part(attribute: OrbAttribute, p: number): void {
    if (p <= 0 || p > 1.7) return;
    const [x, top] = ORBS[attribute];
    const y = top + this.drop;
    const from = 576 + this.drop;
    const light = lightOf(attribute);
    const trained = this.stops.some((s) => s.stop.attribute === attribute && (s.stop.gain?.added ?? 0) > 0);
    for (let tail = 0; tail < 9 && p < 1; tail++) {
      const at = p - tail * 0.028;
      if (at <= 0) break;
      const k = ease(at);
      const bend = Math.sin(Math.PI * k);
      this.glow(195 + (x - 195) * k + (x < 195 ? -34 : 34) * bend, from + (y - from) * k + 46 * bend, (trained ? 24 : 11) * (1 - tail * 0.08), light, (trained ? 0.9 : 0.35) * (1 - tail * 0.1));
    }
    if (p >= 0.9) {
      const b = (p - 0.9) / 0.8;
      this.glow(x, y, (trained ? 50 : 20) + 40 * b, light, (trained ? 0.95 : 0.25) * (1 - b));
    }
  }
}
