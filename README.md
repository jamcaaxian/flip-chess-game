# flip

A two-player board game about turning pieces over. Open `index.html` in a browser to play on one screen. Tap a piece, then tap a highlighted cell. Reload to start again.

## Setup

The board is a hexagon of 37 cells. Each player has 7 two-sided pieces, placed like this:

```
            ◎
        ○       ○
    ◎       ·       ◎
○       ·       ·       ○
    ·       ·       ·
·       ·       ·       ·
    ·       ·       ·
·       ·       ·       ·
    ·       ·       ·
◉       ·       ·       ◉
    ●       ·       ●
        ◉       ◉
            ●
```

|       | front | back |
| ----- | ----- | ---- |
| Black | ●     | ◉    |
| White | ○     | ◎    |

## Moves

Black goes first. Players take turns moving one of their own pieces in a straight line, in any of the six directions, to an empty cell.

- **Front pieces jump.** They move exactly two cells. If there is a piece on the cell in between, yours or not, it is turned over. A front piece may jump over the center cell but not onto it.
- **Back pieces slide.** They move as far as they can, stopping only at the edge of the board or in front of another piece.
- **Back pieces can land.** A back piece whose slide ends exactly on the center cell leaves the board for good. Only 6 pieces can land per game, counting both players. After that, a slide may pass over the center but not end on it.

## Winning

After every move, look at the pieces still on the board. A player wins when all of their own pieces show the front, or all of the opponent's pieces show the back.

## Not decided yet

The rules do not say what happens when a player has no legal move, or when the same position keeps repeating.
