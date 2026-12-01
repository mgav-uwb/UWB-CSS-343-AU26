<!--
  TOPIC · The 0/1 knapsack.
  Teaches: the problem (items A to D, W = 5); greedy by value per weight fails (P, Q, R at W = 6); 2^n subsets against (n + 1)(W + 1) cells; the shape of an optimum first (item i out: the rest is a best packing of i - 1 items within w; item i in: within w - weight_i; A and B within 5); a table of best values (K[i][w] defined in words, three example cells, how do we extend it?); the base cases row 0 and column 0; option A, skip item i (why, result K[i-1][w], K[2][5] and the forced skip at K[3][3]); option B, take item i if it fits (why, result value_i + K[i-1][w - weight_i], K[2][5]); putting it together (an optimum has one of the two shapes, so keep the larger; each option's table direction; row by row); the table and its four kinds of cell drawn; a practice cell; std::max; the table in C++ with 0-based item vectors (row i reads value[i-1]); the knapsack demo; the walk back, std::reverse and its C++; a tie keeps the skip (W = 7: B and C, not A and D); the unbounded variant; fewer copies, a bigger table (unbounded: W + 1 cells and Theta(W) memory to read back; 0/1: (n + 1)(W + 1) and Theta(nW); same Theta(nW) time; W = 7: 10 from 8 cells against 9 from 40); the cost and why Theta(nW) is pseudo-polynomial.
  Needs:   the dynamic-programming method, rod cutting, longest common subsequence; Lecture 14's greedy knapsack.
  Demos:   knapsack (registry slug); figures dp-knap-table, dp-knap-cases (tools/gen-dp-figures.mjs)
  Program: code/knapsack/knapsack.cpp
  Budget:  ~48 min, 23 slides.
  Ported from Summer 2026 L15-dp-ii.md, part 1.
-->

### The 0/1 knapsack

> Richard Karp's 1972 list of twenty-one NP-complete problems includes the knapsack problem.

<small>R. M. Karp, “Reducibility Among Combinatorial Problems,” in *Complexity of Computer Computations*, Plenum, 1972</small>

--

## The problem

Items with a **value** and a **weight**; a knapsack holds weight at most $W$. Take each item **whole or not at all**, for the most value.

| item | A | B | C | D |
| --- | --: | --: | --: | --: |
| value | 3 | 4 | 5 | 6 |
| weight | 2 | 3 | 4 | 5 |

$W = 5$: which items?

--

## Greedy fails, again

| item | P | Q | R |
| --- | --: | --: | --: |
| value | 5 | 3 | 3 |
| weight | 4 | 3 | 3 |
| value / weight | **1.25** | 1.00 | 1.00 |

$W = 6$: greedy takes P and nothing else fits: **5**. Q and R: **6**.

--

## Every subset, or a table

- every subset: $2^n$; $n = 40$ items is about $10^{12}$ subsets
- a table of $(n + 1)(W + 1)$ cells: $n = 40$, $W = 1000$ is about 40,000 cells

The table wins when $W$ is modest. The end of this topic says what "modest" means.

--

## The shape of an optimum

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table><p>W = 5</p></div>

Take a best packing $S$ of the first $i$ items within capacity $w$. Look at the **last** item, $i$:

- $i \notin S$: $S$ is a best packing of the first $i - 1$ items within $w$
- $i \in S$: $S$ without $i$ is a best packing of the first $i - 1$ items within $w - \text{weight}\_i$, or a better rest would make a better $S$

A and B within 5: the best, $\lbrace A, B \rbrace$, holds B, so $\lbrace A \rbrace$ is the best of A alone within $5 - 3 = 2$.

--

## A table of best values

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table></div>

Let's build a table: cell $K[i][w]$ is the most value a subset of the **first $i$ items** can have within capacity $w$.

| $i$ | $w$ | items in play | best subset | $K[i][w]$ |
| --: | --: | --- | --- | --: |
| 1 | 1 | A | none: A weighs 2 | 0 |
| 2 | 5 | A, B | A, B | 7 |
| 4 | 5 | A, B, C, D | A, B | 7 |

The answer is $K[n][W]$. The shape says how to extend it: $K[i][w]$ needs only cells for the first $i - 1$ items.

--

## Base cases

- $K[0][w] = 0$: with **no items**, the knapsack holds nothing, whatever its capacity
- $K[i][0] = 0$: with **no capacity**, nothing fits, whatever the items (every weight is positive)

Every other cell looks at **item $i$**, the last item in play: skip it or take it.

--

## Option A: skip item $i$

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table></div>

The first shape, $i \notin S$. **Why**: it does not fit, or leaving it out is worth more.

**Result**: the capacity stays $w$, and the best is the best of the first $i - 1$ items at that capacity:

$$\text{skip} = K[i-1][w]$$

At $K[2][5]$, skip B: $K[1][5] = 3$, A alone. At $K[3][3]$, C weighs 4 > 3: skip is the **only** option, $K[2][3] = 4$.

--

## Option B: take item $i$, if it fits

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table></div>

The second shape, $i \in S$. **Why**: $\text{weight}\_i \le w$, and taking it is worth more.

**Result**: gain $\text{value}\_i$; it uses $\text{weight}\_i$ of the capacity; fill the rest, $w - \text{weight}\_i$, with the best of the first $i - 1$ items:

$$\text{take} = \text{value}\_i + K[i-1][w - \text{weight}\_i]$$

At $K[2][5]$, take B: $4 + K[1][2] = 4 + 3 = 7$, B and A.

--

## Putting it together

Keep the larger of the two shapes:

<div class="def"><span class="tag">Recurrence (0/1 knapsack)</span>

$$K[i][w] = \begin{cases} \text{skip} & \text{weight}\_i > w \\\\ \max(\text{skip}, \text{take}) & \text{otherwise} \end{cases}$$

</div>

| option | value | in the table |
| --- | --- | --- |
| skip | $K[i-1][w]$ | straight **up** |
| take | $\text{value}\_i + K[i-1][w - \text{weight}\_i]$ | **up**, **left** $\text{weight}\_i$ |

$K[2][5] = \max(3, 7) = 7$. Each row reads the row above: fill **row by row**.

--

## The table

<div><img src="../../topics/figures/dp/dp-knap-table.svg" style="height:230px" alt="
   w:       0 1 2 3 4 5
   none:    0 0 0 0 0 0
   + A:     0 0 3 3 3 3
   + B:     0 0 3 4 4 7
   + C:     0 0 3 4 5 7
   + D:     0 0 3 4 5 7
   K[4][5] = 7; the walk back takes B and A"></div>

Row by row; each cell is the larger of **skip** (straight up) and **take** (up, then left by the item's weight, plus its value).

--

## Four kinds of cell

<div><img src="../../topics/figures/dp/dp-knap-cases.svg" style="height:200px" alt="
   the item does not fit: copy the cell above
   take wins: value + the cell up and left by the weight
   skip wins: the cell above
   a tie: the two are equal"></div>

--

## Worksheet: one cell

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table></div>

$K[3][4]$: items A, B and C, capacity 4. C is worth 5 and weighs 4. Skip, take, and the cell?

<details class="answer"><summary>Answer:</summary>

skip: $K[2][4] = 4$ (B alone: A and B weigh 5) · take: $5 + K[2][0] = 5$ · $K[3][4] = 5$

</details>

--

## [`std::max`, `std::min`](../../textbook/foundations/foundation-stl-primer.html#algorithms)

`<algorithm>`: the larger, or the smaller, of values of the **same type**.

| call | gives | cost |
| --- | --- | --: |
| `max(a, b)`, `min(a, b)` | the larger, the smaller | $O(1)$ |
| `min({a, b, c})` | the smallest in a list | $O(k)$ |

Knapsack takes the `max` of skip and take; edit distance takes the `min` of three. `max(1, 2L)` does not compile.

--

## The table, in C++

```cpp
int knapsack(const vector<int>& value, const vector<int>& weight, int W,
             vector<vector<int>>& K) {
    int n = value.size();
    K.assign(n + 1, vector<int>(W + 1, 0));       // row 0: no items, value 0
    for (int i = 1; i <= n; i++)
        for (int w = 0; w <= W; w++) {
            K[i][w] = K[i - 1][w];                // skip item i - 1
            if (weight[i - 1] <= w)               // it fits: try taking it
                K[i][w] = max(K[i][w],
                              value[i - 1] + K[i - 1][w - weight[i - 1]]);
        }
    return K[n][W];
}
```

The vectors are 0-based, so row $i$ reads item $i - 1$: `value[i - 1]`, `weight[i - 1]`.

--

## Demo: knapsack

<div class="algo-viz" data-algo="knapsack" data-config='{"width":900,"height":210}'>
<pre class="viz-fallback">
   items A 3/2, B 4/3, C 5/4, D 6/5; W = 5
   each cell: max(skip = above, take = value + the cell up and left by the weight)
   the walk back marks the items taken: A and B, value 7
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Fill $W = 5$, then change $W$: 9 takes A, B, C (12); 12 takes B, C, D (15, A drops out); 14 takes all four (18).</small>

--

## Which items?

<div class="problem-card"><b>K, W = 5</b><table><tr><th></th><th>0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr><tr><th>none</th><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td><td>0</td></tr><tr><th>A</th><td>0</td><td>0</td><td>3</td><td>3</td><td>3</td><td>3</td></tr><tr><th>B</th><td>0</td><td>0</td><td>3</td><td>4</td><td>4</td><td>7</td></tr><tr><th>C</th><td>0</td><td>0</td><td>3</td><td>4</td><td>5</td><td>7</td></tr><tr><th>D</th><td>0</td><td>0</td><td>3</td><td>4</td><td>5</td><td>7</td></tr></table><p>A 3/2 · B 4/3 · C 5/4 · D 6/5</p></div>

Walk back from $K[n][W]$, one row at a time:

- $K[i][w] \ne K[i-1][w]$: taking item $i$ made this value: take it, and lower $w$ by $\text{weight}\_i$
- otherwise: skip it, same $w$

$W = 5$: row D equals row C (skip D); row C equals row B (skip C); row B differs (take B, $w = 2$); row A differs (take A).

--

## [`std::reverse`](../../textbook/foundations/foundation-stl-primer.html#algorithms)

`<algorithm>`: reverse a range **in place**.

```cpp
reverse(taken.begin(), taken.end());          // in item order
```

- the walk meets the items **last first**; one `reverse` puts them in order
- $O(n)$: $n/2$ swaps, no extra memory

--

## The walk back, in C++

```cpp
vector<int> takenItems(const vector<int>& weight, int W,
                       const vector<vector<int>>& K) {
    vector<int> taken;
    int w = W;
    for (int i = (int)weight.size(); i >= 1; i--)
        if (K[i][w] != K[i - 1][w]) {             // taking item i - 1 made it
            taken.push_back(i - 1);
            w -= weight[i - 1];
        }
    reverse(taken.begin(), taken.end());          // in item order
    return taken;
}
```

$O(n)$: one step per row.

--

## Worksheet: a tie

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table><p>W = 7</p></div>

$W = 7$. A and D weigh 7 and are worth 9; so are B and C. Which pair does the walk report?

<details class="answer"><summary>Answer:</summary>

**B and C.** $K[4][7]$: skip D gives $K[3][7] = 9$, take D gives $6 + K[3][2] = 9$; the tie keeps the skip, so $K[4][7] = K[3][7]$ and the walk skips D. Then C is taken ($5 + K[2][3] = 9 > K[2][7] = 7$), and B ($K[2][3] = 4 \ne K[1][3] = 3$).

</details>

--

## Variants

| variant | rule | the take reads |
| --- | --- | --- |
| 0/1 | each item at most once | the row **above**: $K[i-1][w - \text{weight}]$ |
| unbounded | any number of copies | the **same** row: $K[i][w - \text{weight}]$ |
| bounded | at most $c\_i$ copies | a loop over the count |

Coin change, the fewest coins for an amount, is the unbounded knapsack with a min.

--

## Fewer copies, a bigger table

<div class="problem-card"><b>Items</b><table><tr><th></th><th>A</th><th>B</th><th>C</th><th>D</th></tr><tr><th>value</th><td>3</td><td>4</td><td>5</td><td>6</td></tr><tr><th>weight</th><td>2</td><td>3</td><td>4</td><td>5</td></tr></table><p>W = 7</p></div>

| | unbounded | 0/1 |
| --- | --- | --- |
| a cell needs | $w$ | $i$ **and** $w$ |
| cells | $W + 1$ | $(n + 1)(W + 1)$ |
| memory for the items | $\Theta(W)$ | $\Theta(nW)$ |
| $W = 7$, A to D | 8 cells: **10** | 40 cells: **9** |

Both take $\Theta(nW)$ time. Unbounded packs A, A, B. The **limit** costs memory: a used item must be remembered.

--

## Pseudo-polynomial time

<div class="thm"><span class="tag">Cost (0/1 knapsack)</span>

$$(n + 1)(W + 1) \text{ cells} \times O(1) = \Theta(nW)$$

</div>

$W$ is a **number**. Written in binary it takes $b = \lceil \log\_2 (W + 1) \rceil$ bits, and $W$ can be as large as $2^b - 1$:

| bits of $W$ | 10 | 20 | 40 |
| --- | --: | --: | --: |
| columns, up to | 1,023 | 1,048,575 | $\approx 1.1 \times 10^{12}$ |

$\Theta(nW) = \Theta(n \cdot 2^b)$: exponential in the input's **length**: **pseudo-polynomial**.

