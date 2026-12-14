# SNARK Release 00 (Snark_relis_00)

A new, isolated line of work. It does not touch the SNARK Editor (`Snark-Editor/`), the hosted demo, or the Plesk site.

**Idea:** the whole browser screen is one 3D scene. Panels, buttons and tools will become objects in that scene. The terminal is the only HTML interface. The interface will be built by hand, loosely after LightWave Modeler 5.5/5.6. Buttons, typed text and voice go through one action system.

## Snark_relis_00.html: the starting point

An empty full-screen three.js scene and the terminal at the bottom edge.

**The ESP32-like board**
- **Screen:** shows the microphone state (`MIC OK`, `MIC ?`, `MIC OFF`, `NO MIC`), `REC` while recording, a spinning ring while the LLM thinks, and a speaker while it answers aloud.
- **Top button (SMD):** the terminal goes from two lines, to 1/3 of the screen, to the full screen, and back to two lines.
- **Middle (USB-C):** switches day and night for the terminal and the scene.
- **Bottom button (SMD):** if the terminal is enlarged, the first press makes it two lines again. The next press hides it: auto mode, where a click on the scene hides it and the mouse at the bottom edge brings it back.

**The terminal**
- Lines grow upward and the input stays on the bottom line. With two lines there is no scroll bar.
- Results are colour-coded: OK in green, errors in red, conversation in blue.
- **A line that ends with `;` is a command:** `HELP; CLEAR; SIZE; DAY; NIGHT; HIDE; KEY <key>; KEY OFF; MODEL <name>;`
- **Anything else is free conversation with Gemini.** While it waits, running dots show.

**Voice**
- When the terminal line is not focused (after a click on the scene or on the board screen), hold Space and speak. Release it to send.
- The recording goes to Gemini, which answers in text and aloud (Gemini TTS, voice "Kore").

**Microphone**
- On load, the page checks whether the system has a microphone and asks for permission right away. The voice request needs the first click or key press, because browsers block speech before that.

**The Gemini key**
- The key is never in the file. `KEY <key>;` keeps it only in the browser's `localStorage` (the same name as the SNARK Editor: `snark00.geminiKey`).
