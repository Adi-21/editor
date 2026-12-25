# MetaSiti theme context

Follow this for every MetaSiti design, page, component and piece of text.

Tokens in code: `packages/ui/src/tokens.css`. Logo files: `apps/landing-page/public/brand/`.

## Product
MetaSiti is for live site and building previews. A person draws a floor plan to scale in the browser, switches to 3D, and walks through the home with their client before it is built.
- Tagline: Draw the plan. Walk the home.
- Three views: Plan, 3D, Walk
- Main action: "Join the waitlist" (website), "Start a plan" (product)
- Users: architects, interior designers, builders, home buyers
- Places: India and the UAE. Languages: English, Hindi, Arabic (right to left)
- Units: metres. Lengths 4.60 m, areas 18.4 m²
- Do not invent customers, prices, reviews, numbers or features. Do not claim live camera feeds.

## Look
Calm, plain plastered rooms. Walnut and oak are accents, with small signals from a building site.
- Mostly plaster and light ply; brown only for actions and details
- Walls in pictures: plain off-white plaster
- Wood in pictures: floors, doors, window frames, furniture
- Build stages: slab, concrete columns, red brick, then plaster
- Avoid: purple, all-wood walls, exposed timber frames, slatted screens, a Japanese look, gradients, glass effects, glows
- Never put wood texture behind text or on buttons (branded social covers are the only exception)

## Colours
```css
:root {
  --ms-bark: #2B1D14;         /* text, dark sections */
  --ms-walnut: #7A4A2B;       /* main button, links */
  --ms-walnut-dark: #643A20;  /* button hover */
  --ms-oak: #A9713F;          /* large shapes, never small text */
  --ms-light-oak: #D9B78E;    /* selected items */
  --ms-ply: #EAE1D6;          /* quiet fills, picture backgrounds */
  --ms-plaster: #FBF7F1;      /* page background */
  --ms-white: #FFFFFF;        /* cards, panels, inputs */
  --ms-amber: #F0A63A;        /* live site, warning, current stage */
  --ms-leaf: #46724B;         /* saved, done, on */
  --ms-brick: #A5482C;        /* error, delay, delete */
  --ms-blueprint: #16283A;    /* approved plan, technical tags */
  --ms-text-soft: #6A5646;    /* secondary text */
  --ms-line: #DCCFBF;         /* dividers */
  --ms-control-line: #8F7965; /* input borders */
}
```
- White text only on: bark, walnut, leaf, brick, blueprint
- Bark text on: plaster, ply, light oak, amber, white
- Colour never carries meaning alone. Always add a word.

## Type, spacing, shape
- Font: Instrument Sans. Hindi: Anek Devanagari. Arabic: IBM Plex Sans Arabic
- Weights: 400 text, 500 headings, 600 buttons
- Hero 84px desktop, 42px phone. Section heading 56 / 34. Card heading 21 to 24. Body 18 on the website, 16 in the product. Small 14
- Large headings: letter spacing -3.5%, tight line height
- Spacing: 4, 8, 16, 24, 40, 80
- Corners: 14 controls, 24 cards and panels, fully round tags
- Controls 56px high, 44px when compact. Nothing tappable under 44px
- Icons: 32-unit grid, 1.75 stroke, square ends, mitred corners

## Tags (read-only labels, 30px high, 14px text)
- Live site: amber background, bark text, small bark dot
- Draft, New, Site, Frame, Walls, Home: ply background, bark text
- Plan approved, Measured, 1:50: blueprint background, white text
- Saved, Handed over, Fits: leaf background, white text
- Delayed, Does not fit: brick background, white text
- On hold, Archived: outline only
Use one to three words in sentence case. Maximum two per card: status, then stage.

## Filter chips (pressable, 44px high)
Ply background. When selected: light oak with a walnut outline.
- Rooms: Living, Kitchen, Bedroom, Bath, Balcony
- Objects: Sofa, Bed, Table, Storage, Lighting
- Finishes: Oak, Walnut, Tile, Plaster, Brick

## Components
- Main button: walnut, white text. Only one in view at a time
- Quiet button: ply, bark text. Delete button: brick, white text
- View switch: Plan / 3D / Walk on a ply track, selected item white
- Dimension field: label above, unit on the right, white fill. Error: brick border and a help line
- Slider: walnut. Toggle: leaf when on
- Finish swatches: 44px squares, walnut ring when selected
- Messages: leaf for saved, amber for warning, brick for error
- Project card: picture on ply, name, size, then tags
- Build stages: Site, Frame, Walls, Home. Done is walnut, current is amber, next is line colour
- Also build: room table, empty state, top bar, tool rail (Select, Wall, Door, Window, Measure), object library, share dialog, version history, upload, loading
- Every control needs default, hover, focus and disabled states. Inputs also need an error state
- Use aria-pressed for chips, switches and swatches, and aria-current="step" for the current stage
- Animation 200ms or less. Respect reduced motion

## Voice
Talk like an architect who explains things simply. Short sentences, plain words, real measurements. Sentence case. Buttons start with a verb. No emoji or exclamation marks.
- "Your plan is saved."
- "This door hits the wardrobe."
- "It fits, with 53 cm to spare."
- "The plan did not save. Check your connection and try again."

## Website content
1. Hero: Draw the plan. Walk the home. / Draw to scale in your browser. Switch to 3D and walk through the home with your client.
2. One plan, three views.
   - Draw to scale: Set wall lengths, then place doors and windows.
   - Raise the walls: The same lines stand up as real rooms.
   - Walk through the rooms: Stand at eye level. Drag to look around.
3. From bare site to finished home. / Show your client what each stage will look like before the first brick is laid.
   - Site: Slab poured, walls marked out
   - Frame: Columns and beams cast
   - Walls: Brickwork up, openings left
   - Home: Plastered, furnished and lit
4. Will the sofa fit? / Set the width and check the wall. Then see the room at the hour you will use it.
5. Two ways to share the same home.
   - A measured sheet for site: Print on A4 or A3 at 1:50 or 1:100. Check the dimensions on site.
   - A view for your client: Send a view of the room so your client can see where the furniture goes.
6. Draw your first plan with MetaSiti. / We'll email you once when access opens.
Sample project: Palm Grove, flat 1204. 2 bedrooms, 108 m².

## Logo (final: walnut slab)
A round walnut slab with wood grain and a dark rim, a plain M, and an amber star.
- M: solid, #FBF7F1 on the left half and #E6D6C2 on the right, like the corner of a building. Never put wood on the M
- Star: #F0A63A, always present. It is the light in the home
- 64px and larger: metasiti-logo.svg. Smaller: metasiti-logo-small.svg
- Clear space: a quarter of the circle's width on every side
- Use the supplied files. Do not redraw, stretch, tilt, outline or recolour the logo

## Check before finishing
- No purple and no all-wood walls
- One main button in view
- Every status has a word
- Text contrast is 4.5 or more
- Measurements have units
- Works at 390px wide and in Arabic right to left
