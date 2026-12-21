import { expect, test, type Locator, type Page } from './fixture.ts';

/**
 * Every primitive's page: its keyboard path and its demo's main interaction, on the stage. Each check
 * waits on what the primitive tells the page (an attribute, ARIA, the event log), never on a time.
 */

const go = async (page: Page, path: string): Promise<Locator> => {
  await page.goto(`#/${path}`);
  const stage = page.locator('section').first();
  await expect(stage).toBeVisible();
  return stage;
};
/** The stage's event log (its newest line last). */
const log = (stage: Locator): Locator => stage.locator('[aria-live="polite"]').last();
/** Every animation on the page has ended. */
const settled = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length))
    .toBe(0);

test('Pressable: Tab then Space presses; the pointer let go off it is not a press', async ({ page }) => {
  const stage = await go(page, 'pressable');
  const pill = stage.getByRole('button', { name: 'Hold me' });
  await stage.getByRole('paragraph').first().click();
  await page.keyboard.press('Tab');
  await expect(pill).toBeFocused();
  await expect(pill).toHaveAttribute('data-focus-visible', '');
  await page.keyboard.down('Space');
  await expect(pill).toHaveAttribute('data-pressed', '');
  await page.keyboard.up('Space');
  await expect(pill).not.toHaveAttribute('data-pressed');
  await expect(log(stage)).toContainText('press');
  const box = await pill.boundingBox();
  if (!box) throw new Error('no pill');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(pill).toHaveAttribute('data-pressed', '');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 80, { steps: 4 });
  await expect(pill).not.toHaveAttribute('data-pressed');
  await page.mouse.up();
});

test('Canvas press: a press selects a cell, Shift extends', async ({ page }) => {
  const stage = await go(page, 'canvas-press');
  const grid = stage.getByRole('grid', { name: 'Mini grid' });
  await grid.getByRole('gridcell', { name: '140' }).click();
  await expect(grid.getByRole('gridcell', { name: '140' })).toHaveAttribute('aria-selected', 'true');
  await grid.getByRole('gridcell', { name: '160' }).click({ modifiers: ['Shift'] });
  await expect(grid.getByRole('gridcell', { name: '135' })).toHaveAttribute('aria-selected', 'true');
});

test('Drag: the arrow keys move a card, Esc mid-drag puts it back', async ({ page }) => {
  const stage = await go(page, 'drag');
  const card = stage.getByRole('button', { name: /^Roadmap/ });
  await card.focus();
  const before = await card.boundingBox();
  await page.keyboard.press('ArrowRight');
  await settled(page);
  const after = await card.boundingBox();
  expect(after?.x).toBeGreaterThan(before?.x ?? Infinity);
  const box = await card.boundingBox();
  if (!box) throw new Error('no card');
  await page.mouse.move(box.x + 24, box.y + 24);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 64, { steps: 6 });
  await expect(card).toHaveAttribute('data-dragging', '');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  // The card glides back: wait for where it lands, not for the animations, which may not have started yet.
  await expect.poll(async () => Math.round((await card.boundingBox())?.x ?? 0)).toBe(Math.round(box.x));
});

test('Layer: Enter opens, Esc closes the top one and focus goes back', async ({ page }) => {
  const stage = await go(page, 'layer');
  const open = stage.getByRole('button', { name: 'Open', exact: true });
  await open.focus();
  await page.keyboard.press('Enter');
  await expect(open).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  await expect(open).toBeFocused();
});

test('Placement: the popover sits on a side of its button', async ({ page }) => {
  const stage = await go(page, 'placement');
  await expect(stage.getByRole('tooltip')).toHaveAttribute('data-side', /top|bottom|left|right/);
});

