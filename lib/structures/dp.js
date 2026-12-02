// CSS 343 unified library — structures/dp.js
// Dynamic-programming demos traced onto the shared MatrixRenderer: memoized
// and naive Fibonacci (a 1-row memo / a 2-row value+times race pair), plus
// rod cutting (best[] over every first cut, with the cut[] row its traceback
// reads back), and three classic table fills — LCS (longest common
// subsequence), 0/1 knapsack, and edit (Levenshtein) distance. Each fill
// highlights the ACTIVE cell being computed and the FROM cells its recurrence
// reads; a final traceback walks PATH cells back from the answer cell to
// recover the cuts, the LCS string, the chosen knapsack items, or the edit
// script. Uncomputed interior cells render blank
// ("") until their step fills them in. snapshot()/inorder() report the
// last-run table so the shared FullDemo chrome has something to show at rest.

import { Tracer } from "../core/tracer.js";
import { parseSequence } from "../core/sequence.js";

const grid = (rows, cols, fill = "") => Array.from({ length: rows }, () => new Array(cols).fill(fill));
const cloneRows = (cells) => cells.map((r) => r.slice());

const DEFAULT_ITEMS = [
  { name: "A", w: 2, v: 3 },
  { name: "B", w: 3, v: 4 },
  { name: "C", w: 4, v: 5 },
  { name: "D", w: 5, v: 6 },
];

// The knapsack table is (items+1) x (capacity+1), so both dimensions are read
// off the input directly. These caps are about LEGIBILITY, not correctness: past
// them the cells are too small to read from the back of a room, which defeats
// the point of watching the fill.
export const KNAP_MAX_ITEMS = 8;
export const KNAP_MAX_W = 24;

/** parseKnapsack(spec) — the demo's item-set mini-language.
 *
 *  Two spellings, both ending in an optional "-> capacity":
 *
 *    "2/3, 3/4, 4/5, 5/6 -> 5"          literal weight/value PAIRS
 *    "w=1..12:2, v=(2,5,7,13,15,16) -> 23"   two generated columns
 *
 *  Pairs are the primary form because the pairing IS the concept: every cell
 *  asks "take this item or skip it", and an item is a weight welded to a value.
 *  The two-column form exists for generating a big instance quickly, and there
 *  the lengths must match exactly -- padding or truncating would silently change
 *  the problem, which is worse than refusing.
 *
 *  Both columns accept the shared sequence syntax (ranges, ordered lists), so
 *  "w=1..12:2:RAND" works. Note that ordering the two columns independently
 *  scrambles which value belongs to which weight; that is the caller's business.
 *
 *  @returns {{items:Array, W:number, error:string|null, notes:string[]}}
 */
export function parseKnapsack(spec, dfltItems = DEFAULT_ITEMS) {
  const notes = [];
  const raw = String(spec ?? "").trim();
  const fail = (error) => ({ items: dfltItems, W: 5, error, notes });
  if (!raw) return { items: dfltItems, W: 5, error: null, notes };

  // split off "-> capacity" (also accepts a plain ">" or "→")
  let body = raw, capText = null;
  const arrow = raw.match(/^([\s\S]*?)\s*(?:->|→|=>)\s*(.*)$/);
  if (arrow) { body = arrow[1].trim(); capText = arrow[2].trim(); }

  let weights, values;
  if (/(^|,)\s*[wv]\s*=/i.test(body)) {
    // two-column form: split ONLY at a comma that introduces the other column,
    // so the commas inside "(2,5,7)" and inside a bare list stay put
    const parts = body.split(/,\s*(?=[wv]\s*=)/i);
    const col = {};
    for (const part of parts) {
      const m = part.match(/^\s*([wv])\s*=\s*([\s\S]*)$/i);
      if (!m) return fail(`cannot read "${part.trim()}": expected w=… or v=…`);
      const k = m[1].toLowerCase();
      if (col[k]) return fail(`${k}= given twice`);
      col[k] = parseSequence(m[2].trim());
    }
    if (!col.w || !col.v) return fail("the two-column form needs both w=… and v=…");
    weights = col.w; values = col.v;
    if (weights.length !== values.length)
      return fail(`${weights.length} weight${weights.length === 1 ? "" : "s"} but `
        + `${values.length} value${values.length === 1 ? "" : "s"}: the columns must be the same length`);
  } else {
    // pair form: "2/3, 3/4, ..."
    const toks = body.split(",").map((t) => t.trim()).filter(Boolean);
    if (!toks.length) return fail("no items");
    weights = []; values = [];
    for (const tok of toks) {
      const m = tok.match(/^(-?\d+)\s*\/\s*(-?\d+)$/);
      if (!m) return fail(`cannot read the item "${tok}": write each one as weight/value, e.g. 3/4`);
      weights.push(Number(m[1])); values.push(Number(m[2]));
    }
  }

  let items = weights.map((w, i) => ({ w, v: values[i] }));
  const bad = items.filter((it) => !(it.w >= 1) || !(it.v >= 0)).length;
  items = items.filter((it) => it.w >= 1 && it.v >= 0);
  if (bad) notes.push(`dropped ${bad} item${bad === 1 ? "" : "s"} (weight must be ≥ 1, value ≥ 0)`);
  if (!items.length) return fail("no usable items: weights must be ≥ 1 and values ≥ 0");
  if (items.length > KNAP_MAX_ITEMS) {
    notes.push(`kept the first ${KNAP_MAX_ITEMS} of ${items.length} items so the table stays readable`);
    items = items.slice(0, KNAP_MAX_ITEMS);
  }
  items = items.map((it, i) => ({ name: String.fromCharCode(65 + i), w: it.w, v: it.v }));

  const total = items.reduce((s, it) => s + it.w, 0);
  let W;
  if (capText == null || capText === "") {
    W = Math.max(1, Math.floor(total / 2));
    notes.push(`no capacity given, using ⌊total weight / 2⌋ = ${W}`);
  } else if (!/^\d+$/.test(capText)) {
    return fail(`"${capText}" is not a capacity: it must be a whole number`);
  } else {
    W = parseInt(capText, 10);
  }
  if (W > total) { notes.push(`capacity ${W} exceeds the total weight ${total}, so everything fits`); }
  if (W > KNAP_MAX_W) { notes.push(`capacity capped at ${KNAP_MAX_W} so the columns stay readable`); W = KNAP_MAX_W; }
  W = Math.max(1, W);

  return { items, W, error: null, notes };
}

// Matrix chain: at most 8 matrices (9 dimensions), so both triangles stay
// readable on a slide; a dimension is a whole number 1..999.
export const MC_MAX_MATRICES = 8;
export const MC_MAX_DIM = 999;
const SUB = "₀₁₂₃₄₅₆₇₈₉";
const sub = (k) => String(k).split("").map((d) => SUB[+d]).join("");
const fmt = (v) => (Number.isFinite(v) ? v.toLocaleString("en-US") : "∞");

/** parseChain("4 10 3 12 5") → { p, error, notes }: the dimension list p0..pn,
 *  where A_i is p(i-1) x p(i). A bad entry is an error, not a guess. */
export function parseChain(text) {
  const parts = String(text ?? "").trim().split(/[\s,]+/).filter(Boolean);
  const notes = [];
  if (parts.length < 2) return { p: null, error: "give at least two dimensions (one matrix is p0 p1)", notes };
  const bad = parts.find((x) => !/^\d+$/.test(x) || +x < 1);
  if (bad != null) return { p: null, error: `"${bad}" is not a dimension: each must be a whole number of at least 1`, notes };
  let p = parts.map(Number);
  if (p.length > MC_MAX_MATRICES + 1) {
    notes.push(`kept the first ${MC_MAX_MATRICES} matrices so the tables stay readable`);
    p = p.slice(0, MC_MAX_MATRICES + 1);
  }
  if (p.some((x) => x > MC_MAX_DIM)) {
    notes.push(`dimensions capped at ${MC_MAX_DIM}`);
    p = p.map((x) => Math.min(x, MC_MAX_DIM));
  }
  return { p, error: null, notes };
}

/** The untraced reference: m and s, 1-based, filled by range length exactly as
 *  the slide's C++ (strict <, so a tie keeps the smallest k), plus the order. */
export function matrixChainTable(p) {
  const n = p.length - 1;
  const m = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
  const s = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
  for (let L = 2; L <= n; L++) {
    for (let i = 1; i + L - 1 <= n; i++) {
      const j = i + L - 1; m[i][j] = Infinity;
      for (let k = i; k < j; k++) {
        const c = m[i][k] + m[k + 1][j] + p[i - 1] * p[k] * p[j];
        if (c < m[i][j]) { m[i][j] = c; s[i][j] = k; }
      }
    }
  }
  const order = (i, j) => (i === j ? `A${sub(i)}` : `(${order(i, s[i][j])}${order(s[i][j] + 1, j)})`);
  return { n, m, s, cost: n >= 1 ? m[1][n] : 0, order: n >= 1 ? order(1, n) : "" };
}

// LIS: at most 14 values, so the three rows stay readable on a slide.
export const LIS_MAX = 14;

/** parseList("3 1 4 1 5") → { a, error, notes }: integers, spaces or commas. */
export function parseList(text) {
  const parts = String(text ?? "").trim().split(/[\s,]+/).filter(Boolean);
  const notes = [];
  if (!parts.length) return { a: null, error: "give at least one number", notes };
  const bad = parts.find((x) => !/^-?\d+$/.test(x));
  if (bad != null) return { a: null, error: `"${bad}" is not a whole number`, notes };
  let a = parts.map(Number);
  if (a.length > LIS_MAX) { notes.push(`kept the first ${LIS_MAX} values so the table stays readable`); a = a.slice(0, LIS_MAX); }
  return { a, error: null, notes };
}

/** The untraced reference, exactly the slide's C++: dp[i] = the longest strictly
 *  increasing subsequence ENDING at i, from[i] its predecessor (-1: none; the
 *  first winning j is kept), and the read-back from the FIRST index of max dp. */
export function lisTable(a) {
  const n = a.length, dp = new Array(n).fill(1), from = new Array(n).fill(-1);
  let best = 0, end = -1;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) if (a[j] < a[i] && dp[j] + 1 > dp[i]) { dp[i] = dp[j] + 1; from[i] = j; }
    if (dp[i] > best) { best = dp[i]; end = i; }
  }
  const seq = [];
  for (let k = end; k !== -1; k = from[k]) seq.push(a[k]);
  return { dp, from, best, end, seq: seq.reverse() };
}

/** Coin change, the fewest coins with as many of each value as needed. The parser keeps
 *  the order the coins are written in (the C++ tries them in that order), drops repeats,
 *  and caps the table so it stays readable. */
export const COIN_MAX_AMOUNT = 15, COIN_MAX_COINS = 6;
export function parseCoins(coinsText, amountText) {
  const notes = [];
  const parts = String(coinsText ?? "").trim().split(/[\s,{}]+/).filter(Boolean);
  if (!parts.length) return { coins: null, A: null, error: "give at least one coin value", notes };
  const bad = parts.find((x) => !/^\d+$/.test(x) || +x < 1);
  if (bad != null) return { coins: null, A: null, error: `"${bad}" is not a coin value (a whole number, at least 1)`, notes };
  let coins = [];
  for (const x of parts.map(Number)) {
    if (!coins.includes(x)) coins.push(x);
    else if (!notes.includes("dropped a repeated coin")) notes.push("dropped a repeated coin");
  }
  if (coins.length > COIN_MAX_COINS) { notes.push(`kept the first ${COIN_MAX_COINS} coins`); coins = coins.slice(0, COIN_MAX_COINS); }
  const at = String(amountText ?? "").trim();
  if (!/^\d+$/.test(at)) return { coins: null, A: null, error: `"${at}" is not an amount (a whole number, 0 or more)`, notes };
  let A = +at;
  if (A > COIN_MAX_AMOUNT) { notes.push(`amount capped at ${COIN_MAX_AMOUNT} so the table stays readable`); A = COIN_MAX_AMOUNT; }
  return { coins, A, error: null, notes };
}

/** The untraced reference, exactly the slide's C++: dp[a] = the fewest coins that pay a,
 *  null where no coins sum to a (NONE in the C++); coins tried in the order given and a
 *  candidate kept only when strictly fewer, so a tie keeps the first coin. coin[a] is that
 *  winning last coin, kept for the read-back (the slide's C++ returns the count only). */
export function coinTable(coins, A) {
  const dp = new Array(A + 1).fill(null), coin = new Array(A + 1).fill(null);
  dp[0] = 0;
  for (let a = 1; a <= A; a++)
    for (const c of coins)
      if (c <= a && dp[a - c] != null && (dp[a] == null || dp[a - c] + 1 < dp[a])) { dp[a] = dp[a - c] + 1; coin[a] = c; }
  const used = [];
  if (dp[A] != null) for (let x = A; x > 0; x -= coin[x]) used.push(coin[x]);
  return { dp, coin, used };
}

