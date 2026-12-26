---
title: Landing page freezes for seconds and flickers while scrolling the 3D scenes
status: solved
area: landing-page, 3d
roadmap: F-15
reported: 2026-12-25 by @adi-21
solved: 2026-12-25 by @adi-21
---

## Symptom
Scrolling stopped for up to 2.6 s at several places. The tower's railway deck flickered. In the opening the house, driveway and car seemed to shift left and right.

## Root cause
- **Freezes:** three.js builds each material again when the number of visible lights changes. Lamps were switched on and off mid-scroll, which built about 90 shader programs there. The tower scene was also built as it was reached.
- **Flicker:** the tower's camera had `near` 0.2 with a 2,600 m view, too little depth precision for the 2 cm between the railway bed and its deck. The sky dome at 900 m also cut through the ground and buildings behind it.
- **Left and right:** the camera turned 16 degrees while the house slid across, so near things reversed. The scene also eased values that `film.tsx` had already eased, so the camera trailed the frame.

## Solution
- `components/house/scene.ts`: `build()` compiles both light states ahead with `compileAsync`, and `rehearse()` draws each `WARM` moment once after load.
- `components/tower.tsx`: on larger screens the tower is prepared after the house, on `metasiti:ready`.
- `components/tower/scene.ts`: `near` is 20 from outside, and the sky is at 2,400 m.
- `components/film.tsx`: one easing for the whole shot, a 5 degree turn, and the car stops last.

## Tried (and failed)
- `alphaToCoverage` on the tower's trees, to calm distant leaves: it made them flicker more.

## Came back 2026-12-26
A 0.1 to 0.2 s pause just before "Ask MetaSiti". The first `AudioContext` on a page takes about 0.1 s to create, and `components/ask/sound.ts` created it mid-scroll. It now waits until the page has been still for 250 ms.

## Prevent it next time
Adding a light, or a new half-faded state, to the house needs a matching entry in `WARM`. Count `linkProgram` calls during a scroll: there should be none.
