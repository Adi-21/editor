import { expect, type Locator, type Page, test } from '@playwright/test'

type EditorUi = {
  phase: 'structure'
  mode: 'select' | 'build'
  tool?: 'wall'
  viewMode: '2d'
}

// Headless Chromium has no GPU, so the 3D viewer's WebGPU/WebGL start-up fails.
// Any other console error or uncaught exception fails the test.
const EXPECTED_WITHOUT_GPU = /WebGPU|WebGL|getSupportedExtensions/

async function openFloorplan(page: Page, ui: EditorUi, unit: 'metric' | 'imperial' = 'metric') {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.addInitScript(
    ({ state, unit }) => {
      localStorage.setItem('pascal-editor-ui-preferences', JSON.stringify({ state, version: 0 }))
      localStorage.setItem('viewer-preferences', JSON.stringify({ state: { unit }, version: 0 }))
    },
    { state: ui, unit },
  )
  await page.goto('/')

  const svg = page.locator('svg').filter({ has: page.locator('[data-floorplan-scene]') })
  await expect(svg).toBeVisible()
  // Units belong to the project now (P1-F01): a new project starts in its region's units
  // (India: ft-in), and the m / ft toggle switches the project.
  if (unit === 'metric') await page.getByRole('button', { name: 'ft', exact: true }).click()
  await expect(
    page.getByRole('button', { name: unit === 'metric' ? 'm' : 'ft', exact: true }),
  ).toBeVisible()
  const box = await svg.boundingBox()
  if (!box) throw new Error('floor plan has no size')

  return {
    svg,
    center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    unexpectedErrors: () => errors.filter((error) => !EXPECTED_WITHOUT_GPU.test(error)),
  }
}

async function drawHorizontalWall(page: Page, center: { x: number; y: number }) {
  await page.mouse.click(center.x - 250, center.y)
  await page.mouse.move(center.x + 250, center.y, { steps: 10 })
  await page.mouse.click(center.x + 250, center.y)
  await page.keyboard.press('Escape')
}

const levelIsEmpty = (page: Page): Locator => page.getByText('No elements on this level')

const planText = (page: Page, text: RegExp): Locator =>
  page.locator('svg text').filter({ hasText: text })

test('renders the 2D plan and zooms with the mouse wheel', async ({ page }) => {
  const { svg, center, unexpectedErrors } = await openFloorplan(page, {
    phase: 'structure',
    mode: 'select',
    viewMode: '2d',
  })
  const viewBox = await svg.getAttribute('viewBox')

  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -400)

  await expect.poll(() => svg.getAttribute('viewBox')).not.toBe(viewBox)
  expect(unexpectedErrors()).toEqual([])
})

test('draws a wall with the wall tool', async ({ page }) => {
  const { center, unexpectedErrors } = await openFloorplan(page, {
    phase: 'structure',
    mode: 'build',
    tool: 'wall',
    viewMode: '2d',
  })
  await expect(levelIsEmpty(page)).toBeVisible()

  await drawHorizontalWall(page, center)

  await expect(page.getByText('Wall 1')).toBeVisible()
  expect(unexpectedErrors()).toEqual([])
})

const WALL_LABELS = {
  metric: /^\d+(\.\d+)?m$/,
  imperial: /^\d+'\d+"$/,
} as const

for (const [unit, label] of Object.entries(WALL_LABELS) as Array<
  [keyof typeof WALL_LABELS, RegExp]
>) {
  test(`labels a selected wall's length in ${unit} units`, async ({ page }) => {
    const { center, unexpectedErrors } = await openFloorplan(
      page,
      { phase: 'structure', mode: 'build', tool: 'wall', viewMode: '2d' },
      unit,
    )
    await drawHorizontalWall(page, center)
    await page.mouse.click(center.x, center.y)

    await expect(planText(page, label)).toBeVisible()
    const otherLabel = unit === 'metric' ? WALL_LABELS.imperial : WALL_LABELS.metric
    await expect(planText(page, otherLabel)).toHaveCount(0)
    expect(unexpectedErrors()).toEqual([])
  })
}

