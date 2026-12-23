<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# About this project

Vera's Spelling Bee is a spelling game for one person: Vera. It is a static Next.js site. It has no server and no API calls.

## Who Vera is

Vera is a stroke survivor. She was born in the 1960s. She did not grow up with technology, so her knowledge of it is limited. She is the main user of every system in this project.

Vera has these limits:

- She cannot use her right hand. She uses one hand only.
- She cannot read written text, except simple single words. She can connect one word to one object or one action.
- She cannot understand a sentence.
- She cannot speak, except a few simple, practiced words and sounds.
- She cannot say some letters of the alphabet. She can say most of them.

Vera depends on visual cues. She uses them to remember a flow in a user interface. She also uses them to understand a situation and to connect a word to an object or action.

Vera can do these things:

- She can copy text with the QWERTY keyboard on her phone, if the text is on the screen. If the screen shows "Banana", she can type "Banana".
- She can follow a complex flow after someone teaches her. For example, she learned to touch and hold text to start text-to-speech on her Apple phone.
- She knows some apps after instruction: messages, phone, contacts, Facebook, and WhatsApp.

## Rules for every change

Vera cannot understand text. Therefore, think about her limits before you add or change any feature. For example, do not add an alert pop-up, because she cannot read it. Use buttons with images or emojis that show the action.

You must obey these rules:

- Do not add sentences, instructions, labels, or error messages to the UI.
- Do not use `alert`, `confirm`, `prompt`, or a text dialog.
- Show each action with an emoji, an icon, a picture, or a color.
- Keep each flow short, and keep it the same every time. Vera learns a flow by memory.
- Make each touch target large.
- Make sure that one hand can reach every control on a phone.
- Do not require speech, and do not require a gesture that needs two hands.
- Do not require a complex gesture, such as a pinch or a drag, unless Vera can learn it.
- If a word appears, it must be a single simple word that has a picture next to it.
- Show what happened with a clear visual result, for example a trophy or a sad face.
- Do not remove or rename a control that Vera already knows, unless there is a strong reason.
- Do not assume that Vera knows a common web pattern. Menus, swipes, and hidden controls can confuse her.
- If a new feature needs text to work, change the design. Do not add the text.

Before you finish, ask this question: "Can Vera use this feature with one hand, without reading?" If the answer is no, change the feature.

## How the game works

The player sees one picture, which shows a word. Most letters of the word are on screen. The player taps the missing letters on a QWERTY keyboard.

- A correct letter fills its tile. The arrow moves to the next blank.
- A wrong letter turns its key gray for the rest of the word. It costs one life.
- If lives reach zero, the game shows a sad face and a restart button.
- If the player finishes all words, the game shows a trophy.
- The player can tap a tile that shows a letter to hear that letter. A blue glow pulses behind the tile while it speaks. Tapping a blank tile does the same as the speaker button.

The game has four difficulty levels. The table shows the values.

| Difficulty | Word pool | Blanks per word | Lives |
| --- | --- | --- | --- |
| Easy | 28 | 1 | 5 for each word |
| Medium | 10 | `ceil(0.25 × length)` | 4 for each word |
| Hard | 9 | `ceil(0.5 × length)` | 3 for the round |
| Expert | 29 | all letters except the first | 1 for the round |

The word list has one word for each letter of the alphabet. Each round plays a random sample of 15 words from the difficulty's pool (`ROUND_SIZE` in `lib/words.ts`), in random order. A pool smaller than 15 plays in full. The game picks the hidden letters at random each time. Expert always shows the first letter.

## Scoring

Each word scores the lives the player still holds plus the hints still unused when the word is finished. Finishing on the last life with every hint spent earns 1 point. The best possible score is `words in the round × (lives + 3 hints)`. The trophy screen shows a table (hints used, wrong letters, words completed) and three stars, and the score as a small percentage of that best under them. Perfect is 3 stars, 70% or more is 2 stars, and anything lower is 1 star, because a finished round always earns at least 1. The stars pop in one after another and each earned star plays a sound; an unearned star appears grey and quiet. Under reduced motion all three show at once with no sound. It uses icons and numbers only, with no sentences. In portrait it sits below the trophy; in landscape it sits to the right.

