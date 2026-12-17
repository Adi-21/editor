// Tools placed on a wall rather than on the floor. They listen for wall:enter / wall:move /
// wall:click, which the 2D plan only sends when the tool isn't treated as a grid tool.
const WALL_HOSTED_TOOLS = new Set(['door', 'window'])

/** True when the 2D plan should send grid:move / grid:click to this build tool. */
export function placesOnFloorplanGrid(
  mode: string,
  tool: string | null | undefined,
  isRegistered: (kind: string) => boolean,
): boolean {
  return mode === 'build' && tool != null && isRegistered(tool) && !WALL_HOSTED_TOOLS.has(tool)
}