test('List keys: Tab reaches the roving list, the arrows walk it past a disabled row', async ({ page }) => {
  const stage = await go(page, 'list-keys');
  const fruit = stage.getByRole('listbox', { name: 'Fruit' });
  // Tab from the page reaches the list: one row is its stop.
  await stage.getByRole('paragraph').first().click();
  await page.keyboard.press('Tab');
  await expect(fruit.getByRole('option').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(fruit.getByRole('option', { name: 'Banana' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  // Cherry is disabled: passed over.
  await expect(fruit.getByRole('option', { name: 'Damson' })).toBeFocused();
  // Typeahead.
  await page.keyboard.type('g');
  await expect(fruit.getByRole('option', { name: 'Grape' })).toBeFocused();
});

test('Search field: typing filters; a row that falls away fades where it was; Esc clears, then closes', async ({
  page,
}) => {
  const stage = await go(page, 'search-field');
  const field = stage.getByRole('combobox', { name: 'Search fruits' });
  const cherry = stage.locator('#fruit-Cherry');
  const at = await cherry.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--at'));
  await field.click();
  await page.keyboard.type('b');
  // Cherry has no "b": it fades in its own place, never flying to the top first.
  await expect(cherry).toHaveAttribute('data-out', '');
  expect(await cherry.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--at'))).toBe(at);
  await page.keyboard.type('an');
  await expect(stage.locator('[role="option"]:not([data-out])')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded', 'false');
});

test('Toggle: Space flips a switch; the mixed box follows; Enter opens the disclosure', async ({ page }) => {
  const stage = await go(page, 'toggle');
  const bluetooth = stage.getByRole('switch', { name: 'Bluetooth' });
  await bluetooth.focus();
  await page.keyboard.press('Space');
  await expect(bluetooth).toHaveAttribute('aria-checked', 'true');
  await expect(stage.getByRole('checkbox', { name: 'All' })).toHaveAttribute('aria-checked', 'true');
  const advanced = stage.getByRole('button', { name: 'Advanced' });
  await advanced.focus();
  await page.keyboard.press('Enter');
  await expect(advanced).toHaveAttribute('aria-expanded', 'true');
});

test('Value range: keys step, End goes to the end; quick steps never leave the digits cut off', async ({ page }) => {
  const stage = await go(page, 'value-range');
  const knob = stage.getByRole('slider', { name: 'Volume' });
  await knob.focus();
  const start = Number(await knob.getAttribute('aria-valuenow'));
  // Quick steps: the digits end whole, on the value.
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');
  await expect(knob).toHaveAttribute('aria-valuenow', String(start + 10));
  await settled(page);
  const digits = stage.locator('[data-roll], [class*="digits"]').last();
  await expect(digits).toHaveText(String(start + 10));
  const [inner, outer] = await digits.evaluate((el) => [
    el.getBoundingClientRect().toJSON() as DOMRect,
    (el.parentElement ?? el).getBoundingClientRect().toJSON() as DOMRect,
  ]);
  expect(inner.top).toBeGreaterThanOrEqual(outer.top - 1);
  expect(inner.bottom).toBeLessThanOrEqual(outer.bottom + 1);
  await page.keyboard.press('End');
  await expect(knob).toHaveAttribute('aria-valuenow', '100');
});

test('Tooltip: keyboard focus shows the tip; Esc hides it', async ({ page }) => {
  const stage = await go(page, 'tooltip');
  await stage.getByRole('paragraph').first().click();
  await page.keyboard.press('Tab');
  const copy = stage.getByRole('button', { name: 'Copy link' });
  await expect(copy).toBeFocused();
  const tip = page.getByRole('tooltip', { name: 'Copy link' });
  await expect(tip).toHaveAttribute('data-state', 'open');
  await page.keyboard.press('Escape');
  await expect(tip).toHaveAttribute('data-state', 'closed');
});

test('Announcer: a press says it once in the polite region', async ({ page }) => {
  const stage = await go(page, 'announcer');
  await stage.getByRole('button', { name: 'Delete 3 rows' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-announcer="polite"]')).toContainText('3 rows deleted');
});
