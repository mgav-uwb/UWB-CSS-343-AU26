// CSS 343 unified library — core/renderers/nfa.js
// Sedgewick-style renderer for the regex NFA: states on ONE line (state i at
// position i, its regex character beneath it, the accept state double-ringed),
// char-match transitions as straight arrows along the line, ε-transitions as
// RED curved arcs — forward arcs above the row, backward (star-repeat) arcs
// below — mirroring the print book's §5.4 figures. Transition labels keep the
// GraphRenderer bubble style (a white pill riding on the edge). When the
// snapshot carries `input`/`pos`, an input strip is drawn across the top with
// the consumed prefix tinted and the last consumed character filled.
//
// snapshot = { nodes:[{id,label,kind}], edges:[{u,v,w,directed}],
//              input?:string, pos?:int,    (x/y from the old zigzag ignored)
//              badge?:{text, kind},        // the step's kind, a pill at the bottom left:
//                                          //   kind read|match (green), eps (red),
//                                          //   stack (purple), scan (grey), done, bad
//              foot?:string,               // a line of state beside the badge
//                                          //   (the build's i, lp and stack; the
//                                          //   closure's stack and seen set)
//              scan?:int }                 // the build's scan position: a dashed
//                                          //   orange ring round state i
// highlight = { nodes:{active?,fresh?,done?,danger?,
//                      popped?  → filled orange: the state the closure just popped,
//                      skip?},  → dashed amber ring: an ε-neighbour already seen
//               edges:{usedEps?,active?  → light ε arcs,
//                      skipEps?          → dashed amber: an ε-edge to a seen state,
//                      used?,tree?       → light match edges} }
// (two hot sets, because a starred letter's ε and match edges share a pair)

import { sizeCanvas } from "../render-config.js";

const C = {
  ink: "#1a1c22", dim: "#9aa3b5", line: "#5c6270",
  eps: "#c8402f",                 // Sedgewick red for the free moves
  accent: "#7c5cff", accentBg: "#f3f0ff",
  green: "#0a7d4d", greenBg: "#e7f7ee",
  red: "#b3261e", redBg: "#fdeaea",
  chip: "#eef0f5",
  orange: "#c25e00", amber: "#d99a00",
};
// badge colours by step kind: [background, text]
const BADGE = {
  read: ["#e7f7ee", "#0a5c39"], match: ["#e7f7ee", "#0a5c39"], done: ["#e7f7ee", "#0a5c39"],
  eps: ["#fdeee9", "#b3361f"], stack: ["#f3f0ff", "#4b3ccc"], scan: ["#eef0f5", "#5c6270"],
  bad: ["#fdeaea", "#b3261e"],
};

const pairSet = (arr) => new Set((arr ?? []).map(([u, v]) => `${u}>${v}`));
const idSet = (arr) => new Set(arr ?? []);

