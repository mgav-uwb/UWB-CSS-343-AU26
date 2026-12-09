// CSS 343 unified library — demos/nfa.js
// Full-demo specs for a Thompson-style regex NFA (Sedgewick §5.4): nfa-build
// traces the ε-transition construction edge by edge; nfa-sim adds a Match op
// that traces the set-of-states simulation. Both use NAMED input boxes (a
// regex box, and a text box on the sim) so the current regex stays VISIBLE
// while you match strings against it. Both reuse the shared GraphRenderer —
// ε-edges and char-match edges are labeled via the edge `w` field (parallel
// edges bow apart).

import { NFA, DFA, MACHINES, GraphRenderer, NfaRenderer, Tracer } from "../index.js";
import { expandRepeats } from "../core/sequence.js";

const RE = "(A*B|AC)D";

// sanitize a typed regex: letters + ( ) | * only, balanced parens, ≤ 12
// chars (the wrapped machine stays readable at ~15 states); else fall back
const cleanRe = (v, dflt) => {
  const s = expandRepeats(String(v ?? "")).toUpperCase().replace(/[^A-Z()|*]/g, "").slice(0, 12);
  let bal = 0;
  for (const c of s) { if (c === "(") bal++; if (c === ")") bal--; if (bal < 0) return dflt; }
  return s.length && bal === 0 ? s : dflt;
};

// The slides' scan (Homework 10's buildNFA) handles ONE | per group: at the
// ')' it pops one '|' and takes what is under it for the '('. With two bars
// the first '|' is taken for the '(' and the machine comes out wrong
// ((A|B|C) accepts only AC), so the demos refuse such a regex and say why.
// Depth 0 is the implicit outer wrap: A|B|C is refused too.
const twoBarGroup = (re) => {
  const bars = [0];
  for (const c of re) {
    if (c === "(") bars.push(0);
    else if (c === ")") bars.pop();
    else if (c === "|" && ++bars[bars.length - 1] > 1) return true;
  }
  return false;
};
const refuse = (_s, re) => {
  const t = new Tracer();
  t.step(`not built: "${re}" has two | in one group. This construction takes one | per group: write (A|(B|C)), not (A|B|C)`,
    { snapshot: { nodes: [], edges: [] }, highlight: {} });   // no machine: an old one would read as this regex's
  return t.trace();
};
const cleanText = (v) => expandRepeats(String(v ?? "")).toUpperCase().replace(/[^A-Z]/g, "").slice(0, 14);

