# @pascal-app/ui: MetaSiti components

Tokens and React components for every MetaSiti screen, built to `wiki/brand/metasiti-theme.md`.

```tsx
import '@pascal-app/ui/tokens.css'
import '@pascal-app/ui/styles.css'
import { Button, Tag, ViewSwitch } from '@pascal-app/ui'
```

See every component and state at `/design` in `apps/dashboard` (`bun run dev` there, then http://localhost:3005/design). Next.js apps add `transpilePackages: ['@pascal-app/ui']`.

| Group | Components |
|---|---|
| Controls | `Button` (main, quiet, delete; compact), `Tag`, `Chip`, `ViewSwitch`, `DimensionField`, `Slider`, `Toggle`, `Swatch`, `Message` |
| Project | `ProjectCard`, `BuildStages`, `RoomTable`, `EmptyState`, `Upload`, `Loading` |
| Editor | `TopBar`, `ToolRail`, `ObjectLibrary`, `ShareDialog`, `VersionHistory` |
| Helpers | `Icon` (32-unit grid, 1.75 stroke), `formatLength` ("4.60 m"), `formatArea` ("18.4 m²"), `formatGap` ("53 cm") |

States: default, hover, keyboard focus and disabled on every control; inputs also have an error state. Chips, switches, swatches and toggles use `aria-pressed`; the current build stage uses `aria-current="step"`. Logical CSS properties, so `dir="rtl"` mirrors the layout. Motion is 160 ms and off under reduced motion.

`bun test` checks every theme text/background pairing reaches 4.5:1 and the unit formats.
