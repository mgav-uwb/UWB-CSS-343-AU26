<!--
  TOPIC · Simulating the NFA.
  Teaches: why guessing (backtracking) fails; tracking the set of every reachable state, and the invariant; the epsilon-closure as a graph search with a seen-set; std::set (an intro slide, per the STL rule); closure in C++; one step (advance, then close) and matches in C++; a worked run (AAABD on ((A*B|AC)D)); a practice (ABD); the nfa-sim demo; the cost O(nm log m); backtracking engines, ReDoS, and which engines simulate.
  Needs:   Thompson's construction, graph search (DFS).
  Demos:   nfa-sim (registry slug); figure str-nfa-big-start (tools/gen-string-figures.mjs)
  Program: code/regex/nfa.cpp
  Budget:  ~26 min, 13 slides.
  Ported from Summer 2026 L17-regex-automata.md, part 4.
-->

### Simulating the NFA

> In 2007 Russ Cox timed the pattern a?ⁿaⁿ against aⁿ: at n = 29, Perl took over sixty seconds; Thompson's 1968 method, twenty microseconds.

<small>R. Cox, “Regular Expression Matching Can Be Simple And Fast,” swtch.com, January 2007</small>

--

## Guessing fails

A **backtracking** matcher follows one path; at a dead end it backs up and tries the next choice.

- `AACD` on `((A*B|AC)D)`: `A*B` with two A's, then one, then none, then `AC`: four attempts, all failing
- $k$ independent choices: up to $2^k$ paths, each tried in turn

Perl, Python, Java and JavaScript match this way: exponential time in the worst case.

--

## Follow every path at once

Keep the **set** of states some path can be in:

1. start: the states reachable from 0 by ε-edges alone
2. per character $c$: advance each active state that reads $c$; add what ε-edges reach
3. accept if state $m$ is in the final set

**Invariant**: after $k$ characters, the set holds exactly the states that some path reading them reaches.

--

## The $\varepsilon$-closure

<div class="def"><span class="tag">Definition (ε-closure)</span>

The **ε-closure** of a set of states $S$: every state reachable from $S$ by ε-edges alone, $S$ included. Computing it is a **graph search**.

</div>

<div><img src="../../topics/figures/strings/str-nfa-big-start.svg" style="height:150px" alt="
   ((A*B|AC)D) with the start set {0, 1, 2, 3, 4, 6} drawn purple"></div>

From $\lbrace0\rbrace$: $\lbrace0, 1, 2, 3, 4, 6\rbrace$. Armed: 2 (an A of `A*B`), 4 (its B), 6 (the A of `AC`).

--

## [`std::set`](../../textbook/foundations/foundation-stl-primer.html#map)

`<set>`: distinct keys, **sorted**, in a red-black tree; every call is $O(\log n)$.

```cpp
set<int> seen = s;
```

| call | does |
| --- | --- |
| `seen.insert(v)` | add `v`; no effect if present |
| `seen.insert(v).second` | `true` if `v` was **new** |
| `seen.count(v)` | 1 if `v` is in, else 0 |
| `for (int u : seen)` | visit the keys in increasing order |

--

## The closure, in C++

```cpp
set<int> closure(const NFA& nfa, const set<int>& s) {
    set<int> seen = s;
    vector<int> stack(s.begin(), s.end());
    while (!stack.empty()) {
        int u = stack.back(); stack.pop_back();
        for (int v : nfa.eps[u])
            if (seen.insert(v).second) stack.push_back(v);   // first visit
    }
    return seen;
}
```

A depth-first search, seeded with **every** state of `s`.

--

## The closure, unrolled

`closure(nfa, {0})` on `((A*B|AC)D)`, one row per `while` pass:

<div style="font-size:0.72em">

