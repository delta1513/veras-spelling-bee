---
name: draw-icon
description: Draw or redraw an icon in Vera's Spelling Bee in the hand-drawn "wobbly-line scrapbook" style of the logo. Use whenever asked to add an icon, replace an old flat icon (in components/icons.tsx or a pictogram used as a button picture), or make the UI's pictures more artistically coherent. Every icon must be drawn by a sub-agent so it is unique.
---

# Draw an icon in the scrapbook style

## Why this matters

Vera cannot read sentences. The picture on a button is how she knows what it
does. Each icon must show ONE clear object she can name at a glance, and no two
icons on one screen may look alike. The game is moving from the old flat icons
(thin, geometric shapes in `components/icons.tsx`) to the style of the logo, so
the screens look like one hand drew them.

Do not change what an icon means. A control Vera knows keeps its object (a bee
stays a bee, the jar stays a jar); only the drawing changes.

## The style ("wobbly-line scrapbook")

The look comes from `public/logo.svg`. Read it before you draw.

- Shapes look drawn by hand with a marker: outlines wobble, are a little uneven,
  and never use perfect circles or straight lines.
- Thick dark charcoal outline: `#3f3f47` to `#4a4a52`, stroke about 4–5 in a 100 viewBox.
- Flat, bright, warm fill colours from the hive palette (honey `#ffc83d`,
  deep honey `#f2a20c`, cream, white), plus one accent where it helps.
  Optional loose hatch strokes or one highlight scribble.
- An `feTurbulence` + `feDisplacementMap` "scrawl" filter (displacement scale about 2–4)
  for the wobble. Keep it small, or the object becomes hard to recognise.
- No text and no letters. No background rectangle: the icon is the object only,
  with a transparent background. The button draws the coloured fill and its edge
  (`.pressable` in `app/globals.css`).
- `viewBox="0 0 100 100"`, object fills about 80% of it. Under about 8 KB.
- Give every `id` a prefix unique to that icon (for example `bee-`), because many
  icons share a page. In a React component use `useId()` for ids, since one icon
  may appear several times.
- It must still read clearly at 48 px, the smallest size the game uses.

## Where the icon goes

- A static picture: `public/icons/<name>.svg`, shown with `<img>`.
- An icon that changes with state (for example the honey jar's fill level): a
  component in `components/icons.tsx` that keeps the same props and export name,
  so callers do not change.

## Always use a sub-agent for each icon

Draw each icon with its own sub-agent (the Agent tool, `model: "sonnet"`).
Do not draw it yourself, and do not copy or tweak an existing icon.

- It makes each icon unique: a fresh drawing each time, never a copy.
- It keeps the drawing loop (draw, render, look, fix) out of the main agent's context.
- For several icons, start one sub-agent per icon in parallel. Give each a
  different file, so they never edit the same file.

Give each sub-agent:

1. The output path (or the component name and props to keep).
2. The object to draw, and what the control does.
3. The style rules above (or tell it to read this file and `public/logo.svg`).
4. The colour it will sit on, so the drawing contrasts with it.
5. The other icons on the same screen, so its drawing looks different from them.
6. An order to render the icon with Playwright (`require('playwright')`,
   `chromium.launch()`) at the real size and at 4×, look at the PNG, and fix it
   until it reads clearly.

## Finish

1. Wire the icon in and look at the sub-agent's render yourself.
2. Run `npm run lint` and `npm run build`, and the Playwright tests.
3. Screenshot the changed screen on iPad (1024×768) and phone, and send it to the user.

## Check

"Can Vera tell what this button does, with one hand, without reading?" If the
picture is not clear at a glance, or looks like another icon on the screen,
have it redrawn.

## Buttons in the same style

A button that holds a scrapbook icon should match it. Use the `.scrap-btn`
class in `app/globals.css`: a thick charcoal outline with uneven corners, an
outlined coloured edge underneath, paper grain, a highlight scribble and a
slight tilt. Set `--scrap-edge` (edge colour) and `--scrap-tilt` (under 1deg
for wide buttons) in `style`, and give the element `relative` or `fixed`.
The start-screen difficulty buttons and the honey-jar button use it.