Add `?seed=<number>` to the URL to fix the word order. The tests use it.

## Game history

Every game is saved in `localStorage` under the key `vsb-games-v1`, as a list of `GameRecord` (see `lib/history.ts`), oldest first. A record holds the difficulty, the start and end times, the outcome, the score, the best possible score, the hints, the wrong letters, and the words done. The outcome is `won`, `lost`, or `unfinished`. `Game.tsx` saves the game from the first tap and updates the same record as the game moves on. So a game that Vera leaves part way stays as `unfinished`. A game with no taps is not saved. The data stays on her device. If the saved text is damaged, it moves to `vsb-games-v1-damaged` and a new history starts. No screen shows the full history or a graph yet.

Each difficulty has its own high score: the won game with the highest share of its best possible score (`bestGame`). If Vera wins a game and beats that high score (`isNewBest`), confetti bursts from the stars as the last star lands (`components/Confetti.tsx`). A first win has no high score to beat, and an equal score does not beat it, so they get no confetti. The confetti never takes a touch. Under reduced motion there is no confetti.

The start screen shows each high score on the right side of its difficulty button (`best-<difficulty>`): the three stars and the percentage, the same as on the trophy screen. A difficulty with no win shows three grey stars and 0%, so the bees never move.

## Honey jar

Every word Vera finishes is saved in `localStorage` under the key `vsb-hive-v1`, as `{ counts, seen, perfect }`. `counts` is how many times each word was finished. `seen` is the words already shown in the Hive. `perfect` is the words she has spelled at least once with no wrong letter (hints do not count as mistakes). `lib/hive.ts` holds `recordWord(word, perfect)`, `loadHive`, `markSeen` and the `useHive` hook. It never throws; with no storage it acts as an empty hive. `Game.tsx` calls `recordWord` once as each word is completed.

The start screen has a honey-jar button (`btn-hive`) fixed in the bottom-right corner, floating over the page. Its honey level is collected words divided by all game words (a small sliver once any is collected). When there are words she has not seen yet, the jar wiggles and shows a green "+" badge (`hive-new-badge`).

The jar opens the Hive: a honeycomb of every word in the game, fitted to the screen with no scrolling (8 columns in landscape, 5 in portrait). An empty cell is a flat light honey well and does nothing when touched. A collected cell is white with its picture. A perfected cell (spelled once with no wrong letter) is gold. There are no stars in the Hive. New pictures pop in one after another with a sparkle, then count as seen. Under reduced motion they show at once and silently. The home button (`btn-hive-home`) goes back to the start screen. Each cell has `data-testid="hive-cell-<word>"` and `data-state="empty|collected|perfected"`.

Collected and perfected cells are buttons (the empty ones stay flat). Touching one plays a click and presses the tile down a little, then the tile grows into a large pointy-top hexagon (the modal, `hive-modal`, with `data-word` and `data-state`) that takes about 88% of the shorter side of the screen. It grows from the tile's exact place (about 350 ms), and the tile is empty while the hexagon is out. A dim warm backdrop (`hive-backdrop`) covers the page, including the home button. The hexagon has the same fill and edge as the tile (white or gold), the picture (`hive-modal-picture`) and the word in large lowercase letters (`hive-modal-word`). When the grow has finished, the word is spoken once. Touching the picture or the word speaks it again. While it speaks, a soft blue halo pulses behind them. Speech uses `useSpeakWord` in `lib/speech.ts` (the same voice as the letters, a faster rate). The close button (`hive-modal-close`) is a big round pressable X at the top-left of the hexagon, so the left hand reaches it. Touching the backdrop closes it too. Touching the hexagon itself does nothing. Closing stops the speech and the hexagon shrinks back into its tile. Under reduced motion the modal shows at once and speaks at once, and closing is instant. Only one modal is open at a time.