| pop $u$ | `eps[u]` | the `for` loop | stack after | seen after |
| :-: | --- | --- | --- | --- |
| 0 | 1 | push 1 | 1 | 0 1 |
| 1 | 2, 6 | push 2, push 6 | 2 6 | 0 1 2 6 |
| 6 | none | | 2 | 0 1 2 6 |
| 2 | 3 | push 3 | 3 | 0 1 2 3 6 |
| 3 | 2, 4 | **2 seen: skip**; push 4 | 4 | 0 1 2 3 4 6 |
| 4 | none | | (empty) | 0 1 2 3 4 6 |

</div>

The skip at 3 is the star's cycle 2→3→2: without `seen`, the loop would go round it forever.

--

## One character at a time

```cpp
bool consumes(const NFA& nfa, int u, char c) {
    if (u >= nfa.m) return false;                 // the accept state
    char r = nfa.re[u];
    if (r == '(' || r == ')' || r == '|' || r == '*') return false;
    return r == c;
}

bool matches(const NFA& nfa, const string& text) {
    set<int> pc = closure(nfa, {0});              // states reachable on ""
    for (char c : text) {
        set<int> next;
        for (int u : pc)                          // advance every letter state
            if (consumes(nfa, u, c)) next.insert(u + 1);
        pc = closure(nfa, next);                  // then close over e-edges
    }
    return pc.count(nfa.m) > 0;                   // the accept state is active?
}
```

A letter state reads its own letter; Homework 10 gives `consumes`.

--

## AAABD, step by step

| read | advance to | then close | |
| :-: | --- | --- | --- |
| | | $\lbrace0, 1, 2, 3, 4, 6\rbrace$ | start |
| A | $\lbrace3, 7\rbrace$ | $\lbrace2, 3, 4, 7\rbrace$ | both branches alive |
| A | $\lbrace3\rbrace$ | $\lbrace2, 3, 4\rbrace$ | `AC` is dead |
| A | $\lbrace3\rbrace$ | $\lbrace2, 3, 4\rbrace$ | |
| B | $\lbrace5\rbrace$ | $\lbrace5, 8, 9\rbrace$ | |
| D | $\lbrace10\rbrace$ | $\lbrace10, 11\rbrace$ | 11 = $m$: **accept** |

--

## Worksheet: simulate

Run `((A*B|AC)D)` on `ABD`, then on `AAC`.

<details class="answer"><summary>Answer:</summary>

| | start | A | B | D |
| --- | --- | --- | --- | --- |
| `ABD` | $\lbrace0,1,2,3,4,6\rbrace$ | $\lbrace2,3,4,7\rbrace$ | $\lbrace5,8,9\rbrace$ | $\lbrace10,11\rbrace$: accept |

`AAC`: after `AA`, $\lbrace2, 3, 4\rbrace$; no state reads C: $\lbrace\rbrace$, reject.

</details>

--

## Demo: the simulation

<div class="algo-viz" data-algo="nfa-sim" data-config='{"width":900,"height":250}'>
<pre class="viz-fallback">
   ((A*B|AC)D) on AAABD: the active set after each character, purple
   {0,1,2,3,4,6} -A-> {2,3,4,7} -A-> {2,3,4} -A-> {2,3,4} -B-> {5,8,9} -D-> {10,11}: accept
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Match `AAABD`, then `AAC`, then `A^9BD`: the set never grows past a few states.</small>

--

## The cost

Per character: the active set has at most $m + 1$ states, and each ε-edge is followed at most once in a closure.

- $O(m)$ set operations per character, $O(\log m)$ each
- $O(nm \log m)$ for a text of $n$ characters, $\Theta(nm)$ with an array of flags in place of the `set`
- **no** backtracking, on any input

--

## Engines and ReDoS

On July 2, 2019, one regular expression in a firewall rule held Cloudflare's servers at 100% CPU for 27 minutes: a backtracking engine on an unlucky input.

| engine | method | worst case |
| --- | --- | --- |
| Perl, Python, Java, JavaScript | backtracking | exponential |
| grep, RE2, Go, Rust | automata | linear in $n$ |

Backtracking engines keep **backreferences**, such as `(A*)B\1`, which no automaton can match.

