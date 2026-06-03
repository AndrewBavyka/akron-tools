# auth — заглушка аутентификации

Сейчас `GET /auth/me` возвращает фиксированного тестового пользователя (`dev@local`),
а `get_current_user` (см. `../../deps.py`) создаёт/возвращает stub-пользователя из БД.

## План перехода на OIDC (Keycloak)

Когда определится инфраструктура ИБ:

1. Клиент (web/desktop) проходит OIDC Authorization Code + PKCE в корпоративном Keycloak,
   получает access-token (JWT).
2. Фронт шлёт `Authorization: Bearer <jwt>` в каждый запрос.
3. `get_current_user` заменяется на валидацию JWT:
   - проверка подписи по JWKS Keycloak (кэшировать ключи),
   - проверка `iss`, `aud`, `exp`,
   - извлечение `sub`/email/имени/отдела из claims,
   - upsert пользователя в таблицу `users`.
4. Эндпоинты не меняются — они уже зависят от `get_current_user` (точечная замена).
5. Роли/доступы (если потребуются) — из realm/client-ролей токена.

Библиотеки-кандидаты (согласовать при подключении): `pyjwt[crypto]` или `authlib`
для валидации JWT/JWKS. Секреты и URL Keycloak — только через env, не в коде.
