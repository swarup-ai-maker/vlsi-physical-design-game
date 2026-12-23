# Tapeout Quest

A browser game that teaches VLSI physical design. You take one chip from netlist to tapeout in nine stages.

**Who it is for:** engineering students and beginners who know basic digital logic and want to understand the physical design flow.

## How to play

- **Goal:** clear all nine stages and send the chip to the factory.
- **Lives:** you start with three respins. Mistakes and missed deadlines cost one. Clearing a stage gives one back, up to three.
- **Win:** pass the final signoff review. **Lose:** run out of respins.
- **Score:** stage completion, quality, time left, bonuses, and 100 points for each correct quiz answer.
- **Levels:** Intern, Engineer and Lead change the time, the speed and the targets.

| Stage | What you do | What you learn |
|---|---|---|
| 1. Design import | Catch good files, dodge corrupt ones | Netlist, LIB, LEF, SDC, UPF |
| 2. Floorplanning | Drag and rotate macros | Halo, channels, pin direction, utilisation |
| 3. Power planning | Add straps to cool a live heat map | IR drop, straps, electromigration |
| 4. Placement | Swap cells to shorten wires | HPWL, legalisation, timing-driven placement |
| 5. Clock tree synthesis | Slide split points, add buffers | Skew, insertion delay, buffering |
| 6. Routing | Steer wires past macros and sparks | Layers, vias, shorts, crosstalk |
| 7. Static timing analysis | Resize gates, add buffers | Setup, hold, slack, ECO |
| 8. DRC and LVS | Flag errors in a moving layout | Spacing, width, enclosure, open, short |
| 9. Signoff and tapeout | Judge twelve reports | Signoff checks, GDSII |

**Controls:** arrow keys, Space or Enter, mouse, or touch. `P` pauses and `M` mutes. Each stage explains its own controls.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

## Publish it on GitHub Pages

1. Create a public repository and upload everything in this folder, keeping `index.html` at the top level.
2. Open **Settings**, then **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then branch **main** and folder **/ (root)**, and press **Save**.
4. After a minute or two the public address appears on the same page.

## Files

- `index.html`: the screens
- `css/style.css`: the look
- `js/content.js`: lessons, quiz questions and signoff cards
- `js/main.js`: score, respins, timer, saving, input, game loop
- `js/audio.js`, `js/draw.js`: sound and shared drawing
- `js/stages/`: one file for each stage
- `tests/`: a robot player and 20 scenario tests (these need Node.js and Playwright)

Built with HTML, CSS and JavaScript.
