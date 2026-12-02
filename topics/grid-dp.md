<!--
  TOPIC · Grid DP.
  Teaches: the cheapest right/down path through a grid of costs; the shape of an optimum (the last step comes from above or the left; the rest is cheapest); a table of cheapest costs (dp[i][j] in words, the recurrence, the edges); the table drawn; std::max and std::min; the C++; a practice grid; counting paths with a sum instead of a min (C(m+n-2, m-1)); blocked cells count 0; the C++ for counting; the grid-dp demo.
  Needs:   the dynamic-programming method; LCS (a two-index table).
  Demos:   grid-dp (registry slug); figures dp-grid-min, dp-grid-wall (tools/gen-dp-figures.mjs)
  Program: code/grid-dp/grid.cpp
  Budget:  ~24 min, 12 slides.
  Ported from Summer 2026 L15-dp-ii.md, part 3.
-->

### Grid DP

> Blaise Pascal's *Traité du triangle arithmétique* of 1665 builds each number of his triangle as the sum of the two above it: the recurrence that counts paths across a grid.

<small>B. Pascal, *Traité du triangle arithmétique*, 1665</small>

--

## The cheapest path

A grid of costs; walk from the top-left cell to the bottom-right, moving only **right** or **down**. The cost of a path is the sum of the cells it visits, **both ends included**.

| | | |
| --: | --: | --: |
| 1 | 3 | 1 |
| 1 | 5 | 1 |
| 4 | 2 | 1 |

What is the cheapest path?

--

## The shape of an optimum

<div class="problem-card"><b>Costs</b><table><tr><td>1</td><td>3</td><td>1</td></tr><tr><td>1</td><td>5</td><td>1</td></tr><tr><td>4</td><td>2</td><td>1</td></tr></table></div>

Take a cheapest path to cell $(i, j)$. Its **last** step came from the cell **above** or from the cell to the **left**:

- from above: the path up to $(i-1, j)$ is a cheapest path to $(i-1, j)$
- from the left: the path up to $(i, j-1)$ is a cheapest path to $(i, j-1)$

Either way, a cheaper path to that neighbour would make a cheaper path to $(i, j)$.

--

## A table of cheapest costs

<div class="problem-card"><b>Costs</b><table><tr><td>1</td><td>3</td><td>1</td></tr><tr><td>1</td><td>5</td><td>1</td></tr><tr><td>4</td><td>2</td><td>1</td></tr></table></div>

Let's build a table: cell $dp[i][j]$ is the cost of a cheapest path from $(0, 0)$ to $(i, j)$, both ends included. The shape says how to extend it:

<div class="def"><span class="tag">Recurrence (cheapest path)</span>

$$dp[i][j] = \text{cost}[i][j] + \min(\text{up},\\ \text{left})$$

</div>

- up is $dp[i-1][j]$, left is $dp[i][j-1]$
- $dp[0][0] = \text{cost}[0][0]$; the top row has only a left neighbour, the left column only an upper one

--

## The table

<div><img src="../../topics/figures/dp/dp-grid-min.svg" style="height:230px" alt="
   cost: 1 3 1 / 1 5 1 / 4 2 1
   dp:   1 4 5 / 2 7 6 / 6 8 7
   the cheapest path, right, right, down, down, shaded in both: 7"></div>

Row by row: each cell adds its cost to the cheaper of up and left. The corner holds **7**.

--

## [`std::max`, `std::min`](../../textbook/foundations/foundation-stl-primer.html#algorithms)

`<algorithm>`: the larger, or the smaller, of values of the **same type**.

| call | gives | cost |
| --- | --- | --: |
| `max(a, b)`, `min(a, b)` | the larger, the smaller | $O(1)$ |
| `max({a, b, c})` | the largest in a list | $O(k)$ |

`min(1, 2L)` does not compile: `int` and `long` differ.

--

## The cheapest path, in C++

