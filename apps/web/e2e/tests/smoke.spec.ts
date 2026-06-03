import { expect, test } from '@playwright/test';

test('главная «Актуальное» показывает секции и инструменты из реестра', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Актуальное' })).toBeVisible();

  // Секции главной.
  await expect(page.getByRole('heading', { name: 'Наши любимые инструменты' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Новинки месяца' })).toBeVisible();

  // Инструмент из реестра отрисован (имя встречается в нескольких секциях → .first()).
  await expect(page.getByRole('link', { name: 'Сжать PDF' }).first()).toBeVisible();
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

test('поиск в сайдбаре открывает палитру команд и находит инструмент', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'Поиск' }).click();

  const palette = page.getByRole('dialog');
  await expect(palette).toBeVisible();

  await palette.getByRole('searchbox').fill('сжать');
  await expect(palette.getByRole('option').filter({ hasText: 'Сжать PDF' })).toBeVisible();
});

test('jpg-to-pdf: загрузка картинок показывает список и кнопку «Выполнить»', async ({ page }) => {
  await page.goto('/tools/jpg-to-pdf');

  await expect(page.getByRole('heading', { level: 1, name: 'JPG в PDF' })).toBeVisible();

  // Минимальный валидный PNG (1×1).
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMCAQDXgB42AAAAAElFTkSuQmCC',
    'base64',
  );
  await page.getByLabel('Выбрать файл').setInputFiles([
    { name: 'a.png', mimeType: 'image/png', buffer: png },
    { name: 'b.png', mimeType: 'image/png', buffer: png },
  ]);

  await expect(page.getByText('a.png')).toBeVisible();
  await expect(page.getByText('b.png')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Выполнить' })).toBeEnabled();
});

test('pdf-merge: загрузка 2 файлов показывает список и кнопку «Выполнить»', async ({ page }) => {
  await page.goto('/tools/pdf-merge');

  await expect(page.getByRole('heading', { level: 1, name: 'Объединить PDF' })).toBeVisible();

  // Два минимальных PDF (валидная сигнатура достаточна для UI-уровня).
  const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');
  await page.getByLabel('Выбрать файл').setInputFiles([
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf },
    { name: 'b.pdf', mimeType: 'application/pdf', buffer: pdf },
  ]);

  // Появился переупорядочиваемый список с обоими файлами.
  await expect(page.getByText('a.pdf')).toBeVisible();
  await expect(page.getByText('b.pdf')).toBeVisible();
  // Кнопка запуска активна (≥2 файлов).
  await expect(page.getByRole('button', { name: 'Выполнить' })).toBeEnabled();
});

test('Cmd+K открывает палитру команд, поиск и навигация работают', async ({ page }) => {
  await page.goto('/');

  // Дожидаемся интерактивности (эффект с keydown-листенером уже навешан), затем хоткей.
  await expect(page.getByRole('heading', { level: 1, name: 'Актуальное' })).toBeVisible();
  await page.keyboard.press('ControlOrMeta+k');

  const palette = page.getByRole('dialog');
  await expect(palette).toBeVisible();

  await palette.getByRole('searchbox').fill('повернуть');
  await palette.getByRole('option').filter({ hasText: 'Повернуть PDF' }).click();

  await expect(page).toHaveURL(/\/tools\/pdf-rotate/);
  await expect(page.getByRole('heading', { level: 1, name: 'Повернуть PDF' })).toBeVisible();
});
