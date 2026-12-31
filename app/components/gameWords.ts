export type Bot = "meera" | "kabir";
export type PlayerId = Bot | "akshit" | "you";

/** Drawn on paper that is 400 wide and 300 high. */
export type Stroke = { d: string; color: string; width: number };

export type Drawing = {
  text: string;
  strokes: Stroke[];
  /** Wrong guesses, and when they come in. */
  misses: { by: Bot; text: string; at: number }[];
  /** Who gets it, in this order. */
  solvers: [Bot, Bot];
  /** Guesses that deserve a hint instead of a plain miss. */
  near?: { words: string[]; hint: string };
};

const INK = "#1b2140";

/** What Akshit draws. */
export const DRAWINGS: Drawing[] = [
  {
    text: "python",
    strokes: [
      {
        d: "M52 214C70 156 118 146 142 190C166 236 214 246 234 196C252 150 276 118 322 122",
        color: "#22a06b",
        width: 24,
      },
      { d: "M312 116C330 100 364 106 364 126C364 146 330 148 314 134M324 124L350 124M326 132L350 131", color: "#22a06b", width: 17 },
      { d: "M66.3 172.1L77.9 183.2M110.6 155.3L107.9 171.1M148.1 184.4L134.2 192.4M172 213.6L162.9 226.8M204 219.3L209.9 234.2M226.5 193.3L241.3 199.3M245.5 154.6L259 163.3M277.6 122.9L285.4 136.8", color: "#fbbf24", width: 6 },
      { d: "M344 117L344.2 117", color: "#fff", width: 11 },
      { d: "M346 118L346.2 118", color: INK, width: 5 },
      { d: "M371 128C380 130 386 129 394 124M385 129L394 136", color: "#ef4444", width: 3.5 },
    ],
    misses: [
      { by: "kabir", text: "noodles", at: 2300 },
      { by: "meera", text: "river?", at: 3700 },
      { by: "kabir", text: "snake", at: 6900 },
    ],
    solvers: ["meera", "kabir"],
    near: { words: ["snake", "a snake", "cobra", "anaconda"], hint: "Very close. Think of code." },
  },
  {
    text: "samosa",
    strokes: [
      {
        d: "M196 84L212 92L180 116L228 118L162 144L244 144L144 172L260 170L126 200L278 198L116 222L288 222",
        color: "#f3b04b",
        width: 19,
      },
      {
        d: "M202 56C190 56 182 72 172 90L98 212C88 232 94 242 114 242L290 240C308 240 312 230 302 212L230 84C220 66 212 56 202 56Z",
        color: "#a85b12",
        width: 7,
      },
      { d: "M116 240L128 226L141 240L154 226L167 240L180 226L193 240L206 226L219 240L232 226L245 240L258 226L271 240L284 227", color: "#a85b12", width: 4.5 },
      { d: "M322 214C324 252 382 252 384 214ZM334 224L372 224", color: "#4d9f2c", width: 6 },
    ],
    misses: [
      { by: "meera", text: "mountain", at: 2600 },
      { by: "kabir", text: "pyramid", at: 4100 },
      { by: "meera", text: "pizza slice", at: 6200 },
    ],
    solvers: ["kabir", "meera"],
  },
  {
    text: "chai",
    strokes: [
      { d: "M138 112C138 92 262 92 262 112C262 132 138 132 138 112Z", color: INK, width: 6 },
      { d: "M138 114L156 238C160 256 240 256 244 238L262 114", color: INK, width: 6 },
      {
        d: "M154 146L246 144L158 164L243 164L160 184L240 184L164 204L237 204L168 224L232 224L172 238L228 238",
        color: "#c5853f",
        width: 15,
      },
      { d: "M172 80C160 64 184 54 172 34M202 78C190 60 214 50 202 28M232 80C220 64 244 54 232 34", color: "#8fa0b8", width: 5.5 },
    ],
    misses: [
      { by: "kabir", text: "bucket", at: 2500 },
      { by: "meera", text: "drum", at: 3900 },
      { by: "kabir", text: "coffee", at: 7000 },
    ],
    solvers: ["meera", "kabir"],
    near: { words: ["tea", "cup of tea", "masala tea", "coffee"], hint: "Close. Say it in Hindi." },
  },
  {
    text: "kite",
    strokes: [
      { d: "M202 38L290 116L206 216L118 118Z", color: INK, width: 6 },
      { d: "M196 60L208 62L176 84L204 88L156 108L202 112L138 122L202 130L158 146L202 150L178 172L203 176", color: "#f472b6", width: 14 },
      { d: "M214 66L222 68L212 92L246 90L212 114L270 112L212 136L256 134L212 158L238 156L211 182L218 184", color: "#60a5fa", width: 14 },
      { d: "M202 38L206 216M118 118L290 116", color: INK, width: 4 },
      { d: "M206 216C232 232 184 248 214 264C238 276 262 264 286 280", color: INK, width: 3.5 },
      { d: "M196 240L222 250M222 238L198 254M244 262L266 276M268 260L246 280", color: "#f59e0b", width: 6 },
    ],
    misses: [
      { by: "meera", text: "diamond", at: 2100 },
      { by: "kabir", text: "sweet?", at: 4600 },
    ],
    solvers: ["kabir", "meera"],
  },
];

/** What the visitor gets to draw. The first one goes on Akshit's face. */
export const TURNS: { text: string; misses: [string, string]; hasFace?: boolean }[] = [
  { text: "moustache", misses: ["eyebrow number three", "a very flat bird"], hasFace: true },
  { text: "fish", misses: ["an eye", "leaf"] },
  { text: "house", misses: ["arrow", "envelope"] },
  { text: "sun", misses: ["fried egg", "flower"] },
];
