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

async function openFloorplan(page: Page, ui: EditorUi) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.addInitScript((state) => {
    localStorage.setItem('pascal-editor-ui-preferences', JSON.stringify({ state, version: 0 }))
  }, ui)
  await page.goto('/')

  const svg = page.locator('svg').filter({ has: page.locator('[data-floorplan-scene]') })
  await expect(svg).toBeVisible()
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