/** Greedy, for contrast: the largest coin that fits, again and again. It may pay with more
 *  coins than needed, or get stuck (rest > 0) on an amount the table pays. */
export function greedyCoins(coins, A) {
  const desc = [...coins].sort((x, y) => y - x), used = [];
  let rest = A;
  while (rest > 0) {
    const c = desc.find((v) => v <= rest);
    if (c == null) break;
    used.push(c); rest -= c;
  }
  return { used, rest };
}

export class DP {
  constructor() {
    this.rows = 0; this.cols = 0; this.cells = grid(0, 0);
    this.rowLabels = null; this.colLabels = null; this.extra = {};
    this.summary = "no run yet";
  }

  build() { return this; } // DP tables have no meaningful numeric "build" input

  snapshot() { return { rows: this.rows, cols: this.cols, cells: this.cells, rowLabels: this.rowLabels, colLabels: this.colLabels, ...this.extra }; }
  inorder() { return this.summary; }

  _setTable(rows, cols, cells, rowLabels, colLabels, extra = {}) {
    this.rows = rows; this.cols = cols; this.cells = cells;
    this.rowLabels = rowLabels; this.colLabels = colLabels; this.extra = extra;
  }

  /** fib(n) — top-down MEMOIZED Fibonacci over a 1-row table. Every cache hit
      is a subtree of calls that never happens; the counters make the collapse
      visible (memo: 2n−1 calls; naive: 2·fib(n+1)−1). */
  fib(n = 10) {
    n = Math.max(2, Math.min(Math.trunc(n) || 10, 20)); // keep the memo row readable
    const t = new Tracer();
    const cells = grid(1, n + 1);
    const colLabels = []; for (let k = 0; k <= n; k++) colLabels.push(String(k));
    this._setTable(1, n + 1, cells, ["memo"], colLabels);
    const snap = () => ({ rows: 1, cols: n + 1, cells: cloneRows(cells), rowLabels: ["memo"], colLabels });
    const doneCells = () => { const out = []; for (let k = 0; k <= n; k++) if (cells[0][k] !== "") out.push([0, k]); return out; };
    let calls = 0, hits = 0;
    t.step(`fib(${n}) top-down: recurse, but WRITE every answer into memo[] and check it first`,
      { snapshot: snap(), highlight: {} });
    const go = (k) => {
      calls++; t.count("call");
      if (cells[0][k] !== "") {
        hits++; t.count("cache-hit");
        t.step(`fib(${k}): memo[${k}] = ${cells[0][k]} already known: CACHE HIT, the whole subtree of recomputation vanishes`,
          { snapshot: snap(), highlight: { active: [[0, k]], done: doneCells() } });
        return cells[0][k];
      }
      if (k <= 1) {
        cells[0][k] = k; t.count("write");
        t.step(`fib(${k}) = ${k} (base case) → memo[${k}]`,
          { snapshot: snap(), highlight: { active: [[0, k]], done: doneCells() } });
        return k;
      }
      t.step(`fib(${k}): need fib(${k - 1}) and fib(${k - 2}): recurse`,
        { snapshot: snap(), highlight: { active: [[0, k]], done: doneCells() } });
      const v = go(k - 1) + go(k - 2);
      cells[0][k] = v; t.count("write");
      t.step(`fib(${k}) = fib(${k - 1}) + fib(${k - 2}) = ${v} → memo[${k}]`,
        { snapshot: snap(), highlight: { active: [[0, k]], done: doneCells() } });
      return v;
    };
    const v = go(n);
    const naive = 2 * (function f(k) { return k <= 1 ? k : f(k - 1) + f(k - 2); })(n + 1) - 1;
    this.summary = `fib(${n}) = ${v}: ${calls} calls with the memo (${hits} cache hits) vs ${naive} calls without`;
    t.step(`done: fib(${n}) = ${v}. ${calls} calls (${hits} were instant cache hits); the UN-memoized recursion makes ${naive} calls for the same answer`,
      { snapshot: snap(), highlight: { done: doneCells() } });
    return t.trace();
  }

  /** fibNaive(n) — top-down Fibonacci with NO memo, for racing against fib(n).
      Two rows: the value of each fib(k), and how many times it has been
      computed. One frame per call, so the trace length IS the call count
      (2·fib(n+1)−1) — lockstep against the memoized trace, the gap is the
      whole story. The "times" row ends as Fibonacci numbers themselves:
      fib(k) is computed fib(n−k+1) times. */
  fibNaive(n = 10) {
    n = Math.max(2, Math.min(Math.trunc(n) || 10, 16)); // 2·fib(17)−1 = 3193 calls — keep the trace recordable
    const t = new Tracer();
    const cells = grid(2, n + 1);
    const colLabels = []; for (let k = 0; k <= n; k++) colLabels.push(String(k));
    const rowLabels = ["value", "times"];
    this._setTable(2, n + 1, cells, rowLabels, colLabels);
    const snap = () => ({ rows: 2, cols: n + 1, cells: cloneRows(cells), rowLabels, colLabels });
    const doneCells = () => { const out = []; for (let k = 0; k <= n; k++) if (cells[0][k] !== "") out.push([0, k], [1, k]); return out; };
    let calls = 0, recomputes = 0;
    t.step(`fib(${n}) naive: recurse and NEVER remember; watch the "times" row count the waste`,
      { snapshot: snap(), highlight: {} });
    const go = (k) => {
      calls++; t.count("call");
      const again = cells[0][k] !== "";
      if (again) { recomputes++; t.count("recompute"); }
      cells[1][k] = again ? cells[1][k] + 1 : 1;
      if (k <= 1) {
        cells[0][k] = k; t.count("write");
        t.step(`fib(${k}) = ${k} (base)${again ? `: for the ${cells[1][k]}th time` : ""}`,
          { snapshot: snap(), highlight: { active: [[0, k], [1, k]], done: doneCells() } });
        return k;
      }
      t.step(again
        ? `fib(${k}) AGAIN (${cells[1][k]}× now): a memo would skip this whole subtree`
        : `fib(${k}): need fib(${k - 1}) and fib(${k - 2}): recurse`,
        { snapshot: snap(), highlight: { active: [[0, k], [1, k]], done: doneCells() } });
      const v = go(k - 1) + go(k - 2);
      cells[0][k] = v; t.count("write");
      return v;
    };
    const v = go(n);
    this.summary = `naive fib(${n}) = ${v}: ${calls} calls, ${recomputes} of them recomputing a value already known`;
    t.step(`done: fib(${n}) = ${v} after ${calls} calls: ${recomputes} recomputed values a memo would have cached`,
      { snapshot: snap(), highlight: { done: doneCells() } });
    return t.trace();
  }

  /** fibTwoVar(n) — the tabulated + 2-variables version (the L14 slide code:
      a=0, b=1; n times: c=a+b, slide the window). Rendered as a table that is
      only ever TWO cells wide — Θ(1) space made visible. One frame per
      addition, so it races honestly against fib()/fibNaive(). */
  fibTwoVar(n = 10) {
    n = Math.max(2, Math.min(Math.trunc(n) || 10, 16));
    const t = new Tracer();
    const cells = grid(1, 2); cells[0][0] = 0; cells[0][1] = 1;
    const rowLabels = [""], colLabels = ["a", "b"];
    this._setTable(1, 2, cells, rowLabels, colLabels);
    const snap = () => ({ rows: 1, cols: 2, cells: cloneRows(cells), rowLabels, colLabels });
    t.count("write", 2);
    t.step(`fib(${n}) with two variables: a = 0, b = 1; the whole memory`,
      { snapshot: snap(), highlight: { done: [[0, 0], [0, 1]] } });
    let a = 0, b = 1;
    for (let i = 0; i < n; i++) {
      const c = a + b; a = b; b = c;
      t.count("add").count("write", 2);
      cells[0][0] = a; cells[0][1] = b;
      t.step(`i = ${i}: c = a + b = ${c}; slide → a = ${a}, b = ${b}`,
        { snapshot: snap(), highlight: { active: [[0, 0], [0, 1]] } });
    }
    this.summary = `fib(${n}) = ${a}: ${n} additions, never more than two cells of memory`;
    t.step(`done: return a = ${a}: ${n} additions, and the table never grew past TWO cells`,
      { snapshot: snap(), highlight: { done: [[0, 0], [0, 1]] } });
    return t.trace();
  }

  /** rodCut(prices, n) — the first OPTIMIZATION DP: best[len] = max over every
      first cut i of price[i] + best[len-i]. Three rows, so the whole method is
      on screen at once: the GIVEN price row, the best[] row being filled, and
      the cut[] row that records which first cut won — the traceback then walks
      cut[] back from n, which is why the choice is stored at all. One frame per
      CANDIDATE, so the Theta(n^2) is not asserted but counted: length len tries
      len candidates, and the trace is the triangular sum. */
  rodCut(prices = [1, 5, 8, 9], n = null) {
    const clean = (Array.isArray(prices) ? prices : []).slice(0, 12).map((p) => Math.max(0, Math.trunc(p) || 0));
    const price = [0, ...(clean.length ? clean : [1, 5, 8, 9])];   // an empty list would leave nothing to cut
    const K = price.length - 1;                                   // longest priced piece
    n = Math.max(1, Math.min(Math.trunc(n) || K, K));             // no piece longer than the price list
    const t = new Tracer();
    const cells = grid(3, n + 1);
    for (let len = 0; len <= n; len++) cells[0][len] = len === 0 ? "–" : price[len];
    const rowLabels = ["price", "best", "cut"];
    const colLabels = Array.from({ length: n + 1 }, (_, len) => String(len));
    this._setTable(3, n + 1, cells, rowLabels, colLabels);
    const snap = () => ({ rows: 3, cols: n + 1, cells: cloneRows(cells), rowLabels, colLabels });
    const priceRow = () => Array.from({ length: n + 1 }, (_, len) => [0, len]);
    const filled = (upto) => { const out = priceRow(); for (let len = 0; len <= upto; len++) out.push([1, len], [2, len]); return out; };

    cells[1][0] = 0; cells[2][0] = "–"; t.count("write");
    t.step(`rod of length ${n}, prices ${price.slice(1).join(", ")} for lengths 1..${K}: base case: best[0] = 0, an empty rod earns nothing`,
      { snapshot: snap(), highlight: { active: [[1, 0]], done: priceRow() } });

    for (let len = 1; len <= n; len++) {
      let m = -1, ci = 0;
      t.step(`best[${len}]: try EVERY first cut i = 1..${len}, then keep the largest price[i] + best[${len}−i]`,
        { snapshot: snap(), highlight: { active: [[1, len]], done: filled(len - 1) } });
      for (let i = 1; i <= len; i++) {
        const cand = price[i] + cells[1][len - i];
        t.count("compare").count("read", 2);
        const wins = cand > m;
        if (wins) { m = cand; ci = i; }
        t.step(`  i = ${i}: price[${i}] + best[${len - i}] = ${price[i]} + ${cells[1][len - i]} = ${cand}`
          + (wins ? `: new best (cut ${i})` : `: no better than ${m}`),
          { snapshot: snap(), highlight: { active: [[1, len]], from: [[0, i], [1, len - i]], done: filled(len - 1) } });
      }
      cells[1][len] = m; cells[2][len] = ci; t.count("write", 2);
      t.step(`best[${len}] = ${m}, achieved by first cut ${ci} → record cut[${len}] = ${ci} for the traceback`,
        { snapshot: snap(), highlight: { active: [[1, len], [2, len]], done: filled(len - 1) } });
    }

    // traceback: take the recorded first cut, subtract, repeat — the cuts fall out
    const pieces = []; const path = [];
    let k = n;
    while (k > 0) {
      const i = cells[2][k];
      if (!(i >= 1)) break;           // every recorded cut is >= 1, so this terminates
      pieces.push(i);
      path.push([2, k]);
      t.step(`traceback: cut[${k}] = ${i}: take a length-${i} piece (worth ${price[i]}), ${k - i} of the rod left`,
        { snapshot: snap(), highlight: { path: [...path], done: filled(n) } });
      k -= i;
    }
    const value = cells[1][n];
    const whole = price[n] ?? 0;
    this.summary = `rod ${n}: best = ${value} by cutting ${pieces.join(" + ")}`
      + (n <= K ? ` (selling it whole earns ${whole})` : "");
    t.step(`done: best[${n}] = ${value}, cuts ${pieces.join(" + ")}. ${pieces.length === 1 ? "Here the whole rod wins" : `Selling the rod whole would earn only ${whole}`}. `
      + `${(n * (n + 1)) / 2} candidates tried = ${n}·${n + 1}/2: n subproblems × O(n) choices each, which is the Θ(n²)`,
      { snapshot: snap(), highlight: { path, done: filled(n) } });
    return t.trace();
  }

