"use client";

import Image from "next/image";
import type { CSSProperties, FormEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./GameDemo.module.css";
import type { Bot, PlayerId } from "./gameWords";
import { DRAWINGS, TURNS } from "./gameWords";
import SketchPad from "./SketchPad";
import { useMotionAllowed } from "./useMotionAllowed";

type Line =
  | { id: number; kind: "guess"; by: PlayerId; text: string }
  | { id: number; kind: "solved"; by: PlayerId; points: number; isFirst: boolean }
  | { id: number; kind: "note"; text: string };

type Game = {
  /** Akshit draws, the visitor draws, or the word is shown. */
  phase: "watch" | "draw" | "reveal";
  drawer: "akshit" | "you";
  drawing: number;
  turn: number;
  solved: PlayerId[];
  hints: number;
  scores: Record<PlayerId, number>;
  /** Points from this round, shown next to the score. */
  gains: Partial<Record<PlayerId, number>>;
  log: Line[];
};

const NAMES: Record<PlayerId, string> = { akshit: "Akshit", meera: "Meera", kabir: "Kabir", you: "You" };
const PLAYERS: PlayerId[] = ["akshit", "meera", "kabir", "you"];
const NO_SCORES: Record<PlayerId, number> = { akshit: 0, meera: 0, kabir: 0, you: 0 };
const PENS = [
  { name: "Navy", value: "#1b2140" },
  { name: "Orange", value: "#f59e0b" },
  { name: "Teal", value: "#14b8a6" },
  { name: "Blue", value: "#3b82f6" },
  { name: "Pink", value: "#ec4899" },
  { name: "Lime", value: "#84cc16" },
];

const SOLVE_POINTS = [150, 100, 70];
const DRAWER_POINTS = 40;
const LOG_LENGTH = 8;

/** Times in a round, in milliseconds. */
const SKETCH_MS = 7600;
const LIFT_MS = 130;
const SOLVES_AT = [8700, 10600];
const HINTS_AT = [7600, 13500, 18500];
const WATCH_LIMIT_MS = 26000;
const DRAW_LIMIT_MS = 45000;
const NO_INK_LIMIT_MS = 20000;
const REVEAL_MS = 3600;
/** The others hold back this long when the visitor is playing, so there is a fair chance to be first. */
const PATIENCE_MS = 9000;
const PLAYING_MS = 30000;

/** How much the visitor has drawn, in paper heights, before the next guess comes in. */
const GUESSES_AT_INK = [0.3, 0.7, 1.15, 1.6];
const GUESS_GAP_MS = 1300;

const START: Game = {
  phase: "watch",
  drawer: "akshit",
  drawing: 0,
  turn: 0,
  solved: [],
  hints: 0,
  scores: NO_SCORES,
  gains: {},
  log: [{ id: 0, kind: "note", text: "Akshit is drawing. What is it?" }],
};

const tidy = (guess: string) => guess.trim().toLowerCase().replace(/\s+/g, " ");

/** True when one letter is wrong, missing or too many. */
function isOneLetterOff(guess: string, word: string) {
  if (Math.abs(guess.length - word.length) > 1 || guess === word) {
    return false;
  }
  let start = 0;
  while (start < guess.length && guess[start] === word[start]) {
    start += 1;
  }
  let end = 0;
  while (end < Math.min(guess.length, word.length) - start && guess.at(-1 - end) === word.at(-1 - end)) {
    end += 1;
  }
  return Math.max(guess.length, word.length) - start - end <= 1;
}

/** Shows one letter in the middle first, then the outer ones. */
const hintedLetters = (word: string, count: number) =>
  [Math.floor(word.length / 2), 0, word.length - 1].slice(0, Math.min(count, word.length - 2));

function Avatar({ player }: { player: PlayerId }) {
  if (player === "akshit") {
    return <Image src="/hero/avatar.webp" alt="" width={96} height={96} />;
  }
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {player === "meera" ? <path className={styles.hair} d="M7 24C4 6 36 6 33 24C31 15 27 13 20 13S9 15 7 24ZM15 7A5 5 0 0 1 25 7" /> : null}
      {player === "kabir" ? <path className={styles.hair} d="M8 17C8 5 32 5 32 17C27 12 13 12 8 17Z" /> : null}
      <circle cx="14.5" cy="21" r="2" />
      <circle cx="25.5" cy="21" r="2" />
      {player === "kabir" ? <path d="M9.5 21a5 5 0 1 0 10 0a5 5 0 1 0-10 0M20.5 21a5 5 0 1 0 10 0a5 5 0 1 0-10 0" /> : null}
      <path d="M14.5 28.5C17 31.5 23 31.5 25.5 28.5" />
    </svg>
  );
}

