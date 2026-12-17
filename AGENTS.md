# AGENTS.md

## Структура проекта

```
api/        — TypeSpec контракт (main.tsp → openapi.yaml)
backend/    — Kotlin + Spring Boot, Maven
frontend/   — React + TypeScript, Vite
Makefile    — все команды
docker-compose.yml
```

## Команды

```bash
make install          # установить все зависимости (включая git-хуки)
make hooks-install    # установить git-хуки отдельно
make api-build        # скомпилировать TypeSpec → openapi.yaml (только шаг 1 из `make generate`)
make check-all        # ПОЛНЫЙ прогон, то же что в CI на каждый push: генерация + проверка расхождений, линтеры, typecheck, тесты клиента и API, Playwright на реальном стеке (docker compose; порты 5432, 8080, 5173 свободны)
make check            # быстрые проверки без генерации и e2e: lint + typecheck + тесты
make generate         # api/main.tsp → openapi.yaml → клиент фронтенда одной командой
make generate-check   # перегенерировать и упасть, если openapi.yaml/клиент не совпадают с рабочим деревом
make backend-test     # тесты бекенда
make frontend-test    # тесты фронтенда
make frontend-lint    # линтер фронтенда
make frontend-typecheck  # проверка типов фронтенда
make api-lint         # проверить форматирование TypeSpec
make e2e-install      # поставить зависимости e2e и браузер Chromium (Playwright)
make e2e              # только Playwright на отдельном docker compose-стеке (порты 5432, 8080, 5173 должны быть свободны)
make backend-build    # собрать бэкенд без тестов
make backend-lint     # запустить detekt на бэкенде
make frontend-build   # собрать фронтенд
make db-start         # запустить только PostgreSQL в Docker
make db-stop          # остановить только PostgreSQL
make start            # запустить все сервисы
make stop             # остановить все сервисы
```

Бекенд: http://localhost:8080  
Фронтенд: http://localhost:5173

## Правила коммитов

Формат — Conventional Commits:

```
feat: добавить бронирование
fix: исправить проверку доступности слота
chore: обновить зависимости
docs: описать API в README
```

Типы: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `ci`.

**Коммит реализации обязан ссылаться на тикет** (GitHub Issue) в конце заголовка: `feat: добавить бронирование (#12)`. Если тикета нет — сначала заведите его. Это относится к `feat`, `fix`, `refactor`, `test`; для `chore`/`docs`/`ci` ссылка желательна, но не обязательна.

## Релизы

Релизы автоматизирует release-please (`.github/workflows/release-please.yml`): после мерджа в `main` он по Conventional Commits открывает и обновляет release-PR (версия по semver + `CHANGELOG.md`); мердж этого PR создаёт тег и GitHub Release. `feat` → minor, `fix` → patch, `feat!`/`BREAKING CHANGE` → major. Версия репозитория одна, хранится в `.release-please-manifest.json`.

## API контракт

Единственный источник правды — `api/main.tsp`. После изменений запустите **одну команду**:

```bash
make generate   # TypeSpec → openapi.yaml → клиент в frontend/src/api/generated/
```

Результат (`openapi.yaml` и клиент) коммитится: без него не собираются CI и Docker-образ фронтенда. Серверные интерфейсы бекенда генерируются из `openapi.yaml` плагином `openapi-generator-maven-plugin` при сборке (в git не хранятся).

### Нельзя править вручную

Эти файлы генерируются; правки руками затираются при следующей генерации, а CI (`make generate-check` внутри `make check-all`) падает, если они не совпадают с результатом генерации:

- `openapi.yaml`
- `frontend/src/api/generated/**` (включая `.openapi-generator/`)
- `api/tsp-output/` (в git не хранится)

Меняйте `api/main.tsp` (или версию генератора в `frontend/openapitools.json`) и запускайте `make generate`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues (`github.com/elimental/ai-for-developers-project-387`). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-label vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the repo root and `docs/adr/`. See `docs/agents/domain.md`.

## Переменные окружения бекенда

| Переменная          | По умолчанию                        |
|---------------------|-------------------------------------|
| `DATASOURCE_URL`    | `jdbc:postgresql://localhost:5432/calendar` |
| `DATASOURCE_USERNAME` | `calendar`                        |
| `DATASOURCE_PASSWORD` | `calendar`                        |
