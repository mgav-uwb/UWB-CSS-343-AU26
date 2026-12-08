<!--
  TOPIC · Knuth-Morris-Pratt.
  Teaches: the insight, built up on ABCAABD in ABCAABCAABD (jump to the next p[0]; remember longer prefixes; the longest prefix that is also a suffix of the match); borders (a slide of their own); the LPS table, longest proper prefix that is also a suffix, LPS[k] the length of the longest border of p[0..k], also called fail[k] (0-based, inclusive: AABAA gives 0 1 0 1 2); building fail[] by matching the pattern against itself, in C++, unrolled one comparison per row (ABABABB: the while loop runs twice), a practice, the demo; then the search: why skipping is safe; the search in C++ (j = fail[j-1] on a mismatch); a worked search where a shorter border rescues; the search unrolled (ABABABB in ABABAABABABB: the while loop runs three times); counting comparisons (one per fall-back plus one per text character, at most 2n); every match with j = fail[m-1]; the cost.
  Needs:   substring search.
  Demos:   kmp-fail (slide spec kmp-fail-lecture in topics/demos.js), string-search (registry slug); figures str-kmp-idea-first, str-kmp-idea-longer, str-kmp-idea-border, str-kmp-borders, str-kmp-rescue, str-kmp-trace-search, str-kmp-trace-build (tools/gen-string-figures.mjs)
  Program: code/kmp/kmp.cpp
  Budget:  ~36 min, 19 slides (the two unrolled slides, the three-step insight and separate border and LPS slides added 2026-12-07).
  Ported from Summer 2026 L16-strings-tries.md, part 4; the failure-function form of the AU26 chapter and Homework 10, not Sedgewick's DFA.
-->

### Knuth-Morris-Pratt

> James Morris devised the method for a text editor; Donald Knuth found it independently from automata theory; with Vaughan Pratt they published it in 1977.

<small>D. E. Knuth, J. H. Morris and V. R. Pratt, “Fast Pattern Matching in Strings,” SIAM Journal on Computing 6(2), 1977</small>

--

## Idea 1: jump to the next $p[0]$

<div><img src="../../topics/figures/strings/str-kmp-idea-first.svg" style="height:190px" alt="
   ABCAABD in ABCAABCAABD: alignment 0 matches ABCAAB, then C is not D at t[6]
   alignments 1 and 2 start on B and C, not A: skip them
   alignment 3, the next A: then p[1] = B against A fails"></div>

After the mismatch the matched text is **known**: $t[0..5] = p[0..5]$ = `ABCAAB`. A match can only start on $p[0]$ = `A`:

- alignments 1 and 2 start on `B` and `C`: skip them
- jump to the next `A`, alignment 3

--

## Idea 2: longer prefixes

<div><img src="../../topics/figures/strings/str-kmp-idea-longer.svg" style="height:200px" alt="
   the same search: remember where AB = p[0..1] occurs, not just A
   alignments 1 and 2: no A; alignment 3: AA, not AB: skip all three
   alignment 4: AB already matched; resume at p[2] under t[6], C = C"></div>

Remember where `AB` = $p[0..1]$ occurs, not just `A`:

- alignment 3 holds `AA`: skip it too
- at alignment 4, `AB` is already matched: resume at $p[2]$, under $t[6]$

--

## A prefix that is also a suffix

<div><img src="../../topics/figures/strings/str-kmp-idea-border.svg" style="height:200px" alt="
   slide p under the matched ABCAAB, longest overlap first:
   length 5: ABCAA vs BCAAB, no; length 4: ABCA vs CAAB, no; length 3: ABC vs AAB, no
   length 2: AB = AB: a prefix of p and a suffix of the match"></div>

The next alignment worth trying puts a **prefix** of $p$ under a **suffix** of the matched $p[0..j-1]$. The **longest** one skips the least: here `AB`, so resume with $j = 2$. It depends only on $p$: compute it once, for every $j$.

--

## Borders

<div class="def"><span class="tag">Definition (border)</span>

A **border** of a string $s$ is a **proper** prefix of $s$ (shorter than $s$) that is also a suffix of $s$.

</div>

| $s$ | its borders, longest first |
| --- | --- |
| `ABAB` | `AB`, the empty string |
| `AABAA` | `AA`, `A`, the empty string |
| `ABCAAB` | `AB`, the empty string |

Every string has the empty border; `ABCAAB` is the match of the previous slides.

--

## The LPS table

<div class="def"><span class="tag">Definition (LPS: longest proper prefix that is also a suffix)</span>

$$LPS[k] = \text{the length of the longest border of } p[0..k]$$

its longest proper prefix that is also a suffix.

</div>

Also called $fail[k]$, the **failure function**: the code, Homework 10 and the quizzes use that name.

| $k$ | 0 | 1 | 2 | 3 | 4 |
| --- | --: | --: | --: | --: | --: |
| $p[k]$ | A | A | B | A | A |
| $LPS[k]$ | 0 | 1 | 0 | 1 | 2 |

--

## Building fail[ ]

Match the pattern **against itself**: $k$ is the current border length.

```cpp
vector<int> failureFn(const string& p) {
    int m = p.size();
    vector<int> fail(m, 0);
    int k = 0;                             // the current border's length
    for (int j = 1; j < m; j++) {
        while (k > 0 && p[j] != p[k]) k = fail[k - 1];  // a shorter border
        if (p[j] == p[k]) k++;             // extend the border
        fail[j] = k;
    }
    return fail;
}
```

The search will run the same loop, with $t$ in place of $p$. $\Theta(m)$.

--

## Building fail[ ], unrolled