```cpp
// cost[i][j] >= 0; returns the cheapest right/down path cost, both ends counted
int minCostPath(const vector<vector<int>>& cost) {
    int m = cost.size(), n = cost[0].size();       // rows, columns
    vector<vector<int>> dp(m, vector<int>(n));     // m rows of n cells
    dp[0][0] = cost[0][0];                         // start: no predecessor
    for (int j = 1; j < n; j++)                    // top row, left to right
        dp[0][j] = cost[0][j] + dp[0][j-1];        // only from the left
    for (int i = 1; i < m; i++)                    // left column, top down
        dp[i][0] = cost[i][0] + dp[i-1][0];        // only from above
    for (int i = 1; i < m; i++)                    // the rest, row by row
        for (int j = 1; j < n; j++)                // left to right
            dp[i][j] = cost[i][j] + min(dp[i-1][j],   // the cheaper of up
                                        dp[i][j-1]);   // and left
    return dp[m-1][n-1];                           // the bottom-right corner
}
```

$\Theta(mn)$ time and space; one row is enough for the value alone.

--

## Worksheet: a grid

Fill the table for these costs. What does the cheapest path cost, and does stepping to the cheaper neighbour find it?

<div style="display:flex;gap:1.4em;align-items:flex-start;justify-content:center">
<table><tr><th colspan="3">cost</th></tr><tr><td>2</td><td>1</td><td>3</td></tr><tr><td>4</td><td>2</td><td>1</td></tr><tr><td>1</td><td>5</td><td>2</td></tr></table>
<details class="answer" style="margin:0;max-width:60%"><summary>Answer:</summary>
<table><tr><th colspan="3">dp</th></tr><tr><td>2</td><td>3</td><td>6</td></tr><tr><td>6</td><td>5</td><td>6</td></tr><tr><td>7</td><td>10</td><td><b>8</b></td></tr></table>
<p><b>8</b>: right, down, right, down (2, 1, 2, 1, 2). Greedy finds it here; on the lecture's grid it pays 9 against 7.</p>
</details>
</div>

--

## Counting paths

$\text{paths}[i][j]$, the right/down paths from $(0, 0)$ to $(i, j)$, is a **sum** where the cheapest path had a min:

<div class="def"><span class="tag">Recurrence (counting paths)</span>

$$\text{paths}[i][j] = \text{paths}[i-1][j] + \text{paths}[i][j-1]$$

</div>

| | | |
| --: | --: | --: |
| 1 | 1 | 1 |
| 1 | 2 | 3 |
| 1 | 3 | **6** |

$\text{paths}[0][0] = 1$. An $m \times n$ grid has $\binom{m+n-2}{m-1}$ paths, $m - 1$ downs among $m + n - 2$ steps: $3 \times 3$ has 6.

--

## Blocked cells

A blocked cell holds **0** paths, so no path passes through it:

<div><img src="../../topics/figures/dp/dp-grid-wall.svg" style="height:195px" alt="
   3 x 3 with the centre blocked:
   1 1 1
   1 0 1
   1 1 2   two paths: around the top and around the left"></div>

The centre removes four of the six paths. A blocked cell on the **top row or left column** cuts off every cell after it on that edge: the edges are not automatically 1.

--

## Counting paths, in C++

```cpp
// blocked[i][j]: cell (i, j) cannot be entered; returns the number of paths
long long countPaths(const vector<vector<bool>>& blocked) {
    int m = blocked.size(), n = blocked[0].size(); // rows, columns
    vector<vector<long long>> dp(m, vector<long long>(n, 0));   // all 0
    for (int i = 0; i < m; i++)                    // row by row
        for (int j = 0; j < n; j++) {              // left to right
            if (blocked[i][j]) continue;           // stays 0
            if (i == 0 && j == 0) { dp[0][0] = 1; continue; }   // the start
            dp[i][j] = (i ? dp[i-1][j] : 0)        // from above (none on row 0)
                     + (j ? dp[i][j-1] : 0);       // plus from the left, if any
        }
    return dp[m-1][n-1];                           // paths to the corner
}
```

The edges need no special loop: a missing neighbour contributes 0.

--

## Demo: grid DP

<div class="algo-viz" data-algo="grid-dp" data-config='{"width":900}'>
<pre class="viz-fallback">
   1 3 1 / 1 5 1 / 4 2 1: cheapest path 7 (cell + min(up, left))
   count paths: up + left; a 3 x 3 grid has 6, with the centre blocked 2
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>**Cheapest path** takes `min(up, left)`, **Count paths** takes `up + left`: the same table in the same order.</small>

