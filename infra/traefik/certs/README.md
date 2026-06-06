# TLS-сертификаты Traefik

## Dev

Сертификаты **не нужны**. Локально используется `.localhost` TLD + HTTP:

- Браузеры нативно резолвят `*.localhost` на `127.0.0.1`.
- Traefik слушает `web` entrypoint (`:80`), `TLS_ENABLED=false`, `TRAEFIK_ENTRYPOINT=web`.
- Инструменты открываются как `http://tools-<subdomain>.localhost` (например,
  `http://tools-pdf.localhost`).

Эта папка в dev остаётся пустой.

## Prod (переезд в корп-контур)

1. Положить сюда корпоративный wildcard-сертификат `*.akron-holding.ru`:
   - `akron-holding.pem` (цепочка сертификатов)
   - `akron-holding-key.pem` (приватный ключ — **в git не коммитится**, см. `.gitignore`)
2. В `.env` переключить переменные на prod-блок:
   ```
   TLS_ENABLED=true
   TRAEFIK_ENTRYPOINT=websecure
   TLS_CERT_PATH=/certs/akron-holding.pem
   TLS_KEY_PATH=/certs/akron-holding-key.pem
   ```
3. Раскомментировать блок `tls:` в `infra/traefik/dynamic/tls.yml`.

Контейнер Traefik монтирует эту папку как `/certs` (read-only).
