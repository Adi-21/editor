# Units

*How lengths and areas are shown and typed: one module, metres inside.*

Applies to: `packages/**`, `apps/editor/**` — any code that shows a length or area, or reads one a person typed.

Scene data is always metres, square metres and radians (ROADMAP G2). Conversion to what people read and type happens only at the edges, through `packages/core/src/lib/units.ts`, exported from `@pascal-app/core`.

## Showing a length or area

```ts
import { areaUnitFor, formatArea, formatLength, lengthUnitFor } from '@pascal-app/core'

const unit = useViewer((s) => s.unit) // 'metric' | 'imperial'
formatLength(wall.length, lengthUnitFor(unit)) // 3.2m · 10'6"
formatArea(room.area, areaUnitFor(unit)) // 20 m² · 213 sq ft
formatArea(room.area, areaUnitFor(unit), 2) // fixed decimals for panels
```

- `formatLength(metres, unit, { decimals, inchFraction })`. Units: `ft-in`, `ft`, `in`, `m`, `cm`, `mm`. `inchFraction: 2 | 4 | 8 | 16` rounds `ft-in` to ½", ¼", …
- `formatArea(squareMetres, unit, decimals?)`. Units: `sqm`, `sqft`, `sqyd`. Without `decimals`: one place under 10, none above.
- Never write `toFixed(2) + 'm'`, `× 3.28084` or a local `formatMeasurement`. Seven copies of one were removed in F-02.

## In a 2D builder (`def.floorplan`)

Builders don't import `useViewer`. The display unit arrives with the palette in the view state:

```ts
const text = formatLength(length, lengthUnitFor(ctx.viewState?.unitSystem ?? 'metric'))
```

`FloorplanRegistryLayer` (`packages/editor/src/components/editor-2d/renderers/floorplan-registry-layer.tsx`) fills `viewState.unitSystem` and rebuilds the plan when the unit changes.

## Reading what someone typed

```ts
parseLength(`10'6"`, 'm') // 3.2004
parseLength('12', 'ft-in') // 3.6576: a bare number is in the default unit
parseLength('nonsense', 'm') // null
```

It accepts `10'6"`, `10' 6 1/2"`, `10'-6"`, `5'6`, `10ft 6in`, `3.2m`, `320 cm`, `1m 20cm`, and `+ - * /` with brackets: `12' + 6"`, `3m - 20cm`, `(12' + 6") / 2`. `10'-6"` is 10 ft 6 in, as on drawings; `10' - 6"` with spaces subtracts.

`MetricControl` and `SliderControl` (`packages/editor/src/components/ui/controls/`) show every field with `unit="m"` in the project's units and parse what's typed there (a bare number is in the shown unit), through `useLengthDisplay`. Any length field accepts these.