## Project layout

- `app/`: Next.js entry files (`page.tsx`, `layout.tsx`, `globals.css`).
- `components/`: UI parts. `Game.tsx` holds the game logic. `Keyboard.tsx`, `WordDisplay.tsx`, and the overlay files draw the screen. `icons.tsx` holds the icons. `Landing.tsx` is the start screen with the jar button. `HoneyJar.tsx` draws the jar. `Hive.tsx` is the honeycomb of collected words and the big tile modal.
- `lib/words.ts`: the word list and the difficulty settings.
- `lib/hive.ts`: the saved collection (honey jar) and its hook.
- `lib/history.ts`: the saved result of every game, and the high score for each difficulty.
- `lib/types.ts`: shared types.
- `data/pictograms.json`: maps each word to an ARASAAC picture id.
- `public/pictograms/`: the picture for each word.
- `scripts/fetch-pictograms.mjs`: records how the pictures were chosen. It is not part of the build.
- `e2e/`: Playwright tests. `helpers.ts` holds the shared helpers: start a round, read the word, solve a word, play a round, count lives, log sounds, stub speech, and check that nothing scrolls. Every spec imports from it. `game.spec.ts` is the core suite. `ipad.spec.ts` plays a whole Easy round on the iPad.
- `.claude/skills/add-word/SKILL.md`: the procedure to add or change a word. Read it before you change a word or a picture.

## Commands

- `npm run dev`: start the dev server at `http://localhost:3000`.
- `npm run build`: make the static site in `out/`.
- `npm run lint`: run ESLint.
- `npm run test:e2e`: build, serve `out/`, and run the Playwright tests on both projects.
- `npx playwright test --project=ipad-landscape`: run only the iPad tests.
- `npx playwright test --project=phone`: run only the phone tests.
- Do not deploy by hand. The Cloudflare GitHub app deploys the site each time a push reaches `main`.

## Test projects

Vera plays on an iPad in landscape. So `ipad-landscape` is the primary project (1024×768, touch). It is the first project. `phone` (Pixel 7) is the secondary project. Both run on Chromium, and both run every test. A test that only makes sense on one device calls `onlyOn(testInfo, IPAD)` or `onlyOn(testInfo, PHONE)` from `e2e/helpers.ts`. Do not set a viewport in a describe block. Let the project set it.

## Visual style

The theme is a beehive. The page has a faint honeycomb background on cream (`--color-hive`). The palette tokens are in `app/globals.css`: honey (`--color-honey`, `--color-honey-deep`, `--color-honey-light`), ink, go (green), stop (red), and warm edge colours for the bottom edges.

Anything Vera can press looks pressable. It has a solid fill and a darker bottom edge. The `.pressable` class in `globals.css` gives this. The button squashes down when she presses it. Anything that is not pressable, or is disabled, is flat: no bottom edge and no shadow. A greyed key must look flat.

Tiles show the state of each letter by colour:

- White: a letter the game gave.
- Green: a letter Vera typed.
- Honey well: a letter that is still needed. It is a light honey slot that breathes slowly.
- Blue: the letter is being spoken.

The picture sits on a white card with a thick honey frame, round corners, and a soft warm shadow. The white stays because the pictures have mixed backgrounds.

The font is Nunito. It is self-hosted in `app/fonts/` and loaded with `next/font/local`, so it looks the same on every device and the build needs no network.

Animations are short and never flash. They are off under `prefers-reduced-motion`. Add new animations to that block in `globals.css`.

The controls Vera uses most sit on the left, because she uses her left hand. The hint and speaker buttons are left of the picture.

Sounds come from the Web Audio API in `lib/sounds.ts`. There are no audio files.

## Pictures

The picture is the full meaning of the word for Vera. Each picture must show one clear object that Vera can name at a glance. It must not contain text. The pictures come from ARASAAC. The license is Creative Commons BY-NC-SA. Keep the credit to ARASAAC in `README.md`.
