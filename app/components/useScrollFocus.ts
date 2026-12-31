import type { RefObject } from "react";
import { useEffect } from "react";

/** Heights on the screen, from 0 at the top to 1 at the bottom. */
type Band = {
  /** Words start to sharpen here, and need this much of the screen for it. */
  enter: number;
  sharpen: number;
  /** Each next word of a line waits a little longer. */
  wait: number;
  /** They start to blur again here, and are gone there. */
  leave: number;
  gone: number;
  /** Where a block stands upright. Above and below it leans back, as if on a wheel. */
  line: number;
  lean: number;
};

const WIDE: Band = { enter: 1, sharpen: 0.2, wait: 0.007, leave: 0.29, gone: 0.13, line: 0.5, lean: 44 };
const TALL: Band = { enter: 0.98, sharpen: 0.11, wait: 0.004, leave: 0.54, gone: 0.43, line: 0.69, lean: 34 };
const TALL_SCREEN = "(max-width: 1023px) and (orientation: portrait)";

/** What is left to see of a word that has not had its turn yet. */
const GHOST = 0.12;
const BLUR_PX = 11;
/** A block may be this far from its line and still stand upright. */
const UPRIGHT = 0.07;
const DEPTH_PX = 170;

const limit = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value));
const soften = (value: number) => {
  const part = limit(value, 0, 1);
  return part * part * (3 - 2 * part);
};

const band = () => (window.matchMedia(TALL_SCREEN).matches ? TALL : WIDE);

/** The height on the screen, in pixels, at which the text is being read. */
export const readingLine = () => band().line * window.innerHeight;

function focus(element: HTMLElement, arrived: number, left: number) {
  const sharp = Math.min(arrived, 1 - left);
  const state = sharp.toFixed(3);
  if (element.dataset.sharp === state) {
    return;
  }
  element.dataset.sharp = state;
  element.style.opacity = String((GHOST + (1 - GHOST) * arrived) * (1 - left));
  element.style.filter = sharp < 1 ? `blur(${((1 - sharp) * BLUR_PX).toFixed(2)}px)` : "none";
  element.style.transform = arrived < 1 ? `translateY(${((1 - arrived) * 0.5).toFixed(3)}em)` : "none";
}

function lean(element: HTMLElement, place: number, { line, lean: angle }: Band) {
  const away = place - line;
  const turn = limit((Math.sign(away) * Math.max(0, Math.abs(away) - UPRIGHT)) / 0.5, -1, 1);
  element.style.transform = turn
    ? `perspective(1000px) translateZ(${(-Math.abs(turn) * DEPTH_PX).toFixed(1)}px) rotateX(${(-turn * angle).toFixed(2)}deg)`
    : "none";
}

/** The middle of an element within the root. Taken from the layout, which moving and leaning do not change. */
function middleOf(element: HTMLElement, root: HTMLElement) {
  let top = element.offsetHeight / 2;
  for (let node: HTMLElement | null = element; node && node !== root; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

/**
 * Ties the hero to the scroll. Every [data-word] comes out of a blur as it rises into view and goes back into
 * one before it leaves. Each [data-tilt] rolls past like the face of a wheel, and each [data-greeting] rolls away.
 * The [data-backdrop] gets three numbers from 0 to 1: --story (the greeting is over), --near (how far along
 * the story is) and --exit (the hero is leaving).
 */
export function useScrollFocus(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const words = Array.from(root.querySelectorAll<HTMLElement>("[data-word]"));
    const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-tilt]"));
    const backdrop = root.querySelector<HTMLElement>("[data-backdrop]");
    let wordPlaces: number[] = [];
    let blockPlaces: number[] = [];
    let request = 0;

    const draw = () => {
      request = 0;
      const height = window.innerHeight;
      const { top, bottom } = root.getBoundingClientRect();
      if (bottom < -height * 0.2) {
        return;
      }

      const now = band();
      const { enter, sharpen, wait, leave, gone } = now;
      const leaving = (place: number, from = leave) => soften((from - place) / (leave - gone));
      // Looked up each time, because the form can take the place of the greeting.
      const greeting = Array.from(root.querySelectorAll<HTMLElement>("[data-greeting]"), (part) => ({
        part,
        rest: middleOf(part, root) / height,
      }));

      words.forEach((word, index) => {
        const place = (top + wordPlaces[index]) / height;
        focus(word, soften((enter - place - Number(word.dataset.word) * wait) / sharpen), leaving(place));
      });
      blocks.forEach((block, index) => lean(block, (top + blockPlaces[index]) / height, now));
      greeting.forEach(({ part, rest }) => {
        const place = rest + top / height;
        // Always whole before the page is scrolled, however high up a small screen puts it.
        const from = Math.min(leave, rest - 0.02);
        focus(part, 1, leaving(place, from));
        // Upright until it starts to leave.
        const line = from + UPRIGHT;
        lean(part, Math.min(place, line), { ...now, line });
      });

      backdrop?.style.setProperty("--story", soften(-top / (height * 0.55)).toFixed(3));
      backdrop?.style.setProperty("--near", limit(-top / (root.offsetHeight - height), 0, 1).toFixed(4));
      backdrop?.style.setProperty("--exit", limit((height - bottom) / (height * 0.35), 0, 1).toFixed(3));
    };

    const measure = () => {
      wordPlaces = words.map((word) => middleOf(word, root));
      blockPlaces = blocks.map((block) => middleOf(block, root));
      draw();
    };
    const handleScroll = () => {
      request ||= requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
      [...words, ...blocks].forEach((element) => element.removeAttribute("style"));
    };
  }, [rootRef]);
}
