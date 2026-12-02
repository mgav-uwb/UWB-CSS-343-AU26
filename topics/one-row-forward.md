<!--
  TOPIC · The forward sweep: the unbounded knapsack in one row (appendix).
  Teaches: one item (value 7, weight 3, W = 9) caught at w = 6 in a backward and a forward sweep: backward reads the previous row (the item once), forward reads a cell the pass already rewrote (the item twice, three copies by w = 9), and cells below the weight are never touched (the skip).
  Needs:   traceback and space-saving (one row for the knapsack); the knapsack's unbounded variant.
  Demos:   figure dp-knap-row (tools/gen-dp-figures.mjs)
  Program: none (the figure's sweeps are asserted in the generator)
  Budget:  ~3 min, 2 slides. Mounted in Lecture 18 as an appendix, after the close; not tested (Quiz 8's question 5 was replaced on 2026-12-02).
  Moved out of traceback-space-saving.md on 2026-12-02.
-->

### The forward sweep

> Paul Gilmore and Ralph Gomory studied the knapsack with any number of copies of each item in 1966, a step in their work on cutting stock.

<small>P. C. Gilmore and R. E. Gomory, “The Theory and Computation of Knapsack Functions,” Operations Research 14(6), 1966</small>

--

## Forward is unbounded

One item, value 7, weight 3; $W = 9$, caught at $w = 6$:

<div><img src="../../topics/figures/dp/dp-knap-row.svg" style="height:360px" alt="
   backward, 9 8 7 done, now 6: K = 0 0 0 0 0 0 ? 7 7 7; reads K[3] = 0 (row i - 1): 7, the item once; K[9] ends at 7
   forward, 3 4 5 done, now 6: K = 0 0 0 7 7 7 ? 0 0 0; reads K[3] = 7 (row i): 14, taken twice; K[9] ends at 21, three copies
   cells 0 to 2: below the weight, never touched (the skip)"></div>

Forward reuses the item: the **unbounded** knapsack.