<div><img src="../../topics/figures/strings/str-kmp-trace-build.svg" style="height:330px" alt="
   fail of ABABABB, one row per comparison (line, j, p[j], k, p[k], then):
   if    j = 1: B vs p[0] = A, mismatch at k = 0: fail[1] = 0
   if    j = 2 to 5: A B A B match p[0] to p[3]: fail = 1 2 3 4
   while j = 6: B vs p[4] = A, mismatch: k = fail[3] = 2
   while j = 6: B vs p[2] = A, mismatch: k = fail[1] = 0
   if    j = 6: B vs p[0] = A, mismatch at k = 0: fail[6] = 0
   fail = 0 0 1 2 3 4 0"></div>

The pattern against itself: the copy is shifted to $j - k$, so $p[k]$ sits under $p[j]$.

--

## Worksheet: fail[ ]

Build $fail$ for `ABAABA`. Where does $k$ fall back?

<details class="answer"><summary>Answer:</summary>

| $j$ | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | --: | --: | --: | --: | --: | --: |
| $p[j]$ | A | B | A | A | B | A |
| $fail[j]$ | 0 | 0 | 1 | 1 | 2 | 3 |

At $j = 3$: $k = 1$ and $p[3] = $ A $\ne p[1] = $ B, so $k = fail[0] = 0$; then $p[3] = p[0]$ gives $k = 1$.

</details>

--

## Demo: building fail[ ]

<div class="algo-viz" data-algo="kmp-fail-lecture" data-config='{"width":900}'>
<pre class="viz-fallback">
   fail[] of ABAABA, built by matching the pattern against itself:
   j = 1: B vs A, k = 0 · j = 2: A = A, k = 1 · j = 3: A vs B, k = fail[0] = 0, then A = A, k = 1
   j = 4: B = B, k = 2 · j = 5: A = A, k = 3          fail = 0 0 1 1 2 3
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Step through `ABAABA`, then the preset `AABAAABAAAABAAAB`, whose fall-backs chain.</small>

--

## Why skipping is safe

After $j$ matches, the text ends in $p[0..j-1]$. An occurrence starting $s$ characters later would need $p[0..j-1-s]$ to be a suffix **and** a prefix of $p[0..j-1]$: a border.

- the longest border, $fail[j-1]$, gives the **nearest** alignment that can still match
- every alignment between is skipped **without** missing an occurrence

--

## The search, in C++

```cpp
int kmpSearch(const string& t, const string& p) {
    vector<int> fail = failureFn(p);
    int j = 0;                             // characters matched so far
    for (int i = 0; i < (int)t.size(); i++) {
        while (j > 0 && t[i] != p[j]) j = fail[j - 1];  // fall back
        if (t[i] == p[j]) j++;             // extend the partial match
        if (j == (int)p.size()) return i - j + 1;       // a full match
    }
    return -1;                             // no occurrence
}
```

`i` only moves forward. On a mismatch, $j$ falls back through the borders until $t[i]$ extends one, or $j = 0$.

--

## A shorter border rescues

<div><img src="../../topics/figures/strings/str-kmp-rescue.svg" style="height:200px" alt="
   AABAAB in AABAAABAAB: AABAA matched, then text[5] = A against p[5] = B
   fall back to fail[4] = 2 (AA): p[2] = B against A fails again
   fall back to fail[1] = 1 (A): p[1] = A matches; the scan goes on and finds index 4"></div>

$fail$ of `AABAAB` is `0 1 0 1 2 3`. At `text[5]`: $j = 5 \to 2 \to 1$, then a match.

--

## The search, unrolled

<div><img src="../../topics/figures/strings/str-kmp-trace-search.svg" style="height:500px" alt="
   ABABABB in ABABAABABABB; on top, p and its table fail = 0 0 1 2 3 4 0, above the text t
   then one row per comparison (line, i, t[i], j, p[j], then):
   if    i = 0 to 4: A B A B A match, j = 1 to 5
   while i = 5: A vs p[5] = B, mismatch: j = fail[4] = 3
   while i = 5: A vs p[3] = B, mismatch: j = fail[2] = 1
   while i = 5: A vs p[1] = B, mismatch: j = fail[0] = 0
   if    i = 5: A vs p[0] = A, match: j = 1
   if    i = 6 to 11: B A B A B B match, j = 7: found at 11 - 6 = 5"></div>

--

## Counting comparisons

Each text character costs **one comparison per fall-back, plus one**.

- $j$ rises by at most 1 per text character, so at most $n$ times in all
- each fall-back lowers $j$, so there are at most $n$ fall-backs
- at most $2n$ comparisons for the scan: $\Theta(n)$

`ABABC` in `ABABABCABABABCAB`, to the first match: **8** (brute force: 11).

--

## Demo: KMP against brute force

<div class="algo-viz" data-algo="string-search" data-config='{"width":900}'>
<pre class="viz-fallback">
   the same text scanned by brute force and KMP side by side, one comparison per tick:
   ABABC in ABABABCABABABCAB: both find 2 and 9; brute force re-reads the text after
   each partial match, KMP's text pointer only moves right
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Run **BF vs KMP**, then pick a longer text from **examples…** above the left text.</small>

--

## Every match

After a full match, continue with $j = fail[m-1]$: the longest border of the whole pattern is already matched.

`ABA` in `ABABABA`: matches at **0, 2, 4**, the last two overlapping the one before.

Resetting to $j = 0$ would miss the overlaps.

--

## The cost

| | brute force | KMP |
| --- | --- | --- |
| preprocessing | none | $\Theta(m)$ time, $\Theta(m)$ space |
| scan, worst case | $\Theta(nm)$ | $\Theta(n)$, at most $2n$ comparisons |
| text pointer | backs up | **never** backs up |

`AAAAB` in $\mathtt{A}^{20}\mathtt{B}$: 85 comparisons against 37.

