<!--
  TOPIC · Coin change.
  Teaches: the fewest coins for an amount; greedy fails on coins 1, 3, 4 (3 coins against 2 at 6); the shape of an optimum (the coins before the last are a fewest payment of a - c; 3 + 3 for 6); a table of fewest coins (dp[a] in words, undefined when unpayable, the recurrence); the table drawn; unreachable amounts (coins 3, 5); the C++; a practice (coins 1, 4, 5 at 8: 2 against greedy's 4).
  Needs:   the dynamic-programming method, the knapsack (the unbounded variant).
  Demos:   coin-change (the registry's), right after the recurrence; figures dp-coin-134, dp-coin-35 (tools/gen-dp-figures.mjs)
  Program: code/coin-change/coin.cpp
  Budget:  ~16 min, 9 slides.
  Ported from Summer 2026 L15-dp-ii.md, part 3.
-->

### Coin change

> Dexter Kozen and Shmuel Zaks showed in 1994 how to decide, for any set of coins, whether paying with the largest coin that fits always uses the fewest coins.

<small>D. Kozen and S. Zaks, “Optimal Bounds for the Change-Making Problem,” Theoretical Computer Science 123(2), 1994</small>

--

## The problem

Coins of given values, as many of each as needed. Pay amount $a$ with the **fewest** coins.

Coins $\lbrace 1, 3, 4 \rbrace$, amount 6:

- greedy, the largest coin that fits: $4 + 1 + 1$: **3** coins
- best: $3 + 3$: **2** coins

--

## The shape of an optimum

<div class="problem-card"><b>Coins</b><p>{1, 3, 4}</p><p>amount 6</p></div>

Take a payment of amount $a$ with the fewest coins. Look at its **last** coin, $c$:

- the other coins pay $a - c$, with the fewest coins for $a - c$, or a shorter payment of $a - c$ would make a shorter payment of $a$

Coins $\lbrace 1, 3, 4 \rbrace$, amount 6: the best, $3 + 3$, ends with a 3, and the rest, one 3, is a best payment of 3.

--

## A table of fewest coins

<div class="problem-card"><b>Coins</b><p>{1, 3, 4}</p><p>amount 6</p></div>

Let's build a table: cell $dp[a]$ is the fewest coins that pay $a$, **undefined** when no coins sum to $a$. The shape says how to extend it: try every coin as the last one.

<div class="def"><span class="tag">Recurrence (fewest coins)</span>

$$dp[a] = 1 + \min\_{c \le a,\\ dp[a - c] \text{ defined}} dp[a - c], \qquad dp[0] = 0$$

Undefined when no coin qualifies.

</div>

- $dp[0] = 0$: nothing to pay
- each cell reads cells to its **left**: fill $a = 1, 2, \ldots$

--

## Demo: coin change

<div class="algo-viz" data-algo="coin-change" data-config='{"width":900,"height":160,"chrome":{"costsInline":true}}'>
<pre class="viz-fallback">
   coins 1 3 4, amount 6
   a:     0  1  2  3  4  5  6
   dp:    0  1  2  1  1  2  2
   coin:  -  1  1  3  4  1  3
   read back from 6: coin 3, then coin[3] = 3: 6 = 3 + 3, 2 coins
   greedy, largest coin first: 4 + 1 + 1, 3 coins
[ interactive demo: open this deck on the course site ]
</pre>
</div>

<small>Purple: the amount being filled. Orange: the rest a coin leaves, which is read. Red: a rest that cannot be paid (∞), so that coin is skipped.</small>

--

## The table

<div><img src="../../topics/figures/dp/dp-coin-134.svg" style="height:170px" alt="
   coins 1, 3, 4: dp[0..6] = 0 1 2 1 1 2 2
   candidates for dp[6]: coin 1 from dp[5] = 2 gives 3; coin 3 from dp[3] = 1 gives 2; coin 4 from dp[2] = 2 gives 3"></div>

$dp[6] = 2$: the coin 3 after $dp[3] = 1$.

--

## Unreachable amounts

<div><img src="../../topics/figures/dp/dp-coin-35.svg" style="height:170px" alt="
   coins 3, 5: dp[0..8] = 0, ∞, ∞, 1, ∞, 1, 2, ∞, 2
   1, 2, 4 and 7 cannot be paid"></div>

With $\lbrace 3, 5 \rbrace$, amounts 1, 2, 4 and 7 cannot be paid: **undefined**, drawn ∞ here, stored as `NONE` ($-1$) in the code. A candidate counts only if $a - c$ **can** be paid.

--

## Coin change, in C++

```cpp
const int NONE = -1;                                 // no coins pay this amount
int coinChange(const vector<int>& coins, int amount) {   // unlimited coins
    vector<int> dp(amount + 1, NONE);                // cells 0..amount, all NONE
    dp[0] = 0;                                       // base: no coins needed
    for (int a = 1; a <= amount; a++)                // amounts, smallest first
        for (int c : coins)                          // each coin c, tried last
            if (c <= a && dp[a - c] != NONE &&       // fits; the rest is payable
                (dp[a] == NONE || dp[a - c] + 1 < dp[a]))   // and beats dp[a]
                dp[a] = dp[a - c] + 1;               // this coin used last
    return dp[amount];                               // NONE: not payable
}
```

$\Theta(\text{amount} \times \text{coins})$ time, $\Theta(\text{amount})$ space.

--

## Worksheet: coin change

Coins $\lbrace 1, 4, 5 \rbrace$. Fill $dp[0..8]$. What does greedy pay for 8, and what is best?

<details class="answer"><summary>Answer:</summary>

$dp[0..8] = 0, 1, 2, 3, 1, 1, 2, 3, 2$. Greedy pays $5 + 1 + 1 + 1$: **4** coins; best is $4 + 4$: **2**.

</details>