  /** rodCutNaive(prices, n) — rod cutting with NO table, for racing against
      rodCut(). Two rows: the value of each length, and how many times that
      length has been re-solved. One frame per call, so the trace length IS the
      call count — and that count is exactly 2^n, since cut(len) calls
      cut(len-1) ... cut(0) and T(n) = 1 + sum of all smaller T. The "times"
      row ends as POWERS OF TWO read backwards (cut(n-m) is solved 2^(m-1)
      times), the same self-measuring shape as naive Fibonacci's row. */
  rodCutNaive(prices = [1, 5, 8, 9], n = null) {
    const clean = (Array.isArray(prices) ? prices : []).slice(0, 12).map((p) => Math.max(0, Math.trunc(p) || 0));
    const price = [0, ...(clean.length ? clean : [1, 5, 8, 9])];
    const K = price.length - 1;
    n = Math.max(1, Math.min(Math.trunc(n) || K, K, 12));          // 2^12 = 4096 calls — keep the trace recordable
    const t = new Tracer();
    const cells = grid(2, n + 1);
    const rowLabels = ["value", "times"];
    const colLabels = Array.from({ length: n + 1 }, (_, len) => String(len));
    this._setTable(2, n + 1, cells, rowLabels, colLabels);
    const snap = () => ({ rows: 2, cols: n + 1, cells: cloneRows(cells), rowLabels, colLabels });
    const doneCells = () => { const out = []; for (let k = 0; k <= n; k++) if (cells[0][k] !== "") out.push([0, k], [1, k]); return out; };
    let calls = 0, again = 0;

    t.step(`rod ${n} with NO table: try every first cut and re-solve the remainder from scratch, every time`,
      { snapshot: snap(), highlight: {} });
    const go = (len) => {
      calls++; t.count("call");
      const seen = cells[0][len] !== "";
      if (seen) { again++; t.count("recompute"); }
      cells[1][len] = seen ? cells[1][len] + 1 : 1;
      if (len === 0) {
        cells[0][0] = 0; t.count("write");
        t.step(`cut(0) = 0 (base)${seen ? `: for the ${cells[1][0]}th time` : ""}`,
          { snapshot: snap(), highlight: { active: [[0, 0], [1, 0]], done: doneCells() } });
        return 0;
      }
      t.step(seen
        ? `cut(${len}) AGAIN (${cells[1][len]}× now): a table would have this already`
        : `cut(${len}): try first cuts 1..${len}, each needing the rest solved`,
        { snapshot: snap(), highlight: { active: [[0, len], [1, len]], done: doneCells() } });
      let m = -1;
      for (let i = 1; i <= len; i++) { const v = price[i] + go(len - i); if (v > m) m = v; t.count("compare"); }
      cells[0][len] = m; t.count("write");
      return m;
    };
    const v = go(n);
    this.summary = `naive rod ${n}: best = ${v}: ${calls} calls (2^${n} = ${2 ** n}), ${again} of them re-solving a length already solved`;
    t.step(`done: best = ${v} after ${calls} calls, exactly 2^${n}. ${again} were lengths already solved; the table version needs ${(n * (n + 1)) / 2} candidates`,
      { snapshot: snap(), highlight: { done: doneCells() } });
    return t.trace();
  }

  /** rodCutTree(prices, n) — the SUBPROBLEM TREE, which is what the table is an
      optimization of. A node is a remaining length, an edge is the first piece
      taken, so a root-to-cut(0) path IS one complete cutting of the rod and the
      leaves enumerate ALL of them: 2^(n-1) compositions of n, out of 2^n nodes.
      The walk scores every cutting, the optimum ends up the only green path,
      and the last frames tint by length to show why the tree is wasteful —
      2^n nodes over only n+1 distinct subproblems. Capped at n = 5 (32 nodes):
      past that the picture stops being readable, which is itself the argument
      for the table. */
  /** The rod-cutting recursion tree, built once. Shared by the three tree views
      (enumerate / memoized / the tabulated forest is built differently), so
      they cannot disagree about the shape. Node keys are UNIQUE ids and the
      displayed length is `label`: highlights are by key, and cut(2) appears
      many times, so keying by the value would light up every copy. */
  _rodTree(prices, n) {
    const clean = (Array.isArray(prices) ? prices : []).slice(0, 12).map((p) => Math.max(0, Math.trunc(p) || 0));
    const price = [0, ...(clean.length ? clean : [1, 5, 8, 9])];
    const K = price.length - 1;
    n = Math.max(1, Math.min(Math.trunc(n) || 4, K, 5));   // 2^5 = 32 nodes is the readable limit
    let id = 0;
    const build = (len, edge) => {
      const node = { key: `n${id++}`, label: String(len), len, value: "" };   // "" = a cell waiting to be filled
      if (edge != null) { node.edge = edge; node.edgePrice = price[edge]; }
      node.kids = [];
      for (let i = 1; i <= len; i++) node.kids.push(build(len - i, i));
      return node;
    };
    const root = build(n, null);
    const clone = (x) => ({ ...x, kids: x.kids.map(clone) });
    return { price, n, root, t: new Tracer(), snap: () => clone(root), clone };
  }

  /** rodCutTree(prices, n) — the SAME depth-first walk rodCutTreeMemo does, with
      the memo switched off. Every node is visited, so the subtrees a cache
      would have skipped are watched being recomputed here, and the two views
      line up frame for frame: identical narration, identical order, one
      difference. 2^n nodes against the memoized 1 + n(n+1)/2. */
  rodCutTree(prices = [1, 5, 8, 9], n = null) {
    const built = this._rodTree(prices, n);
    const { price, root, t, snap } = built;
    n = built.n;
    const nodeCount = 2 ** n;
    const cuttings = 2 ** Math.max(0, n - 1);
    const times = {};            // how often each LENGTH gets solved from scratch
    let visited = 0;
    this._setTable(0, 0, grid(0, 0), null, null);

    t.step(`the same walk as Memoized, with the memo switched OFF: solve cut(${n}) by trying every first cut, and solve every remainder from scratch: ${nodeCount} nodes, and each of the ${cuttings} leaves is one complete cutting`,
      { snapshot: snap(), highlight: {} });

    const solve = (node, path) => {
      visited++;
      const again = (times[node.len] = (times[node.len] || 0) + 1) > 1;
      if (again) t.count("recompute");
      if (!node.kids.length) {
        node.value = 0;
        t.step(`cut(0) = 0: the rod is used up${again ? `. That is the ${times[0]}${times[0] === 2 ? "nd" : times[0] === 3 ? "rd" : "th"} time this base case has been reached` : ""}`,
          { snapshot: snap(), highlight: { path, cur: [node.key] } });
        return 0;
      }
      t.step(again
        ? `cut(${node.len}) AGAIN (${times[node.len]}× now): nothing was remembered, so this whole subtree is solved from scratch`
        : `cut(${node.len}): try every first cut 1..${node.len}, and solve each remainder`,
        { snapshot: snap(), highlight: { path, cur: [node.key] } });
      let best = -1, bi = 0;
      for (const c of node.kids) {
        const v = price[c.edge] + solve(c, path.concat(node.key));
        t.count("compare");
        if (v > best) { best = v; bi = c.edge; }
      }
      node.value = best;
      t.step(`cut(${node.len}) = ${best} (first cut ${bi}): and it is NOT written down, so the next caller that needs it starts over`,
        { snapshot: snap(), highlight: { path, done: [node.key] } });
      return best;
    };
    const best = solve(root, []);

    // the optimal path, read back off the finished tree
    const bestPath = []; const cuts = []; {
      let node = root;
      while (node) {
        bestPath.push(node.key);
        const nxt = node.kids.find((c) => Number.isFinite(c.value) && price[c.edge] + c.value === node.value);
        if (!nxt) break;
        cuts.push(nxt.edge);
        node = nxt;
      }
    }
    this.summary = `rod ${n}: best = ${best} by ${cuts.join(" + ")}: ${visited} nodes, nothing remembered`;
    t.step(`done: best = ${best} by ${cuts.join(" + ")}. The green chain is where it came from: each node's value is the badge above the child plus that child's value (${cuts.map((i) => price[i]).join(" + ")} = ${best}). Every one of the ${cuttings} cuttings was a root-to-leaf path`,
      { snapshot: snap(), highlight: { best: bestPath } });

    const whole = root.kids.find((c) => c.edge === n);
    if (whole && cuts.length > 1) {
      t.step(`selling it WHOLE is just another path: one edge, ${price[n]}, against the optimum's ${best}. Greedy's best price-per-length choice is another one again`,
        { snapshot: snap(), highlight: { best: bestPath, danger: [whole.key] } });
    }

    // the same tree, coloured by length: the repeats, and the reason to cache
    const TINTS = ["#9aa3b5", "#4285f4", "#ea4335", "#f9ab00", "#1e8e3e", "#a142f4"];
    (function mark(node) { node.tint = TINTS[node.len % TINTS.length]; node.kids.forEach(mark); })(root);
    const tally = Object.keys(times).map(Number).sort((a, b) => b - a)
      .map((len) => `cut(${len})×${times[len]}`).join(" · ");
    t.step(`colour by LENGTH, and count how often each was solved: ${tally}. ${nodeCount} nodes over only ${n + 1} distinct subproblems: and every repeat above was a subtree recomputed in full`,
      { snapshot: snap(), highlight: {} });
    t.step(`that is what a memo removes. Run Memoized next: the same walk, the same order, but each length solved once; ${1 + (n * (n + 1)) / 2} nodes instead of ${nodeCount}, with the difference greyed out where it would have been`,
      { snapshot: snap(), highlight: { best: bestPath } });
    return t.trace();
  }

  /** rodCutTreeMemo(prices, n) — the SAME tree, walked top-down WITH a memo, so
      the saving is visible as absence: the first time a length is reached its
      subtree is explored; every later time the subtree stays on screen but
      greys out and the node reports the cached value. What is left lit is what
      the recursion actually visits — exactly 1 + n(n+1)/2 nodes, the root plus
      the table's candidate count, against the full tree's 2^n. */
  rodCutTreeMemo(prices = [1, 5, 8, 9], n = null) {
    const { price, n: N, root, t, snap, clone } = this._rodTree(prices, n);
    const memo = {}, visited = new Set(), skipped = new Set();
    const subtree = (node, out = []) => { out.push(node.key); node.kids.forEach((c) => subtree(c, out)); return out; };
    const fadedNow = () => [...skipped];

    t.step(`same tree, but top-down WITH a memo: the first time a length is reached we solve it, every later time we look it up`,
      { snapshot: snap(), highlight: {} });

    const solve = (node, path) => {
      visited.add(node.key);
      if (node.len in memo) {
        // the cache hit: this whole subtree never happens
        const drop = subtree(node).slice(1);
        drop.forEach((k) => skipped.add(k));
        node.value = memo[node.len];
        t.count("cache-hit");
        t.step(drop.length
          ? `cut(${node.len}) again: memo says ${memo[node.len]}. The ${drop.length} node${drop.length === 1 ? "" : "s"} below it never get${drop.length === 1 ? "s" : ""} explored`
          : `cut(${node.len}) again: memo says ${memo[node.len]}: a lookup instead of a call, even at a base case`,
          { snapshot: snap(), highlight: { path, done: [node.key], faded: fadedNow() } });
        return memo[node.len];
      }
      if (!node.kids.length) {
        memo[0] = 0; node.value = 0;
        t.step(`cut(0) = 0: the rod is used up (base case, solved once)`,
          { snapshot: snap(), highlight: { path, cur: [node.key], faded: fadedNow() } });
        return 0;
      }
      t.step(`cut(${node.len}) for the FIRST time: try every first cut 1..${node.len}`,
        { snapshot: snap(), highlight: { path, cur: [node.key], faded: fadedNow() } });
      let best = -1, bi = 0;
      for (const c of node.kids) {
        const v = price[c.edge] + solve(c, path.concat(node.key));
        t.count("compare");
        if (v > best) { best = v; bi = c.edge; }
      }
      memo[node.len] = best; node.value = best;
      t.step(`cut(${node.len}) = ${best} (first cut ${bi}) → into the memo, and it is never computed again`,
        { snapshot: snap(), highlight: { path, done: [node.key], faded: fadedNow() } });
      return best;
    };
    const best = solve(root, []);

    // the optimal path, read back off the tree: at each node take the child
    // whose price + value is the node's own value
    const bestPath = []; const reusedAt = []; const cutsTaken = []; {
      // where each length was actually SOLVED (the first, expanded occurrence)
      const solvedAt = {}, byKey = {};
      (function scan(node) {
        byKey[node.key] = node;
        if (!skipped.has(node.key) && Number.isFinite(node.value) && !(node.len in solvedAt)) solvedAt[node.len] = node.key;
        node.kids.forEach(scan);
      })(root);
      let node = root;
      while (node) {
        bestPath.push(node.key);
        const nxt = node.kids.find((c) => Number.isFinite(c.value) && price[c.edge] + c.value === node.value);
        if (!nxt) {
          // the chain ends here. If this node still has rod left, its answer came
          // from the CACHE and the cutting behind it was solved elsewhere.
          if (node.len > 0 && solvedAt[node.len] && solvedAt[node.len] !== node.key) {
            // walk the optimal continuation from where that length WAS solved,
            // so the reused value is shown being assembled, not just pointed at
            let at = byKey[solvedAt[node.len]];
            while (at) {
              reusedAt.push(at.key);
              at = at.kids.find((c) => Number.isFinite(c.value) && price[c.edge] + c.value === at.value);
            }
          }
          break;
        }
        cutsTaken.push(nxt.edge);
        node = nxt;
      }
    }
    const full = 2 ** N, live = visited.size;
    this.summary = `rod ${N} memoized: best = ${best}: ${live} nodes visited of ${full} (${full - live} skipped by the cache)`;
    t.step(`done: best = ${best} by ${cutsTaken.join(" + ")}${cutsTaken.reduce((a, i) => a + i, 0) < N ? " + …" : ""}. Lit: ${live} nodes = 1 + ${N}·${N + 1}/2, the root plus the table's ${(N * (N + 1)) / 2} candidates. Greyed: ${full - live} of the full tree's ${full}: that is what one cache did`,
      { snapshot: snap(), highlight: { faded: fadedNow(), best: bestPath } });
    if (reusedAt.length) {
      t.step(`the green chain stops where the CACHE answered. That value was computed earlier, elsewhere in the tree: the node now also green; and looked up here. That is the whole trick: the answer is assembled from cells solved once, wherever they were first reached`,
        { snapshot: snap(), highlight: { faded: fadedNow(), best: bestPath.concat(reusedAt) } });
    }
    return t.trace();
  }