export const nfaBuildDemo = {
  id: "nfa-build",
  proto: "nfa",
  title: "RE → NFA (Thompson construction)",
  blurb: "Build the ε-transition NFA for a regular expression: one state per RE character (plus a virtual accept state), with ε-edges added for '*' (closure), '|' (alternation), and '(' / ')' (grouping). Type any regex over letters and ( ) | *: the builder wraps it in implicit outer parens.",
  about: `
      <p class="lede">Thompson's construction, edge by edge, and the encoding that makes a regex
      engine fit on one page: <b>don't allocate states, reuse the regex string</b>. State i
      <em>is</em> character i of the pattern.</p>
      <h3>The invariant to hold onto</h3>
      <ul>
        <li>A <b>letter</b> state has exactly one way to consume input: <code>i ──re[i]──► i+1</code>.
        Advancing is always +1, never anything else.</li>
        <li>A <b>metacharacter</b> <code>( ) | *</code> consumes nothing: it only routes, via
        ε-edges.</li>
        <li>So the whole machine is the regex string plus an ε-digraph. Nothing else exists.</li>
      </ul>
      <h3>Reading a frame: the scan, one character at a time</h3>
      <p>The build is the slides' <code>buildNFA</code> loop. Each character gets its own frame
      (a dashed orange ring marks state <i>i</i>), then one frame per edge it adds. The pill at
      the bottom left names the branch of the code that runs, and the line beside it shows
      <code>i</code>, <code>re[i]</code>, <code>lp</code> (where the atom ending at i begins) and
      the stack of <code>(</code> and <code>|</code> positions after the step:</p>
      <ul>
        <li><b style="color:#4b3ccc">push</b>: a <code>(</code> or <code>|</code> goes on the stack.</li>
        <li><b style="color:#4b3ccc">pop and wire the |</b>: a <code>)</code> pops a bar and its
        <code>(</code>, then adds the fork (the <code>(</code> to the branch after the bar) and the
        jump (the bar to the <code>)</code>). <b style="color:#4b3ccc">pop the (</b>: a group with no bar.</li>
        <li><b style="color:#b3361f">star seen one step early</b>: at the end of an operand whose
        next character is <code>*</code>, the skip and repeat edges between <code>lp</code> and the star.</li>
        <li><b style="color:#b3361f">fall through</b>: <code>(</code>, <code>*</code> and
        <code>)</code> each get an ε-edge to the next state.</li>
        <li><b style="color:#0a5c39">match edge</b>: a letter's one way forward, <code>i → i+1</code>.</li>
      </ul>
      <p>On <code>(A*B|AC)D</code> pause at the <code>)</code> at 8: the stack goes from
      <code>0 1 5</code> to <code>0</code>, and the fork 1 → 6 and the jump 5 → 8 appear.</p>
      <p><b>One <code>|</code> per group.</b> The construction pops one bar at each
      <code>)</code>, so a group with two, such as <code>(A|B|C)</code>, is refused with a
      message: write <code>(A|(B|C))</code>.</p>
      <h3>Machines worth building</h3>
      <ul>
        <li><code>A*B</code>: the worked slide. The star wires two ε-edges around its operand
        (skip the A, loop back for more) and the '*' falls through to the B. Wrapped in the
        implicit outer parens the demo shows <b>6 states, 5 ε-edges, 2 match edges</b>; the
        lecture's unwrapped version is the same machine with the letters shifted by one.</li>
        <li><code>(A*B|AC)D</code>: <b>12 states, 9 ε-edges, 5 match edges</b>. Watch the
        alternation get wired at the closing paren: the '(' branches into both alternatives and the
        '|' skips out to the close.</li>
        <li><code>(A|B)*B</code>: all strings ending in B, the your-turn regex.</li>
      </ul>
      <p>Count the ε-edges as they appear: at most three per character (a fall-through, plus the
      star's pair or the bar's pair), so a length-m regex gives an O(m)-state, O(m)-edge machine
      built in one linear scan. Determinizing that same machine to a DFA can cost 2<sup>m</sup>
      states: which is why the simulator, not the DFA, is what gets built here.</p>`,
  links: [
    { href: "../textbook/strings/algo-regex-automata.html#build", label: "Textbook: Thompson's construction →" },
  ],
  make: () => new NFA().build(RE),
  initial: "",
  noBuild: true,
  presets: [
    { name: "(A*B|AC)D (the scan slide)", values: { re: "(A*B|AC)D" } },   // first: the default machine
    { name: "A*B (the slide)", values: { re: "A*B" } },
    { name: "(AB|C)* (the worksheet)", values: { re: "(AB|C)*" } },
    { name: "(A|B)*B (the subset construction)", values: { re: "(A|B)*B" } },
  ],
  stateMsg: (n) => `${n.inorder()}: type a regex and press Build`,
  renderer: (c) => new NfaRenderer(c),
  costs: ["link", "write"],
  inputs: [{ key: "re", label: "regex", value: RE, placeholder: "(A*B|AC)D", width: 130 }],
  ops: [{ name: "Build", run: (s, _v, vals) => {
    const re = cleanRe(vals.re, RE);
    return twoBarGroup(re) ? refuse(s, re) : s.buildTraced(re);
  } }],
  width: 900, height: 340,
};

