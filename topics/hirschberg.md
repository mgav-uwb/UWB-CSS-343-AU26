<!--
  TOPIC · Hirschberg's algorithm (appendix).
  Teaches: the solution of LCS or edit distance in linear space: split A at its middle row, score each column of that row with a forward and a backward rolling-row pass, split B where an optimal path crosses, recurse on both halves; Theta(mn) time, about twice one fill. PA3's extra credit (diffLinesLinearSpace).
  Needs:   traceback and space-saving (rolling rows, value against solution), divide and conquer.
  Demos:   none
  Program: none (PA3's solution, assignments/PA3/grading/solution/diff.cpp)
  Budget:  ~3 min, 2 slides. Mounted in Lecture 18 as an appendix, after the close; tested on no quiz, homework or exam, only PA3's extra credit.
  Moved out of traceback-space-saving.md on 2026-12-02.
-->

### Hirschberg's algorithm

> Daniel Hirschberg published a way to recover a longest common subsequence in linear space in 1975.

<small>D. S. Hirschberg, “A Linear Space Algorithm for Computing Maximal Common Subsequences,” Communications of the ACM 18(6), 1975</small>

--

## Hirschberg: both

LCS or edit distance, with the solution, in $\Theta(\min(m, n))$ space:

1. split $A$ at its middle row
2. a **forward** and a **backward** rolling-row pass score each column of that row
3. the best column is where an optimal path crosses it: split $B$ there
4. recurse on both halves

$\Theta(mn)$ time, about twice one fill.