/** Akshit without his moustache. The visitor's first job is to give it back. */
const Face = () => (
  <g className={styles.face} transform="translate(82 10) scale(0.635)">
    <path d="M118 272C96 250 88 204 101 172C92 146 106 122 126 118C119 95 141 79 166 88C174 55 210 29 236 35C262 41 263 63 252 81C284 55 334 65 338 100C340 120 331 135 318 142C345 166 344 226 322 256" />
    <path d="M118 272C126 262 134 228 150 168C190 190 232 150 284 168C287 206 286 240 292 270C300 268 304 262 306 252" />
    <path d="M120 246C96 226 72 246 74 280C76 312 100 328 122 320M292 250C316 228 342 246 340 282C338 312 314 330 288 322" />
    <path d="M118 272C116 340 152 402 206 403C260 402 294 344 292 270M186 401L180 438M232 398L238 438" />
    <ellipse cx="172" cy="246" rx="24" ry="27" />
    <ellipse cx="238" cy="248" rx="24" ry="27" />
    <path d="M150 322C168 356 236 358 260 322" />
    <path className={styles.solid} d="M142 200C146 184 176 178 190 186C194 194 188 202 176 201C162 200 152 206 146 208C142 208 141 204 142 200Z" />
    <path className={styles.solid} d="M224 190C230 180 258 188 270 204C274 212 270 218 264 216C254 208 240 204 230 203C222 202 221 196 224 190Z" />
    <circle className={styles.solid} cx="176" cy="246" r="8" />
    <circle className={styles.solid} cx="236" cy="248" r="8" />
    <ellipse className={styles.nose} cx="202" cy="292" rx="37" ry="32" />
  </g>
);

/**
 * A small room of the drawing game. Akshit draws, Meera and Kabir guess, and whoever is first gets
 * the most points. The visitor can guess along at any moment, and then gets a turn to draw.
 * The other players are scripted.
 */
