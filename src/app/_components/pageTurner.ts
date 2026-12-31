import { HURRY, PAGE_TURN, dipAt, foldAt, poseAt, stripEdges, type Way } from "@/lib/pageTurn";

// Draws the turning page (R13.4). The page that turns is a copy of the screen's visible part, cut into
// strips, and lib/pageTurn.ts says what shape it has at each moment. The real screens stay where they are:
// the new one opens underneath during the turn, so it's ready when the page lands.

/** What a turn goes between. The new screen opens as the page starts to turn. */
export type Turn = { way: Way; open: () => void };

type Hooks = {
  /** A page starts to turn. */
  onStart: () => void;
  /** It lands on the other side. */
  onLand: () => void;
};

/** Each strip goes on a little under the next one, so nothing shows through between them. In pixels. */
const OVERLAP = 1.5;

/** How long to keep a blank page over a new screen that hasn't come, in milliseconds. */
const WAIT_FOR_SCREEN = 4000;

const make = (parent: Element, className: string) => {
  const made = document.createElement("div");
  made.className = className;
  parent.appendChild(made);
  return made;
};
const px = (n: number) => `${n.toFixed(2)}px`;

/** The screen that's open. Next.js keeps the ones left behind on the page, hidden. */
const openScreen = () => [...document.querySelectorAll("main")].find((main) => main.getClientRects().length > 0) ?? null;

type Strip = { strip: HTMLElement; place: string; front: HTMLElement; words: HTMLElement; back: HTMLElement };

export class PageTurner {
  private running: { stop: () => void } | null = null;
  private waiting: (() => void) | null = null;

  /** `room` is an empty element over the whole screen, and `bar` the bottom bar. */
  constructor(
    private readonly room: HTMLElement,
    private readonly bar: HTMLElement,
    private readonly hooks: Hooks,
  ) {}

  get turning(): boolean {
    return this.running !== null;
  }

  /** What to do once the page has turned, or null for nothing. It hurries the turn along. */
  after(next: (() => void) | null): void {
    this.waiting = next;
  }

  /** Ends a turn where it is. The new screen is there already. */
  cancel(): void {
    this.waiting = null;
    this.running?.stop();
  }

  turn({ way, open }: Turn): void {
    this.cancel();
    const { room } = this;
    const old = openScreen();
    room.replaceChildren();
    room.style.display = "block";
    const width = room.clientWidth;
    const height = room.clientHeight;
    const pageEnds = this.bar.getBoundingClientRect().top;
    const border = old?.querySelector(".page-border") ?? null;

    /** A page's vellum with its border, as big as the screen. The words go in what it returns. */
    const layPage = (parent: Element, left: number, ends = pageEnds) => {
      const page = make(parent, "turn-page");
      Object.assign(page.style, { left: px(left), width: px(width), height: px(height) });
      const words = make(page, "turn-words");
      words.style.height = px(ends);
      if (border) words.appendChild(border.cloneNode(true));
      return words;
    };

    // Under the page: the old screen when a page comes back over it, or a blank one until the new screen has come.
    const under = make(room, "turn-under");
    under.inert = true;
    under.style.height = px(pageEnds);
    const underWords = layPage(under, 0);
    const picture = old && takePicture(old, room, pageEnds);
    if (way === "back" && picture) underWords.replaceChildren(picture(0, width));

    const shadow = make(room, "turn-shadow");
    const stage = make(room, "turn-stage");
    stage.inert = true;
    const edges = stripEdges(width);
    const strips = this.build(stage, edges, layPage, height);
    const fill = (shown: (from: number, to: number) => Node) =>
      strips.forEach(({ words }, i) => words.replaceChildren(shown(edges[i], edges[i + 1] + OVERLAP)));
    if (way === "forward" && picture) fill(picture);

    // Keeps a tap from reaching a screen that can't be seen yet. The bottom bar stays free.
    const guard = make(room, "turn-guard");
    guard.style.height = px(pageEnds);

    // Only what changed is drawn again, so a slow phone keeps up: most strips lie flat or are turned already.
    const drawn = new Map<HTMLElement, string>();
    const draw = (side: HTMLElement, style: string) => {
      if (drawn.get(side) === style) return;
      drawn.set(side, style);
      side.style.cssText = style;
    };
    const lit = (reaches: readonly number[], { dark, light }: { dark: readonly number[]; light: readonly number[] }) => {
      const [left, right] = reaches.map((reach) => px(pageEnds + (height - pageEnds) * reach));
      const [darkLeft, darkRight, lightLeft, lightRight] = [...dark, ...light].map((n) => n.toFixed(3));
      return `clip-path: polygon(0 0, 100% 0, 100% ${right}, 0 ${left}); --dark-left: ${darkLeft}; --dark-right: ${darkRight}; --light-left: ${lightLeft}; --light-right: ${lightRight}`;
    };
    const pose = (share: number) => {
      const { strips: poses, shadow: thrown } = poseAt(foldAt(share, way), edges);
      poses.forEach(({ folds, reaches, front, back }, i) => {
        const strip = strips[i];
        draw(strip.strip, `${strip.place}; transform: rotateY(${(-folds).toFixed(3)}deg)`);
        if (front) draw(strip.front, lit(reaches, front));
        // Seen from behind, its right edge is on the left.
        if (back) draw(strip.back, lit([reaches[1], reaches[0]], back));
      });
      shadow.style.transform = `translateX(${px(thrown.x - 24)})`;
      shadow.style.opacity = thrown.strength.toFixed(3);
    };
    pose(0);

    let frame = 0;
    let dipped: HTMLElement | null = null;
    const level = () => {
      if (!dipped) return;
      dipped.style.transform = "";
      dipped.style.transformOrigin = "";
      dipped = null;
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      level();
      room.replaceChildren();
      room.style.display = "";
      this.running = null;
    };
    this.running = { stop };
    this.hooks.onStart();
    open();

    let played = 0;
    let last: number | null = null;
    let landed = false;
    let filled = way === "forward";
    let uncovered = way === "back";
    let screen: HTMLElement | null = null;
    const step = (now: number) => {
      played += last === null ? 0 : (now - last) * (this.waiting ? HURRY : 1);
      last = now;
      const share = Math.min(1, played / PAGE_TURN.lasts);
      pose(share);

      if (!screen) {
        const now = openScreen();
        if (now !== old) screen = now;
      }
      const come = screen !== null;
      if (screen && !uncovered) {
        uncovered = true;
        under.remove();
      }
      if (screen && !filled && !screen.querySelector("[data-loading]")) {
        filled = true;
        fill(takePicture(screen, room, pageEnds));
      }

      const since = played - PAGE_TURN.lands[way];
      if (since >= 0 && !landed) {
        landed = true;
        guard.remove();
        this.hooks.onLand();
      }
      // A dialog on the new screen would move with it, so then it stays still.
      if (way === "forward" && screen && since >= 0 && !screen.querySelector("[aria-modal]")) {
        const dip = dipAt(since);
        dipped = screen;
        screen.style.transformOrigin = `50% ${px(window.scrollY + height * 0.6)}`;
        screen.style.transform = dip === 0 ? "" : `translateY(${px(2.2 * dip)}) scale(${(1 - 0.006 * dip).toFixed(4)})`;
      }

      const next = this.waiting;
      const over = share === 1 && (come || played > WAIT_FOR_SCREEN);
      if (!over) {
        frame = requestAnimationFrame(step);
        return;
      }
      this.waiting = null;
      stop();
      next?.();
    };
    frame = requestAnimationFrame(step);
  }