export const nfaSimDemo = {
  id: "nfa-sim",
  proto: "nfa",
  title: "NFA simulation (reachable-state set)",
  blurb: "Simulate the NFA on a string: maintain the SET of states reachable by ε-transitions, advance every state whose character matches the next input, re-close over ε-edges, and accept iff the accept state is in the final set. The regex box always shows which machine you're matching against: Build swaps in a new one.",
  about: `
      <p class="lede">Nondeterminism resolved by bookkeeping: instead of guessing which branch to
      take, the machine occupies a <b>set</b> of states and follows every branch at once. The
      highlighted set is the whole algorithm.</p>
      <h3>Two steps per character, literally</h3>
      <ol>
        <li><b style="color:#0a5c39">read c</b> (green pill): the slides' <code>for (int u : pc)</code>.
        Every active letter state that reads c steps to u+1 along its match edge (the edges fire
        green); the frame lists each letter state tested. States that don't read c simply die.</li>
        <li><b style="color:#b3361f">ε-closure: pop u</b> (red pill): the slides' <code>closure()</code>,
        one frame per pop. The stack starts as the set in increasing order and pops from the
        back. The popped state is <b style="color:#c25e00">orange</b>; each ε-neighbour not yet
        seen is inserted and pushed (ringed green, its arc red); one already seen is skipped
        (dashed amber ring and arc). The bottom line shows the stack and the seen set after the
        pop. An <b>ε-closure done</b> frame gives the new set.</li>
      </ol>
      <p>On <code>AAABD</code>, the first closure pops 0, 1, 6, 2, 3, 4: at 3, the star's
      repeat edge leads back to 2, already seen, so the cycle 2 → 3 → 2 is not walked again.
      That check is the seen-set's whole job.</p>
      <h3>How to read the picture</h3>
      <p>The layout is the textbook's: states in a row with their regex characters beneath,
      match edges straight along the line, ε-transitions as red curved arcs (forward arcs above
      the row, the star's repeat below), the accept state double-ringed. The <b>input strip</b>
      across the top fills in as characters are consumed; the last consumed character is the
      filled chip, so you always know where the machine is in the string.</p>
      <p>Accept if the accept state is in the set when the input runs out: <em>after</em> the last
      character, which is why reaching the accept state early means nothing if input remains.</p>
      <h3>Three strings on <code>(A*B|AC)D</code></h3>
      <ul>
        <li><code>AAABD</code> ✓: threads the left branch; the A-loop fires twice, then B, then D.</li>
        <li><code>ACD</code> ✓: threads the right branch. The <em>same</em> start set covered both
        branches; nothing chose between them.</li>
        <li><code>AAD</code> ✗: watch the set go empty mid-string and stay empty. An empty set has
        no edges, so it can never recover: the rejection is detected early and honestly.</li>
      </ul>
      <p>The set can never exceed the number of states, so each character costs O(m) and the whole
      match is O(mn): <em>guaranteed</em>, on every input. Backtracking engines (Perl, Java,
      Python, JS) have no such guarantee: <code>(a*)*</code> against a long run of a's takes
      exponential time, which is a real denial-of-service vector. grep and RE2 use this simulation
      precisely to avoid it.</p>`,
  links: [
    { href: "../textbook/strings/algo-regex-automata.html#simulate", label: "Textbook: simulating the NFA →" },
  ],
  make: () => new NFA().build(RE),
  initial: "",
  noBuild: true,
  presets: [
    { name: "(A*B|AC)D on AAABD (the step-by-step slide)", values: { re: "(A*B|AC)D", text: "AAABD" } },
    { name: "(A*B|AC)D on ABD (the worksheet)", values: { re: "(A*B|AC)D", text: "ABD" } },
    { name: "(A*B|AC)D on AAC (the worksheet: dies at C)", values: { re: "(A*B|AC)D", text: "AAC" } },
    { name: "(A*B|AC)D on AACD (guessing fails)", values: { re: "(A*B|AC)D", text: "AACD" } },
    { name: "(A*B|AC)D on A^9BD (the set stays small)", values: { re: "(A*B|AC)D", text: "A^9BD" } },
    { name: "(AB|C)* on ABCAB (the build worksheet's regex)", values: { re: "(AB|C)*", text: "ABCAB" } },
  ],
  stateMsg: (n) => `${n.inorder()}: Match a string (try AAABD, ACD, AAD; or A^9BD), or Build a new regex`,
  renderer: (c) => new NfaRenderer(c),
  costs: ["visit", "compare", "link"],
  inputs: [
    { key: "re", label: "regex", value: RE, placeholder: "(A*B|AC)D", width: 130 },
    { key: "text", label: "text", value: "AAABD", placeholder: "AAABD", width: 110 },
  ],
  defaultOp: "Match",
  ops: [
    { name: "Build", ghost: true, run: (s, _v, vals) => {
        const re = cleanRe(vals.re, RE);
        return twoBarGroup(re) ? refuse(s, re) : s.buildTraced(re);
      } },
    { name: "Match", run: (s, _v, vals) => {
        const re = cleanRe(vals.re, RE);
        if (twoBarGroup(re)) return refuse(s, re);
        if (s.source !== re) s.build(re);      // regex box changed → rebuild first
        return s.simulate(cleanText(vals.text), { unroll: true });   // the closure, one pop per frame
      } },
  ],
  width: 900, height: 340,
};