test(`typing 10'6" into a wall's length resizes it`, async ({ page }) => {
  const { center, unexpectedErrors } = await openFloorplan(
    page,
    { phase: 'structure', mode: 'build', tool: 'wall', viewMode: '2d' },
    'imperial',
  )
  await drawHorizontalWall(page, center)
  await page.mouse.click(center.x, center.y)

  const length = page.getByText('Length', { exact: true }).locator('xpath=../..')
  await length.locator('.cursor-text').click()
  await length.locator('input').fill(`10'6"`)
  await length.locator('input').press('Enter')

  await expect(planText(page, /^10'6"$/)).toBeVisible()
  await expect(length).toContainText('3.20')
  expect(unexpectedErrors()).toEqual([])
})

test('a closed room becomes one room, labelled once with its size and area in feet', async ({
  page,
}) => {
  const { center, unexpectedErrors } = await openFloorplan(
    page,
    { phase: 'structure', mode: 'build', tool: 'wall', viewMode: '2d' },
    'imperial',
  )
  const corners = [
    { x: center.x - 200, y: center.y - 160 },
    { x: center.x + 200, y: center.y - 160 },
    { x: center.x + 200, y: center.y + 160 },
    { x: center.x - 200, y: center.y + 160 },
  ]
  for (const [index, start] of corners.entries()) {
    const end = corners[(index + 1) % corners.length]!
    await page.mouse.move(start.x, start.y, { steps: 4 })
    await page.mouse.click(start.x, start.y)
    await page.mouse.move(end.x, end.y, { steps: 8 })
    await page.mouse.click(end.x, end.y)
  }
  await page.keyboard.press('Escape')

  await expect(planText(page, /^Room 1$/)).toHaveCount(1)
  await expect(planText(page, /^\d+'\d+" × \d+'\d+" · \d+ sq ft$/)).toBeVisible()
  await page.getByText('Zones', { exact: true }).first().click()
  await expect(page.locator('.group\\/row', { hasText: /^Room 1$/ })).toHaveCount(1)
  expect(unexpectedErrors()).toEqual([])
})

test('selects a wall on the plan and deletes it', async ({ page }) => {
  const { center, unexpectedErrors } = await openFloorplan(page, {
    phase: 'structure',
    mode: 'build',
    tool: 'wall',
    viewMode: '2d',
  })
  await drawHorizontalWall(page, center)
  await expect(page.getByText('Wall 1')).toBeVisible()

  await page.mouse.click(center.x, center.y)
  await page.keyboard.press('Delete')

  await expect(levelIsEmpty(page)).toBeVisible()
  await expect(page.getByText('Wall 1')).toHaveCount(0)
  expect(unexpectedErrors()).toEqual([])
})

test('the area statement adds up a drawn room, and super built-up waits for a loading %', async ({
  page,
}) => {
  const { svg, center, unexpectedErrors } = await openFloorplan(
    page,
    { phase: 'structure', mode: 'select', viewMode: '2d' },
    'imperial',
  )
  await page.getByText('Zones', { exact: true }).first().click()
  await page.getByText('Add one').click()
  const corners = [
    [center.x - 200, center.y - 150],
    [center.x + 100, center.y - 150],
    [center.x + 100, center.y + 50],
    [center.x - 200, center.y + 50],
    [center.x - 200, center.y - 150],
  ]
  for (const [x, y] of corners) {
    await page.mouse.move(x!, y!, { steps: 5 })
    await page.mouse.click(x!, y!)
  }
  await expect(svg.locator('text', { hasText: /^Zone 1$/ })).toBeVisible()

  await page.getByText('Site', { exact: true }).first().click()
  const statement = page.getByTestId('area-statement')
  await expect(statement.getByText('Carpet area (RERA)')).toBeVisible()
  const carpet = statement.getByTestId('area-carpet')
  await expect(carpet).toHaveText(/^\d[\d,]* sq ft$/)
  await expect(statement.getByTestId('area-super-built-up')).toHaveText('—')

  await statement.getByLabel('Loading %').fill('30')
  await statement.getByLabel('Loading %').press('Enter')
  await expect(statement.getByTestId('area-super-built-up')).toHaveText(/^\d[\d,]* sq ft$/)

  // One area unit per project: the statement follows Site → Units (P1-F01)
  await expect(statement.getByRole('button', { name: 'sq m' })).toHaveCount(0)
  await page.getByTestId('project-units').getByRole('button', { name: 'sq m' }).click()
  await expect(carpet).toHaveText(/^\d+(\.\d)? m²$/)
  expect(unexpectedErrors()).toEqual([])
})

test('a project in ft-in to the nearest ½" shows a typed 10\'6 1/2" exactly', async ({ page }) => {
  const { center, unexpectedErrors } = await openFloorplan(
    page,
    { phase: 'structure', mode: 'build', tool: 'wall', viewMode: '2d' },
    'imperial',
  )
  await drawHorizontalWall(page, center)

  await page.getByText('Site', { exact: true }).first().click()
  const units = page.getByTestId('project-units')
  await units.getByRole('button', { name: '½"' }).click()

  await page.getByText('Building', { exact: true }).first().click()
  await page.getByText('Level 0', { exact: true }).first().click()
  await page.getByText('Wall 1', { exact: true }).click()
  const length = page.getByText('Length', { exact: true }).locator('xpath=../..')
  await length.locator('.cursor-text').click()
  await length.locator('input').fill(`10'6 1/2"`)
  await length.locator('input').press('Enter')

  await expect(planText(page, /^10'6 1\/2"$/)).toBeVisible()
  expect(unexpectedErrors()).toEqual([])
})

test('a project switched to millimetres labels walls in mm', async ({ page }) => {
  const { center, unexpectedErrors } = await openFloorplan(
    page,
    { phase: 'structure', mode: 'build', tool: 'wall', viewMode: '2d' },
    'imperial',
  )
  await drawHorizontalWall(page, center)
  await page.getByText('Site', { exact: true }).first().click()
  await page.getByTestId('project-units').getByRole('button', { name: 'mm', exact: true }).click()
  await page.getByText('Building', { exact: true }).first().click()
  await page.getByText('Level 0', { exact: true }).first().click()
  await page.getByText('Wall 1', { exact: true }).click()
  await expect(planText(page, /^\d+mm$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'm', exact: true })).toBeVisible()
  expect(unexpectedErrors()).toEqual([])
})

test('a wall drawn inside an existing room splits it (clicks go to the active tool)', async ({
  page,
}) => {
  const { center, unexpectedErrors } = await openFloorplan(page, {
    phase: 'structure',
    mode: 'build',
    tool: 'wall',
    viewMode: '2d',
  })
  const corners = [
    { x: center.x - 200, y: center.y - 160 },
    { x: center.x + 200, y: center.y - 160 },
    { x: center.x + 200, y: center.y + 160 },
    { x: center.x - 200, y: center.y + 160 },
  ]
  for (const [index, start] of corners.entries()) {
    const end = corners[(index + 1) % corners.length]!
    await page.mouse.move(start.x, start.y, { steps: 4 })
    await page.mouse.click(start.x, start.y)
    await page.mouse.move(end.x, end.y, { steps: 8 })
    await page.mouse.click(end.x, end.y)
  }
  await page.keyboard.press('Escape')
  await expect(planText(page, /^Room 1$/)).toBeVisible()

  // Pick the wall tool again and draw across the room, starting and ending over its floor.
  await page.getByAltText('Wall', { exact: true }).click({ force: true })
  await page.mouse.move(center.x - 20, center.y - 160, { steps: 4 })
  await page.mouse.click(center.x - 20, center.y - 160)
  await page.mouse.move(center.x - 20, center.y + 160, { steps: 8 })
  await page.mouse.click(center.x - 20, center.y + 160)
  await page.keyboard.press('Escape')

  await expect(planText(page, /^Room 2$/)).toBeVisible()
  expect(unexpectedErrors()).toEqual([])
})

test('marking an outline as a flat splits the area statement per flat', async ({ page }) => {
  const { center, unexpectedErrors } = await openFloorplan(
    page,
    { phase: 'structure', mode: 'build', tool: 'wall', viewMode: '2d' },
    'imperial',
  )
  const corners = [
    { x: center.x - 200, y: center.y - 160 },
    { x: center.x + 200, y: center.y - 160 },
    { x: center.x + 200, y: center.y + 160 },
    { x: center.x - 200, y: center.y + 160 },
  ]
  for (const [index, start] of corners.entries()) {
    const end = corners[(index + 1) % corners.length]!
    await page.mouse.move(start.x, start.y, { steps: 4 })
    await page.mouse.click(start.x, start.y)
    await page.mouse.move(end.x, end.y, { steps: 8 })
    await page.mouse.click(end.x, end.y)
  }
  await page.keyboard.press('Escape')
  await expect(planText(page, /^Room 1$/)).toBeVisible()

  // Draw an outline around the whole room with the zone tool, then mark it as a flat.
  await page.getByRole('button', { name: 'Zones Zones Z' }).click()
  const zoneTool = page.getByAltText('Zone', { exact: true })
  await expect(zoneTool).toHaveCount(1)
  await zoneTool.click({ force: true })
  // Just outside the walls, and clear of the bottom toolbar.
  const outline = [
    [center.x - 230, center.y - 180],
    [center.x + 230, center.y - 180],
    [center.x + 230, center.y + 180],
    [center.x - 230, center.y + 180],
    [center.x - 230, center.y - 180],
  ]
  for (const [x, y] of outline) {
    await page.mouse.move(x!, y!, { steps: 5 })
    await page.mouse.click(x!, y!)
  }
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Zones Zones Z' }).click()
  const row = page.locator('.group\\/row', { hasText: /^Zone \d+$/ })
  await row.hover()
  await row.getByTitle('Room type').click()
  await page.getByRole('button', { name: 'Flat (group of rooms)' }).click()

  await page.getByText('Site', { exact: true }).first().click()
  const statement = page.getByTestId('area-statement')
  const flatCarpet = statement.getByTestId('area-carpet-flat-Flat 1')
  await expect(flatCarpet).toHaveText(await statement.getByTestId('area-carpet').innerText())
  expect(unexpectedErrors()).toEqual([])
})
