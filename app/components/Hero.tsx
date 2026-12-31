"use client";

import Image from "next/image";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { DEMO_TOPIC, EMAIL, HERO_BUTTON, HERO_MESSAGE, HERO_ROLE, NAV_LINKS, TOPICS } from "../content";
import { createPainter } from "./characterPainter";
import ContactForm from "./ContactForm";
import EmailLink from "./EmailLink";
import styles from "./Hero.module.css";
import Story from "./Story";
import { readingLine, useScrollFocus } from "./useScrollFocus";

// The video only covers the moving character; the poster behind it is the full first frame.
const VIDEO_URL = "/hero/character-1440p.mp4";
/** The same clip at a third of the size, frame for frame. */
const PHONE_VIDEO_URL = "/hero/character-phone.mp4";
const POSTER_URL = "/hero/character-poster-1440p.webp";
/** He looks straight at the visitor here. Used where the video isn't loaded. */
const FRONT_URL = "/hero/character-front-1440p.webp";

const TYPE_DELAY_MS = 600;
const TYPE_SPEED_MS = 38;
const LOOK_EASE_MS = 90;
const PITCH_EASE_MS = 160;
const TURN_EASE_MS = 230;
const TURN_DURATION_MS = 1200;
/** Video frames per millisecond, so he turns his head instead of snapping it. */
const MAX_TURN_SPEED = 0.36;

// On touch screens he follows the finger. Left alone, he looks around by himself.
const FIRST_GLANCE_MS = 900;
const FACE_VISITOR_MS = [2600, 4600];
const LOOK_AWAY_MS = [1100, 2000];
const AFTER_TOUCH_MS = 1600;
/** Video frames he picks from when he looks away: to his right, then to his left. */
const LOOK_AWAY_FRAMES = [
  [12, 44],
  [112, 160],
];

const between = ([from, to]: number[]) => from + Math.random() * (to - from);
const VIDEO_FPS = 48;
const VIDEO_LAST_FRAME = 192;
const VIDEO_FRONT_FRAME = 78;
/** His eyes are this far down the video. */
const EYE_LEVEL = 0.455;
/** Part of the screen above and below his eyes that makes him look all the way up or down. */
const LOOK_RANGE = 0.4;
/** A pointer that moves this soon after the page scrolled was not moved to be looked at. */
const SCROLL_REST_MS = 250;
/** Part of the first screen to scroll before he makes room for the story on tall screens. */
const STORY_STARTS_AT = 0.06;

function useTypedLength(text: string) {
  const [length, setLength] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(text.length);
      return;
    }

    let interval = 0;
    const timeout = window.setTimeout(() => {
      let typed = 0;
      interval = window.setInterval(() => {
        typed += 1;
        setLength(typed);
        if (typed >= text.length) {
          window.clearInterval(interval);
        }
      }, TYPE_SPEED_MS);
    }, TYPE_DELAY_MS);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [text]);

  return length;
}

/**
 * Character that looks at the mouse or the finger. A video of him turning his head is scrubbed to look sideways,
 * and the painter turns his eyes up and down. While the page scrolls he reads along with the text next to him.
 * When the visitor starts writing he turns to face them, then follows the pointer again.
 * With reduced motion or data saving on, only the still images load.
 */