// nfa2dfa: the subset construction, live, then a side-by-side race. The regex
// cap is wider than the other NFA demos' (18 chars) so the doubling family
// (A|B)*A(A|B)... fits; the construction itself is guarded at 32 DFA states,
// where the trace stops and names the 2^m blow-up.
const cleanReWide = (v, dflt) => {
  const s = expandRepeats(String(v ?? "")).toUpperCase().replace(/[^A-Z()|*]/g, "").slice(0, 18);
  let bal = 0;
  for (const c of s) { if (c === "(") bal++; if (c === ")") bal--; if (bal < 0) return dflt; }
  return s.length && bal === 0 ? s : dflt;
};
const ensureRe = (s, vals) => {
  const re = cleanReWide(vals && vals.re, RE);
  if (s.source !== re) s.build(re);
  return s;
};
// run `go` on the machine for the regex box, or refuse a two-bar group
const withRe = (s, vals, go) => {
  const re = cleanReWide(vals && vals.re, RE);
  return twoBarGroup(re) ? refuse(s, re) : go(ensureRe(s, vals));
};
const ct = (f, k) => (f && f.counters && f.counters[k]) || 0;

export const nfa2dfaDemo = {
  id: "nfa2dfa",
  proto: "nfa",
  title: "NFA → DFA: the subset construction",
  blurb: "Turn the NFA simulation into a machine: every SET of NFA states the simulation could hold becomes one DFA state, and every advance-and-close becomes one precomputed arrow. Determinize watches the DFA get discovered subset by subset; Match both races the two machines on the same string: two phases of set work per character on the left, one table read per character on the right.",
  about: `
      <p class="lede">The NFA simulator's "current set of states" <em>is</em> a DFA state; it just
      isn't written down anywhere. The subset construction writes it down: run the advance-and-close
      step for every reachable subset and every character <b>in advance</b>, and matching becomes a
      pointer walk. Same language, same answers, different bill.</p>
      <h3>Determinize</h3>
      <p>A worklist algorithm, one frame per (subset, character): from the subset, advance every
      matching state, ε-close, and either discover a NEW subset (a fresh DFA state, green-ringed) or
      add an arrow to a known one. Both panels play the same steps: the top panel shows each subset
      ON the NFA line (match edges green, closure arcs red: exactly the simulator's two phases);
      the bottom panel shows the DFA growing. Under each DFA node sits the subset it froze; that
      caption is the whole theorem.</p>
      <h3>Match both</h3>
      <p>The race. The NFA lane spends two frames and O(m) set work per character; the DFA lane
      spends one frame and <b>one table read</b>, and visibly finishes first. The set arithmetic
      didn't disappear; it was prepaid by Determinize. This is §6's engine table in motion:
      matching one pattern against many texts (a lexer) is exactly when prepaying wins.</p>
      <h3>What to try</h3>
      <ul>
        <li><code>(A*B|AC)D</code>, the lecture machine: a 12-state NFA becomes a <b>6-state</b>
        DFA (9 arrows). Small, because few subsets are reachable.</li>
        <li>The doubling family, from the presets: "k-th letter from the end is A". The NFA grows by
        5 states per step; the reachable subsets go <b>3, 5, 9, 17</b> (2<sup>k</sup>+1): add one
        more <code>(A|B)</code> and the construction hits the 32-state guard and stops, the
        2<sup>m</sup> blow-up in person. The machine <em>must</em> remember the last k letters, and
        subsets are how it does it.</li>
        <li>Missing arrows lead to a dead state ∅ that stays undrawn: no arrow on a character means
        reject, as the race's REJECT runs show.</li>
      </ul>
      <p>Inputs: regex over letters and <code>( ) | *</code> (≤ 18 chars, balanced; repeat
      shorthand <code>(A|B)^3</code> works), text over letters (≤ 14). The value box holds the text
      to match; Determinize ignores it.</p>`,
  links: [
    { href: "../textbook/strings/algo-regex-automata.html#kleene", label: "Textbook: Kleene's theorem, determinizing →" },
    { href: "../textbook/strings/algo-regex-automata.html#practice", label: "Textbook: choosing an engine →" },
  ],
  panels: [
    {
      title: "NFA: runs a SET of states",
      make: () => new NFA().build(RE),
      renderer: (c) => new NfaRenderer(c),
      width: 900, height: 250,
      stat: (snap, f) => `${ct(f, "compare")} char tests · ${ct(f, "visit")} ε-visits`,
      ops: {
        "Determinize": (s, _v, vals) => withRe(s, vals, (n) => n.determinizeTraced("nfa")),
        "Match both": (s, v, vals) => withRe(s, vals, (n) => n.simulate(cleanText(v))),
      },
    },
    {
      title: "DFA: runs ONE state, precomputed",
      make: () => new NFA().build(RE),
      // before Determinize the panel's instance holds only the NFA (numeric state ids);
      // DFA states are subset strings "{…}". Draw nothing until the first subset exists.
      renderer: (c) => {
        const g = new GraphRenderer(c), draw = g.draw.bind(g);
        g.draw = (snap, hl) => draw(snap && snap.nodes && snap.nodes.length && typeof snap.nodes[0].id !== "string" ? { nodes: [], edges: [] } : snap, hl);
        return g;
      },
      width: 900, height: 330,
      stat: (snap, f) => ct(f, "read")
        ? `${ct(f, "read")} table read${ct(f, "read") === 1 ? "" : "s"}, no set work`
        : `${ct(f, "write")} states · ${ct(f, "link")} arrows`,
      ops: {
        "Determinize": (s, _v, vals) => withRe(s, vals, (n) => n.determinizeTraced("dfa")),
        "Match both": (s, v, vals) => withRe(s, vals, (n) => n.runDfa(cleanText(v))),
      },
    },
  ],
  stacked: true,
  inputs: [{ key: "re", label: "regex", value: RE, placeholder: "(A*B|AC)D", width: 150 }],
  presets: [
    { name: "(A*B|AC)D → 6-state DFA", values: { re: "(A*B|AC)D" }, val: "AAABD" },
    { name: "last letter is A → 3 states", values: { re: "(A|B)*A" }, val: "ABBA" },
    { name: "2nd from end is A → 5 states", values: { re: "(A|B)*A(A|B)" }, val: "ABAB" },
    { name: "3rd from end is A → 9 states", values: { re: "(A|B)*A(A|B)(A|B)" }, val: "BAABB" },
  ],
  defaultOp: "Determinize",
  ops: [
    { name: "Determinize", arg: "string", desc: "run the subset construction: discover every reachable subset of NFA states and precompute its arrows (ignores the text box)",
      run: (s, _v, vals) => withRe(s, vals, (n) => n.determinizeTraced("dfa")) },
    { name: "Match both", arg: "string", desc: "race the two machines on the text: the NFA does set work per character, the DFA follows one arrow",
      run: (s, v, vals) => withRe(s, vals, (n) => n.runDfa(cleanText(v))) },
  ],
  initialValue: "AAABD",
  placeholder: "text to match",
  help: { arg: `<b>Run input.</b> The TEXT to match, letters only (≤ 14; repeat shorthand
    <code>A^9BD</code> works). Determinize ignores it; it only needs the regex box above.` },
  speed: 1000,
  speedControl: true,
  finishButton: true,
};