  /** rodCutTreeTab(prices, n) — the same computation BOTTOM-UP: no recursion and
      no pruning, because nothing is ever explored twice in the first place.
      Drawn as a forest that grows left to right, one small tree per length in
      the order the loop fills them, each showing the already-computed cells it
      reads. n+1 cells and n(n+1)/2 links — the same n(n+1)/2 the table demo
      counts as candidates, which is the point: the tree, pruned, IS the table. */
  rodCutTreeTab(prices = [1, 5, 8, 9], n = null) {
    const clean = (Array.isArray(prices) ? prices : []).slice(0, 12).map((p) => Math.max(0, Math.trunc(p) || 0));
    const price = [0, ...(clean.length ? clean : [1, 5, 8, 9])];
    const K = price.length - 1;
    // no 2^n anywhere in this view — it is n+1 cells and n(n+1)/2 links — so it
    // runs well past the tree views' cap; two rows keep it legible
    const N = Math.max(1, Math.min(Math.trunc(n) || 4, K, 8));
    const t = new Tracer();
    const best = [0], cut = [0];
    let links = 0;

    // solve first, so every subtree can be laid out at its FINAL position from
    // frame 1 and then revealed — the picture never reflows under the reader
    for (let len = 1; len <= N; len++) {
      let m = -1, ci = 0;
      for (let i = 1; i <= len; i++) { const v = price[i] + best[len - i]; if (v > m) { m = v; ci = i; } }
      best[len] = m; cut[len] = ci;
    }
    // Row packing by LEAF COUNT, not by cell count: length len contributes len
    // leaf cells, so the rows would be wildly uneven otherwise (0..4 is ten
    // cells, 5..8 is twenty-six). Target ~10 slots a row, which is what a
    // two-compartment node can hold legibly at this width.
    const SLOTS = 14;
    const rowOf = []; { let row = 0, used = 0;
      for (let len = 0; len <= N; len++) {
        const w = Math.max(1, len);
        if (used && used + w > SLOTS) { row++; used = 0; }
        rowOf[len] = row; used += w;
      } }
    const roots = [];
    for (let len = 0; len <= N; len++) {
      const node = { key: `L${len}`, label: String(len), value: best[len], ghost: true, row: rowOf[len], kids: [] };
      for (let i = 1; i <= len; i++) {
        node.kids.push({ key: `L${len}r${i}`, label: String(len - i), value: best[len - i], edge: i, edgePrice: price[i], ghost: true, kids: [] });
        links++;
      }
      roots.push(node);
    }
    const clone = (x) => ({ ...x, kids: (x.kids || []).map(clone) });
    const snap = () => roots.map(clone);
    const reveal = (len) => { roots[len].ghost = false; roots[len].kids.forEach((k) => { k.ghost = false; }); };

    t.step(`bottom-up: ${N + 1} cells, filled smallest first. Every position is already fixed: the cells appear in the order the loop writes them, and each shows the cells it reads`,
      { snapshot: snap(), highlight: {} });
    reveal(0);
    t.step(`best[0] = 0: an empty rod earns nothing. No recursion, no exploration: this cell is just written`,
      { snapshot: snap(), highlight: { done: ["L0"] } });

    for (let len = 1; len <= N; len++) {
      reveal(len);
      const cand = roots[len].kids.map((k) => `${price[k.edge]}+${best[+k.label]}`).join(", ");
      t.count("read", len).count("compare", len);
      t.step(`best[${len}]: read the ${len} cell${len === 1 ? "" : "s"} below: ${cand}`,
        { snapshot: snap(), highlight: { cur: [`L${len}`] } });
      t.count("write");
      t.step(`best[${len}] = ${best[len]}, first cut ${cut[len]}. Written once, never revisited`,
        { snapshot: snap(), highlight: { done: [`L${len}`] } });
    }

    const pieces = []; let k = N;
    while (k > 0 && cut[k] >= 1) { pieces.push(cut[k]); k -= cut[k]; }
    // the optimal path across the cells: best[N] -> best[N-cut[N]] -> …
    const bestKeys = []; { let j = N; while (j > 0 && cut[j] >= 1) { bestKeys.push(`L${j}`, `L${j}r${cut[j]}`); j -= cut[j]; } bestKeys.push("L0"); }
    this.summary = `rod ${N} tabulated: best = ${best[N]} by ${pieces.join(" + ")}: ${N + 1} cells, ${links} links`;
    t.step(`done: best[${N}] = ${best[N]} by ${pieces.join(" + ")}, the green chain: each cell's winning link points at the cell that produced it. ${N + 1} cells and ${links} links = ${N}·${N + 1}/2, against ${2 ** N} nodes in the full tree`,
      { snapshot: snap(), highlight: { best: bestKeys, done: roots.map((r) => r.key) } });
    return t.trace();
  }