function Character({ isListening, isTelling }: { isListening: boolean; isTelling: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceVisitorRef = useRef(() => {});
  const isListeningRef = useRef(isListening);
  const [clip, setClip] = useState<{ src: string; isTouch: boolean } | null>(null);
  /** The video itself only shows where WebGL is missing. */
  const [shownBy, setShownBy] = useState<"canvas" | "video" | null>(null);
  const isReady = shownBy !== null;

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      setClip({ src: VIDEO_URL, isTouch: false });
      return;
    }
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (connection?.saveData) {
      return;
    }

    // Phones fetch the clip once the page itself is done, and keep all of it in memory:
    // iOS buffers very little of a paused video, which would make him stutter.
    const loading = new AbortController();
    let src = "";
    const load = async () => {
      try {
        const response = await fetch(PHONE_VIDEO_URL, { signal: loading.signal, priority: "low" });
        if (response.ok) {
          src = URL.createObjectURL(await response.blob());
          setClip({ src, isTouch: true });
        }
      } catch {
        // The still image stays.
      }
    };
    if (document.readyState === "complete") {
      load();
    } else {
      window.addEventListener("load", load, { once: true, signal: loading.signal });
    }

    return () => {
      loading.abort();
      URL.revokeObjectURL(src);
    };
  }, []);

  useEffect(() => {
    const video = ref.current;
    const canvas = canvasRef.current;
    if (!clip || !video || !canvas) {
      return;
    }

    let painter = createPainter(canvas, video);

    let pointer: { x: number; y: number } | null = null;
    let scrolledAt = -SCROLL_REST_MS;
    let target = 0;
    let current = 0;
    let shown = 0;
    let painted = -1;
    let pitch = 0;
    let pitchTarget = 0;
    let request = 0;
    let previousTime = 0;
    let turnEndsAt = 0;
    let turnTimeout = 0;
    let hasMovedDuringTurn = false;
    let glanceTimeout = 0;

    // Positions are in video frames. Gliding to the target keeps quick moves smooth.
    const tick = (time: number) => {
      const elapsed = Math.min(50, time - previousTime);
      previousTime = time;
      const ease = time < turnEndsAt ? TURN_EASE_MS : LOOK_EASE_MS;
      const step = (target - current) * (1 - Math.exp(-elapsed / ease));
      const longestStep = MAX_TURN_SPEED * elapsed;
      current += Math.max(-longestStep, Math.min(longestStep, step));
      if (Math.abs(target - current) < 0.2) {
        current = target;
      }

      const previousPitch = pitch;
      pitch += (pitchTarget - pitch) * (1 - Math.exp(-elapsed / PITCH_EASE_MS));
      if (Math.abs(pitchTarget - pitch) < 0.004) {
        pitch = pitchTarget;
      }

      const frame = Math.round(current);
      let hasNews = pitch !== previousPitch;
      if (!video.seeking) {
        if (painted !== shown) {
          painter?.load(shown);
          painted = shown;
          hasNews = true;
        }
        if (frame !== shown) {
          shown = frame;
          // Aim for the middle of the frame, so rounding never lands on its neighbour.
          video.currentTime = (frame + 0.5) / VIDEO_FPS;
        }
      }
      if (hasNews) {
        painter?.draw(pitch);
      }

      const isBusy = current !== target || pitch !== pitchTarget || shown !== frame || painted !== shown;
      request = isBusy ? requestAnimationFrame(tick) : 0;
    };

    const turnTo = (frame: number, upOrDown: number) => {
      target = frame;
      pitchTarget = upOrDown;
      if (!request) {
        previousTime = performance.now();
        request = requestAnimationFrame(tick);
      }
    };
    faceVisitorRef.current = () => {
      turnEndsAt = performance.now() + TURN_DURATION_MS;
      hasMovedDuringTurn = false;
      turnTo(VIDEO_FRONT_FRAME, 0);
      window.clearTimeout(turnTimeout);
      turnTimeout = window.setTimeout(() => {
        turnEndsAt = 0;
        if (hasMovedDuringTurn) {
          lookAtPointer();
        }
      }, TURN_DURATION_MS);
    };

    // The first frame looks at the left edge of the window, the last one at the right edge,
    // and he faces the visitor when the point is right in front of him.
    const lookAt = (x: number, y: number) => {
      const box = canvas.getBoundingClientRect();
      if (box.bottom <= 0 || video.readyState === 0 || performance.now() < turnEndsAt) {
        return;
      }
      const face = box.left + box.width / 2;
      const isLeft = x < face;
      const distance = isLeft ? x / face : (x - face) / Math.max(1, window.innerWidth - face);
      const share = Math.max(0, Math.min(1, distance));
      const upOrDown = (y - box.top - box.height * EYE_LEVEL) / (window.innerHeight * LOOK_RANGE);
      turnTo(
        isLeft ? VIDEO_FRONT_FRAME * share : VIDEO_FRONT_FRAME + (VIDEO_LAST_FRAME - VIDEO_FRONT_FRAME) * share,
        Math.max(-1, Math.min(1, upOrDown)),
      );
    };
    const lookAtPointer = () => {
      if (pointer) {
        lookAt(pointer.x, pointer.y);
      }
    };

    const follow = ({ clientX: x, clientY: y }: { clientX: number; clientY: number }) => {
      pointer = { x, y };
      hasMovedDuringTurn = true;
      if (performance.now() - scrolledAt > SCROLL_REST_MS) {
        lookAtPointer();
      }
    };

    /** Reads the text that is closest to the reading line. Returns false when there is none to read. */
    const readAlong = () => {
      if (isListeningRef.current || window.scrollY < 4 || canvas.getBoundingClientRect().bottom <= 0) {
        return false;
      }
      const line = readingLine();
      const [text] = Array.from(document.querySelectorAll("[data-gaze]"), (element) => {
        const box = element.getBoundingClientRect();
        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      }).sort((a, b) => Math.abs(a.y - line) - Math.abs(b.y - line));
      if (text) {
        scrolledAt = performance.now();
        lookAt(text.x, text.y);
      }
      return Boolean(text);
    };

    const show = () => {
      if (painter) {
        painter.load(shown);
        painted = shown;
        painter.draw(pitch);
      }
      setShownBy(painter ? "canvas" : "video");
    };
    const handleContextLost = () => {
      painter = null;
      setShownBy((current) => current && "video");
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    if (clip.isTouch) {
      let isFacingVisitor = false;
      const glance = () => {
        const isSeen = !document.hidden && canvas.getBoundingClientRect().bottom > 0;
        // He keeps his eyes on someone who is writing to him.
        isFacingVisitor = !isFacingVisitor || isListeningRef.current;
        if (isSeen) {
          if (isFacingVisitor) {
            turnTo(VIDEO_FRONT_FRAME, 0);
          } else {
            turnTo(between(LOOK_AWAY_FRAMES[Math.random() < 0.5 ? 0 : 1]), between([-0.6, 0.6]));
          }
        }
        glanceTimeout = window.setTimeout(glance, between(isFacingVisitor ? FACE_VISITOR_MS : LOOK_AWAY_MS));
      };
      const glanceIn = (delay: number) => {
        window.clearTimeout(glanceTimeout);
        isFacingVisitor = false;
        glanceTimeout = window.setTimeout(glance, delay);
      };

      // iOS only decodes a video after it has played, so play an instant of it and rewind.
      // In low power mode that needs a touch first.
      let isStarted = false;
      const start = async () => {
        if (isStarted) {
          return;
        }
        try {
          video.muted = true;
          await video.play();
          video.pause();
        } catch {
          return;
        }
        if (isStarted) {
          return;
        }
        isStarted = true;
        video.addEventListener("seeked", show, { once: true });
        video.currentTime = 0.5 / VIDEO_FPS;
        glanceIn(FIRST_GLANCE_MS);
      };

      const handleTouch = (event: TouchEvent) => {
        if (isStarted) {
          window.clearTimeout(glanceTimeout);
          follow(event.touches[0]);
        }
      };
      const handleTouchEnd = () => {
        if (isStarted) {
          glanceIn(AFTER_TOUCH_MS);
        } else {
          start();
        }
      };

      const handleScroll = () => {
        if (isStarted && readAlong()) {
          glanceIn(AFTER_TOUCH_MS);
        }
      };

      start();
      window.addEventListener("scroll", handleScroll, { passive: true });
      window.addEventListener("touchstart", handleTouch, { passive: true });
      window.addEventListener("touchmove", handleTouch, { passive: true });
      window.addEventListener("touchend", handleTouchEnd, { passive: true });
      window.addEventListener("touchcancel", handleTouchEnd, { passive: true });

      return () => {
        isStarted = true;
        cancelAnimationFrame(request);
        window.clearTimeout(turnTimeout);
        window.clearTimeout(glanceTimeout);
        canvas.removeEventListener("webglcontextlost", handleContextLost);
        window.removeEventListener("scroll", handleScroll);
        window.removeEventListener("touchstart", handleTouch);
        window.removeEventListener("touchmove", handleTouch);
        window.removeEventListener("touchend", handleTouchEnd);
        window.removeEventListener("touchcancel", handleTouchEnd);
      };
    }

    const handleLoaded = () => {
      show();
      // Catches up with a mouse that moved while the video was still loading.
      lookAtPointer();
      readAlong();
    };
    const handleScroll = () => {
      if (!readAlong() && !isListeningRef.current && window.scrollY < 4) {
        lookAtPointer();
      }
    };
    // After a reload the browser reports what the mouse rests on, even before it moves.
    const handleMouseOver = (event: MouseEvent) => {
      if (!pointer) {
        follow(event);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("mousemove", follow, { passive: true });
    window.addEventListener("mouseover", handleMouseOver, { passive: true });
    video.addEventListener("loadeddata", handleLoaded);

    return () => {
      cancelAnimationFrame(request);
      window.clearTimeout(turnTimeout);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mousemove", follow);
      window.removeEventListener("mouseover", handleMouseOver);
      video.removeEventListener("loadeddata", handleLoaded);
    };
  }, [clip]);

  useEffect(() => {
    if (isListening && isReady) {
      faceVisitorRef.current();
    }
  }, [isListening, isReady]);

  return (
    <div
      className={[styles.backdrop, isListening && styles.isListening, (isListening || isTelling) && styles.isClose]
        .filter(Boolean)
        .join(" ")}
      data-backdrop
      aria-hidden="true"
    >
      <div className={styles.stage}>
        <Image src={POSTER_URL} alt="" fill sizes="max(100vw, 190vh)" quality={90} preload />
        {clip ? (
          <>
            <video
              ref={ref}
              className={shownBy === "video" ? styles.isReady : undefined}
              src={clip.src}
              muted
              playsInline
              disablePictureInPicture
              disableRemotePlayback
              preload="auto"
            />
            <canvas ref={canvasRef} className={shownBy === "canvas" ? styles.isReady : undefined} />
          </>
        ) : null}
        {(isListening || isTelling) && !isReady ? (
          <Image
            className={styles.front}
            src={FRONT_URL}
            alt=""
            fill
            sizes="max(100vw, 178vh)"
            quality={90}
            loading="eager"
          />
        ) : null}
      </div>
      <div className={styles.shade} />
    </div>
  );
}

/** The address opens a new mail. The small button next to it copies the address instead. */
function EmailPill() {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) {
      return;
    }
    const timeout = window.setTimeout(() => setIsCopied(false), 1800);
    return () => window.clearTimeout(timeout);
  }, [isCopied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setIsCopied(true);
    } catch {
      // Copying is not allowed here. The address is still there to click or select.
    }
  };

  return (
    <div className={styles.email}>
      <EmailLink className={styles.emailLink}>
        Reach me: <u>{EMAIL}</u>
      </EmailLink>
      <button type="button" className={styles.copy} onClick={copy} aria-label="Copy email address" title="Copy">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          {isCopied ? (
            <path d="M4 12.5l5.5 5.5L20 7" />
          ) : (
            <>
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </>
          )}
        </svg>
      </button>
      <span className="sr-only" role="status">
        {isCopied ? "Email address copied" : ""}
      </span>
    </div>
  );
}

