# SNARK Editor — terminal commands

One executor runs every command, whether it is typed alone or comes as one line of a macro.
Command names are full words, and letter case does not matter: `clear scene`, `Clear Scene` and `CLEAR SCENE` are the same command.
A name may have two words. The second word says what the command acts on.
A line that starts with `#` or `//` is a comment.

Each command gives one line in the log: the command, a gap, and its answer — `OK` for an action (green), the text for
HELP / STATUS / ECHO, a short red note for a mistake (since 06).

**Hot keys** (since 06) put a command into the terminal; `Enter` runs it. Typing anything after that makes `Enter` a newline again.
A hot key never overwrites text the user is typing. On the scene, `Esc` first does its old jobs (closes a menu, stops the animation,
cancels placing); only then it deselects and puts the command.

| Key | Command |
|---|---|
| `Esc` | `CLEAR SCENE` |
| `F8` | `INTERFACE DAY` |
| `F9` | `INTERFACE NIGHT` |

Running a command never changes the size of the terminal (since 05). The last answer is shown faintly in the empty input;
the full log with every command and answer is seen by opening the terminal with `⤢`.

While a command is being typed, a list of the names that begin with what has been typed appears above the input. The first name is shown faintly after the caret:
`↑` `↓` choose a name, `Enter` or `Tab` take it, and `Esc` closes the list until the next keystroke.
When no list is open, `Enter` adds a new line.
`Numpad Enter`, `Ctrl+Enter` and `➜` run the text exactly as typed; an open list is ignored.

Scene commands are registered in `window.SNARK.commands` inside the editor.
The terminal, buttons and macros all call the same function, and later an automatic caller will too. The function does not know who called it.

---

## CLEAR SCENE  (since 04)

**Purpose.** Removes every body from the Bench, so that work can start on an empty scene.

**Input.** None. Arguments are ignored.

**What it changes.**
- It removes the Snark primitives (`S.objects`).
- It removes the stored bodies, together with their edges and seams (`S.foreign`).
- It clears the selection.
- It adds **one step** to the history, so `UNDO` restores the scene and `REDO` clears it again.

**What it keeps.**
- Precision, the document title, the preamble and the other document settings.
  This is what makes it different from File → New, which resets them as well.
- The scan in the Scan room. A loaded scan is not part of the history, so removing it could not be undone.
  Removing a scan will be a separate command (`CLEAR SCAN`) if we need one.

**Result** (returned by `window.SNARK.commands['CLEAR SCENE']()`): `{ changed, primitives, stored }`.
The terminal prints `CLEAR SCENE   OK` (since 06), or `OK · already empty` when there was nothing to remove (then no history step is added).

**Errors.** `ERROR not available yet` if the editor module has not loaded.

**Examples.**
```text
CLEAR SCENE
clear scene
UNDO          # the scene comes back
```

## CLEAR LOG  (since 04)

Empties the terminal output. Before 04 this was bare `CLEAR`.
The faint answer in the input goes back to `HELP`.

## CLEAR  (since 04)

Bare `CLEAR` does nothing. It answers `which? CLEAR LOG · CLEAR SCENE`.

## INTERFACE DAY / INTERFACE NIGHT  (since 06)

Light or dark interface: the same switch as the ☾ / ☀ button, remembered for the next visit. Answer `OK`. Bare `INTERFACE` asks which.

## Other commands

| Command | What it does |
|---|---|
| `HELP` | Lists the commands. |
| `ECHO text` | Prints `text`. |
| `STATUS` | Shows the terminal version and the room (Bench or Scan). |
| `OPEN [SCAN\|SNARK]` | Opens the editor's own file chooser. Bare `OPEN` uses the current room. |
| `IMPORT` | Opens the import chooser. |
| `UNDO`, `REDO` | Act on the editor history. |