  /** The LCS RECURSION tree, built once. A node is a prefix pair (i,j); an edge
      is the move the recurrence makes — a diagonal +1 when the last characters
      match (one child), otherwise dropping A's last character or B's (two
      children). A root-to-base path is therefore one way of aligning the two
      strings, and the path the maximum takes is the traceback: its diagonal
      edges spell an LCS. Keys are unique ids because (i,j) recurs. */
  _lcsTree(a, b, cap = 90) {
    a = String(a ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "AGCAT";
    b = String(b ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8) || "GAC";
    // the naive tree can blow past what is drawable (ABCBDAB/BDCABA is 152
    // nodes), so shorten from the front until it fits — and say so
    let trimmed = 0;
    const size = (i, j) => {
      const memo = new Map();
      const go = (x, y) => {
        if (x === 0 || y === 0) return 1;
        const k = x + "," + y;
        if (memo.has(k)) return memo.get(k);
        const v = 1 + (a[x - 1] === b[y - 1] ? go(x - 1, y - 1) : go(x - 1, y) + go(x, y - 1));
        memo.set(k, v); return v;
      };
      return go(i, j);
    };
    while (size(a.length, b.length) > cap && (a.length > 2 || b.length > 2)) {
      if (a.length >= b.length) a = a.slice(1); else b = b.slice(1);
      trimmed++;
    }
    let id = 0;
    const build = (i, j, edge) => {
      const node = { key: `q${id++}`, label: `${i},${j}`, i, j, value: "", kids: [] };
      if (edge) node.edge = edge;
      if (i === 0 || j === 0) return node;                      // an empty prefix: 0
      if (a[i - 1] === b[j - 1]) node.kids.push(build(i - 1, j - 1, `↖ ${a[i - 1]}`));
      else { node.kids.push(build(i - 1, j, "↑")); node.kids.push(build(i, j - 1, "←")); }
      return node;
    };
    const root = build(a.length, b.length, null);
    const clone = (x) => ({ ...x, kids: x.kids.map(clone) });
    return { a, b, root, trimmed, t: new Tracer(), snap: () => clone(root) };
  }

  /** lcsTree(a,b) — the naive LCS recursion, every node visited. */
  lcsTree(a = "AGCAT", b = "GAC") {
    const built = this._lcsTree(a, b);
    const { root, t, snap } = built; a = built.a; b = built.b;
    const times = {};
    let nodes = 0;
    this._setTable(0, 0, grid(0, 0), null, null);
    const total = (function c(x) { return 1 + x.kids.reduce((s, k) => s + c(k), 0); })(root);

    t.step(`LCS("${a}", "${b}") by plain recursion. A node is a prefix pair (i,j); the edge is the move: ↖ when the last characters MATCH (worth +1), otherwise ↑ drop A's last, ← drop B's; ${total} nodes`
      + (built.trimmed ? ` (the strings were shortened to keep the tree drawable)` : ""),
      { snapshot: snap(), highlight: {} });

    const solve = (node, path) => {
      nodes++;
      const k = `${node.i},${node.j}`;
      const again = (times[k] = (times[k] || 0) + 1) > 1;
      if (again) t.count("recompute");
      if (!node.kids.length) {
        node.value = 0;
        t.step(`(${node.i},${node.j}): an empty prefix shares nothing: 0`,
          { snapshot: snap(), highlight: { path, cur: [node.key] } });
        return 0;
      }
      const match = node.kids.length === 1;
      t.step(again
        ? `(${node.i},${node.j}) AGAIN (${times[k]}× now): nothing was remembered, so this whole subtree is solved from scratch`
        : match
          ? `(${node.i},${node.j}): '${a[node.i - 1]}' == '${b[node.j - 1]}': pair them and recurse on the shorter prefixes`
          : `(${node.i},${node.j}): '${a[node.i - 1]}' != '${b[node.j - 1]}': at least one is out, so try dropping each`,
        { snapshot: snap(), highlight: { path, cur: [node.key] } });
      let v;
      if (match) v = 1 + solve(node.kids[0], path.concat(node.key));
      else {
        const up = solve(node.kids[0], path.concat(node.key));
        const left = solve(node.kids[1], path.concat(node.key));
        t.count("compare");
        v = Math.max(up, left);
      }
      node.value = v;
      t.step(`(${node.i},${node.j}) = ${v}, and it is NOT written down, so the next caller that needs it starts over`,
        { snapshot: snap(), highlight: { path, done: [node.key] } });
      return v;
    };
    const best = solve(root, []);
    const { keys, letters } = this._lcsChain(root, a);
    this.summary = `LCS("${a}","${b}") = "${letters}" (length ${best}): ${nodes} nodes, nothing remembered`;
    t.step(`done: LCS length ${best}. The green chain is the traceback: its ↖ edges are the matched characters, and read downwards they spell "${letters}"`,
      { snapshot: snap(), highlight: { best: keys } });
    const repeats = Object.entries(times).filter(([, c]) => c > 1).sort((x, y) => y[1] - x[1]);
    t.step(`${nodes} nodes over ${Object.keys(times).length} distinct prefix pairs${repeats.length ? `: ${repeats.slice(0, 3).map(([k, c]) => `(${k})×${c}`).join(", ")}${repeats.length > 3 ? " …" : ""}` : ""}. Every repeat is a subtree recomputed in full, and there are at most (${a.length}+1)(${b.length}+1) = ${(a.length + 1) * (b.length + 1)} distinct pairs however big the tree gets`,
      { snapshot: snap(), highlight: { best: keys } });
    return t.trace();
  }

  /** lcsTreeMemo(a,b) — the same walk with a cache on (i,j). */
  lcsTreeMemo(a = "AGCAT", b = "GAC") {
    const built = this._lcsTree(a, b);
    const { root, t, snap } = built; a = built.a; b = built.b;
    const memo = {}, skipped = new Set();
    let visited = 0;
    const subtree = (node, out = []) => { out.push(node.key); node.kids.forEach((c) => subtree(c, out)); return out; };
    const total = (function c(x) { return 1 + x.kids.reduce((s, k) => s + c(k), 0); })(root);
    this._setTable(0, 0, grid(0, 0), null, null);

    t.step(`the same walk, now with a cache on the prefix pair (i,j): the first time a pair is reached it is solved, every later time it is looked up`,
      { snapshot: snap(), highlight: {} });

    const solve = (node, path) => {
      visited++;
      const k = `${node.i},${node.j}`;
      if (k in memo) {
        const drop = subtree(node).slice(1);
        drop.forEach((x) => skipped.add(x));
        node.value = memo[k];
        t.count("cache-hit");
        t.step(drop.length
          ? `(${k}) again: memo says ${memo[k]}. The ${drop.length} node${drop.length === 1 ? "" : "s"} below it never get${drop.length === 1 ? "s" : ""} explored`
          : `(${k}) again: memo says ${memo[k]}: a lookup instead of a call`,
          { snapshot: snap(), highlight: { path, done: [node.key], faded: [...skipped] } });
        return memo[k];
      }
      if (!node.kids.length) {
        memo[k] = 0; node.value = 0;
        t.step(`(${k}): an empty prefix shares nothing: 0`,
          { snapshot: snap(), highlight: { path, cur: [node.key], faded: [...skipped] } });
        return 0;
      }
      const match = node.kids.length === 1;
      t.step(match
        ? `(${k}) for the FIRST time: '${a[node.i - 1]}' == '${b[node.j - 1]}': pair them, +1 on the diagonal`
        : `(${k}) for the FIRST time: '${a[node.i - 1]}' != '${b[node.j - 1]}': try dropping each`,
        { snapshot: snap(), highlight: { path, cur: [node.key], faded: [...skipped] } });
      let v;
      if (match) v = 1 + solve(node.kids[0], path.concat(node.key));
      else {
        const up = solve(node.kids[0], path.concat(node.key));
        const left = solve(node.kids[1], path.concat(node.key));
        t.count("compare");
        v = Math.max(up, left);
      }
      memo[k] = v; node.value = v;
      t.step(`(${k}) = ${v} → into the memo, and it is never computed again`,
        { snapshot: snap(), highlight: { path, done: [node.key], faded: [...skipped] } });
      return v;
    };
    const best = solve(root, []);
    const { keys, letters } = this._lcsChain(root, a);
    const distinct = Object.keys(memo).length;
    this.summary = `LCS("${a}","${b}") = "${letters}" (length ${best}): ${visited} nodes visited of ${total}, ${distinct} distinct pairs`;
    t.step(`done: LCS length ${best}, "${letters}". Lit: ${visited} nodes over ${distinct} distinct pairs; greyed: ${total - visited} of the tree's ${total}. Bounded by (${a.length}+1)(${b.length}+1) = ${(a.length + 1) * (b.length + 1)}: which is the TABLE, reached by a recursion`,
      { snapshot: snap(), highlight: { best: keys, faded: [...skipped] } });
    return t.trace();
  }

  /** The traceback down a solved LCS tree: the keys on the winning path, and
      the characters its ↖ edges matched. Walking from (m,n) downwards meets the
      matches in reverse order, hence the final reverse. When the path reaches a
      node the MEMO answered, that node's children were never expanded, so the
      walk hands off to the node where that pair was actually solved. */
  _lcsChain(root, a) {
    // a pair is "expanded" where its CHILDREN hold values — a cache hit has a
    // value of its own but ghosted children, so it cannot be walked through
    const byPair = {};
    (function scan(x) {
      const k = `${x.i},${x.j}`;
      if (x.kids.length && x.kids.some((c) => Number.isFinite(c.value)) && !(k in byPair)) byPair[k] = x;
      x.kids.forEach(scan);
    })(root);
    const keys = [], chars = [];
    const seen = new Set();
    let node = root, guard = 0;
    while (node && guard++ < 500) {
      keys.push(node.key);
      if (!node.kids.length) break;
      if (!node.kids.some((c) => Number.isFinite(c.value))) {
        // the memo answered here; continue where this pair was actually solved
        const alt = byPair[`${node.i},${node.j}`];
        if (!alt || alt === node || seen.has(alt.key)) break;
        seen.add(alt.key);
        node = alt; continue;
      }
      const match = node.kids.length === 1;
      if (match) chars.push(a[node.i - 1]);
      const nxt = match ? node.kids[0]
        : node.kids.find((c) => Number.isFinite(c.value) && c.value === node.value);
      if (!nxt) break;
      node = nxt;
    }
    return { keys, letters: chars.reverse().join("") };
  }

  /** gridPath(rows, mode) — GRID DP: move only right or down. Two objectives on
      one table, which is the lesson: the state (a cell) and the fill order are
      identical, only the combine step changes.
        "min"   dp[i][j] = cost[i][j] + min(up, left)   → cheapest path, traced back
        "count" dp[i][j] = up + left                    → how many paths reach it
      A cell reads only up and left, so a plain row-major sweep is a legal order —
      no recursion, no cleverness. Blocked cells (cost < 0) are walls. */
  gridPath(rows = [[1, 3, 1], [1, 5, 1], [4, 2, 1]], mode = "min") {
    const g = (Array.isArray(rows) && rows.length ? rows : [[1]]).map((r) => r.slice(0, 8)).slice(0, 8);
    const R = g.length, C = Math.max(...g.map((r) => r.length));
    for (const r of g) while (r.length < C) r.push(0);
    const count = mode === "count";
    const t = new Tracer();
    const cells = grid(R, C);
    const rowLabels = Array.from({ length: R }, (_, i) => `r${i}`);
    const colLabels = Array.from({ length: C }, (_, j) => `c${j}`);
    this._setTable(R, C, cells, rowLabels, colLabels);
    const snap = () => ({ rows: R, cols: C, cells: cloneRows(cells), rowLabels, colLabels });
    const done = (i, j) => { const out = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++)
      if (r < i || (r === i && c < j)) out.push([r, c]); return out; };
    const wall = (i, j) => g[i][j] < 0;
    const INF = Infinity;

    t.step(count
      ? `count the right/down paths through a ${R}x${C} grid: a cell is reached from ABOVE or from the LEFT, so the ways to reach it are the SUM of those two`
      : `cheapest right/down path through a ${R}x${C} grid: a cell costs its own value plus the CHEAPER of the two ways in; from above, or from the left`,
      { snapshot: snap(), highlight: {} });

    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        if (wall(i, j)) {
          cells[i][j] = count ? 0 : "✗";
          t.count("write");
          t.step(`(${i},${j}) is a WALL: ${count ? "no path passes through it: 0 ways" : "unreachable"}`,
            { snapshot: snap(), highlight: { active: [[i, j]], done: done(i, j) } });
          continue;
        }
        const up = i > 0 ? cells[i - 1][j] : null;
        const left = j > 0 ? cells[i][j - 1] : null;
        const num = (v) => (v === "✗" || v === null ? (count ? 0 : INF) : v);
        const from = [];
        if (i > 0) from.push([i - 1, j]);
        if (j > 0) from.push([i, j - 1]);
        let val, why;
        if (i === 0 && j === 0) {
          val = count ? 1 : g[0][0];
          why = count ? `the start: exactly 1 way to be here` : `the start: just its own cost ${g[0][0]}`;
        } else if (count) {
          val = num(up) + num(left);
          why = `${num(up)} from above + ${num(left)} from the left = ${val}`;
        } else {
          const best = Math.min(num(up), num(left));
          val = best === INF ? "✗" : g[i][j] + best;
          why = best === INF ? `walled off: no way in`
            : `cost ${g[i][j]} + min(up=${num(up) === INF ? "✗" : num(up)}, left=${num(left) === INF ? "✗" : num(left)}) = ${val}`;
        }
        cells[i][j] = val; t.count("read", from.length).count("compare").count("write");
        t.step(`(${i},${j}): ${why}`, { snapshot: snap(), highlight: { active: [[i, j]], from, done: done(i, j) } });
      }
    }

    const answer = cells[R - 1][C - 1];
    if (count) {
      this.summary = `${R}x${C} grid: ${answer} right/down path${answer === 1 ? "" : "s"}`;
      t.step(`done: ${answer} path${answer === 1 ? "" : "s"} reach the corner. Every cell is the sum of the two cells that can reach it, and with no walls the corner is C(${R - 1}+${C - 1}, ${R - 1}) = ${answer}`,
        { snapshot: snap(), highlight: { done: done(R, 0) } });
      return t.trace();
    }
    // walk the cheapest path back: at each cell, step to whichever neighbour it read
    const path = []; let i = R - 1, j = C - 1;
    if (answer !== "✗") {
      while (i > 0 || j > 0) {
        path.push([i, j]);
        const up = i > 0 ? cells[i - 1][j] : "✗", left = j > 0 ? cells[i][j - 1] : "✗";
        const nu = up === "✗" ? Infinity : up, nl = left === "✗" ? Infinity : left;
        if (nu <= nl && i > 0) i--; else j--;
      }
      path.push([0, 0]);
    }
    this.summary = `${R}x${C} grid: cheapest right/down path costs ${answer}`;
    t.step(answer === "✗"
      ? `done: the corner is unreachable: the walls separate it from the start`
      : `done: the cheapest path costs ${answer}, and it is the green chain: from the corner, step back to whichever neighbour the cell actually read`,
      { snapshot: snap(), highlight: { path, done: done(R, 0) } });
    return t.trace();
  }

  /** lcs(a,b) — fill the (|a|+1)x(|b|+1) length table, then traceback the subsequence itself. */
  lcs(a = "AGCAT", b = "GAC") {
    a = String(a || "AGCAT").toUpperCase().slice(0, 12); // keep the table readable
    b = String(b || "GAC").toUpperCase().slice(0, 12);
    const t = new Tracer();
    const n = a.length, m = b.length;
    const cells = grid(n + 1, m + 1);
    for (let i = 0; i <= n; i++) cells[i][0] = 0;
    for (let j = 0; j <= m; j++) cells[0][j] = 0;
    const rowLabels = ["", ...a.split("")], colLabels = ["", ...b.split("")];
    this._setTable(n + 1, m + 1, cells, rowLabels, colLabels);
    const snap = () => ({ rows: n + 1, cols: m + 1, cells: cloneRows(cells), rowLabels, colLabels });
    const doneSoFar = (i, j) => {
      const out = [];
      for (let r = 0; r <= n; r++) for (let c = 0; c <= m; c++) {
        if (r === 0 || c === 0 || r < i || (r === i && c < j)) out.push([r, c]);
      }
      return out;
    };
    const fullDone = () => { const out = []; for (let r = 0; r <= n; r++) for (let c = 0; c <= m; c++) out.push([r, c]); return out; };

    t.count("write", n + m + 1);
    t.step(`LCS("${a}", "${b}"): base row/column are 0; an empty prefix shares no characters`,
      { snapshot: snap(), highlight: { done: doneSoFar(1, 1) } });

    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        t.count("compare");
        if (a[i - 1] === b[j - 1]) {
          cells[i][j] = cells[i - 1][j - 1] + 1; t.count("read").count("write");
          t.step(`a[${i - 1}]='${a[i - 1]}' == b[${j - 1}]='${b[j - 1]}' → dp[${i}][${j}] = dp[${i - 1}][${j - 1}] + 1 = ${cells[i][j]}`,
            { snapshot: snap(), highlight: { active: [[i, j]], from: [[i - 1, j - 1]], done: doneSoFar(i, j) } });
        } else {
          const up = cells[i - 1][j], left = cells[i][j - 1]; t.count("read", 2);
          cells[i][j] = Math.max(up, left); t.count("write");
          t.step(`'${a[i - 1]}' != '${b[j - 1]}' → dp[${i}][${j}] = max(up=${up}, left=${left}) = ${cells[i][j]}`,
            { snapshot: snap(), highlight: { active: [[i, j]], from: [[i - 1, j], [i, j - 1]], done: doneSoFar(i, j) } });
        }
      }
    }

    // traceback: walk from the bottom-right corner, taking diagonal matches
    let i = n, j = m; const chars = []; const path = [[i, j]];
    while (i > 0 && j > 0) {
      t.count("compare");
      if (a[i - 1] === b[j - 1]) {
        chars.push(a[i - 1]);
        t.step(`traceback: '${a[i - 1]}' matches: take it, move diagonally to dp[${i - 1}][${j - 1}]`,
          { snapshot: snap(), highlight: { path: [...path], done: fullDone() } });
        i--; j--;
      } else if (cells[i - 1][j] >= cells[i][j - 1]) {
        t.step(`traceback: dp[${i - 1}][${j}]=${cells[i - 1][j]} ≥ dp[${i}][${j - 1}]=${cells[i][j - 1]}: move up`,
          { snapshot: snap(), highlight: { path: [...path], done: fullDone() } });
        i--;
      } else {
        t.step(`traceback: dp[${i}][${j - 1}]=${cells[i][j - 1]} > dp[${i - 1}][${j}]=${cells[i - 1][j]}: move left`,
          { snapshot: snap(), highlight: { path: [...path], done: fullDone() } });
        j--;
      }
      path.push([i, j]);
    }
    const result = chars.reverse().join("");
    this.summary = `LCS("${a}", "${b}") = "${result}" (length ${cells[n][m]})`;
    t.step(`done: LCS = "${result}", length ${cells[n][m]}`, { snapshot: snap(), highlight: { path, done: fullDone() } });
    return t.trace();
  }

  /** knapsackSpec(spec) — parse the demo's item-set mini-language, then run.
   *  A parse error becomes ONE explanatory frame rather than a throw: a typo
   *  mid-lecture should show a sentence saying what to write, not a blank
   *  canvas and a console stack. */
  knapsackSpec(spec) {
    const { items, W, error, notes } = parseKnapsack(spec);
    if (error) {
      const t = new Tracer();
      this.summary = `knapsack: ${error}`;
      t.step(`Cannot read that item set: ${error}. Write the items as weight/value pairs, `
        + `e.g. "2/3, 3/4, 4/5, 5/6 -> 5", or generate them a column at a time, `
        + `e.g. "w=1..12:2, v=(2,5,7,13,15,16) -> 23".`,
        { snapshot: this.snapshot() });
      return t.trace();
    }
    const trace = this.knapsack(items, W);
    if (notes.length) this.summary += ` · ${notes.join(" · ")}`;
    return trace;
  }

  /** knapsack(items, W) — fill the (n+1)x(W+1) value table, then traceback which items were taken. */
  knapsack(items = DEFAULT_ITEMS, W = 5) {
    // The old cap was 14, the total weight of the fixed A/B/C/D set. Now that
    // the item set is editable the ceiling is about readability instead, and
    // parseKnapsack has already applied it (and said so) for demo input.
    items = (items ?? DEFAULT_ITEMS).slice(0, KNAP_MAX_ITEMS);
    W = Math.max(1, Math.min(Math.trunc(W) || 5, KNAP_MAX_W));
    const t = new Tracer();
    const n = items.length;
    const cells = grid(n + 1, W + 1);
    for (let i = 0; i <= n; i++) cells[i][0] = 0;
    for (let w = 0; w <= W; w++) cells[0][w] = 0;
    const rowLabels = ["∅", ...items.map((it) => `${it.name} w${it.w}/v${it.v}`)];
    const colLabels = Array.from({ length: W + 1 }, (_, w) => String(w));
    this._setTable(n + 1, W + 1, cells, rowLabels, colLabels);
    const snap = () => ({ rows: n + 1, cols: W + 1, cells: cloneRows(cells), rowLabels, colLabels });
    const doneSoFar = (i, w) => {
      const out = [];
      for (let r = 0; r <= n; r++) for (let c = 0; c <= W; c++) {
        if (r === 0 || c === 0 || r < i || (r === i && c < w)) out.push([r, c]);
      }
      return out;
    };
    const fullDone = () => { const out = []; for (let r = 0; r <= n; r++) for (let c = 0; c <= W; c++) out.push([r, c]); return out; };

    t.count("write", n + W + 1);
    t.step(`0/1 knapsack, capacity ${W}: base row/column are 0; no items or no capacity means value 0`,
      { snapshot: snap(), highlight: { done: doneSoFar(1, 1) } });

    for (let i = 1; i <= n; i++) {
      const { w: wt, v: val, name } = items[i - 1];
      for (let w = 0; w <= W; w++) {
        t.count("compare");
        if (wt > w) {
          cells[i][w] = cells[i - 1][w]; t.count("read").count("write");
          t.step(`item ${name} (w=${wt}) doesn't fit in capacity ${w} → dp[${i}][${w}] = dp[${i - 1}][${w}] = ${cells[i][w]}`,
            { snapshot: snap(), highlight: { active: [[i, w]], from: [[i - 1, w]], done: doneSoFar(i, w) } });
        } else {
          const skip = cells[i - 1][w], take = val + cells[i - 1][w - wt]; t.count("read", 2);
          cells[i][w] = Math.max(skip, take); t.count("write");
          t.step(`item ${name} (w=${wt}, v=${val}): dp[${i}][${w}] = max(skip=${skip}, take=${val}+dp[${i - 1}][${w - wt}]=${take}) = ${cells[i][w]}`,
            { snapshot: snap(), highlight: { active: [[i, w]], from: [[i - 1, w], [i - 1, w - wt]], done: doneSoFar(i, w) } });
        }
      }
    }

    // traceback: item i-1 was taken iff dp[i][w] != dp[i-1][w]
    let i = n, w = W; const chosen = []; const path = [[i, w]];
    while (i > 0) {
      t.count("compare");
      if (cells[i][w] !== cells[i - 1][w]) {
        chosen.push(items[i - 1].name);
        t.step(`traceback: dp[${i}][${w}] != dp[${i - 1}][${w}]: item ${items[i - 1].name} was taken`,
          { snapshot: snap(), highlight: { path: [...path], done: fullDone() } });
        w -= items[i - 1].w;
      } else {
        t.step(`traceback: dp[${i}][${w}] == dp[${i - 1}][${w}]: item ${items[i - 1].name} was not taken`,
          { snapshot: snap(), highlight: { path: [...path], done: fullDone() } });
      }
      i--;
      path.push([i, w]);
    }
    chosen.reverse();
    this.summary = `knapsack(W=${W}) optimal value = ${cells[n][W]}, items taken: {${chosen.join(", ")}}`;
    t.step(`done: optimal value ${cells[n][W]}, chosen items {${chosen.join(", ")}}`, { snapshot: snap(), highlight: { path, done: fullDone() } });
    return t.trace();
  }

  /** editDistance(a,b) — fill the (|a|+1)x(|b|+1) Levenshtein table, then traceback the edit script. */
  editDistance(a = "kitten", b = "sitting") {
    a = String(a || "kitten").slice(0, 12); // keep the table readable
    b = String(b || "sitting").slice(0, 12);
    const t = new Tracer();
    const n = a.length, m = b.length;
    const cells = grid(n + 1, m + 1);
    for (let i = 0; i <= n; i++) cells[i][0] = i;
    for (let j = 0; j <= m; j++) cells[0][j] = j;
    const rowLabels = ["", ...a.split("")], colLabels = ["", ...b.split("")];
    this._setTable(n + 1, m + 1, cells, rowLabels, colLabels);
    const snap = () => ({ rows: n + 1, cols: m + 1, cells: cloneRows(cells), rowLabels, colLabels });
    const doneSoFar = (i, j) => {
      const out = [];
      for (let r = 0; r <= n; r++) for (let c = 0; c <= m; c++) {
        if (r === 0 || c === 0 || r < i || (r === i && c < j)) out.push([r, c]);
      }
      return out;
    };
    const fullDone = () => { const out = []; for (let r = 0; r <= n; r++) for (let c = 0; c <= m; c++) out.push([r, c]); return out; };

    t.count("write", n + m + 1);
    t.step(`edit distance("${a}", "${b}"): base row/col = index; delete or insert the whole prefix`,
      { snapshot: snap(), highlight: { done: doneSoFar(1, 1) } });

    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        t.count("compare");
        if (a[i - 1] === b[j - 1]) {
          cells[i][j] = cells[i - 1][j - 1]; t.count("read").count("write");
          t.step(`'${a[i - 1]}' == '${b[j - 1]}' → no edit needed, dp[${i}][${j}] = dp[${i - 1}][${j - 1}] = ${cells[i][j]}`,
            { snapshot: snap(), highlight: { active: [[i, j]], from: [[i - 1, j - 1]], done: doneSoFar(i, j) } });
        } else {
          const del = cells[i - 1][j], ins = cells[i][j - 1], rep = cells[i - 1][j - 1]; t.count("read", 3);
          cells[i][j] = 1 + Math.min(del, ins, rep); t.count("write");
          t.step(`'${a[i - 1]}' != '${b[j - 1]}' → dp[${i}][${j}] = 1 + min(delete=${del}, insert=${ins}, replace=${rep}) = ${cells[i][j]}`,
            { snapshot: snap(), highlight: { active: [[i, j]], from: [[i - 1, j], [i, j - 1], [i - 1, j - 1]], done: doneSoFar(i, j) } });
        }
      }
    }

    // traceback: recover the edit script from the recurrence that produced each cell
    let i = n, j = m; const ops = []; const path = [[i, j]];
    while (i > 0 || j > 0) {
      t.count("compare");
      let msg;
      if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && cells[i][j] === cells[i - 1][j - 1]) {
        msg = `keep '${a[i - 1]}'`; i--; j--;
      } else if (i > 0 && j > 0 && cells[i][j] === cells[i - 1][j - 1] + 1) {
        msg = `replace '${a[i - 1]}' → '${b[j - 1]}'`; i--; j--;
      } else if (i > 0 && cells[i][j] === cells[i - 1][j] + 1) {
        msg = `delete '${a[i - 1]}'`; i--;
      } else {
        msg = `insert '${b[j - 1]}'`; j--;
      }
      ops.push(msg);
      path.push([i, j]);
      t.step(`traceback: ${msg}`, { snapshot: snap(), highlight: { path: [...path], done: fullDone() } });
    }
    ops.reverse();
    const edits = ops.filter((o) => !o.startsWith("keep")).length;
    this.summary = `editDistance("${a}", "${b}") = ${cells[n][m]}`;
    t.step(`done: edit distance = ${cells[n][m]} (${edits} edits: ${ops.join(", ")})`, { snapshot: snap(), highlight: { path, done: fullDone() } });
    return t.trace();
  }

  /** lisSpec(text): parse the array box, then run (a parse error is one frame). */
  lisSpec(text) {
    const { a, error, notes } = parseList(text);
    if (error) {
      const t = new Tracer();
      this.summary = `LIS: ${error}`;
      t.step(`Cannot read that array: ${error}. Write the values separated by spaces or commas, e.g. "3 1 4 1 5 9 2 6".`, { snapshot: this.snapshot() });
      return t.trace();
    }
    const trace = this.lis(a);
    if (notes.length) this.summary += ` · ${notes.join(" · ")}`;
    return trace;
  }

  /** lis(a): the longest strictly increasing subsequence, as the slide's C++.
      dp[i] is the longest one ENDING at i, so extending it is one comparison
      with its last element, a[i]. Each i scans every earlier j: one frame per
      j (orange: a[j] < a[i], so the run ending at j can be extended; red: it
      cannot), and a write to dp[i] and from[i] when dp[j] + 1 is longer. The
      answer is the max anywhere; the read-back starts at its first index and
      follows from[] to -1. Three rows, a / dp / from, on the MatrixRenderer;
      `best` and `seq` ride along for the info line. */
  lis(a = [3, 1, 4, 1, 5, 9, 2, 6]) {
    a = (Array.isArray(a) && a.length ? a : [3, 1, 4, 1, 5, 9, 2, 6]).slice(0, LIS_MAX);
    const n = a.length, t = new Tracer();
    const dp = new Array(n).fill(1), from = new Array(n).fill(-1);
    const cells = [a.map(String), dp.map(String), from.map(String)];
    const rowLabels = ["a", "dp", "from"], colLabels = a.map((_, i) => String(i));
    let best = 0, end = -1, seq = "";
    const extra = () => ({ best, end, seq });
    this._setTable(3, n, cells, rowLabels, colLabels, extra());
    const put = (i) => { cells[1][i] = String(dp[i]); cells[2][i] = String(from[i]); };
    const snap = () => ({ rows: 3, cols: n, cells: cloneRows(cells), rowLabels, colLabels, ...extra() });
    const doneTo = (i) => { const out = []; for (let c = 0; c < i; c++) out.push([1, c], [2, c]); return out; };
    const all = () => doneTo(n);

    t.count("write", 2 * n);
    t.step(`LIS of ${a.join(" ")}: dp[i] is the longest strictly increasing subsequence ENDING at i. Every dp starts at 1 (a[i] alone) and every from at -1 (no predecessor)`,
      { snapshot: snap(), highlight: {} });

    for (let i = 0; i < n; i++) {
      if (i === 0) {
        best = 1; end = 0;
        t.step(`i = 0 (a = ${a[0]}): nothing before it, so dp[0] = 1, from[0] = -1. Longest so far: 1`,
          { snapshot: snap(), highlight: { active: [[0, 0], [1, 0], [2, 0]] } });
        continue;
      }
      for (let j = 0; j < i; j++) {
        t.count("compare");
        const act = [[0, i], [1, i]];
        if (!(a[j] < a[i])) {
          t.step(`i = ${i} (a = ${a[i]}), j = ${j}: a[${j}] = ${a[j]} is not smaller than ${a[i]}${a[j] === a[i] ? " (equal: strictly increasing)" : ""}, so no run ending at ${j} can continue to ${i}`,
            { snapshot: snap(), highlight: { active: act, danger: [[0, j]], done: doneTo(i) } });
          continue;
        }
        t.count("read").count("compare");
        if (dp[j] + 1 > dp[i]) {
          const was = dp[i];
          dp[i] = dp[j] + 1; from[i] = j; put(i); t.count("write", 2);
          t.step(`i = ${i} (a = ${a[i]}), j = ${j}: ${a[j]} < ${a[i]}, and dp[${j}] + 1 = ${dp[i]} > ${was}: extend the run ending at ${j}. dp[${i}] = ${dp[i]}, from[${i}] = ${j}`,
            { snapshot: snap(), highlight: { active: [...act, [2, i]], from: [[0, j], [1, j]], done: doneTo(i) } });
        } else {
          t.step(`i = ${i} (a = ${a[i]}), j = ${j}: ${a[j]} < ${a[i]}, but dp[${j}] + 1 = ${dp[j] + 1} is not longer than dp[${i}] = ${dp[i]}: keep from[${i}] = ${from[i]}`,
            { snapshot: snap(), highlight: { active: act, from: [[0, j], [1, j]], done: doneTo(i) } });
        }
      }
      const longer = dp[i] > best;
      if (longer) { best = dp[i]; end = i; }
      t.step(from[i] === -1
        ? `dp[${i}] = 1: no earlier value is smaller than ${a[i]}, so the longest ending here is ${a[i]} alone. Longest so far: ${best}`
        : `dp[${i}] = ${dp[i]}, from[${i}] = ${from[i]}: the longest ending at ${a[i]} extends the one ending at ${a[from[i]]}. ${longer ? `A new longest: ${best}` : `Longest so far: ${best}`}`,
        { snapshot: snap(), highlight: { active: [[0, i], [1, i], [2, i]], done: doneTo(i) } });
    }

    // the read-back: from the first index of the max, follow from[] to -1
    const chain = [], path = [];
    t.step(`the answer is the max of dp, ${best}, which may end anywhere: its first index is ${end} (a = ${a[end]}). Follow from[] back to -1`,
      { snapshot: snap(), highlight: { path: [[1, end]], done: all() } });
    for (let k = end; k !== -1; k = from[k]) {
      chain.push(a[k]); path.push([0, k], [2, k]); t.count("read");
      seq = [...chain].reverse().join(" ");
      t.step(from[k] === -1
        ? `from[${k}] = -1: ${a[k]} starts the run. Reversed: ${seq}`
        : `from[${k}] = ${from[k]}: before ${a[k]} comes a[${from[k]}] = ${a[from[k]]}`,
        { snapshot: snap(), highlight: { path: [[1, end], ...path], done: all() } });
    }
    this.summary = `LIS(${a.join(" ")}) = ${best}: ${seq}`;
    t.step(`done: a longest strictly increasing subsequence is ${seq}, length ${best}. ${dp.filter((d) => d === best).length > 1 ? `dp reaches ${best} at more than one index, so there are other longest ones; this read-back keeps the first.` : ""}`,
      { snapshot: snap(), highlight: { path: [[1, end], ...path], done: all() } });
    return t.trace();
  }

  /** coinChangeSpec(coinsText, amountText, mode): parse the two boxes, then fill the
   *  table ("dp") or run greedy over it ("greedy"). A parse error is ONE explanatory
   *  frame, not a throw (as knapsackSpec). */
  coinChangeSpec(coinsText, amountText, mode = "dp") {
    const { coins, A, error, notes } = parseCoins(coinsText, amountText);
    if (error) {
      const t = new Tracer();
      this.summary = `coin change: ${error}`;
      t.step(`Cannot read that: ${error}. Write the coins separated by spaces, e.g. "1 3 4", and a whole amount, e.g. 6.`, { snapshot: this.snapshot() });
      return t.trace();
    }
    const trace = mode === "greedy" ? this.coinGreedy(coins, A) : this.coinChange(coins, A);
    if (notes.length) this.summary += ` · ${notes.join(" · ")}`;
    return trace;
  }

  /** coinChange(coins, A): the fewest coins, as the slide's C++. dp[a] is the fewest
      coins that pay a, ∞ (the C++'s NONE) while no coin leaves a payable rest. Amounts
      fill left to right, and each tries every coin as the LAST one: one frame per
      (a, c), the rest a − c in orange when it can be paid and red when it cannot, and a
      write when 1 + dp[a − c] is strictly fewer. coin[a] keeps that last coin; the
      read-back follows it from the amount down to 0. Two rows, dp / coin, one column
      per amount, on the MatrixRenderer; amount, dpA and pay ride along for the info line. */
  coinChange(coins = [1, 3, 4], A = 6) {
    const t = new Tracer(), n = A + 1;
    const dp = new Array(n).fill(null), coin = new Array(n).fill(null);
    dp[0] = 0;
    const show = (v) => (v == null ? "∞" : String(v));
    const cells = [dp.map(show), coin.map((c) => (c == null ? "-" : String(c)))];
    const rowLabels = ["dp", "coin"], colLabels = dp.map((_, a) => String(a));
    const set = `{${coins.join(", ")}}`;
    let pay = "";
    const extra = () => ({ amount: A, dpA: dp[A], pay });
    this._setTable(2, n, cells, rowLabels, colLabels, extra());
    const put = (a) => { cells[0][a] = show(dp[a]); cells[1][a] = coin[a] == null ? "-" : String(coin[a]); };
    const snap = () => ({ rows: 2, cols: n, cells: cloneRows(cells), rowLabels, colLabels, ...extra() });
    const doneTo = (a) => { const out = []; for (let c = 0; c < a; c++) out.push([0, c], [1, c]); return out; };

    t.count("write", n);
    t.step(`Coins ${set}, amount ${A}: dp[a] is the fewest coins that pay a. dp[0] = 0 (nothing to pay); every other amount starts at ∞, not payable yet (NONE in the C++). Fill a = 1, 2, …, ${A}; each amount tries every coin as the last one`,
      { snapshot: snap(), highlight: { active: [[0, 0]] } });

    for (let a = 1; a <= A; a++) {
      for (const c of coins) {
        t.count("compare");
        if (c > a) {
          t.step(`a = ${a}, coin ${c}: does not fit (${c} > ${a})`,
            { snapshot: snap(), highlight: { active: [[0, a]], done: doneTo(a) } });
          continue;
        }
        const r = a - c;
        t.count("read");
        if (dp[r] == null) {
          t.step(`a = ${a}, coin ${c}: the rest, ${r}, cannot be paid (dp[${r}] = ∞), so ${c} cannot be the last coin: skip`,
            { snapshot: snap(), highlight: { active: [[0, a]], danger: [[0, r]], done: doneTo(a) } });
          continue;
        }
        const cand = dp[r] + 1;
        let fewer = dp[a] == null;
        if (!fewer) { t.count("compare"); fewer = cand < dp[a]; }
        if (fewer) {
          const was = show(dp[a]);
          dp[a] = cand; coin[a] = c; put(a); t.count("write", 2);
          t.step(`a = ${a}, coin ${c}: the rest, ${r}, takes dp[${r}] = ${dp[r]} coin${dp[r] === 1 ? "" : "s"}, so 1 + ${dp[r]} = ${cand}, fewer than ${was}: dp[${a}] = ${cand}, coin[${a}] = ${c}`,
            { snapshot: snap(), highlight: { active: [[0, a], [1, a]], from: [[0, r]], done: doneTo(a) } });
        } else {
          t.step(`a = ${a}, coin ${c}: the rest, ${r}, takes dp[${r}] = ${dp[r]} coin${dp[r] === 1 ? "" : "s"}, so 1 + ${dp[r]} = ${cand}, not fewer than dp[${a}] = ${dp[a]}: keep coin[${a}] = ${coin[a]}`,
            { snapshot: snap(), highlight: { active: [[0, a]], from: [[0, r]], done: doneTo(a) } });
        }
      }
      t.step(dp[a] == null
        ? `dp[${a}] = ∞: no coin leaves a payable rest, so ${a} cannot be paid with ${set}`
        : `dp[${a}] = ${dp[a]}: ${a} takes ${dp[a]} coin${dp[a] === 1 ? "" : "s"}, the last one a ${coin[a]}`,
        { snapshot: snap(), highlight: dp[a] == null ? { danger: [[0, a]], done: doneTo(a) } : { active: [[0, a], [1, a]], done: doneTo(a) } });
    }

    if (dp[A] == null) {
      this.summary = `coin change ${set}, ${A}: cannot be paid`;
      t.step(`done: dp[${A}] = ∞, so ${A} cannot be paid with ${set}; the C++ returns NONE (-1)`,
        { snapshot: snap(), highlight: { danger: [[0, A]], done: doneTo(n) } });
      return t.trace();
    }
    if (A === 0) {
      this.summary = `coin change ${set}, 0: no coins`;
      t.step(`done: an amount of 0 needs no coins, dp[0] = 0`, { snapshot: snap(), highlight: { path: [[0, 0]] } });
      return t.trace();
    }
    // the read-back: coin[x] is the last coin of x; pay it and continue from the rest
    const path = [[0, A]], used = [];
    t.step(`dp[${A}] = ${dp[A]} coins. Read them back: coin[${A}] is the last coin; pay it and continue from the rest`,
      { snapshot: snap(), highlight: { path: [...path], done: doneTo(n) } });
    for (let x = A; x > 0; x -= coin[x]) {
      used.push(coin[x]); path.push([1, x], [0, x - coin[x]]); t.count("read");
      pay = used.join(" + ");
      t.step(`coin[${x}] = ${coin[x]}: pay ${coin[x]}, leaving ${x - coin[x]}${x - coin[x] === 0 ? ", so we are done" : `, whose last coin is coin[${x - coin[x]}]`}`,
        { snapshot: snap(), highlight: { path: [...path], done: doneTo(n) } });
    }
    this.summary = `coin change ${set}, ${A}: ${dp[A]} coins, ${pay}`;
    t.step(`done: ${A} = ${pay}, ${dp[A]} coin${dp[A] === 1 ? "" : "s"}, the fewest`,
      { snapshot: snap(), highlight: { path: [...path], done: doneTo(n) } });
    return t.trace();
  }

  /** coinGreedy(coins, A): greedy for contrast, the largest coin that fits, again and
      again, walked over the table Fill dp computes so the two answers sit side by side.
      Orange: the rests greedy stops at; red: a rest no coin fits; green at the end: the
      table's own read-back. */
  coinGreedy(coins = [1, 3, 4], A = 6) {
    const ref = coinTable(coins, A), g = greedyCoins(coins, A), n = A + 1, t = new Tracer();
    const show = (v) => (v == null ? "∞" : String(v));
    const cells = [ref.dp.map(show), ref.coin.map((c) => (c == null ? "-" : String(c)))];
    const rowLabels = ["dp", "coin"], colLabels = ref.dp.map((_, a) => String(a));
    const set = `{${coins.join(", ")}}`, desc = [...coins].sort((x, y) => y - x);
    const tablePay = ref.dp[A] == null ? "" : ref.used.join(" + ");
    let pay = "";
    const extra = () => ({ amount: A, dpA: ref.dp[A], pay, greedy: true, tablePay });
    this._setTable(2, n, cells, rowLabels, colLabels, extra());
    const snap = () => ({ rows: 2, cols: n, cells: cloneRows(cells), rowLabels, colLabels, ...extra() });
    const all = []; for (let c = 0; c < n; c++) all.push([0, c], [1, c]);

    t.step(`Greedy for ${A} with ${set}: take the largest coin that fits, again and again. The table is the one Fill dp computes, for comparison`,
      { snapshot: snap(), highlight: { active: [[0, A]], done: all } });
    let rest = A;
    const used = [], stops = [[0, A]];
    while (rest > 0) {
      const k = desc.findIndex((v) => v <= rest);
      t.count("compare", k === -1 ? desc.length : k + 1);
      if (k === -1) {
        t.step(`rest ${rest}: no coin fits, so greedy is stuck${ref.dp[A] != null ? `, although the table pays ${A} with ${ref.dp[A]} coin${ref.dp[A] === 1 ? "" : "s"}` : ""}`,
          { snapshot: snap(), highlight: { from: stops.slice(0, -1), danger: [[0, rest]], done: all } });
        break;
      }
      const c = desc[k];
      used.push(c); pay = used.join(" + "); rest -= c; stops.push([0, rest]);
      t.step(`rest ${rest + c}: the largest coin that fits is ${c}; take it, leaving ${rest}`,
        { snapshot: snap(), highlight: { from: [...stops], active: [[0, rest]], done: all } });
    }
    const tablePath = [];
    if (ref.dp[A] != null) for (let x = A; x > 0; x -= ref.coin[x]) tablePath.push([0, x], [1, x]);
    let verdict;
    if (g.rest > 0) verdict = ref.dp[A] == null ? `greedy is stuck, and so is the table: ${A} cannot be paid with ${set}` : `greedy fails to pay ${A} at all; the table pays it as ${tablePay}, ${ref.dp[A]} coin${ref.dp[A] === 1 ? "" : "s"}`;
    else if (g.used.length > ref.dp[A]) verdict = `greedy paid ${A} as ${pay}, ${g.used.length} coins; the table's answer is ${ref.dp[A]}: ${tablePay}. Greedy fails here`;
    else verdict = `greedy paid ${A} as ${pay}, ${g.used.length} coin${g.used.length === 1 ? "" : "s"}, as few as the table's ${ref.dp[A]}: here greedy happens to work`;
    this.summary = `greedy ${set}, ${A}: ${g.rest > 0 ? "stuck" : `${g.used.length} coins`}; table ${ref.dp[A] == null ? "cannot pay" : ref.dp[A]}`;
    t.step(`done: ${verdict}`, { snapshot: snap(), highlight: { from: g.rest > 0 ? stops.slice(0, -1) : stops, path: tablePath, done: all, ...(g.rest > 0 ? { danger: [[0, g.rest]] } : {}) } });
    return t.trace();
  }

  /** matrixChainSpec(text, order): parse the dimension box, then run. A parse
   *  error is ONE explanatory frame, not a throw (as knapsackSpec). */
  matrixChainSpec(text, order = "length") {
    const { p, error, notes } = parseChain(text);
    if (error) {
      const t = new Tracer();
      this.summary = `matrix chain: ${error}`;
      t.step(`Cannot read those dimensions: ${error}. Write p0 p1 … pn, e.g. "4 10 3 12 5" for A${sub(1)} 4×10, A${sub(2)} 10×3, A${sub(3)} 3×12, A${sub(4)} 12×5.`,
        { snapshot: this.snapshot() });
      return t.trace();
    }
    const trace = this.matrixChain(p, order);
    if (notes.length) this.summary += ` · ${notes.join(" · ")}`;
    return trace;
  }

  /** matrixChain(p, order): INTERVAL DP. m[i][j] is the fewest scalar
      multiplications for A_i..A_j and s[i][j] the last split k that gives it.
      A cell reads its row to the left, m[i][k], and its column below,
      m[k+1][j]: both SHORTER ranges, so the fill runs by range length, one
      diagonal at a time. One frame per split tried (the two cells read, the
      join p(i-1)·p(k)·p(j), better or not), as the slide's C++: the cell starts
      at ∞ and each improvement writes BOTH m and s.
        order "length": the correct fill, then the read-back of s.
        order "rows":   row by row from the top, which halts at the first read
                        of a cell not filled yet (m[1][3] needs m[2][3]).
      The snapshot is the m triangle, with s riding along as `s` (a second
      MatrixRenderer reads it with field: "s"), plus `dims` and `order` for
      the info line. */
  matrixChain(p = [4, 10, 3, 12, 5], order = "length") {
    p = (Array.isArray(p) && p.length >= 2 ? p : [4, 10, 3, 12, 5]).slice(0, MC_MAX_MATRICES + 1);
    const n = p.length - 1;
    const t = new Tracer();
    const A = (i) => `A${sub(i)}`;
    const range = (i, j) => (i === j ? A(i) : `${A(i)}..${A(j)}`);
    const side = (i, j) => (i === j ? A(i) : `(${range(i, j)})`);
    const dims = Array.from({ length: n }, (_, k) => `${A(k + 1)} ${p[k]}×${p[k + 1]}`).join(" · ");

    // numbers, 1-based as the C++; the display grids are 0-based: m[i][j] at
    // (i-1, j-1), s[i][j] at (i-1, j-2), both upper triangles
    const M = Array.from({ length: n + 2 }, () => new Array(n + 2).fill(null));
    const S = Array.from({ length: n + 2 }, () => new Array(n + 2).fill(null));
    // s keeps n rows, the last one empty, so its rows line up with m's beside it
    const mCells = grid(n, n), sCells = grid(n, Math.max(0, n - 1));
    const rowLabels = Array.from({ length: n }, (_, r) => `i=${r + 1}`);
    const colLabels = Array.from({ length: n }, (_, c) => `j=${c + 1}`);
    const sRowLabels = [...rowLabels.slice(0, n - 1), ""];
    const sColLabels = Array.from({ length: Math.max(0, n - 1) }, (_, c) => `j=${c + 2}`);
    const setM = (i, j, v) => { M[i][j] = v; mCells[i - 1][j - 1] = fmt(v); };
    const setS = (i, j, k) => { S[i][j] = k; sCells[i - 1][j - 2] = k == null ? "" : String(k); };

    // the order string, as far as s has been read back: a resolved range is
    // (left right), an unread one (A_i..A_j)
    const resolved = new Set();
    const orderText = (i, j) => (i === j ? A(i)
      : resolved.has(`${i},${j}`) ? `(${orderText(i, S[i][j])}${orderText(S[i][j] + 1, j)})` : `(${range(i, j)})`);
    let orderNow = n === 1 ? A(1) : "";

    const extra = () => ({
      upper: true, dims, order: orderNow,
      s: { rows: n, cols: Math.max(0, n - 1), cells: cloneRows(sCells), rowLabels: sRowLabels, colLabels: sColLabels, upper: true },
    });
    this._setTable(n, n, mCells, rowLabels, colLabels, extra());
    const snap = () => ({ rows: n, cols: n, cells: cloneRows(mCells), rowLabels, colLabels, ...extra() });
    const mc = (i, j) => [i - 1, j - 1];      // m[i][j] as a display cell
    const sc = (i, j) => [i - 1, j - 2];      // s[i][j] as a display cell
    const filled = new Set();                 // "i,j" of every finished m cell
    const doneM = () => [...filled].map((key) => { const [i, j] = key.split(",").map(Number); return mc(i, j); });
    const doneS = () => [...filled].map((key) => key.split(",").map(Number)).filter(([i, j]) => i < j).map(([i, j]) => sc(i, j));

    for (let i = 1; i <= n; i++) { setM(i, i, 0); filled.add(`${i},${i}`); }
    t.count("write", n);
    t.step(n === 1
      ? `one matrix, ${dims}: nothing to multiply, so m[1][1] = 0 and there is no split to choose`
      : `${n} matrices, ${dims}. Cell m[i][j] is the range Aᵢ..Aⱼ; the diagonal is m[i][i] = 0 (one matrix: nothing to multiply), and every other cell is filled from SHORTER ranges`,
      { snapshot: snap(), highlight: { done: doneM(), s: {} } });
    if (n === 1) {
      this.summary = `matrix chain ${p.join(" ")}: one matrix, 0 multiplications`;
      return t.trace();
    }

    // one cell: try every split k, as the C++ does; false = halted on a blank read
    const fillCell = (i, j) => {
      setM(i, j, Infinity); setS(i, j, null);
      for (let k = i; k < j; k++) {
        const left = M[i][k], right = M[k + 1][j];
        const reads = [mc(i, k), mc(k + 1, j)];
        if (left == null || right == null) {
          const [bi, bj] = left == null ? [i, k] : [k + 1, j];
          t.step(`k = ${k} needs m[${bi}][${bj}] (${range(bi, bj)}), and it is still BLANK: row ${bi} comes after row ${i} in this order. Row by row from the top reads cells that are not filled yet; fill by range length instead`,
            { snapshot: snap(), highlight: { active: [mc(i, j)], from: reads.filter(([r, c]) => !(r === bi - 1 && c === bj - 1)), danger: [mc(bi, bj)], done: doneM(), s: { active: [sc(i, j)], done: doneS() } } });
          return false;
        }
        const join = p[i - 1] * p[k] * p[j];
        const c = left + join + right;
        t.count("read", 2).count("multiply", 2).count("compare");
        const was = M[i][j];
        const better = c < was;
        if (better) { setM(i, j, c); setS(i, j, k); t.count("write", 2); }
        const sum = `m[${i}][${k}] + ${p[i - 1]}·${p[k]}·${p[j]} + m[${k + 1}][${j}] = ${fmt(left)} + ${fmt(join)} + ${fmt(right)} = ${fmt(c)}`;
        const verdict = j - i === 1
          ? `the only split: m[${i}][${j}] = ${fmt(c)}, s[${i}][${j}] = ${k}`
          : better
            ? `${fmt(c)} < ${fmt(was)}: ${was === Infinity ? "the first candidate" : "better"}, so m[${i}][${j}] = ${fmt(c)} and s[${i}][${j}] = ${k}`
            : `${fmt(c)} ≥ ${fmt(was)}: not better, keep s[${i}][${j}] = ${S[i][j]}`;
        t.step(`m[${i}][${j}], k = ${k}: ${side(i, k)}${side(k + 1, j)}: ${sum}. ${verdict}`,
          { snapshot: snap(), highlight: { active: [mc(i, j)], from: reads, done: doneM(), s: { active: [sc(i, j)], done: doneS() } } });
      }
      filled.add(`${i},${j}`);
      if (j - i > 1) {
        const k = S[i][j];
        t.step(`m[${i}][${j}] = ${fmt(M[i][j])}, s[${i}][${j}] = ${k}: the cheapest ${range(i, j)} ends by multiplying ${side(i, k)} by ${side(k + 1, j)}`,
          { snapshot: snap(), highlight: { active: [mc(i, j)], done: doneM(), s: { active: [sc(i, j)], done: doneS() } } });
      }
      return true;
    };

    if (order === "rows") {
      t.step(`the WRONG order: row by row from the top, each row left to right. A cell reads its row to the left and its column BELOW`,
        { snapshot: snap(), highlight: { done: doneM(), s: {} } });
      for (let i = 1; i <= n; i++) {
        for (let j = i + 1; j <= n; j++) {
          if (!fillCell(i, j)) {
            this.summary = `matrix chain ${p.join(" ")}: row by row halts at m[${i}][${j}]`;
            return t.trace();
          }
        }
      }
      // reached only with n = 2: one cell, whose reads are both on the diagonal
      this.summary = `matrix chain ${p.join(" ")}: m[1][${n}] = ${fmt(M[1][n])}`;
      t.step(`done: with two matrices the only cell reads the diagonal, so any order works; from three matrices on, row by row halts`,
        { snapshot: snap(), highlight: { done: doneM(), s: { done: doneS() } } });
      return t.trace();
    }

    for (let L = 2; L <= n; L++) {
      const cells = Array.from({ length: n - L + 1 }, (_, x) => `m[${x + 1}][${x + L}]`);
      t.step(`length ${L}: the next diagonal, ${cells.join(", ")}. ${L === 2 ? "Each is a single product of two neighbours" : `Every split reads ranges of length 1 to ${L - 1}, all filled`}`,
        { snapshot: snap(), highlight: { done: doneM(), s: { done: doneS() } } });
      for (let i = 1; i + L - 1 <= n; i++) fillCell(i, i + L - 1);
    }

    // the read-back: recurse on s from the whole chain
    const pathM = [], pathS = [];
    orderNow = `(${range(1, n)})`;
    const readBack = (i, j) => {
      if (i === j) return;
      const k = S[i][j];
      resolved.add(`${i},${j}`);
      pathM.push(mc(i, j)); pathS.push(sc(i, j));
      orderNow = orderText(1, n);
      t.count("read");
      t.step(`read back: s[${i}][${j}] = ${k}, so ${range(i, j)} ends with ${side(i, k)}${side(k + 1, j)}: ${p[i - 1]}×${p[k]} times ${p[k]}×${p[j]}, ${fmt(p[i - 1] * p[k] * p[j])} multiplications. Order so far: ${orderNow}`,
        { snapshot: snap(), highlight: { path: [...pathM], done: doneM(), s: { path: [...pathS], done: doneS() } } });
      readBack(i, k); readBack(k + 1, j);
    };
    readBack(1, n);
    this.summary = `matrix chain ${p.join(" ")}: m[1][${n}] = ${fmt(M[1][n])}, ${orderNow}`;
    t.step(`done: ${orderNow} costs m[1][${n}] = ${fmt(M[1][n])} scalar multiplications. The green cells are the ranges the read-back visited`,
      { snapshot: snap(), highlight: { path: [...pathM], done: doneM(), s: { path: [...pathS], done: doneS() } } });
    return t.trace();
  }
}