export default function GameDemo() {
  const stageRef = useRef<HTMLDivElement>(null);
  const strokesRef = useRef<(SVGPathElement | null)[]>([]);
  const penRef = useRef<SVGGElement>(null);
  const tagRef = useRef<SVGGElement>(null);
  const timerRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const gameRef = useRef(START);
  const lineIdRef = useRef(1);
  const playingUntilRef = useRef(0);
  const clockRef = useRef(0);
  /** How many scripted guesses of this round are out, and when the last one came. */
  const scriptRef = useRef({ step: 0, last: 0 });
  const inkRef = useRef({ length: 0, last: 0 });

  const canMove = useMotionAllowed();
  const [isInView, setIsInView] = useState(false);
  const [game, setGame] = useState(START);
  const [guess, setGuess] = useState("");
  const [pen, setPen] = useState(PENS[0].value);
  const [sheet, setSheet] = useState(0);

  const commit = useCallback((change: Partial<Game>) => {
    gameRef.current = { ...gameRef.current, ...change };
    setGame(gameRef.current);
  }, []);

  const isPlaying = () => performance.now() < playingUntilRef.current;
  const stayInGame = () => {
    playingUntilRef.current = performance.now() + PLAYING_MS;
  };

  type NewLine = Line extends infer L ? (L extends Line ? Omit<L, "id"> : never) : never;
  const say = useCallback(
    (line: NewLine) => {
      const entry = { ...line, id: lineIdRef.current++ } as Line;
      commit({ log: [...gameRef.current.log.slice(1 - LOG_LENGTH), entry] });
    },
    [commit],
  );

  const solve = useCallback(
    (player: PlayerId) => {
      const { solved, scores, gains, drawer } = gameRef.current;
      const points = SOLVE_POINTS[solved.length];
      const drawerGain = (gains[drawer] ?? 0) + DRAWER_POINTS;
      commit({
        solved: [...solved, player],
        scores: { ...scores, [player]: scores[player] + points, [drawer]: scores[drawer] + DRAWER_POINTS },
        gains: { ...gains, [player]: points, [drawer]: drawerGain },
      });
      say({ kind: "solved", by: player, points, isFirst: solved.length === 0 });
    },
    [commit, say],
  );

  const beginRound = useCallback(
    (change: Partial<Game>, note: string) => {
      clockRef.current = 0;
      scriptRef.current = { step: 0, last: 0 };
      inkRef.current = { length: 0, last: 0 };
      commit({ solved: [], hints: 0, gains: {}, ...change });
      say({ kind: "note", text: note });
    },
    [commit, say],
  );

  const watch = useCallback(
    (drawing: number) => {
      // A new game starts after the last drawing, unless the visitor is in the middle of one.
      const isNewGame = drawing % DRAWINGS.length === 0 && !isPlaying();
      beginRound(
        { phase: "watch", drawer: "akshit", drawing, ...(isNewGame ? { scores: NO_SCORES, log: [] } : null) },
        "Akshit is drawing. What is it?",
      );
    },
    [beginRound],
  );

  const giveTurn = useCallback(() => {
    setSheet((current) => current + 1);
    beginRound({ phase: "draw", drawer: "you" }, "Your turn to draw. They can't see the word.");
  }, [beginRound]);

  const reveal = useCallback(() => {
    clockRef.current = 0;
    commit({ phase: "reveal" });
  }, [commit]);

  const goOn = useCallback(() => {
    const { drawer, drawing, turn } = gameRef.current;
    if (drawer === "akshit" && isPlaying()) {
      giveTurn();
      return;
    }
    if (drawer === "you") {
      commit({ turn: turn + 1 });
    }
    watch(drawing + 1);
  }, [commit, giveTurn, watch]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // The clock of the room. It only runs while the room is on screen.
  useEffect(() => {
    if (!isInView) {
      return;
    }

    /** Draws the picture up to this moment and puts the pen where the line ends. */
    const sketch = (time: number) => {
      const paths = strokesRef.current.filter((path) => path !== null);
      const lengths = paths.map((path) => Math.max(path.getTotalLength(), 6));
      const total = lengths.reduce((sum, length) => sum + length, 0);
      const speed = total / (SKETCH_MS - LIFT_MS * (paths.length - 1));
      let left = time;
      let tip: SVGPathElement | null = null;
      let tipAt = 0;

      paths.forEach((path, index) => {
        const drawn = Math.max(0, Math.min(1, (left * speed) / lengths[index]));
        path.style.visibility = drawn > 0 ? "visible" : "hidden";
        path.style.strokeDashoffset = String(1 - drawn);
        if (drawn > 0) {
          tip = path;
          tipAt = drawn;
        }
        left -= lengths[index] / speed + LIFT_MS;
      });

      const penGroup = penRef.current;
      if (penGroup) {
        const isDone = time > SKETCH_MS + 300;
        penGroup.style.opacity = tip && !isDone ? "1" : "0";
        if (tip) {
          const path = tip as SVGPathElement;
          const point = path.getPointAtLength(path.getTotalLength() * tipAt);
          penGroup.setAttribute("transform", `translate(${point.x} ${point.y})`);
          // Near the right edge the name slides up over the pen, so it stays on the paper and off the drawing.
          const tagX = Math.min(30, 348 - point.x);
          tagRef.current?.setAttribute("transform", `translate(${tagX} ${-34 - Math.min(14, 30 - tagX)})`);
        }
      }
    };

    const showTime = (share: number) => {
      if (timerRef.current) {
        timerRef.current.style.transform = `scaleX(${Math.max(0, 1 - share)})`;
        timerRef.current.classList.toggle(styles.isLate, share > 0.72);
      }
    };

    const tickWatch = (clock: number) => {
      const { drawing, solved, hints } = gameRef.current;
      const word = DRAWINGS[drawing % DRAWINGS.length];
      const script = scriptRef.current;
      sketch(clock);
      showTime(clock / WATCH_LIMIT_MS);

      if (script.step < word.misses.length) {
        const miss = word.misses[script.step];
        if (clock >= miss.at) {
          script.step += 1;
          say({ kind: "guess", by: miss.by, text: miss.text });
        }
      } else {
        const solver = script.step - word.misses.length;
        const wait = isPlaying() ? PATIENCE_MS : 0;
        if (solver < word.solvers.length && clock >= SOLVES_AT[solver] + wait) {
          script.step += 1;
          solve(word.solvers[solver]);
        }
      }

      if (hints < HINTS_AT.length && clock >= HINTS_AT[hints]) {
        commit({ hints: hints + 1 });
      }

      const botsAreDone = word.solvers.every((bot) => solved.includes(bot));
      const everyoneIsDone = botsAreDone && (solved.includes("you") || !isPlaying());
      if (everyoneIsDone || clock >= WATCH_LIMIT_MS) {
        reveal();
      }
    };

    const tickDraw = (clock: number) => {
      const { turn, solved } = gameRef.current;
      const { misses } = TURNS[turn % TURNS.length];
      const script = scriptRef.current;
      const ink = inkRef.current;
      showTime(clock / DRAW_LIMIT_MS);

      const bots: Bot[] = turn % 2 === 0 ? ["kabir", "meera"] : ["meera", "kabir"];
      const hasEnough = ink.length >= GUESSES_AT_INK[script.step];
      const hasStopped = ink.length > 0.12 && clock - ink.last > 2200;
      if (script.step < 4 && (hasEnough || hasStopped) && clock - script.last > GUESS_GAP_MS) {
        const bot = bots[script.step % 2];
        if (script.step < 2) {
          say({ kind: "guess", by: bot, text: misses[script.step] });
        } else {
          solve(bots[3 - script.step]);
        }
        script.step += 1;
        script.last = clock;
      }

      const isOver = solved.length === 2 || clock >= DRAW_LIMIT_MS || (ink.length === 0 && clock >= NO_INK_LIMIT_MS);
      if (isOver) {
        reveal();
      }
    };

    let request = 0;
    let previous = performance.now();
    const tick = (time: number) => {
      const { phase } = gameRef.current;
      // Without motion the finished drawing just waits for a guess.
      if (canMove || phase !== "watch") {
        clockRef.current += Math.min(100, Math.max(0, time - previous));
      }
      previous = time;

      if (phase === "reveal") {
        if (clockRef.current >= REVEAL_MS) {
          goOn();
        }
      } else if (phase === "draw") {
        tickDraw(clockRef.current);
      } else if (canMove) {
        tickWatch(clockRef.current);
      }
      request = requestAnimationFrame(tick);
    };

    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [isInView, canMove, commit, goOn, reveal, say, solve]);

  const isWatching = game.drawer === "akshit";
  const picture = DRAWINGS[game.drawing % DRAWINGS.length];
  const turn = TURNS[game.turn % TURNS.length];
  const word = isWatching ? picture.text : turn.text;
  const hasSolved = game.solved.includes("you");
  const canGuess = game.phase === "watch" && !hasSolved;
  const shown = hintedLetters(word, game.hints);
  const isOpen = game.phase === "reveal" || !isWatching || hasSolved;
  const ranking = [...PLAYERS].sort((a, b) => game.scores[b] - game.scores[a]);

  const handleGuess = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = tidy(guess);
    if (!text || !canGuess) {
      return;
    }

    stayInGame();
    setGuess("");
    if (text === word) {
      solve("you");
      if (!canMove) {
        reveal();
      }
      return;
    }
    say({ kind: "guess", by: "you", text });
    if (picture.near?.words.includes(text)) {
      say({ kind: "note", text: picture.near.hint });
    } else if (isOneLetterOff(text, word)) {
      say({ kind: "note", text: "One letter off. So close." });
    }
  };

  const takePen = () => {
    stayInGame();
    giveTurn();
  };

  const skip = () => {
    commit({ turn: game.turn + 1 });
    watch(game.drawing + 1);
  };

  let placeholder = "What is it?";
  if (!isWatching) {
    placeholder = "They're guessing yours";
  } else if (hasSolved) {
    placeholder = "You got it";
  } else if (game.phase === "reveal") {
    placeholder = "Next one is coming";
  }

  return (
    <div className={styles.stage} ref={stageRef}>
      <div>
        <p className={styles.heading}>
          Round {(game.drawing % DRAWINGS.length) + 1} of {DRAWINGS.length}
        </p>
        <ol className={styles.players} style={{ "--count": PLAYERS.length } as CSSProperties}>
          {PLAYERS.map((player) => {
            const gain = game.gains[player];
            let role = "guessing";
            if (player === game.drawer) {
              role = "drawing";
            } else if (game.solved.includes(player)) {
              role = "got it";
            } else if (player === "akshit") {
              role = "watching";
            }
            return (
              <li
                key={player}
                className={`${styles.player} ${game.solved.includes(player) ? styles.hasSolved : ""}`}
                style={{ "--rank": ranking.indexOf(player) } as CSSProperties}
              >
                <span className={`${styles.avatar} ${styles[player]}`}>
                  <Avatar player={player} />
                </span>
                <span className={styles.who}>
                  <span>{NAMES[player]}</span>
                  <span className={styles.role}>{role}</span>
                </span>
                <span className={styles.score}>
                  {game.scores[player]}
                  {gain ? (
                    <em key={`${game.phase}-${gain}`} className={styles.gain}>
                      +{gain}
                    </em>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className={styles.table}>
        <div className={styles.top}>
          <p className={styles.task}>
            {game.phase === "reveal" ? "It was" : isWatching ? "Akshit is drawing" : "Your turn, draw a"}
          </p>
          <p className={styles.word} role="img" aria-label={isOpen ? word : `${word.length} letters`}>
            {word.split("").map((letter, index) => (
              <span key={`${word}-${index}`} style={{ "--at": index } as CSSProperties} aria-hidden="true">
                {isOpen || shown.includes(index) ? <b>{letter}</b> : "\u00a0"}
              </span>
            ))}
          </p>
        </div>

        <div className={`${styles.paper} ${isWatching ? "" : styles.isYours}`}>
          <span className={styles.timer} ref={timerRef} aria-hidden="true" />
          <svg viewBox="0 0 400 300" aria-hidden="true">
            {isWatching ? (
              <g key={game.drawing}>
                {picture.strokes.map((stroke, index) => (
                  <path
                    key={stroke.d}
                    ref={(path) => {
                      strokesRef.current[index] = path;
                      strokesRef.current.length = picture.strokes.length;
                    }}
                    d={stroke.d}
                    pathLength={1}
                    strokeDasharray={1}
                    stroke={stroke.color}
                    strokeWidth={stroke.width}
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            ) : null}
            {!isWatching && turn.hasFace ? <Face /> : null}
            {isWatching && canMove ? (
              <g ref={penRef} className={styles.pen}>
                <path d="M0 0L4 -13L20 -29L29 -20L13 -4Z" />
                <g ref={tagRef} transform="translate(30 -34)">
                  <rect x="0" y="-15" width="50" height="21" rx="10.5" />
                  <text x="25" y="0">
                    Akshit
                  </text>
                </g>
              </g>
            ) : null}
          </svg>
          {isWatching ? null : (
            <SketchPad
              key={sheet}
              className={styles.pad}
              color={pen}
              label={`Paper for drawing a ${turn.text}`}
              onInk={(length) => {
                stayInGame();
                inkRef.current.length += length;
                inkRef.current.last = clockRef.current;
              }}
            />
          )}
        </div>

        <div className={styles.tools}>
          {isWatching ? (
            <button type="button" className={styles.action} onClick={takePen}>
              Let me draw
            </button>
          ) : (
            <>
              <span className={styles.pens} role="group" aria-label="Pen colour">
                {PENS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.name}
                    aria-pressed={pen === option.value}
                    style={{ "--pen": option.value } as CSSProperties}
                    onClick={() => setPen(option.value)}
                  />
                ))}
              </span>
              <span className={styles.actions}>
                <button type="button" className={styles.action} onClick={() => setSheet((current) => current + 1)}>
                  Clear
                </button>
                <button type="button" className={styles.action} onClick={skip}>
                  Skip
                </button>
              </span>
            </>
          )}
        </div>
      </div>

      <div className={styles.side}>
        <p className={styles.heading}>Guesses</p>
        <div className={styles.chat}>
          <ol className={styles.log} aria-live="off">
            {game.log.map((line) => (
              <li key={line.id} className={styles[line.kind]}>
                <div>
                  {line.kind === "note" ? <p>{line.text}</p> : null}
                  {line.kind === "guess" ? (
                    <p>
                      <span className={styles[`${line.by}Name`]}>{NAMES[line.by]}</span> {line.text}
                    </p>
                  ) : null}
                  {line.kind === "solved" ? (
                    <p>
                      {NAMES[line.by]} got it {line.isFirst ? "first" : "too"} <b>+{line.points}</b>
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
          <form className={styles.answer} onSubmit={handleGuess}>
            <input
              ref={inputRef}
              value={guess}
              onChange={(event) => {
                stayInGame();
                setGuess(event.target.value);
              }}
              onFocus={stayInGame}
              readOnly={!canGuess}
              aria-label="Your guess"
              placeholder={placeholder}
              maxLength={24}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="send"
            />
            <button type="submit" aria-label="Send guess">
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M3.5 10H16M10.5 4.5L16 10L10.5 15.5" />
              </svg>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
