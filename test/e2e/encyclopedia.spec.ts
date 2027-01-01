import { expect, test } from './fixtures';

test('the More menu opens as a popover and links to the other pages', async ({ page }) => {
  await page.goto('');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('link', { name: 'Compare Pokémon' }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByRole('link', { name: 'Compare Pokémon' })).toBeHidden();
});

test('moves can be filtered and open a page with the Pokémon that learn them', async ({ page, checkA11y }) => {
  await page.goto('moves');
  await page.getByLabel('Type').selectOption('electric');
  await page.getByLabel('Name', { exact: true }).fill('thunderbolt');
  await expect(page).toHaveURL(/type=electric/);
  await page.getByRole('link', { name: 'Thunderbolt' }).click();

  await expect(page).toHaveURL(/\/moves\/85$/);
  await expect(page).toHaveTitle('Thunderbolt · Pokédex');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thunderbolt');
  await expect(page.getByText('Power').locator('..')).toContainText('90');
  await expect(page.getByRole('heading', { name: /Pokémon that learn Thunderbolt \(\d+\)/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pikachu' })).toBeVisible();
  await checkA11y();
});

test('a Pokémon page lists its moves by learn method and links its abilities', async ({ page, checkA11y }) => {
  await page.goto('pokemon/25');
  const moves = page.getByRole('region', { name: 'Moves' });
  await expect(moves.getByText('In Pokémon Scarlet and Violet')).toBeVisible();
  await expect(moves.getByRole('radio', { name: /Level up/ })).toBeChecked();
  await expect(moves.getByRole('link', { name: 'Thunder Shock' })).toBeVisible();
  await moves.locator('label', { hasText: 'TM' }).click();
  await expect(moves.getByRole('radio', { name: /TM/ })).toBeChecked();
  await expect(moves.getByRole('link', { name: 'Thunderbolt' })).toBeVisible();
  await checkA11y();

  await page.getByRole('link', { name: 'Static' }).click();
  await expect(page).toHaveURL(/\/abilities\/9$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Static');
  await expect(
    page.getByRole('region', { name: /Pokémon with this ability/ }).getByRole('link', { name: 'Pikachu' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: /As a hidden ability/ })).toBeVisible();
  await checkA11y();
});

test('abilities can be searched by effect', async ({ page }) => {
  await page.goto('abilities');
  await page.getByLabel('Name or effect').fill('paralyze');
  await expect(page.getByRole('link', { name: /^Static/ })).toBeVisible();
});

test('items open in a dialog that is part of the URL', async ({ page, checkA11y }) => {
  await page.goto('items');
  await page.getByRole('button', { name: 'Poké Balls' }).click();
  await expect(page).toHaveURL(/pocket=pokeballs/);
  await page.getByRole('link', { name: 'Master Ball' }).click();

  const dialog = page.getByRole('dialog', { name: 'Master Ball' });
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/item=master-ball/);
  await expect(dialog).toContainText('catch any wild Pokémon without fail');
  await checkA11y();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/item=/);

  await page.goto('items?item=master-ball');
  await expect(page.getByRole('dialog', { name: 'Master Ball' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/items$/);
});

test('one Back press leaves the items after closing one', async ({ page }) => {
  await page.goto('about');
  await page.goto('items?pocket=pokeballs');
  await page.getByRole('link', { name: 'Master Ball' }).click();
  await expect(page.getByRole('dialog', { name: 'Master Ball' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/item=/);
  await page.goBack();
  await expect(page).toHaveURL(/\/about$/);
});

test('the team builder finds shared weaknesses and remembers the team', async ({ page, checkA11y }) => {
  await page.goto('team');
  await expect(page.getByRole('heading', { name: 'Your team is empty' })).toBeVisible();
  for (const name of ['Charizard', 'Blastoise', 'Venusaur']) {
    await page.getByLabel('Add a Pokémon').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
  }
  await expect(page).toHaveURL(/ids=6,9,3/);
  const shared = page.getByRole('heading', { name: 'Shared weaknesses' }).locator('..');
  await expect(shared).toContainText('Electric');
  await expect(shared).toContainText('2 weak, 1 resist');
  await checkA11y();

  await page.goto('pokemon/25');
  await page.getByRole('button', { name: 'Add to team' }).click();
  await expect(page.getByText('Pikachu joined your team.')).toBeVisible();
  await page.goto('team');
  await expect(page).toHaveURL(/ids=6,9,3,25/);
  await page.getByRole('button', { name: 'Remove Charizard' }).click();
  await expect(page).toHaveURL(/ids=9,3,25/);
});

test('the team builder shows its gaps and adds a suggested Pokémon', async ({ page, checkA11y }) => {
  await page.goto('team?ids=25,25');
  const gaps = page.getByRole('heading', { name: 'Gaps' }).locator('..');
  await expect(gaps).toContainText('nobody resists');
  await expect(gaps).toContainText('Ground');

  await page.getByLabel('Region').selectOption({ label: 'Kanto' });
  const pick = page.getByRole('list', { name: 'Suggestions' }).getByRole('listitem').first();
  const name = await pick.getByRole('link').innerText();
  await pick.getByRole('button', { name: `Add ${name}` }).click();
  await expect(page).toHaveURL(/ids=25,25,\d+$/);
  await expect(page.getByRole('button', { name: `Remove ${name}` })).toBeVisible();
  await checkA11y();
});

test('chosen moves and the ability count in the team analysis', async ({ page, checkA11y }) => {
  await page.goto('team?ids=25,110');
  const coverage = page.getByRole('heading', { name: 'Attack coverage' }).locator('..').getByRole('list');
  await expect(coverage).toHaveText('Water Grass Flying Fairy', { useInnerText: true });
  // Weezing's first ability is Levitate, so the team is not weak to ground twice.
  await expect(page.getByRole('row', { name: /^Ground/ }).getByRole('cell')).toHaveText(['1', '1']);

  await page.getByRole('button', { name: 'Moves and ability of Pikachu' }).click();
  const editor = page.getByRole('dialog', { name: 'Moves and ability of Pikachu' });
  await editor.getByLabel('Find a move').fill('iron tail');
  await editor.getByRole('checkbox', { name: /Iron Tail/ }).check();
  await expect(page).toHaveURL(/moves=231,/);
  await checkA11y();
  await editor.getByLabel('Ability').selectOption({ label: 'Lightning Rod' });
  await expect(page).toHaveURL(/abilities=31,/);
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();

  await expect(page.getByRole('list', { name: 'Moves of Pikachu' })).toHaveText('Iron Tail');
  await expect(coverage).toContainText('Rock');
  await expect(coverage).not.toContainText('Water');
  await checkA11y();

  // The choice is kept in the browser too.
  await page.goto('team');
  await expect(page).toHaveURL(/moves=231,/);
});

test('Pokémon data can be shown in Japanese', async ({ page, checkA11y }) => {
  await page.goto('pokemon/25');
  await page.getByRole('button', { name: /Pokémon names: English/ }).click();
  await page.getByRole('radio', { name: '日本語' }).check();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ピカチュウ');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAttribute('lang', 'ja');
  await expect(page.getByText('ねずみポケモン')).toBeVisible();
  await checkA11y();

  // The choice is remembered, and search accepts the Japanese name.
  await page.goto('');
  await page.getByRole('combobox', { name: 'Search by name or number' }).fill('フシギダネ');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/pokemon\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('フシギダネ');
});

test('the menu link to the team builder keeps the team, and clearing it does not bring it back', async ({ page }) => {
  await page.goto('team?ids=6,9,3');
  await page.getByRole('button', { name: 'Remove Venusaur' }).click();
  await expect(page).toHaveURL(/ids=6,9$/);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Team' }).click();
  await expect(page).toHaveURL(/ids=6,9$/);

  await page.getByRole('button', { name: 'Clear team' }).click();
  await expect(page.getByRole('heading', { name: 'Your team is empty' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your team is empty' })).toBeVisible();
});

test('going back to the team shows a Pokémon added in the meantime', async ({ page }) => {
  await page.goto('team');
  await page.getByLabel('Add a Pokémon').fill('Charizard');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page).toHaveURL(/ids=6$/);

  await page.getByRole('link', { name: 'Charizard' }).first().click();
  await expect(page).toHaveURL(/\/pokemon\/6$/);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/\/pokemon\/7$/);
  await page.getByRole('button', { name: 'Add to team' }).click();
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/ids=6,7$/);
});

test('a shared team link shows that team, not the saved one', async ({ page }) => {
  await page.goto('team?ids=6');
  await page.getByLabel('Add a Pokémon').fill('Blastoise');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.goto('team?ids=25,26');
  await page.getByRole('link', { name: 'Pikachu' }).first().click();
  await expect(page).toHaveURL(/\/pokemon\/25$/);
  await page.goBack();
  await expect(page).toHaveURL(/ids=25,26$/);
  await expect(page.getByRole('button', { name: 'Remove Raichu' })).toBeVisible();
});

for (const [name, path, heading] of [
  ['abilities', 'abilities/9/', 'Static'],
  ['moves', 'moves/85/', 'Thunderbolt'],
]) {
  test(`a first visit without the ${name} data says so and can be retried`, async ({ page }) => {
    const data = new RegExp(`assets/${name}-.*\\.js`);
    await page.route(data, route => route.abort());
    await page.goto(path);
    await expect(page.getByRole('heading', { name: /did not load/ })).toBeVisible();
    await page.unroute(data);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  });
}
