import { expect, test } from '@playwright/test';

// После перехода на drop-in архитектуру статический реестр пуст (наполняется в рантайме
// из tools/installed.yml через API, появится в Фазе 5/6). Поэтому smoke-тесты проверяют
// каркас портала (главная, тема, язык, палитра команд), а не контент инструментов.

test('главная «Актуальное» рендерится с секциями', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Актуальное' })).toBeVisible();
});

test('переключение темы из меню пользователя меняет класс на <html>', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');

  const initial = (await html.getAttribute('class')) ?? 'light';
  const expected = initial.includes('dark') ? 'light' : 'dark';

  // Тема живёт в popover пользователя — сначала открываем его.
  await page.getByRole('button', { name: 'Профиль' }).click();
  // Кликабельный <input role=switch> визуально скрыт под switch__control — нужен force.
  await page.getByRole('switch', { name: 'Переключить тему' }).click({ force: true });

  await expect(html).toHaveClass(expected);
});

test('переключение языка из меню пользователя меняет тексты на английский', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Профиль' }).click();
  // Триггер Select имеет доступное имя «<значение> <aria-label>» = «Русский Язык».
  await page.getByRole('button', { name: 'Русский Язык' }).click();
  await page.getByRole('option', { name: 'English' }).click();

  await expect(page.getByRole('heading', { level: 1, name: 'Featured' })).toBeVisible();
});

test('поиск в сайдбаре открывает палитру команд', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Поиск' }).click();

  const palette = page.getByRole('dialog');
  await expect(palette).toBeVisible();
  await expect(palette.getByRole('searchbox')).toBeVisible();
});

test('Cmd+K открывает палитру команд', async ({ page }) => {
  await page.goto('/');

  // Дожидаемся интерактивности (эффект с keydown-листенером уже навешан), затем хоткей.
  await expect(page.getByRole('heading', { level: 1, name: 'Актуальное' })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');

  const palette = page.getByRole('dialog');
  await expect(palette).toBeVisible();
});
