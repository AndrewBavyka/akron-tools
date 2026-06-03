# Тестовые PDF

Бинарники **не коммитим** — все тестовые PDF генерируются на лету из
[`generate_pdfs.py`](./generate_pdfs.py) (reportlab + pikepdf). Это собственный контент,
вопросов с лицензией нет.

Генераторы:

- `make_pdf(pages)` — простой многостраничный PDF с текстом.
- `make_encrypted_pdf(pages)` — зашифрованный (негативные тесты).
- `make_corrupted_pdf()` — битый файл с PDF-сигнатурой.

Образцы (`single-page.pdf`, `multi-page-5.pdf`, `multi-page-20.pdf`, `encrypted.pdf`,
`corrupted.pdf`) при желании можно материализовать на диск:

```bash
cd apps/api && uv run python -m tests.fixtures.pdfs.generate_pdfs
```
