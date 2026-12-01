<!--
  TOPIC · Edit distance.
  Teaches: the problem (kitten to sitting: 3); the shape of an optimum (a shortest script deletes, inserts or replaces the last characters; the rest is shortest); a table of distances (D[i][j] in words, CAT to CUT cells); base row and column; delete or insert, and replace or match, each with what happens, the work left, the cost and a CAT / CUT example; putting it together (each edit's table direction); a match needs no min (neighbours differ by at most 1); at home: prove the one-formula form min(up + 1, left + 1, up-left + delta) equals the two cases, and find where delta + min(up, left, up-left) fails (A to AA: 0, not 1); the table and its four kinds of cell drawn; the table in C++; the edit-distance demo; the edit script read back; a worksheet (STOP to TOPS: delete S, match T O P, insert S, distance 2); several optimal scripts (ab to ba); edit distance against LCS; the metric axioms; weighted edits; uses.
  Needs:   longest common subsequence, knapsack (std::max and std::min).
  Demos:   edit-distance (registry slug); figures dp-ed-table, dp-ed-cases, dp-ed-stop, dp-ed-ab, dp-ed-weighted (tools/gen-dp-figures.mjs)
  Program: code/edit-distance/edit.cpp
  Budget:  ~47 min, 21 slides.
  Ported from Summer 2026 L15-dp-ii.md, part 2.
-->

### Edit distance

> Vladimir Levenshtein defined the distance in 1965 while studying codes that correct bits deleted or inserted in transmission.

<small>V. I. Levenshtein, “Binary Codes Capable of Correcting Deletions, Insertions, and Reversals,” Soviet Physics Doklady 10(8), 1966</small>

--

## The problem

The fewest single-character **edits** that turn string $a$ into string $b$:

- **insert** a character
- **delete** a character
- **replace** one character by another

`kitten` → `sitting`: replace k by s, replace e by i, insert g: **3**. No two edits will do.

--

## The shape of an optimum

Take a shortest script turning $a[0..i)$ into $b[0..j)$. With the **last** characters it either

- **deletes** $a[i-1]$
- **inserts** $b[j-1]$ at the end
- **replaces** $a[i-1]$ by $b[j-1]$, free if they are equal

Either way, the rest is a shortest script for shorter prefixes, or a shorter rest would make a shorter script.

--

## A table of distances

Let's build a table: cell $D[i][j]$ is the fewest edits that turn the first $i$ characters of $a$, $a[0..i)$, into the first $j$ of $b$, $b[0..j)$.

| $i$ | $j$ | prefixes | a shortest script | $D[i][j]$ |
| --: | --: | --- | --- | --: |
| 1 | 1 | `C` → `C` | nothing | 0 |
| 2 | 2 | `CA` → `CU` | replace A by U | 1 |
| 3 | 3 | `CAT` → `CUT` | replace A by U | 1 |

The answer is $D[m][n]$. The shape says how to extend it: from the cells for shorter prefixes.

--

## Base cases

- $D[i][0] = i$: turning $i$ characters into nothing takes $i$ deletes
- $D[0][j] = j$: turning nothing into $j$ characters takes $j$ inserts

The first row and column count, unlike LCS's zeros.

--

## Delete, or insert

<div class="problem-card"><b>CAT → CUT, D</b><table><tr><th></th><th>""</th><th>C</th><th>U</th><th>T</th></tr><tr><th>""</th><td>0</td><td>1</td><td>2</td><td>3</td></tr><tr><th>C</th><td>1</td><td>0</td><td>1</td><td>2</td></tr><tr><th>A</th><td>2</td><td>1</td><td>1</td><td>2</td></tr><tr><th>T</th><td>3</td><td>2</td><td>2</td><td>1</td></tr></table></div>

| | delete $a[i-1]$ | insert $b[j-1]$ |
| --- | --- | --- |
| what happens | remove $a$'s last character | append $b[j-1]$ to $a$'s prefix |
| work left | $a[0..i-1)$ into $b[0..j)$ | $a[0..i)$ into $b[0..j-1)$ |
| cost | $1 + D[i-1][j]$ | $1 + D[i][j-1]$ |
| example | `CAT` → `CU`: $1 + D[2][2] = 2$ | `CA` → `CUT`: $1 + D[2][2] = 2$ |

--

## Replace, or match for free

<div class="problem-card"><b>CAT → CUT, D</b><table><tr><th></th><th>""</th><th>C</th><th>U</th><th>T</th></tr><tr><th>""</th><td>0</td><td>1</td><td>2</td><td>3</td></tr><tr><th>C</th><td>1</td><td>0</td><td>1</td><td>2</td></tr><tr><th>A</th><td>2</td><td>1</td><td>1</td><td>2</td></tr><tr><th>T</th><td>3</td><td>2</td><td>2</td><td>1</td></tr></table></div>

| | match | replace |
| --- | --- | --- |
| when | $a[i-1] = b[j-1]$ | $a[i-1] \ne b[j-1]$ |
| what happens | nothing to do | swap in $b[j-1]$ |
| work left | $a[0..i-1)$ into $b[0..j-1)$ | the same |
| cost | $0 + D[i-1][j-1]$ | $1 + D[i-1][j-1]$ |
| example | `CAT` → `CUT`: $D[2][2] = 1$ | `CA` → `CU`: $1 + D[1][1] = 1$ |

--

## Putting it together

<div class="def"><span class="tag">Recurrence (edit distance)</span>

$$D[i][j] = \begin{cases} \text{up-left} & a[i-1] = b[j-1] \\\\ 1 + \min(\text{up}, \text{left}, \text{up-left}) & \text{otherwise} \end{cases}$$

</div>

<div class="problem-card"><b>CAT → CUT, D</b><table><tr><th></th><th>""</th><th>C</th><th>U</th><th>T</th></tr><tr><th>""</th><td>0</td><td>1</td><td>2</td><td>3</td></tr><tr><th>C</th><td>1</td><td>0</td><td>1</td><td>2</td></tr><tr><th>A</th><td>2</td><td>1</td><td>1</td><td>2</td></tr><tr><th>T</th><td>3</td><td>2</td><td>2</td><td>1</td></tr></table></div>

| where | cell | edit |
| --- | --- | --- |
| **up** | $D[i-1][j]$ | delete $a[i-1]$ |
| **left** | $D[i][j-1]$ | insert $b[j-1]$ |
| **up-left** | $D[i-1][j-1]$ | replace or match |

$$D[2][2] = 1 + \min(1, 1, 0) = 1, \qquad D[3][3] = D[2][2] = 1$$

--

## A match needs no min

On a match the code takes $D[i-1][j-1]$ with **no** min. It can never lose:

One more character changes the distance by at most 1, so neighbouring cells differ by **at most 1**:

$$\begin{aligned} D[i-1][j-1] &\le D[i-1][j] + 1 \\\\ D[i-1][j-1] &\le D[i][j-1] + 1 \end{aligned}$$

The free diagonal is at least as good as either other option.

--

## At home: one formula

$$D[i][j] = \min(\text{up} + 1,\\ \text{left} + 1,\\ \text{up-left} + \delta)$$

1. With $\delta$ (delta) $= 0$ on a match, else 1, prove it equals the two cases.
2. Find a pair where $\delta + \min(\text{up}, \text{left}, \text{up-left})$ is wrong. Why is it wrong?

<details class="answer"><summary>Answer:</summary>

1. Mismatch: $\delta = 1$, the second case. Match: neighbours differ by at most 1, so the min is up-left: the first case.
2. `A` → `AA` gives 0, not 1: on a match it makes delete and insert free.

</details>

--

## The table

<div><img src="../../topics/figures/dp/dp-ed-table.svg" style="height:360px" alt="
        -  s  i  t  t  i  n  g
    -   0  1  2  3  4  5  6  7
    k   1  1  2  3  4  5  6  7
    i   2  2  1  2  3  4  5  6
    t   3  3  2  1  2  3  4  5
    t   4  4  3  2  1  2  3  4
    e   5  5  4  3  2  2  3  4
    n   6  6  5  4  3  3  2  3
   D[6][7] = 3; the green path is one optimal script"></div>

--

## Four kinds of cell

<div><img src="../../topics/figures/dp/dp-ed-cases.svg" style="height:380px" alt="
   a match: copy the diagonal
   a replace: 1 + the diagonal
   a delete: 1 + the cell above
   an insert: 1 + the cell to the left"></div>

--

## The table, in C++

```cpp
int editDistance(const string& a, const string& b, vector<vector<int>>& D) {
    int m = a.size(), n = b.size();
    D.assign(m + 1, vector<int>(n + 1, 0));
    for (int i = 0; i <= m; i++) D[i][0] = i;         // base: delete all of a
    for (int j = 0; j <= n; j++) D[0][j] = j;         // base: insert all of b
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            if (a[i-1] == b[j-1])
                D[i][j] = D[i-1][j-1];                // match: free diagonal
            else
                D[i][j] = 1 + min({D[i-1][j],         // delete a[i-1]
                                   D[i][j-1],         // insert b[j-1]
                                   D[i-1][j-1]});     // replace a[i-1]->b[j-1]
    return D[m][n];
}
```

LCS's loops with a min of three: $\Theta(mn)$.

--

## Demo: edit distance

<div class="algo-viz" data-algo="edit-distance" data-config='{"width":900,"height":210}'>
<pre class="viz-fallback">
   kitten to sitting: a match copies the diagonal; otherwise 1 + min(up, left, diagonal)
   the bottom-right is 3; the walk back reads the script: 2 replaces and 1 insert
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Then try `MONDAY SUNDAY` (2) and your own pairs.</small>

--

## The edit script

From $D[m][n]$ to $(0, 0)$, step to a neighbour that **explains** the value; reverse:

| step | when | operation |
| --- | --- | --- |
| up-left | equal characters, same value | match (free) |
| up-left | value one more | replace |
| up | value one more | delete from $a$ |
| left | value one more | insert from $b$ |

`kitten` → `sitting`: replace k, match i t t, replace e, match n, insert g.

--

## Worksheet: edit distance

`STOP` → `TOPS`: fill the table. What is the distance, and one optimal script?

<details class="answer"><summary>Answer:</summary>

<div><img src="../../topics/figures/dp/dp-ed-stop.svg" style="height:250px" alt="
        -  T  O  P  S
    -   0  1  2  3  4
    S   1  1  2  3  3
    T   2  1  2  3  4
    O   3  2  1  2  3
    P   4  3  2  1  2
   D[4][4] = 2: delete S, match T O P, insert S"></div>

**2**: delete `S`, match `T O P`, insert `S`. Four replaces would cost 4.

</details>

--

## More than one optimal script

<div><img src="../../topics/figures/dp/dp-ed-ab.svg" style="height:160px" alt="
   ab to ba, distance 2, three optimal walks:
   replace a by b and b by a
   insert b, match a, delete b
   delete a, match b, insert a"></div>

When two neighbours both explain a cell, both walks are optimal. A grader should check a script's **cost**, not its exact steps.

--

## Edit distance and LCS

| | LCS | edit distance |
| --- | --- | --- |
| goal | **most** characters kept | **fewest** edits |
| match | diagonal + 1 | diagonal, free |
| mismatch | $\max$(up, left) | $1 + \min$(up, left, diagonal) |

With insert and delete only, the distance is exactly $m + n - 2\\,\text{LCS}$. Replace can only help: kitten to sitting is $3 \le 6 + 7 - 2 \cdot 4 = 5$.

--

## A metric

With unit costs, for all strings $x, y, z$:

- $d(x, x) = 0$, and $d(x, y) > 0$ when $x \ne y$
- $d(x, y) = d(y, x)$: every edit can be undone by one edit
- $d(x, z) \le d(x, y) + d(y, z)$: run the two scripts one after the other

So strings with edit distance form a metric space: nearest-neighbour search and clustering apply.

--

## Weighted edits

<div><img src="../../topics/figures/dp/dp-ed-weighted.svg" style="height:300px" alt="
   kitten to sitting with a replace costing 2:
   the table's values change; the cheapest script now deletes and inserts"></div>

Each operation's cost in place of the 1s: the same table. Needleman and Wunsch's protein alignment is this, with a cost per pair of letters.

--

## Where it is used

- spelling correction and "did you mean": the nearest dictionary words
- record linkage: matching names typed differently
- DNA and protein alignment, with weighted edits
- version control and merge tools, alongside LCS

