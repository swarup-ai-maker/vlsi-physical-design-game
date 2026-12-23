# Tapeout Quest

An immersive, cinematic VLSI Physical Design learning game — from zero to a strong foundation.

**[Play the game](https://swarup-ai-maker.github.io/vlsi-physical-design-game/)**

![Start screen](docs/images/start.jpg)

**Developer: Swarup Kar.**

**Who it is for:** students and beginners. No electronics knowledge is needed.

## The game

You join a chip company as a New Joiner. You build three chips: a toy robot chip, a phone chip and an AI supercomputer chip. Each chip takes nine missions, and each chip is harder than the one before.

- **Goal:** finish Chip school and 27 missions, then pass the Master exam.
- **Ranks:** New Joiner, Trainee, Intern, Junior Engineer, Engineer, Senior Engineer, Staff Engineer, Team Lead, Chip Architect, Chief Engineer, Master Physical Designer.
- **Every mission:** a short 3D film, a lesson with new words, a playable challenge, then two quiz questions.
- **Lives:** three. A big mistake or no time left costs one. Finishing a mission gives one back.
- **Lose:** no lives left. You can try the mission again or restart the career.
- **Win:** 16 of 20 right in the Master exam.
- **Score:** finished work, quality, time left, bonuses, and 100 points for each right quiz answer.

| Mission | What you do | What you learn |
|---|---|---|
| Chip school | Five small experiments | Switch, gate, flip-flop, delay, layers |
| 1, 10, 19 | Catch good files, avoid bad ones | Netlist, LIB, LEF, SDC, UPF, corners, modes |
| 2, 11, 20 | Move and turn big blocks | Floorplan, halo, channels, utilisation, voltage areas |
| 3, 12, 21 | Add power straps to a live heat map | IR drop, decap, electromigration, power gating |
| 4, 13, 22 | Swap gates to shorten wires | Placement, congestion, legalisation, spare cells |
| 5, 14, 23 | Balance the clock tree | Skew, buffers, clock gating, useful skew, OCV |
| 6, 15, 24 | Draw wires past blocks and sparks | Layers, vias, shorts, crosstalk, multi-patterning |
| 7, 16, 25 | Fix late and early data | Setup, hold, slack, ECO, timing closure |
| 8, 17, 26 | Find mistakes in a moving drawing | DRC, LVS, antenna, ESD, yield |
| 9, 18, 27 | Judge the final reports | Signoff, GDSII, LEC, metal fill, tapeout |

**Controls:** arrow keys, Space, Enter, mouse or touch. `P` pauses, `M` turns sound off. Each mission explains its own controls.

**To look around quickly:** press "Choose any mission". Everything is open there.

| Film | Lesson |
|---|---|
| ![A 3D film of the clock tree](docs/images/film.jpg) | ![A lesson with new words](docs/images/lesson.jpg) |
| **Placement** | **Routing** |
| ![Placement mission](docs/images/placement.jpg) | ![Routing mission](docs/images/routing.jpg) |

## Setup and running

You need a modern browser. The game has nothing to build and no server code.

### The easy way

1. On this page press **Code**, then **Download ZIP**, and unzip it.
2. Double-click `index.html`.

### With a local web server

```
git clone https://github.com/swarup-ai-maker/vlsi-physical-design-game.git
cd vlsi-physical-design-game
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser. With Node.js you can use `npm install` and `npm start` in place of Python.

### Good to know

- Progress, rank and highest score are saved in your own browser only.
- The film voice uses the voices on your computer or phone. If there is none, you still get captions.
- Without 3D support (WebGL), films show a flat picture and the missions work as normal.
- The Saira font comes from Google Fonts. Offline, the game uses another font.

## Folders

```
index.html              all screens of the game
css/style.css           the look
js/content.js           lessons, words, quiz questions and reports
js/main.js              career, ranks, score, lives, saving, exam, game loop
js/film.js              the 3D chip city and the films
js/draw.js, audio.js    2D drawing and sound
js/stages/              one file for each kind of mission (0 to 9)
js/vendor/              Three.js 0.160.1 and its MIT licence
tests/                  a robot player and 27 scenario tests
docs/images/            the pictures in this README
backup/version-1/       the first version of the game, still playable
```

All graphics are drawn by code and all sounds are made by code, so there are no separate picture or sound files to load.

## Tests

You need Node.js.

```
npm install
npx playwright install chromium
npm start
```

Then, in a second terminal:

```
npm test                 27 scenario tests
npm run test:career      a robot plays the whole career
```

The tests have been run in Chromium only.

## Limits

The game teaches the ideas and the words of the job. It does not replace practice with real design tools, and its ranks are game ranks, not certificates. The numbers in the puzzles are chosen for play and do not come from a real factory process.