export default function Hero() {
  const rootRef = useRef<HTMLElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isWriting, setIsWriting] = useState(false);
  const [isTelling, setIsTelling] = useState(false);
  const [topic, setTopic] = useState(TOPICS[0]);
  const typedLength = useTypedLength(HERO_MESSAGE);
  const closeMenu = () => setIsMenuOpen(false);
  useScrollFocus(rootRef);

  useEffect(() => {
    const page = document.documentElement;
    const handleScroll = () => {
      setIsTelling(window.scrollY > window.innerHeight * STORY_STARTS_AT);
      // The scrollbar changes its colours once most of the screen has left the hero.
      const bottom = rootRef.current?.getBoundingClientRect().bottom ?? 0;
      page.toggleAttribute("data-past-hero", bottom < window.innerHeight / 2);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      page.removeAttribute("data-past-hero");
    };
  }, []);

  // Every link to #contact on the page opens the form here, in place of the greeting.
  // #contact-demo does the same with the live demo already picked as the topic.
  // The hash is dropped straight away: a reload always starts with the greeting,
  // and the same link can open the form again.
  useEffect(() => {
    const takeHash = () => {
      const { hash, pathname, search } = window.location;
      const isContact = hash === "#contact" || hash === "#contact-demo";
      if (isContact) {
        window.history.replaceState(null, "", pathname + search);
      }
      return isContact ? hash : null;
    };
    const openFromHash = () => {
      const hash = takeHash();
      if (hash === "#contact-demo") {
        setTopic(DEMO_TOPIC);
      }
      if (hash) {
        setIsWriting(true);
      }
    };
    // A hash that was not part of the address the page loaded with comes from a link clicked
    // before this code was running. That visitor still gets the form.
    const [landing] = performance.getEntriesByType("navigation");
    if (landing?.name.endsWith(window.location.hash)) {
      takeHash();
    } else {
      openFromHash();
    }
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, []);

  const stopWriting = useCallback(() => {
    setIsWriting(false);
    setTopic(TOPICS[0]);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  return (
    <section className={styles.root} id="home" ref={rootRef}>
      {/* Where links to the form land: the top of the page. */}
      <span id="contact" className={styles.anchor} />
      <span id="contact-demo" className={styles.anchor} />
      <div className={styles.bar}>
        <nav className={styles.nav} aria-label="Main">
          <a href="#home" className={styles.logo}>
            <span className={styles.logoText}>Akshit Kohli</span>
            <span className={styles.logoMark} aria-hidden="true">
              ✳︎
            </span>
          </a>
          <div className={styles.links}>
            {NAV_LINKS.map((link, index) => (
              <Fragment key={link.label}>
                {index > 0 ? ", " : null}
                <a href={link.href}>{link.label}</a>
              </Fragment>
            ))}
          </div>
          <a href="#contact" className={styles.cta}>
            Get in touch
          </a>
          <button
            type="button"
            className={`${styles.burger} ${isMenuOpen ? styles.isOpen : ""}`}
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            <i />
            <i />
            <i />
          </button>
        </nav>
      </div>
      <Character isListening={isWriting} isTelling={isTelling} />

      <div id="mobile-menu" className={`${styles.overlay} ${isMenuOpen ? styles.isOpen : ""}`}>
        {NAV_LINKS.map((link) => (
          <a key={link.label} href={link.href} onClick={closeMenu}>
            {link.label}
          </a>
        ))}
        <a href="#contact" className={styles.underlined} onClick={closeMenu}>
          Get in touch
        </a>
      </div>

      <div className={styles.hero}>
        {isWriting ? (
          <div className={styles.writing}>
            <ContactForm topic={topic} onClose={stopWriting} />
          </div>
        ) : (
          <div className={styles.box} data-gaze>
            <h1 className={styles.intro}>
              <span data-greeting>Hey there,</span> <span data-greeting>I&apos;m Akshit.</span>{" "}
              <span className={styles.role} data-greeting>
                {HERO_ROLE}
              </span>
            </h1>
            <p className={styles.typed} data-greeting>
              <span className="sr-only">{HERO_MESSAGE}</span>
              <span aria-hidden="true">
                {HERO_MESSAGE.slice(0, typedLength)}
                {typedLength < HERO_MESSAGE.length ? <span className={styles.cursor} /> : null}
                {/* Holds the full height from the start, so the pills don't jump while typing. */}
                <span className={styles.untyped}>{HERO_MESSAGE.slice(typedLength)}</span>
              </span>
            </p>
            <div className={styles.pills} data-greeting>
              <a className={styles.pill} href="#contact" onClick={() => setTopic(HERO_BUTTON.topic)}>
                {HERO_BUTTON.label}
              </a>
              <EmailPill />
            </div>
          </div>
        )}
      </div>

      <Story />
    </section>
  );
}
