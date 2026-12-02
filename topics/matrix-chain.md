<!--
  TOPIC · Interval DP: matrix-chain order.
  Teaches: why the order of a chain of matrix products matters (4,500 against 27,000); the Catalan number of orders; the shape of an optimum (the last multiplication splits the whole chain at k; each side is cheapest; best(1, n) = min over k of best(1, k) + p0 pk pn + best(k + 1, n); (AB)C is k = 2: 1,500 + 3,000 + 0); two tables, m and s, filled together (each side is a range: m[i][j] = best(i, j), s[i][j] the k that gives it; the same recurrence inside a range, terms in the order left, join, right); filling by range length; one cell worked (into m and into s); the matrix-chain demo right after it (each split's two reads, both tables written, the row-by-row failure); the two tables side by side for p = 4 10 3 12 5 (360, ((A1A2)(A3A4))); the C++; reading the order back from s; the demo (the fill, one split per frame, and the read-back; the top-row-first order halting); a practice (p = 2 6 3 4: 60); Theta(n^3); other interval DPs.
  Needs:   the dynamic-programming method, grid DP.
  Demos:   matrix-chain (the registry's; the static tables are computed by code/matrix-chain/mc.cpp)
  Program: code/matrix-chain/mc.cpp
  Budget:  ~30 min, 14 slides.
  Ported from Summer 2026 L15-dp-ii.md, part 3, and the Matrix-Chain Multiplication chapter.
-->

### Interval DP

> Sadashiva Godbole published the dynamic program that orders a chain of matrix products in 1973.

<small>S. S. Godbole, “On Efficient Computation of Matrix Chain Products,” IEEE Transactions on Computers C-22(9), 1973</small>

--

## The order matters

A $p \times q$ times a $q \times r$ matrix costs $pqr$ scalar multiplications. $A$ is $10 \times 30$, $B$ is $30 \times 5$, $C$ is $5 \times 60$:

<div><img src="../../topics/figures/dp/dp-mc-order.svg" style="height:312px" alt="
   (AB)C: A x B = AB (10 x 5): 10 * 30 * 5 = 1,500; AB x C (10 x 60): 10 * 5 * 60 = 3,000; total 4,500
   A(BC): B x C = BC (30 x 60): 30 * 5 * 60 = 9,000; A x BC (10 x 60): 10 * 30 * 60 = 18,000; total 27,000
   matrices drawn to scale; the large intermediate BC makes A(BC) six times the work"></div>

The same product, six times the work.

--

## How many orders?

$n$ matrices have $C\_{n-1}$ orders, a Catalan number:

<div class="thm"><span class="tag">Theorem (Catalan numbers)</span>

$$C\_k = \frac{1}{k+1}\binom{2k}{k} \sim \frac{4^k}{k^{3/2}\sqrt{\pi}}$$

$\sim$: the ratio tends to 1 (0.94 at $k = 19$, 20 matrices).

</div>

| $n$ | 3 | 4 | 10 | 20 |
| --- | --: | --: | --: | --: |
| orders | 2 | 5 | 4,862 | 1,767,263,190 |

Exponential, about $4^n$: trying them all is out.

--

## The shape of an optimum

<div class="problem-card"><b>Sizes</b><table><tr><td>A</td><td>10 × 30</td></tr><tr><td>B</td><td>30 × 5</td></tr><tr><td>C</td><td>5 × 60</td></tr><tr><td>p</td><td>10, 30, 5, 60</td></tr></table></div>

$A\_k$ is $p\_{k-1} \times p\_k$. The **last** multiplication splits the whole chain at some $k$:

$$A\_1 \cdots A\_n = (A\_1 \cdots A\_k)(A\_{k+1} \cdots A\_n)$$

- each side in its cheapest order: a cheaper side, a cheaper whole
- the join, $p\_0 \times p\_k$ times $p\_k \times p\_n$, costs $p\_0\\, p\_k\\, p\_n$

$$\text{best}(1, n) = \min\_{1 \le k \lt n} \big( \text{best}(1, k) + p\_0\\, p\_k\\, p\_n + \text{best}(k+1, n) \big)$$

$(AB)C$ is $k = 2$: $1{,}500 + 10 \cdot 5 \cdot 60 + 0 = 4{,}500$.

--

## Two tables: $m$ and $s$

Each side is a range, and so are its sides. Let's build **two** tables, filled together: $m[i][j] = \text{best}(i, j)$, the fewest scalar multiplications for $A\_i \cdots A\_j$, and $s[i][j]$, the split $k$ that gives it:

<div class="def"><span class="tag">Recurrence (matrix chain, two tables)</span>

$$\begin{aligned} m[i][i] &= 0 \qquad \text{(one matrix: nothing to multiply)} \\\\ m[i][j] &= \min\_{i \le k \lt j} \big( m[i][k] + p\_{i-1}\\, p\_k\\, p\_j + m[k+1][j] \big) \\\\ s[i][j] &= \text{the } k \text{ that gives that min} \end{aligned}$$

</div>

--

## Fill by range length

A cell reads its row to the left and its column below, one pair per split $k$: all **shorter**. So fill by diagonals:

<div><img src="../../topics/figures/dp/dp-mc-fill.svg" style="height:280px" alt="
   the upper triangle, i = 1..4, j = 1..4: the diagonal holds 0 (m[i][i] = 0, the base case); the rest blank, shaded by length
   m[1][4] = the min of
     k = 1: m[1][1] + p0 p1 p4 + m[2][4]
     k = 2: m[1][2] + p0 p2 p4 + m[3][4]
     k = 3: m[1][3] + p0 p3 p4 + m[4][4]
   each pair: row 1 to the left, column 4 below, both shorter ranges"></div>

Row by row would reach $m[1][4]$ before $m[2][4]$.

--

## One cell

$p = 4, 10, 3, 12, 5$. Length 2 first, one product each:

$$m[1][2] = 4 \cdot 10 \cdot 3 = 120, \qquad m[2][3] = 10 \cdot 3 \cdot 12 = 360$$

Then $m[1][3]$ tries both splits:

$$\begin{aligned} k = 1:\quad & m[1][1] + 4 \cdot 10 \cdot 12 + m[2][3] = 0 + 480 + 360 = 840 \\\\ k = 2:\quad & m[1][2] + 4 \cdot 3 \cdot 12 + m[3][3] = 120 + 144 + 0 = \mathbf{264} \end{aligned}$$

Into $m$: $m[1][3] = 264$. Into $s$: its split, $s[1][3] = 2$, which is $(A\_1 A\_2) A\_3$.

--

## Demo: matrix chain

<div class="algo-viz" data-algo="matrix-chain" data-config='{"width":900,"height":215,"chrome":{"costsInline":true}}'>
<pre class="viz-fallback">
   p = 4 10 3 12 5, filled by range length: length 2, then 3, then 4
   m: cost   j=1  j=2  j=3  j=4        s: split   j=2  j=3  j=4
   i=1         0  120  264  360        i=1          1    2    2
   i=2              0  360  330        i=2               2    2
   i=3                   0  180        i=3                    3
   i=4                        0
   read back: s[1][4] = 2, s[1][2] = 1, s[3][4] = 3: ((A1 A2)(A3 A4)), 360
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Purple: the cell being filled, in both tables. Orange: the two cells a split reads, its row to the left and its column below.</small>

--

## The two tables

<div class="problem-card"><b>p = 4, 10, 3, 12, 5</b><table><tr><td>A₁</td><td>4 × 10</td></tr><tr><td>A₂</td><td>10 × 3</td></tr><tr><td>A₃</td><td>3 × 12</td></tr><tr><td>A₄</td><td>12 × 5</td></tr></table></div>

Every cell is filled in **both**: its cost in $m$, its winning split in $s$.

<div style="display:flex;gap:2.4em;justify-content:center;align-items:flex-start">
<table class="num" style="margin:0"><caption>$m$: the cost</caption><tr><th></th><th>$j = 1$</th><th>2</th><th>3</th><th>4</th></tr><tr><th>$i = 1$</th><td>0</td><td>120</td><td>264</td><td><b>360</b></td></tr><tr><th>2</th><td></td><td>0</td><td>360</td><td>330</td></tr><tr><th>3</th><td></td><td></td><td>0</td><td>180</td></tr><tr><th>4</th><td></td><td></td><td></td><td>0</td></tr></table>
<table class="num" style="margin:0"><caption>$s$: the split</caption><tr><th></th><th>$j = 2$</th><th>3</th><th>4</th></tr><tr><th>$i = 1$</th><td>1</td><td>2</td><td><b>2</b></td></tr><tr><th>2</th><td></td><td>2</td><td>2</td></tr><tr><th>3</th><td></td><td></td><td>3</td></tr></table>
</div>

--

## The table, in C++

```cpp
// A_k is p[k-1] x p[k]; m[i][j]: cheapest A_i..A_j; s[i][j]: its last split
int matrixChain(const vector<int>& p,         // the n + 1 dimensions
                vector<vector<int>>& m, vector<vector<int>>& s) {
    int n = (int)p.size() - 1;                // n matrices
    m.assign(n + 1, vector<int>(n + 1, 0));   // all 0: m[i][i] = 0, one matrix
    s.assign(n + 1, vector<int>(n + 1, 0));   // winning splits; index 0 unused
    for (int L = 2; L <= n; L++)              // range length, shortest first
        for (int i = 1; i + L - 1 <= n; i++) {   // every start i
            int j = i + L - 1; m[i][j] = INT_MAX;   // end j; nothing tried yet
            for (int k = i; k < j; k++) {     // every last split k
                int c = m[i][k] + m[k + 1][j] // both sides
                      + p[i - 1] * p[k] * p[j];   // + the last product
                if (c < m[i][j]) { m[i][j] = c; s[i][j] = k; }   // best so far
            }
        }
    return m[1][n];                           // the whole chain
}
```

<small>Each improvement writes **both**: the cost to `m[i][j]`, the split to `s[i][j]`. Homework 9's chains (400 matrices, sizes to 1,000) overflow `int`: there, use `long long`, `LLONG_MAX` and `(long long)p[i - 1] * p[k] * p[j]`.</small>

--

## Reading the order back

<div class="problem-card"><b>p = 4, 10, 3, 12, 5</b><table><tr><td>A₁</td><td>4 × 10</td></tr><tr><td>A₂</td><td>10 × 3</td></tr><tr><td>A₃</td><td>3 × 12</td></tr><tr><td>A₄</td><td>12 × 5</td></tr></table></div>

$m[1][4] = 360$ says how much; $s$ says how. $s[i][j]$ names the **last** multiplication of $A\_i \cdots A\_j$; recurse on both sides:

- $s[1][4] = 2$: $(A\_1 A\_2)(A\_3 A\_4)$
- $s[1][2] = 1$ and $s[3][4] = 3$: each side is a single product

$((A\_1 A\_2)(A\_3 A\_4))$ costs $120 + 180 + 60 = 360$: the two products, then $4 \cdot 3 \cdot 5$ to join them.

--

## Worksheet: a chain

$p = 2, 6, 3, 4$: $A\_1$ is $2 \times 6$, $A\_2$ $6 \times 3$, $A\_3$ $3 \times 4$. The cheapest order, and its cost?

<details class="answer"><summary>Answer:</summary>

$m[1][2] = 36$, $m[2][3] = 72$; $m[1][3] = \min(0 + 2 \cdot 6 \cdot 4 + 72,\\ 36 + 2 \cdot 3 \cdot 4 + 0) = \min(120, 60) = $ **60**: $(A\_1 A\_2) A\_3$.

</details>

--

## The cost

<div class="thm"><span class="tag">Cost (matrix chain)</span>

$$\begin{aligned} \text{time:}\quad & \underbrace{\Theta(n^2)}\_{\text{ranges}} \times \underbrace{O(n)}\_{\text{splits each}} = \Theta(n^3) \\\\ \text{space:}\quad & \text{the tables } m \text{ and } s\text{, } \Theta(n^2) \end{aligned}$$

</div>

$n = 20$: about 1,300 split candidates against 1.8 billion orders.

--

## Interval DP elsewhere

The state is a range; the choice is a split or a root inside it:

| problem | the choice in $[i, j]$ |
| --- | --- |
| matrix-chain order | the last multiplication $k$ |
| optimal binary search tree | the root $r$; frequent keys end near it |
| polygon triangulation | the third corner of the triangle on edge $(i, j)$ |

All $\Theta(n^3)$, all filled by range length.

