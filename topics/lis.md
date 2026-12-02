<!--
  TOPIC · The longest increasing subsequence.
  Teaches: the problem (3 1 4 1 5 9 2 6: 4); why "the best of the first i" does not close and "the longest ending at i" does; the recurrence; the table drawn; the C++ with from[] for the read-back; reading a subsequence back; the demo (each i scans every earlier j; the read-back); a practice (10 9 2 5 3 7 101 18: 4); the O(n log n) method, named.
  Needs:   the dynamic-programming method, the recipe (choosing the subproblem).
  Demos:   lis (the registry's), right after the recurrence; figures dp-lis, dp-lis-ex (tools/gen-dp-figures.mjs)
  Program: code/lis/lis.cpp
  Budget:  ~18 min, 9 slides.
  Ported from Summer 2026 L15-dp-ii.md, part 3.
-->

### The longest increasing subsequence

> Patience sorting, named after a game of solitaire, finds the length of a longest increasing subsequence in O(n log n) time.

<small>D. Aldous and P. Diaconis, “Longest Increasing Subsequences: From Patience Sorting to the Baik–Deift–Johansson Theorem,” Bulletin of the AMS 36(4), 1999</small>

--

## The problem

A longest **strictly increasing** subsequence of an array:

`3 1 4 1 5 9 2 6`: `3 4 5 9`, `1 4 5 9` and `1 4 5 6` all have length **4**.

A subsequence keeps the order and may skip; "strictly" means equal values do not count as increasing.

--

## The first subproblem fails

Try $dp[i]$ = the LIS of the first $i$ elements. To extend it by $a[i]$, we need to know **the last element** of that subsequence, and $dp[i]$ does not say.

`3 1 4` and `1 2 0` both have an LIS of length 2. Append 3: `1 2 3` grows to 3, but `3 1 4 3` stays at 2. The length alone cannot tell the two apart.

--

## The subproblem that closes

Let's build a table: $dp[i]$ is the length of the longest increasing subsequence **ending at** $i$. Its shape: without $a[i]$, it is empty or one ending at some $j \lt i$ with $a[j] \lt a[i]$.

<div class="def"><span class="tag">Recurrence (LIS)</span>

$$dp[i] = 1 + \max\_{j \lt i,\\ a[j] \lt a[i]} dp[j] \quad (\text{or } 1 \text{ if there is no such } j)$$

</div>

The answer is $\max\_i dp[i]$: the longest may end anywhere.

--

## Demo: LIS

<div class="algo-viz" data-algo="lis" data-config='{"width":900,"height":190,"chrome":{"costsInline":true}}'>
<pre class="viz-fallback">
   i:     0  1  2  3  4  5  6  7
   a:     3  1  4  1  5  9  2  6
   dp:    1  1  2  1  3  4  2  4
   from: -1 -1  0 -1  2  4  1  4
   max dp = 4, first at index 5: 5 -> 4 -> 2 -> 0, reversed 3 4 5 9
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Purple: the index i being filled. Orange: an earlier smaller value, whose run can be extended. Red: larger or equal, so it cannot.</small>

--

## The table

<div><img src="../../topics/figures/dp/dp-lis.svg" style="height:170px" alt="
   a:  3 1 4 1 5 9 2 6
   dp: 1 1 2 1 3 4 2 4
   the longest end at 9 and at 6: length 4"></div>

$\max dp = 4$, ending at 9 or at 6.

--

## The LIS, in C++

```cpp
// fills dp[i] (the longest ending at i) and from[i]; returns the LIS length
int lis(const vector<int>& a, vector<int>& dp, vector<int>& from) {
    int n = a.size(), best = 0;                     // best: the longest so far
    dp.assign(n, 1);                                // n ones: each a[i] alone
    from.assign(n, -1);                             // -1: no predecessor yet
    for (int i = 0; i < n; i++) {                   // each end i, left to right
        for (int j = 0; j < i; j++)                 // every earlier j
            if (a[j] < a[i] && dp[j] + 1 > dp[i]) { // strict: increasing
                dp[i] = dp[j] + 1;                  // extend the run ending at j
                from[i] = j;                        // for the read-back
            }
        best = max(best, dp[i]);                    // answer lives anywhere
    }
    return best;                                    // 0 on an empty array
}
```

$\Theta(n^2)$ time, $\Theta(n)$ space.

--

## Reading it back

<div class="problem-card"><b>a, dp and from</b><table><tr><th>i</th><th>0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th></tr><tr><td>a</td><td>3</td><td>1</td><td>4</td><td>1</td><td>5</td><td>9</td><td>2</td><td>6</td></tr><tr><td>dp</td><td>1</td><td>1</td><td>2</td><td>1</td><td>3</td><td>4</td><td>2</td><td>4</td></tr><tr><td>from</td><td>-1</td><td>-1</td><td>0</td><td>-1</td><td>2</td><td>4</td><td>1</td><td>4</td></tr></table></div>

Start at an index with the largest $dp$, follow `from[]` to $-1$, and reverse:

From index 5: $5 \to 4 \to 2 \to 0 \to -1$, the 9, 5, 4 and 3; reversed, **3 4 5 9**.

--

## Worksheet: an LIS

`10 9 2 5 3 7 101 18`: fill $dp$ and give one longest increasing subsequence.

<details class="answer"><summary>Answer:</summary>

<div><img src="../../topics/figures/dp/dp-lis-ex.svg" style="height:160px" alt="
   a:  10 9 2 5 3 7 101 18
   dp:  1 1 1 2 2 3 4   4
   length 4: 2 5 7 101 (or 2 3 7 18, ...)"></div>

Length **4**: `2 5 7 101`, or `2 3 7 18`.

</details>

