import { expect, test, type Page } from './fixture.ts';

/** Text edit, the compositions (Menu, Listbox / Combobox) and the landing: keys first, then the pointer. */

const go = async (page: Page, path: string) => {
  await page.goto(`#/${path}`);
  const stage = page.locator('section').first();
  await expect(stage).toBeVisible();
  return stage;
};

test('Text edit: typing replaces and Enter saves down; a refused save stays open and says why; Esc cancels', async ({
  page,
}) => {
  const stage = await go(page, 'text-edit');
  const units = stage.getByLabel(/^Units: 12$/);
  // The arrow at rest (a demo, not a spreadsheet), the text cursor once it edits.
  expect(await units.evaluate((el) => getComputedStyle(el).cursor)).toBe('default');
  await units.click();
  await page.keyboard.type('abc');
  const field = stage.getByRole('textbox', { name: 'Units' }).first();
  await expect(field).toHaveAttribute('data-editing', '');
  await expect(field).toHaveAttribute('data-dirty', '');
  expect(await field.evaluate((el) => getComputedStyle(el).cursor)).toBe('text');
  await page.keyboard.press('Enter');
  await expect(field).toHaveAttribute('data-refused', '');
  await expect(stage.getByRole('alert')).toHaveText('Must be a number');
  await page.keyboard.press('Backspace');
  await expect(stage.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(units).toBeFocused();
  await page.keyboard.type('7');
  await page.keyboard.press('Enter');
  await expect(stage.getByLabel(/^Units: 7$/)).toBeVisible();
  // Saved and moved down a row.
  await expect(stage.getByLabel(/^Units: 9$/)).toBeFocused();
});

test('Text edit: a second press puts the caret where it landed; F2 selects it all and the arrows are the caret’s', async ({
  page,
}) => {
  const stage = await go(page, 'text-edit');
  const region = stage.getByLabel(/^Region: North$/);
  const box = await region.boundingBox();
  if (!box) throw new Error('no Region');
  await page.mouse.click(box.x + 40, box.y + box.height / 2);
  await page.mouse.click(box.x + 40, box.y + box.height / 2);
  const caret = await page.evaluate(() => (document.activeElement as HTMLInputElement).selectionStart);
  expect(caret).toBeGreaterThan(0);
  expect(caret).toBeLessThan(5);
  await page.keyboard.press('Escape');
  await page.keyboard.press('F2');
  const [from, to] = await page.evaluate(() => {
    const f = document.activeElement as HTMLInputElement;
    return [f.selectionStart, f.selectionEnd];
  });
  expect([from, to]).toEqual([0, 5]);
  await page.keyboard.press('ArrowLeft');
  await expect(stage.getByRole('textbox', { name: 'Region' }).first()).toHaveAttribute('data-editing', '');
});

test('Text edit: in the note Enter is a new line and Esc saves', async ({ page }) => {
  const stage = await go(page, 'text-edit');
  const note = stage.getByLabel(/^Note:/);
  await note.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('and Sam');
  await page.keyboard.press('Escape');
  await expect(stage.getByLabel(/^Note:/)).toHaveAttribute('aria-label', /and Sam$/);
});

test('Menu: from the keys, typing finds a row, → opens the submenu, ← and Esc close one level each', async ({
  page,
}) => {
  const stage = await go(page, 'menu');
  const file = stage.getByRole('button', { name: /File/ });
  await file.focus();
  await page.keyboard.press('Enter');
  const menu = stage.getByRole('menu', { name: 'File' });
  await expect(menu).toBeFocused();
  await expect(menu.getByRole('menuitem', { name: 'New' })).toHaveAttribute('data-highlighted', '');
  await page.keyboard.type('re');
  await expect(menu.getByRole('menuitem', { name: 'Rename' })).toHaveAttribute('data-highlighted', '');
  await expect(stage.getByText(/typed: “RE”/i)).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await expect(menu.getByRole('menuitem', { name: 'Export' })).toHaveAttribute('data-highlighted', '');
  await page.keyboard.press('ArrowRight');
  const sub = stage.getByRole('menu', { name: 'Export' });
  await expect(sub).toBeFocused();
  await expect(sub.getByRole('menuitem', { name: 'PDF' })).toHaveAttribute('data-highlighted', '');
  await page.keyboard.press('ArrowLeft');
  await expect(sub).toHaveCount(0);
  await expect(menu).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(file).toBeFocused();
});

test('Menu: the pointer can cut the corner to the submenu (the safe path), and a pick closes it', async ({ page }) => {
  const stage = await go(page, 'menu');
  await stage.getByRole('button', { name: /File/ }).click();
  const menu = stage.getByRole('menu', { name: 'File' });
  const exportRow = menu.getByRole('menuitem', { name: 'Export' });
  const box = await exportRow.boundingBox();
  if (!box) throw new Error('no Export');
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.move(box.x + 48, box.y + box.height / 2);
  const sub = stage.getByRole('menu', { name: 'Export' });
  await expect(sub).toBeVisible();
  const csv = await sub.getByRole('menuitem', { name: 'CSV' }).boundingBox();
  if (!csv) throw new Error('no CSV');
  // Down and right across Rename, toward CSV: Rename never lights and the submenu stays.
  await page.mouse.move(csv.x - 8, csv.y + csv.height / 2, { steps: 6 });
  await expect(menu.getByRole('menuitem', { name: 'Rename' })).not.toHaveAttribute('data-highlighted');
  await expect(sub).toBeVisible();
  await sub.getByRole('menuitem', { name: 'CSV' }).click();
  await expect(menu).toHaveCount(0);
});

test('Combobox: the field keeps focus, ↓ walks, Enter picks a chip, Esc clears then closes, the count is said', async ({
  page,
}) => {
  const stage = await go(page, 'combobox');
  const field = stage.getByRole('combobox', { name: 'Herbs' });
  await field.click();
  await page.keyboard.type('ba');
  await expect(stage.locator('[data-option]:not([data-out])')).toHaveCount(3);
  await expect(page.locator('[data-announcer="polite"]')).toHaveText('3 results');
  await page.keyboard.press('ArrowDown');
  await expect(stage.locator('[data-option="Basil"]')).toHaveAttribute('data-highlighted', '');
  await expect(field).toHaveAttribute('aria-activedescendant', /.+/);
  await page.keyboard.press('Enter');
  await expect(stage.getByRole('button', { name: 'Remove Basil' })).toBeVisible();
  await expect(field).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(field).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(field).toHaveAttribute('aria-expanded', 'false');
  await stage.getByRole('button', { name: 'Remove Basil' }).click();
  await expect(stage.getByRole('button', { name: 'Remove Basil' })).toHaveCount(0);
});

test('The landing: every toy card links to its page, and both compositions are live', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('a[href^="#/"]').filter({ hasText: '→' })).toHaveCount(12);
  await expect(page.getByRole('button', { name: /File/ })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Herbs' })).toBeVisible();
  await page.getByLabel('Report: Quarterly').click();
  await page.keyboard.type('Yearly');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Report: Yearly')).toBeVisible();
});
