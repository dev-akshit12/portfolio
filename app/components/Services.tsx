"use client";

import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";
import { SERVICES, TOOLS } from "../content";
import styles from "./Services.module.css";
import { useMotionAllowed } from "./useMotionAllowed";

const LAST = SERVICES.length - 1;

/** Quiet time after the last scroll before the nearest ending is brought into line. */
const IDLE_MS = 140;
/** Part of a step that has to be scrolled before the next ending is taken. */
const NUDGE = 0.22;
/** Spring speeds, per second. Lower is softer. */
const FOLLOW_SPEED = 17;
const SETTLE_SPEED = 6.5;

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/** Critically damped spring: starts and stops softly and never overshoots. */
class Spring {
  velocity = 0;

  constructor(
    public value: number,
    private speed: number,
  ) {}

  moveTo(target: number, seconds: number) {
    const distance = this.value - target;
    const pull = this.velocity + this.speed * distance;
    const decay = Math.exp(-this.speed * seconds);
    this.value = target + (distance + pull * seconds) * decay;
    this.velocity = (this.velocity - this.speed * pull * seconds) * decay;
  }
}

/**
 * "I can" stays put while its endings flow past with the scroll, sharpening as they reach its line.
 * When the scrolling stops, the page drifts the last bit so that one ending sits exactly on that line.
 */
export default function Services() {
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const canMove = useMotionAllowed();

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const list = listRef.current;
    if (!canMove || !track || !stage || !list) {
      return;
    }

    const items = Array.from(list.children) as HTMLElement[];
    const shown = new Spring(0, FOLLOW_SPEED);
    let offsets = items.map(() => 0);
    let settling: { spring: Spring; target: number } | null = null;
    let direction = 0;
    let previousScroll = window.scrollY;
    let lastScrollAt = 0;
    let previousTime = 0;
    let request = 0;
    let isTouching = false;

    /** Where the page is within the section, counted in endings. Can lie outside 0 to LAST. */
    const measure = () => {
      const length = track.offsetHeight - stage.offsetHeight;
      return { length, position: (-track.getBoundingClientRect().top / length) * LAST };
    };

    const draw = () => {
      const from = Math.min(Math.floor(shown.value), LAST - 1);
      const shift = offsets[from] + (offsets[from + 1] - offsets[from]) * (shown.value - from);
      list.style.transform = `translate3d(0, ${-shift}px, 0)`;

      items.forEach((item, index) => {
        const away = clamp((Math.abs(index - shown.value) - 0.12) / 0.62, 1);
        const haze = away * away * (3 - 2 * away);
        item.style.filter = haze ? `blur(${(haze * 6).toFixed(2)}px)` : "none";
        item.style.opacity = String(1 - haze * 0.8);
      });
    };

    const settle = () => {
      const { length, position } = measure();
      if (settling || isTouching || position <= 0 || position >= LAST) {
        return;
      }

      const bias = direction > 0 ? 0.5 - NUDGE : direction < 0 ? NUDGE - 0.5 : 0;
      const ending = clamp(Math.round(position + bias), LAST);
      const target = window.scrollY + ((ending - position) / LAST) * length;
      if (Math.abs(target - window.scrollY) > 0.5) {
        settling = { spring: new Spring(window.scrollY, SETTLE_SPEED), target };
      }
    };

    const tick = (time: number) => {
      const seconds = Math.min(0.05, (time - previousTime) / 1000);
      previousTime = time;

      if (settling) {
        const { spring, target } = settling;
        spring.moveTo(target, seconds);
        const isDone = Math.abs(spring.value - target) < 0.4;
        window.scrollTo({ top: isDone ? target : spring.value, behavior: "instant" });
        settling = isDone ? null : settling;
      } else if (time - lastScrollAt > IDLE_MS) {
        settle();
      }

      let goal = clamp(measure().position, LAST);
      // The browser rounds scroll positions, so finish on the exact ending.
      if (Math.abs(goal - Math.round(goal)) < 0.006) {
        goal = Math.round(goal);
      }

      const before = shown.value;
      shown.moveTo(goal, seconds);
      if (Math.abs(shown.value - goal) < 0.0008) {
        shown.value = goal;
        shown.velocity = 0;
      }
      if (shown.value !== before) {
        draw();
      }

      const isBusy = settling || shown.value !== goal || time - lastScrollAt <= IDLE_MS + 60;
      request = isBusy ? requestAnimationFrame(tick) : 0;
    };

    const wake = () => {
      if (!request) {
        previousTime = performance.now();
        request = requestAnimationFrame(tick);
      }
    };

    const handleScroll = () => {
      if (!settling) {
        direction = Math.sign(window.scrollY - previousScroll) || direction;
        lastScrollAt = performance.now();
      }
      previousScroll = window.scrollY;
      wake();
    };

    // The visitor always wins: any input of theirs stops the drift at once.
    const interrupt = () => {
      settling = null;
      lastScrollAt = performance.now();
    };
    const handleTouchStart = () => {
      isTouching = true;
      interrupt();
    };
    const handleTouchEnd = () => {
      isTouching = false;
      interrupt();
      wake();
    };

    // Offsets change when the text wraps differently.
    const observer = new ResizeObserver(() => {
      const tops = items.map((item) => item.getBoundingClientRect().top);
      offsets = tops.map((top) => top - tops[0]);
      shown.value = clamp(measure().position, LAST);
      draw();
      wake();
    });

    observer.observe(list);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("keydown", interrupt);
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    window.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("wheel", interrupt);
      window.removeEventListener("keydown", interrupt);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("touchcancel", handleTouchEnd);
      [list, ...items].forEach((element) => element.removeAttribute("style"));
    };
  }, [canMove]);

  return (
    <section className={styles.track} id="services" ref={trackRef} style={{ "--steps": LAST } as CSSProperties}>
      <div className={styles.stage} ref={stageRef}>
        <div className={styles.window}>
          <div className={styles.sentence}>
            <h2 className={styles.lead}>I can</h2>
            <ul className={styles.list} ref={listRef}>
              {SERVICES.map((service) => (
                <li key={service.name} className={styles.item}>
                  <h3>{service.name}</h3>
                  <p>{service.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className={styles.tools}>
          <span>Usually with</span> {TOOLS.slice(0, -1).join(", ")} and {TOOLS.at(-1)}.
        </p>
      </div>
    </section>
  );
}
