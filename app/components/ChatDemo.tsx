"use client";

import Image from "next/image";
import type { FormEvent, ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Side } from "./chatCrypto";
import { open, pairPhones, seal } from "./chatCrypto";
import styles from "./ChatDemo.module.css";
import { useMotionAllowed } from "./useMotionAllowed";

type Message = {
  id: number;
  from: Side;
  text: string;
  cipher: string;
  state: "waiting" | "moving" | "opened" | "read";
};

/** What the two talk about while nobody is using the demo. */
const SCRIPT: { from: Side; text: string }[] = [
  { from: "you", text: "Are you free at six?" },
  { from: "akshit", text: "For samosas, always." },
  { from: "you", text: "Same place. Don't tell the others." },
  { from: "akshit", text: "What others?" },
  { from: "you", text: "Exactly." },
  { from: "akshit", text: "Somewhere, a server is very confused." },
];

/** Akshit's answers to a visitor. They don't pretend to have understood the message. */
const REPLIES = [
  "Got it. And nobody in between could read it.",
  "I'm the automatic Akshit, by the way. The real one answers the contact form.",
  "Look at the middle again. Still nonsense to everyone else.",
  "You're good at this. Shall we build something?",
];

const MAX_LENGTH = 80;
const KEEP = 7;
const TRAVEL_MS = 1500;
const DECODE_MS = 750;
const READ_MS = 1100;
const IDLE_MS = 20000;

const otherSide = (side: Side): Side => (side === "you" ? "akshit" : "you");

/** Uneven, with a breath after punctuation, like someone at a keyboard. */
const typingDelay = (lastLetter: string) => (/[.,?]/.test(lastLetter) ? 240 : 40 + Math.random() * 55);

