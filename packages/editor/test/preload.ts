import { mock } from 'bun:test'
import { dirname, join } from 'node:path'

// three-bvh-csg (reached through @pascal-app/viewer) has no `exports` map, so Bun
// loads its CommonJS build, which requires three-mesh-bvh's CommonJS build — and
// three-mesh-bvh 0.9.9's CommonJS build throws "The superclass is not a constructor".
// Browsers and Next.js load the ES module builds, so give tests those too.
const viewerEntry = Bun.resolveSync('@pascal-app/viewer', import.meta.dir)
const csgCommonJs = Bun.resolveSync('three-bvh-csg', dirname(viewerEntry))
const csgEsModule = await import(join(dirname(csgCommonJs), '..', 'src', 'index.js'))
mock.module(csgCommonJs, () => csgEsModule)