export class NfaRenderer {
  /** @param {HTMLCanvasElement} canvas @param {{}} [opts] */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.W = canvas.width; this.H = canvas.height;
    this.opts = opts;
    this.zoom = 1;
    this.baseW = this.W; this.baseH = this.H;
  }

  draw(snapshot, hl = {}) {
    this._last = [snapshot, hl];
    const z = this.zoom ?? 1;
    sizeCanvas(this, this.baseW * z, this.baseH * z);
    const ctx = this.ctx; ctx.clearRect(0, 0, this.W, this.H);
    if (!snapshot || !snapshot.nodes) return;
    ctx.save(); ctx.scale(z, z);
    const W = this.baseW, H = this.baseH;

    const nodes = snapshot.nodes, m = nodes.length - 1;
    const hasStrip = snapshot.input != null;
    const stripH = hasStrip ? 40 : 0;
    const footH = snapshot.badge || snapshot.foot ? 24 : 0;   // the step's badge and state line

    // the row of states sits low enough that forward arcs clear the strip
    const midY = stripH + (H - stripH - footH) * 0.56;
    const pad = 34;
    const dx = (W - 2 * pad) / Math.max(m, 1);
    const r = Math.max(9, Math.min(16, dx * 0.34));
    const X = (i) => pad + i * dx, Y = midY;

    const nAct = idSet(hl.nodes?.active), nFresh = idSet(hl.nodes?.fresh),
      nDone = idSet(hl.nodes?.done), nDanger = idSet(hl.nodes?.danger),
      nPopped = idSet(hl.nodes?.popped), nSkip = idSet(hl.nodes?.skip);
    const scanAt = snapshot.scan ?? -1;
    const epsSkip = pairSet(hl.edges?.skipEps);
    // ε and match edges can share a state pair (a starred letter), so each
    // kind has its own hot set: `active`/`usedEps` light ε arcs, `tree`/`used`
    // light match edges
    const epsHot = pairSet([...(hl.edges?.usedEps ?? []), ...(hl.edges?.active ?? [])]);
    const matchHot = pairSet([...(hl.edges?.used ?? []), ...(hl.edges?.tree ?? [])]);

    // ---- input strip ----
    if (hasStrip) {
      const text = snapshot.input, pos = snapshot.pos ?? 0;
      const cw = Math.min(26, Math.max(16, (W - 120) / Math.max(text.length, 1)));
      const x0 = (W - cw * text.length) / 2;
      ctx.font = "600 11px system-ui, sans-serif";
      ctx.fillStyle = C.dim; ctx.textAlign = "right"; ctx.textBaseline = "middle";
      ctx.fillText("input", x0 - 10, 20);
      ctx.font = `700 ${Math.min(15, cw - 5)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = "center";
      for (let k = 0; k < text.length; k++) {
        const cx = x0 + k * cw;
        const consumed = k < pos, last = k === pos - 1;
        ctx.fillStyle = last ? C.accent : consumed ? C.accentBg : C.chip;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx + 1, 7, cw - 2, 26, 6); else ctx.rect(cx + 1, 7, cw - 2, 26);
        ctx.fill();
        ctx.fillStyle = last ? "#fff" : consumed ? "#4b3ccc" : C.ink;
        ctx.fillText(text[k], cx + cw / 2, 21);
      }
    }

    const arrow = (x, y, ang, color) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -3.4); ctx.lineTo(-7, 3.4); ctx.closePath();
      ctx.fillStyle = color; ctx.fill(); ctx.restore();
    };
    const bubble = (x, y, txt, color, hot) => {
      ctx.font = `700 ${hot ? 12.5 : 11}px ui-monospace, Menlo, monospace`;
      const w = ctx.measureText(txt).width;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - w / 2 - 5, y - 9, w + 10, 18, 9); else ctx.rect(x - w / 2 - 5, y - 9, w + 10, 18);
      ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = hot ? 1.8 : 1.1; ctx.strokeStyle = color; ctx.stroke();
      ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(txt, x, y + 0.5);
    };

    // ---- ε arcs (drawn first, under the nodes) ----
    const eps = snapshot.edges.filter((e) => e.w === "ε");
    const matches = snapshot.edges.filter((e) => e.w !== "ε");
    for (const e of eps) {
      const hot = epsHot.has(`${e.u}>${e.v}`);
      const fwd = e.v > e.u, span = Math.abs(e.v - e.u);
      const x1 = X(e.u), x2 = X(e.v);
      // forward arcs rise above the row, backward (repeat) arcs dip below;
      // height grows with span so long arcs clear short ones. Clamped so the
      // curve's peak (halfway between endpoint and control point) stays
      // inside the canvas and clear of the input strip.
      const liftRaw = (r + 10) + span * Math.min(28, dx * 0.48);
      const maxLift = fwd ? Math.max(24, 2 * (Y - stripH - 14) - r)
        : Math.max(24, 2 * (H - footH - 14 - Y) - r);
      const lift = Math.min(liftRaw, maxLift);
      const cy = fwd ? Y - lift : Y + lift;
      const y1 = fwd ? Y - r : Y + r, y2 = y1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo((x1 + x2) / 2, cy, x2, y2);
      const skip = !hot && epsSkip.has(`${e.u}>${e.v}`);   // followed to a state already seen
      const col = hot ? C.eps : skip ? C.amber : "#d98277";
      ctx.lineWidth = hot || skip ? 3 : 1.6;
      ctx.strokeStyle = col;
      if (skip) ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      // arrowhead: tangent at the end of the quadratic
      const ang = Math.atan2(y2 - cy, x2 - (x1 + x2) / 2);
      arrow(x2, y2, ang, col);
      bubble((x1 + x2) / 2, (y1 + cy) / 2, "ε", col, hot || skip);
    }

    // ---- char-match edges: straight along the line ----
    for (const e of matches) {
      const hot = matchHot.has(`${e.u}>${e.v}`);
      const x1 = X(e.u) + r, x2 = X(e.v) - r;
      ctx.beginPath(); ctx.moveTo(x1, Y); ctx.lineTo(x2, Y);
      ctx.lineWidth = hot ? 3 : 1.8;
      ctx.strokeStyle = hot ? C.green : C.line;
      ctx.stroke();
      arrow(x2, Y, 0, hot ? C.green : C.line);
      bubble((x1 + x2) / 2, Y, String(e.w), hot ? C.green : C.line, hot);
    }

    // ---- states ----
    ctx.textAlign = "center";
    for (const n of nodes) {
      const i = n.id, x = X(i);
      let fill = "#fff", ring = C.ink, txtC = C.ink, lw = 1.6;
      if (nAct.has(i)) { fill = C.accent; ring = C.accent; txtC = "#fff"; lw = 2; }
      if (nFresh.has(i)) { fill = C.accent; ring = C.green; txtC = "#fff"; lw = 3; }
      if (nDone.has(i)) { fill = C.green; ring = C.green; txtC = "#fff"; lw = 2.4; }
      if (nDanger.has(i)) { fill = C.red; ring = C.red; txtC = "#fff"; lw = 2; }
      if (nPopped.has(i)) { fill = C.orange; ring = C.orange; txtC = "#fff"; lw = 2.4; }
      ctx.beginPath(); ctx.arc(x, Y, r, 0, 2 * Math.PI);
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = lw; ctx.strokeStyle = ring; ctx.stroke();
      // an outer dashed ring: amber for a neighbour already seen (skipped),
      // orange for the build's scan position i
      if (nSkip.has(i) || i === scanAt) {
        ctx.beginPath(); ctx.arc(x, Y, r + 4.5, 0, 2 * Math.PI);
        ctx.setLineDash([4, 3]); ctx.lineWidth = 2.2;
        ctx.strokeStyle = i === scanAt ? C.orange : C.amber; ctx.stroke(); ctx.setLineDash([]);
      }
      if (i === m) { ctx.beginPath(); ctx.arc(x, Y, r - 3.5, 0, 2 * Math.PI); ctx.stroke(); }
      ctx.fillStyle = txtC; ctx.textBaseline = "middle";
      ctx.font = `700 ${Math.min(12.5, r)}px system-ui, sans-serif`;
      ctx.fillText(String(i), x, Y);
      // the state's regex character, beneath — the encoding made visible
      ctx.fillStyle = i === scanAt ? C.orange : nAct.has(i) || nFresh.has(i) ? C.accent : C.dim;
      ctx.font = `700 ${Math.min(14, r + 1)}px ui-monospace, Menlo, monospace`;
      ctx.fillText(i === m ? "acc" : String(n.label ?? ""), x, Y + r + 13);
    }

    // ---- the step's badge and state line, along the bottom ----
    if (footH) {
      const fy = H - 12;
      let fx = 10;
      ctx.textBaseline = "middle"; ctx.textAlign = "left";
      if (snapshot.badge) {
        const [bg, fg] = BADGE[snapshot.badge.kind] ?? BADGE.scan;
        ctx.font = "700 11.5px system-ui, sans-serif";
        const w = ctx.measureText(snapshot.badge.text).width;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(fx, fy - 9, w + 16, 18, 9); else ctx.rect(fx, fy - 9, w + 16, 18);
        ctx.fillStyle = bg; ctx.fill();
        ctx.fillStyle = fg; ctx.fillText(snapshot.badge.text, fx + 8, fy + 0.5);
        fx += w + 26;
      }
      if (snapshot.foot) {
        ctx.font = "600 12px ui-monospace, Menlo, monospace";
        ctx.fillStyle = C.line;
        ctx.fillText(snapshot.foot, fx, fy + 0.5);
      }
    }
    ctx.restore();
  }

  /** Text alternative: the machine plus the current input position. */
  describe(snap) {
    if (!snap || !snap.nodes) return "An NFA.";
    const m = snap.nodes.length - 1;
    const eps = snap.edges.filter((e) => e.w === "ε").length;
    let s = `An NFA with ${m + 1} states in a row (state ${m} accepts), ${eps} epsilon transitions drawn as red arcs, and ${snap.edges.length - eps} character transitions along the line.`;
    if (snap.input != null) s += ` Input "${snap.input}", ${snap.pos ?? 0} of ${snap.input.length} characters consumed.`;
    if (snap.badge) s += ` Step: ${snap.badge.text}.`;
    if (snap.foot) s += ` ${snap.foot}.`;
    return s;
  }
}