function pause(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timeout = window.setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timeout);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/** The arriving message: starts as the code that came in and turns readable letter by letter. */
function Unlocking({ text, cipher, isAnimated }: { text: string; cipher: string; isAnimated: boolean }) {
  const [readable, setReadable] = useState(isAnimated ? 0 : text.length);

  useEffect(() => {
    if (!isAnimated) {
      setReadable(text.length);
      return;
    }

    let frame = 0;
    let start = 0;
    const step = (time: number) => {
      start ||= time;
      const progress = Math.min(1, (time - start) / DECODE_MS);
      setReadable(Math.floor(progress * text.length));
      if (progress < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [isAnimated, text]);

  if (readable >= text.length) {
    return text;
  }

  return (
    <span className={styles.unlocking}>
      <span className={styles.size}>{text}</span>
      <span className={styles.code} aria-hidden="true">
        {text.slice(0, readable)}
        <em>{cipher.slice(16 + readable, 16 + text.length)}</em>
      </span>
    </span>
  );
}

function Ticks({ state }: { state: Message["state"] }) {
  const isDelivered = state === "opened" || state === "read";
  return (
    <svg className={`${styles.ticks} ${state === "read" ? styles.isRead : ""}`} viewBox="0 0 20 12" aria-hidden="true">
      <path d="M1.5 6.5L5 10L12 2" />
      {isDelivered ? <path d="M8.5 9L9.5 10L17 2" /> : null}
    </svg>
  );
}

const LockIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" />
    <rect x="5" y="11" width="14" height="9.5" rx="2.5" />
  </svg>
);

const Caret = () => <i className={styles.caret} />;

type PhoneProps = {
  side: Side;
  owner: string;
  contact: string;
  avatar: ReactNode;
  isContactTyping: boolean;
  messages: Message[];
  isAnimated: boolean;
  children: ReactNode;
};

function Phone({ side, owner, contact, avatar, isContactTyping, messages, isAnimated, children }: PhoneProps) {
  const visible = messages.filter(
    (message) => message.from === side || message.state === "opened" || message.state === "read",
  );

  return (
    <div className={`${styles.phone} ${side === "you" ? styles.isLight : styles.isDark}`}>
      <p className={styles.owner}>{owner}</p>
      <div className={styles.screen}>
        <div className={styles.contact}>
          <span className={styles.avatar}>{avatar}</span>
          <span>
            <span className={styles.name}>{contact}</span>
            <span className={styles.status}>{isContactTyping ? "typing..." : "online"}</span>
          </span>
        </div>

        <ol className={styles.thread}>
          <li className={styles.note}>
            <p>
              <LockIcon /> Only the two of you can read this chat.
            </p>
          </li>
          {visible.map((message) => (
            <li key={message.id} className={message.from === side ? styles.isMine : undefined}>
              <div>
                <p className={styles.bubble}>
                  {message.from === side ? (
                    <>
                      {message.text}
                      <Ticks state={message.state} />
                    </>
                  ) : (
                    <Unlocking
                      text={message.text}
                      cipher={message.cipher}
                      isAnimated={isAnimated && message.cipher !== ""}
                    />
                  )}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {children}
      </div>
    </div>
  );
}

const SendIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M3.5 10H16M10.5 4.5L16 10L10.5 15.5" />
  </svg>
);

/**
 * Two phones and the road between them. Every message is really encrypted on one side and decrypted
 * on the other, all inside this page. The two chat by themselves until the visitor starts writing.
 */
export default function ChatDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const keysRef = useRef<ReturnType<typeof pairPhones> | null>(null);
  const roadRef = useRef<Promise<void>>(Promise.resolve());
  const replyRef = useRef<AbortController | null>(null);
  const nextIdRef = useRef(SCRIPT.length);
  const nextLineRef = useRef(0);
  const nextReplyRef = useRef(0);
  const idleRef = useRef(0);
  const hasMessagesRef = useRef(false);

  const canMove = useMotionAllowed();
  const [isInView, setIsInView] = useState(false);
  const [isTaken, setIsTaken] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [drafts, setDrafts] = useState<Record<Side, string>>({ you: "", akshit: "" });
  // The whole chat is there from the start for visitors without JavaScript or motion.
  const [messages, setMessages] = useState<Message[]>(() =>
    SCRIPT.map((line, id) => ({ ...line, id, cipher: "", state: "read" })),
  );
  const isAuto = canMove && !isTaken;

  const setDraft = useCallback(
    (side: Side, text: string) => setDrafts((current) => ({ ...current, [side]: text })),
    [],
  );

  /** Shows the message on the sender's phone right away, then sends it along the road, one at a time. */
  const deliver = useCallback((from: Side, text: string) => {
    const id = nextIdRef.current++;
    hasMessagesRef.current = true;
    const change = (part: Partial<Message>) =>
      setMessages((list) => list.map((message) => (message.id === id ? { ...message, ...part } : message)));

    setMessages((list) => [...list.slice(1 - KEEP), { id, from, text, cipher: "", state: "waiting" }]);

    roadRef.current = roadRef.current.then(async () => {
      try {
        const keys = await (keysRef.current ??= pairPhones());
        const sealed = await seal(keys[from], text);
        change({ cipher: sealed.text, state: "moving" });
        await pause(TRAVEL_MS);
        change({ text: await open(keys[otherSide(from)], sealed), state: "opened" });
        await pause(READ_MS);
      } catch {
        // Browsers only allow encryption on https and localhost. The chat still works without it.
      }
      change({ state: "read" });
    });
    return roadRef.current;
  }, []);

  const typeOut = useCallback(
    async (side: Side, text: string, signal: AbortSignal) => {
      if (canMove) {
        for (let length = 1; length <= text.length; length += 1) {
          setDraft(side, text.slice(0, length));
          await pause(typingDelay(text[length - 1]), signal);
        }
        await pause(280, signal);
      } else {
        await pause(900, signal);
      }
      setDraft(side, "");
    },
    [canMove, setDraft],
  );

  const clearChat = useCallback(async (signal: AbortSignal) => {
    if (!hasMessagesRef.current) {
      return;
    }
    setIsClearing(true);
    try {
      await pause(450, signal);
      setMessages([]);
      hasMessagesRef.current = false;
    } finally {
      setIsClearing(false);
    }
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(stage);
    return () => {
      observer.disconnect();
      window.clearTimeout(idleRef.current);
      replyRef.current?.abort();
    };
  }, []);

  // With motion, the talk is played from the beginning instead.
  useEffect(() => {
    if (canMove) {
      setMessages([]);
    }
  }, [canMove]);

  useEffect(() => {
    if (!isAuto || !isInView) {
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;

    const chat = async () => {
      await pause(300, signal);
      while (!signal.aborted) {
        const position = nextLineRef.current % SCRIPT.length;
        if (position === 0) {
          await clearChat(signal);
          await pause(300, signal);
        }

        const line = SCRIPT[position];
        await typeOut(line.from, line.text, signal);
        nextLineRef.current += 1;
        await deliver(line.from, line.text);
        await pause(position === SCRIPT.length - 1 ? 4200 : 350, signal);
      }
    };

    // The only way out is the abort below.
    chat().catch(() => {});
    return () => {
      controller.abort();
      setDrafts({ you: "", akshit: "" });
    };
  }, [isAuto, isInView, clearChat, deliver, typeOut]);

  /** Every sign of life from the visitor starts the wait again. */
  const stayTaken = () => {
    setIsTaken(true);
    window.clearTimeout(idleRef.current);
    idleRef.current = window.setTimeout(() => {
      replyRef.current?.abort();
      inputRef.current?.blur();
      nextLineRef.current = 0;
      setIsTaken(false);
    }, IDLE_MS);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = drafts.you.trim();
    if (!text) {
      return;
    }

    stayTaken();
    setDrafts({ you: "", akshit: "" });
    replyRef.current?.abort();
    const controller = new AbortController();
    replyRef.current = controller;

    await deliver("you", text);
    try {
      const reply = REPLIES[nextReplyRef.current % REPLIES.length];
      await pause(400, controller.signal);
      await typeOut("akshit", reply, controller.signal);
      nextReplyRef.current += 1;
      await deliver("akshit", reply);
    } catch {
      // Another message came in first. That one gets the answer.
    }
  };

  const onRoad = messages.findLast((message) => message.cipher !== "");
  const isMoving = onRoad?.state === "moving";
  const sender = onRoad?.from ?? "you";
  const [locker, opener] = sender === "you" ? ["your phone", "Akshit's"] : ["Akshit's phone", "yours"];
  let explanation = "Every message is locked before it leaves a phone.";
  if (isMoving) {
    explanation = `Locked on ${locker}. Only ${opener} can open it.`;
  } else if (onRoad) {
    explanation = `Opened on ${sender === "you" ? "Akshit's phone" : "your phone"}, and nowhere else.`;
  }

  return (
    <div className={`${styles.stage} ${isClearing ? styles.isClearing : ""}`} ref={stageRef}>
      <Phone
        side="you"
        owner="Your phone"
        contact="Akshit"
        avatar={<Image src="/hero/avatar.webp" alt="" width={96} height={96} />}
        isContactTyping={drafts.akshit !== ""}
        messages={messages}
        isAnimated={canMove}
      >
        <form className={styles.composer} onSubmit={handleSubmit}>
          <span className={styles.field}>
            <input
              ref={inputRef}
              className={isAuto && drafts.you ? styles.isCovered : undefined}
              value={drafts.you}
              onChange={(event) => {
                stayTaken();
                setDraft("you", event.target.value);
              }}
              onFocus={stayTaken}
              aria-label="Message to Akshit"
              placeholder={isTaken ? "Message" : "Go on, write here"}
              maxLength={MAX_LENGTH}
              autoComplete="off"
              enterKeyHint="send"
            />
            {isAuto && drafts.you ? (
              <span className={styles.draft} aria-hidden="true">
                <span>
                  {drafts.you}
                  <Caret />
                </span>
              </span>
            ) : null}
          </span>
          <button type="submit" aria-label="Send">
            <SendIcon />
          </button>
        </form>
      </Phone>

      <div className={`${styles.road} ${sender === "you" ? "" : styles.isReturning} ${isMoving ? styles.isMoving : ""}`}>
        <div className={styles.seen}>
          <p className={styles.owner}>Everyone in between sees</p>
          <p className={styles.cipher} key={onRoad?.id ?? "none"}>
            {onRoad?.cipher ?? "Nothing yet."}
          </p>
        </div>
        <div className={styles.wire} aria-hidden="true">
          {isMoving ? (
            <span className={styles.lock} key={onRoad?.id}>
              <LockIcon />
            </span>
          ) : null}
        </div>
        <p className={styles.explain}>
          {explanation}
        </p>
      </div>

      <Phone
        side="akshit"
        owner="Akshit's phone"
        contact="Someone nice"
        avatar={
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="16" r="6.5" />
            <path d="M7.5 35a12.5 12.5 0 0 1 25 0" />
          </svg>
        }
        isContactTyping={drafts.you !== ""}
        messages={messages}
        isAnimated={canMove}
      >
        <div className={styles.composer} aria-hidden="true">
          <span className={styles.field}>
            <span className={`${styles.draft} ${drafts.akshit ? "" : styles.isEmpty}`}>
              <span>
                {drafts.akshit || "Message"}
                {drafts.akshit ? <Caret /> : null}
              </span>
            </span>
          </span>
          <span className={styles.button}>
            <SendIcon />
          </span>
        </div>
      </Phone>
    </div>
  );
}