  /** The strips, each hinged on the one before it, with a front and a back. */
  private build(
    stage: HTMLElement,
    edges: readonly number[],
    layPage: (parent: Element, left: number, ends?: number) => HTMLElement,
    height: number,
  ): Strip[] {
    const width = edges[edges.length - 1];
    let hinge: HTMLElement = stage;
    return edges.slice(1).map((end, i) => {
      const start = edges[i];
      const isLast = end === width;
      const covers = end + (isLast ? 0 : OVERLAP);
      const strip = make(hinge, "turn-strip");
      // A strip sits inside the one before it.
      const place = `left: ${px(start - (edges[i - 1] ?? 0))}; width: ${px(covers - start)}`;
      const front = make(strip, "turn-front");
      const words = layPage(front, -start);
      make(front, "turn-light");
      const back = make(strip, "turn-back");
      layPage(back, covers - width, height).classList.add("turn-faded");
      make(back, "turn-light");
      if (isLast) {
        make(front, "turn-edge").style.right = "0";
        make(back, "turn-edge").style.left = "0";
      }
      hinge = strip;
      return { strip, place, front, words, back };
    });
  }
}

type Piece = { element: Element; left: number; right: number; width: number; height: number; whole: boolean; inside: (Piece | Text)[] };

/** What's outside its box still shows in the copy up to here, such as a glow. */
const SPILL = 12;
/** What would make a copy more than a picture. A radio button with the same name would even undo the real one's answer. */
const DROPPED = ["id", "name", "for", "autofocus", "loading", "role", "aria-live"];

/**
 * A picture of the part of a screen that can be seen. It gives a copy with only what shows between two
 * points across the page: the rest is left out, with its space kept, so a strip stays light.
 */
function takePicture(screen: HTMLElement, room: HTMLElement, bottom: number): (from: number, to: number) => Node {
  const origin = room.getBoundingClientRect().left;
  const measure = (element: Element): Piece | null => {
    if (element.hasAttribute("aria-modal")) return null;
    const box = element.getBoundingClientRect();
    const { display } = getComputedStyle(element);
    // These have no box of their own to keep the space with.
    const whole = display === "inline" || display === "contents";
    const seen = whole || (box.bottom > -SPILL && box.top < bottom + SPILL);
    const children = element instanceof SVGElement ? [] : [...element.childNodes];
    return {
      element,
      left: seen ? box.left - origin - SPILL : Infinity,
      right: seen ? box.right - origin + SPILL : -Infinity,
      width: box.width,
      height: box.height,
      whole,
      inside: seen
        ? children.flatMap((child) => {
            const piece = child instanceof Element ? measure(child) : child instanceof Text ? child : null;
            return piece ? [piece] : [];
          })
        : [],
    };
  };
  const copy = (piece: Piece | Text, from: number, to: number): Node => {
    if (piece instanceof Text) return piece.cloneNode();
    const { element } = piece;
    const shows = piece.whole || (piece.right > from && piece.left < to);
    const made = element.cloneNode(element instanceof SVGElement && shows) as HTMLElement | SVGElement;
    for (const name of DROPPED) made.removeAttribute(name);
    if (shows) made.append(...piece.inside.map((part) => copy(part, from, to)));
    else Object.assign(made.style, { width: px(piece.width), height: px(piece.height), flex: "none" });
    return made;
  };
  const pieces = measure(screen);
  const { top, left } = screen.getBoundingClientRect();
  return (from, to) => {
    const shown = make(document.createElement("div"), "turn-picture");
    if (!pieces) return shown;
    const made = copy(pieces, from, to) as HTMLElement;
    Object.assign(made.style, {
      position: "absolute",
      margin: "0",
      left: px(left - origin),
      top: px(top),
      width: px(pieces.width),
      height: px(pieces.height),
    });
    shown.appendChild(made);
    return shown;
  };
}