export const dfaDemo = {
  id: "dfa",
  proto: "nfa",
  title: "DFA: one arrow per character",
  blurb: "The deterministic machine, the rung below the NFA: exactly one transition per (state, character), so running it is a pointer walk; no set of states, no ε-closure, no choices. The highlighted node is the ENTIRE machine state, which is the contrast the NFA slides rest on.",
  about: `
      <p class="lede">A DFA's states <em>are</em> its memory, and these machines have one or two
      bits of it. Watch a single highlighted node move; then open
      <a href="demo.html?ds=nfa-sim">the NFA simulator</a> and watch a whole <em>set</em> light
      up. That difference is the entire DFA-vs-NFA trade.</p>
      <h3>Read the state as a sentence</h3>
      <p>In <code>(0|1)*0</code> the machine has two states and they mean exactly "the string so
      far ends in 0" and "it doesn't". Nothing else is remembered: not the length, not what came
      before. That is what <em>finite</em> memory buys and costs, and it is the AⁿBⁿ slide from the
      other side: two states can remember one bit, but no fixed number of states can remember an
      unbounded count.</p>
      <h3>The lecture's traces</h3>
      <ul>
        <li><code>110</code> → A→A→A→B, <b>ACCEPT</b></li>
        <li><code>0110</code> → A→B→A→A→B, <b>ACCEPT</b> (the your-turn)</li>
        <li><code>111</code> → never leaves A, <b>reject</b></li>
        <li><code>""</code> → still in A, <b>reject</b>: the empty string does not end in 0</li>
      </ul>
      <p>Acceptance is decided <em>after</em> the last character: passing through the accepting
      state mid-string means nothing, which is the same subtlety as "BA" on the A*B NFA.</p>
      <h3>The other machines</h3>
      <p><b>(A|B)*B</b> is the regex from the Part-1 your-turn, as a machine: the same language as
      <code>(0|1)*0</code> with the alphabet renamed, which is worth pointing out. <b>Even number
      of A's</b> is pure parity: the state is one bit. <b>Contains AB</b> has a trap state that,
      once entered, never leaves: the machine has decided and nothing can change its mind.</p>`,
  links: [
    { href: "../textbook/strings/algo-regex-automata.html#automata", label: "Textbook: finite automata →" },
  ],
  make: () => new DFA(),
  initial: "ends-in-0",
  buildLabel: "machine",
  noBuild: true,
  chrome: { showValue: false },
  stateMsg: () => "ready: (0|1)*0; type a string and Run",
  renderer: (c) => new GraphRenderer(c),
  costs: ["compare", "read"],
  inputs: [
    { key: "m", label: "machine", value: "ends-in-0", width: 120 },
    { key: "s", label: "string", value: "110", width: 110 },
  ],
  presets: [
    { name: "(0|1)*0 on 110 (the slide)", values: { m: "ends-in-0", s: "110" } },
    { name: "(0|1)*0 on 0110 (the your-turn)", values: { m: "ends-in-0", s: "0110" } },
    { name: "(0|1)*0 on 111 (reject)", values: { m: "ends-in-0", s: "111" } },
    { name: "(A|B)*B on BAB: Part 1's regex", values: { m: "ends-in-B", s: "BAB" } },
    { name: "even # of A's on ABABA", values: { m: "even-As", s: "ABABA" } },
    { name: "contains AB on BBAAB (trap state)", values: { m: "contains-AB", s: "BBAAB" } },
  ],
  height: 250,
  ops: [
    { name: "Run", run: (s, _v, vals) => { s.build(String(vals.m ?? "ends-in-0").trim()); return s.run(vals.s ?? ""); } },
  ],
};
