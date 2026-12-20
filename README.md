# Календарь звонков (продолжение)


[![hexlet-check](https://github.com/elimental/ai-for-developers-project-387/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/elimental/ai-for-developers-project-387/actions)

## Основа проекта

https://github.com/elimental/ai-for-developers-project-386 Версия v0.2.0 (https://calendar-386.onrender.com)

## Сценарий

1. Владелец открывает приложение и создаёт тип встречи, указывая название, описание и продолжительность.
2. Созданный тип встречи становится доступен гостям для бронирования.
3. Гость открывает приложение, выбирает тип встречи и переходит к календарю.
4. Система показывает доступные интервалы на ближайшие 14 календарных дней с учётом рабочего расписания владельца и уже существующих бронирований.
5. Гость выбирает подходящий свободный интервал и заполняет данные для записи.
6. Система проверяет актуальность доступности интервала и создаёт бронирование.
7. Если интервал уже занят, гость получает сообщение о невозможности бронирования.
8. Владелец открывает список предстоящих встреч и видит созданную запись с информацией о госте, типе встречи и времени.

## Стек

**API-контракт**
- TypeSpec 1.19.0
- OpenAPI 3 (`openapi.yaml`)

**Бэкенд**
- Kotlin 2.5.0 / Java 21
- Spring Boot 4.2.0
- Spring Data JDBC
- PostgreSQL 17
- Maven
- Detekt (статический анализ)
- openapi-generator-maven-plugin 7.14.0 (генерация серверных интерфейсов)

**Фронтенд**
- React 19.1.0
- TypeScript 5.8.3
- Vite 8.4.2
- Axios 1.9.0
- openapi-generator-cli (генерация клиента)
- Vitest 3.2.2 + Testing Library
- ESLint 9.29.0

**Инфраструктура**
- Docker / Docker Compose
- Render (деплой Docker-образа, бесплатный тариф)

## Установка

<!-- Опишите установку: клонирование, зависимости, переменные окружения -->

```bash
git clone https://github.com/elimental/ai-for-developers-project-387.git
cd ai-for-developers-project-387
```


## Публичная ссылка

**https://calendar-387-396y.onrender.com**

- Гость: `/` — каталог типов встреч, выбор слота и бронирование.
- Владелец: `/admin` — типы встреч и список предстоящих встреч.
- Проверка живости: `/actuator/health`.

Сервис работает на бесплатном тарифе Render: после 15 минут без запросов он засыпает, и первый запрос после паузы отвечает дольше обычного (около минуты).

## Хранение данных

В Docker-образе приложение работает без внешних зависимостей: вместо PostgreSQL используется in-memory H2 (профиль Spring `standalone`, см. [ADR 0002](docs/adr/0002-standalone-profile-with-h2.md)).

**Данные не сохраняются между перезапусками.** Типы встреч и бронирования сбрасываются при каждом перезапуске контейнера: при новом деплое, рестарте и пробуждении сервиса после «сна» на бесплатном тарифе Render. Горизонтально сервис не масштабируется (состояние у каждого инстанса своё).

## Docker

Корневой `Dockerfile` собирает фронтенд и бэкенд в один образ: Spring Boot раздаёт и собранный фронтенд, и API (под префиксом `/api`). Приложение слушает порт из переменной окружения `PORT` (по умолчанию `8080`) и стартует без базы данных.

```bash
docker build -t calendar-app .
docker run --rm -e PORT=8080 -p 8080:8080 calendar-app
# http://localhost:8080
```

Режим с PostgreSQL для разработки по-прежнему запускается через `make start` (`docker-compose.yml`).

## Деплой на Render через MCP

Конфигурация MCP-сервера Render лежит в [`.pi/mcp.json`](.pi/mcp.json) (агент [pi](https://pi.dev)). Секретов в ней нет: токен берётся из переменной окружения.

1. Создайте API-ключ: <https://dashboard.render.com/u/settings#api-keys>.
2. Экспортируйте его в окружение, откуда запускается агент (в Git ключ не попадает):
   ```bash
   export RENDER_API_KEY=rnd_...
   ```
3. Запустите агента в корне репозитория и разрешите проектную конфигурацию (project trust). Проверьте подключение командой `pi mcp list` — сервер `render` должен быть в состоянии connected.
4. *Вариант с OAuth:* уберите блок `headers` из `.pi/mcp.json` (или используйте пользовательскую конфигурацию) и выполните `/mcp login render` — вход через браузер, данные сессии хранятся вне репозитория.
5. Попросите агента выкатить сервис: `render_list_workspaces` → выбрать workspace → `render_create_web_service` с параметрами `runtime=docker`, `plan=free`, `dockerfilePath=./Dockerfile`, `repo=<url репозитория>`, `branch=<ветка>`. Затем `render_get_deploy` покажет статус, а проверить работу можно запросом на `/actuator/health`.

Порт задаёт сама платформа через `PORT`; приложение его подхватывает. Для воспроизводимости в репозитории есть и Blueprint [`render.yaml`](render.yaml).

Для других агентов (Codex — `.codex/config.toml`, OpenCode — `opencode.json`) используется тот же эндпоинт `https://mcp.render.com/mcp` и заголовок `Authorization: Bearer $RENDER_API_KEY`. Файлы с реальными ключами в репозиторий не добавляются (`.env` в `.gitignore`).

## Агент pi в GitHub Actions

Воркфлоу [`.github/workflows/pi-agent.yml`](.github/workflows/pi-agent.yml) запускает агента [pi](https://pi.dev) по комментарию в issue или pull request. Ответ агента публикуется комментарием в том же обсуждении.

| | |
|---|---|
| **События** | `issue_comment` (issue и PR) и `pull_request_review_comment` (комментарий к строке diff), только `types: [created]` — правка комментария агента не вызывает |
| **Команды вызова** | `/pi` и `/pi-agent` в начале комментария. Пример: `/pi explain this issue` |
| **Кто может вызвать** | только владелец репозитория `elimental`; комментарии ботов игнорируются |
| **Модель** | `Router-Cheap/claude-sonnet-5-5` (OpenAI-совместимый роутер `router.cheap`, описан в [`.github/pi/models.json`](.github/pi/models.json)) |
| **Назначение** | объяснить issue, запустить скилл (`to-spec`, `to-tickets`, `implement-spec`), внести правку и открыть PR |
| **Где смотреть результат** | комментарий агента в issue/PR; журнал прогона — вкладка [Actions](../../actions/workflows/pi-agent.yml) (ссылка на прогон есть в самом комментарии) |

### Скиллы

Скиллы лежат в репозитории (`.agents/skills`, версии — в `skills-lock.json`), поэтому на чистом раннере отдельная установка не нужна. Вызвать скилл можно названием: `/pi to-spec по обсуждению этого issue` — воркфлоу превратит это в `/skill:to-spec …`. Вопросы и решения остаются в обсуждении, следующая сессия читает их через `gh issue view`. Настройки трекера (`docs/agents/`) и правила (`AGENTS.md`) агент читает из рабочей копии.

### Секреты и права

| Секрет | Назначение |
|---|---|
| `PI_API_KEY` | ключ модели (провайдер Router-Cheap) |
| `AGENT_GITHUB_TOKEN` | fine-grained PAT на один репозиторий: **Contents: Read and write**, **Pull requests: Read and write**, короткий срок. Через него идут `git push` и `gh pr create`, поэтому на PR агента запускаются CI и ревью |

Задание `pi` получает `contents: read`, `issues: write`, `pull-requests: write`; задание `budget` (без секретов) — `contents: read` и `actions: read`. Комментарии и issue (в том числе `gh` из скиллов) идут через `GITHUB_TOKEN`: его события не запускают воркфлоу, и агент не отвечает сам себе. Заданы `timeout-minutes` и `concurrency` по номеру issue/PR; на вызов модели действует отдельный тайм-аут `PI_CALL_TIMEOUT` (20 мин). Предел запусков на PR — раздел [«Предел запусков на PR»](#предел-запусков-на-pr). Остановить: Cancel workflow (текущий прогон) или Disable workflow (будущие); при необходимости ключ отзывается у провайдера.

Секреты не доступны PR из fork: воркфлоу срабатывает на комментарий только от `elimental`, не использует `pull_request_target` и не исполняет код чужих PR.

### Отличие от OpenCode CLI

В заданиях курса используется OpenCode CLI; здесь вместо него pi — тот же сценарий «событие → команда → агент → ответ»:

| OpenCode | pi |
|---|---|
| `npm i -g @opencode/cli@2.5.1` | `npm i -g @earendil-works/pi-coding-agent@1.10.0` (версия закреплена в `PI_VERSION`) |
| `opencode run --standalone --auto --archived --model …` | `pi --print --no-session --no-approve --no-mcp --model Router-Cheap/claude-sonnet-5-5` — режим без интерфейса; у pi нет подтверждений и сервера, поэтому `--standalone` и `--auto` не нужны, `--no-session` заменяет `--archived` |
| `npx skills add mattpocock/skills --global` | скиллы берутся из `.agents/skills` репозитория (`--skill .agents/skills`) |
| правило `question: deny` | в режиме `--print` вопросов пользователю нет; в запросе агенту прямо сказано не задавать вопросов |
| `external_directory: deny` в `opencode.json` | аналога нет. Файловые инструменты pi границей безопасности не считаются (см. [Run Pi safely](https://pi.dev/docs/latest/security)), изоляцию дают раннер, токен с минимальными правами и ограничение по автору |

## Авторевью PR

Воркфлоу [`.github/workflows/pi-review.yml`](.github/workflows/pi-review.yml) на каждый PR запускает отдельного агента-ревьюера pi. Он читает PR, спецификацию, тикеты, diff и результаты CI, оставляет комментарий с замечаниями и **не меняет код**. Решение о мерже принимает человек. Исправление запускает только команда `/pi` в комментарии PR ([pi-agent](#агент-pi-в-github-actions)): сам комментарий ревью ничего не запускает.

| | |
|---|---|
| **Событие** | `pull_request`: `opened`, `synchronize`, `reopened`, `ready_for_review` |
| **Фильтр** | PR не черновик, ветка из этого же репозитория (не fork), автор `elimental`. Тип автора `Bot` **не** фильтруется: PR агента создаётся токеном владельца (`AGENT_GITHUB_TOKEN`) и тоже ревьюируется. `pull_request_target` не используется, секрет модели в PR из fork не попадает |
| **Критерии** | [`REVIEW.md`](REVIEW.md) берётся **из основной ветки** (checkout `base.sha` в `trusted/`) и явно вставляется в запрос ревьюеру: PR не может подменить критерии собственного ревью |
| **Код PR** | checkout ровно `head.sha`, а не временного merge-коммита |
| **Права агента** | `--tools read,grep,find,ls,bash` (без `edit`/`write`); оболочка ограничена расширением [`.github/pi/readonly-bash.ts`](.github/pi/readonly-bash.ts): разрешены `gh pr view\|diff\|checks\|list`, `gh issue view\|list`, `gh run view\|list`, `gh api` (только GET), `git diff\|log\|show\|status`. Конвейеры, `;`, `&&`, перенаправления и `$(...)` блокируются, поэтому в запросе ревьюеру сказано выполнять команды по одной. Расширение — из основной ветки, `--no-extensions` отключает остальные |
| **Права токена** | задание `review`: `contents`, `issues`, `pull-requests`, `actions`, `checks`, `statuses` — только `read`. Комментарий публикует отдельное задание `publish` (`pull-requests: write`) без модели и без `PI_API_KEY` |
| **Тайм-аут** | задание 20 минут, вызов модели `REVIEW_CALL_TIMEOUT` 15 минут. При сбое `publish` пишет статус «нужен человек» с причиной `timeout`, `agent_failed` или `infra`, SHA и ссылкой на логи |
| **Устаревшее ревью** | `concurrency: pi-review-<номер PR>` с `cancel-in-progress: true`; `publish` дополнительно не публикует ревью, если head PR уже изменился |
| **Формат** | замечание: файл и строка, условие ошибки, последствие, серьёзность; без дефектов — прямое «Подтверждённых дефектов не найдено» |

Ограничение: расширение ограничивает оболочку только как простой фильтр команд; границей безопасности служат права токена (только чтение) и секреты в заданиях ([Run Pi safely](https://pi.dev/docs/latest/security)). Тесты фильтра: `node --experimental-strip-types .github/pi/readonly-bash.test.ts` (запускаются и в CI).

Если авторевью не стартует на PR агента, проверьте, каким токеном создан PR (должен быть `AGENT_GITHUB_TOKEN`, а не `GITHUB_TOKEN`) и нет ли в PR ожидающего ручного подтверждения запуска воркфлоу.

### Шаблон PR

[`.github/pull_request_template.md`](.github/pull_request_template.md): ссылки на обращение, спецификацию, тикеты и согласование, `Closes #N`, таблица проверок (команды, ссылки на прогоны, проверенный SHA), риск и откат. Глубина проверки выбирается по последствиям ошибки, а не по числу строк.

## Предел запусков на PR

Задание `budget` в [`pi-agent.yml`](.github/workflows/pi-agent.yml) проверяет предел **до** вызова модели: скрипт [`.github/scripts/pi-budget.mjs`](.github/scripts/pi-budget.mjs).

- **Размер:** `PI_RUN_LIMIT` (3) допущенных запросов к агенту на один PR; считаются ответы и на общий, и на построчный комментарий. Отмена, тайм-аут и Re-run расходуют попытку.
- **Источник счёта:** история прогонов Actions. Для PR берутся задания `pi`, в которых шаг «Запустить pi» был начат (`success`, `failure`, `cancelled`), по всем `run_attempt`. Читает её `GITHUB_TOKEN` с `actions: read`; токен агента прав на Actions не имеет и историю удалить не может. Комментарий PR только отчёт и на счёт не влияет.
- **Исчерпание:** `pi` не запускается, модель не вызывается. Задание `report` без модели публикует комментарий «нужен человек» с причиной `limit_exhausted`, SHA и ссылкой на логи.
- **Причины итога:** `limit_exhausted`, `timeout` (вызов модели прерван по `PI_CALL_TIMEOUT`), `infra` (нет ключа, сбой установки/checkout, не удалось проверить предел), `agent_failed` (прочая ошибка агента); неопределённая причина (например, ручная отмена) — `unknown`, проверьте логи.
- **Re-run failed jobs:** выходы `budget` берутся из прошлой попытки, поэтому предел не пересчитывается; в таком запуске `pi` не допускается, `report` сообщает об этом. Используйте новую команду `/pi` или Re-run all jobs.
- **Границы:** предел действует на PR, а не на issue; новый PR получает новый бюджет. Он работает при сохранённой истории прогонов и проверенной конфигурации воркфлоу; администратор репозитория может изменить эти условия. Общий счёт по issue он не ограничивает.
- Тесты счётчика: `node --test .github/scripts/*.test.mjs` (запускаются и в CI).

## Браузерная проверка PR

Воркфлоу [`.github/workflows/browser-check.yml`](.github/workflows/browser-check.yml) поднимает приложение из **точного head SHA** PR (`checkout` с `ref: head.sha`, фактический `git rev-parse HEAD` сверяется и пишется в лог) и проходит Playwright-сценарии из `e2e/tests/` (`make e2e`, docker compose). Секрета модели нет, облачное окружение не нужно.

Артефакт `browser-check-<head SHA>` содержит `result.json` (SHA, результат, ссылка на прогон), Playwright trace (запись включена явно: `E2E_TRACE=on`) и HTML-отчёт. После нового push проверка отменяется и запускается заново, но старый артефакт остаётся свидетельством прежней версии. **Перед мержем сверьте SHA в имени артефакта и в `result.json` с текущим head PR** и откройте результат. Авторевью, запущенное параллельно, артефакт может ещё не видеть.

## Автотриаж новых обращений

Воркфлоу [`.github/workflows/auto-triage.yml`](.github/workflows/auto-triage.yml) разбирает каждое новое issue агентом pi по скиллу `triage` и оставляет комментарий с разбором.

| | |
|---|---|
| **Событие** | `issues`, `types: [opened]` |
| **Кто запускает** | issue от `elimental` (не бот); issue с меткой `ready-for-agent` пропускаются ([`docs/agents/triage-labels.md`](docs/agents/triage-labels.md)) |
| **Что пропускается** | тикеты, подготовленные `to-tickets`: они уже с `ready-for-agent`, а создаёт их агент токеном `GITHUB_TOKEN`, события которого не запускают воркфлоу. Ограничение: воркфлоу срабатывает только на `opened`, поэтому открытые ранее issue заново не разбираются |
| **Что делает** | `/skill:triage`: разбор и вопросы комментарием, метка `needs-triage` или `needs-info` (`ready-for-agent` агент сам не ставит); код не меняется, вопросов агент не задаёт |
| **Права** | `contents: read`, `issues: write`; `gh` работает через `GITHUB_TOKEN` |
| **Лимиты** | `timeout-minutes: 10`, `concurrency: auto-triage-<номер issue>` без отмены |
| **Секреты** | `PI_API_KEY` (как у pi-agent) |
| **Где смотреть результат** | комментарий в issue; журнал — вкладка [Actions](../../actions/workflows/auto-triage.yml) |

Модель, версия pi и способ запуска те же, что в [pi-agent](#агент-pi-в-github-actions).

## Аудит по расписанию

Воркфлоу [`.github/workflows/lighthouse-audit.yml`](.github/workflows/lighthouse-audit.yml) раз в сутки проверяет приложение Lighthouse, сохраняет отчёт и поручает агенту pi завести отдельный issue по новой находке.

| | |
|---|---|
| **События** | `schedule`: `17 6 * * *` с `timezone: Europe/Moscow` (06:17 по Москве, раз в сутки), и `workflow_dispatch` для ручного запуска (флажок `training` добавляет учебную находку) |
| **Условие запуска** | файл лежит в `main`, воркфлоу включён; задание `audit` выполняется только на `refs/heads/main`. GitHub не гарантирует точное время запуска, а в публичном репозитории отключает расписание после 60 дней без активности |
| **Что проверяется** | адрес из переменной репозитория `APP_URL` (Settings → Secrets and variables → Actions → Variables); сейчас — <https://calendar-387-396y.onrender.com> |
| **Задание `audit`** | без секретов и без модели: ждёт приложение (до 12 попыток, Render усыпляет бесплатные сервисы), запускает Lighthouse 13.9.1 (performance, accessibility, best-practices, seo), скрипт [`lighthouse-summary.mjs`](.github/scripts/lighthouse-summary.mjs) выбирает до 3 находок (оценка ниже 1) и пишет `summary.json` / `summary.md` |
| **Задание `agent`** | pi получает только `summary.json`. Инструкция стоит в тексте запроса (шаг «Подготовить запрос»): найти существующие задачи по отпечатку находки, создать issue только по новой, не плодить дубли. После агента скрипт без модели проверяет, что открытых дублей нет и по каждой находке есть issue |
| **Отпечаток находки** | `lighthouse:<id аудита>`; хранится в конце тела issue маркером `<!-- lighthouse-audit:fingerprint=… -->` и в метке `lighthouse-audit`. Значения метрик в отпечаток не входят, поэтому колебания оценки дубль не создают |
| **Что в issue** | проблема, предлагаемое действие, связь с отчётом (проверенное приложение, категория, оценка, ссылка на прогон, имя артефакта). Новая задача остаётся входящим обращением (`needs-triage`): решение о реализации принимает человек |
| **Нет данных** | недоступное приложение или ошибка Lighthouse дают `status: no-data`. Агент ничего не создаёт и не закрывает, в выводе пишет «нет данных»: это не значит, что проблем нет или они исправлены |
| **Регрессия** | если находка появилась снова, а прежняя задача закрыта как выполненная, агент создаёт «Регрессия: …» со ссылкой на прежнюю задачу и закрывавший её PR. Закрытую как `not_planned` задачу заново не заводит |
| **Права** | `audit`: `contents: read`; `agent`: `contents: read`, `issues: write`. `gh` работает через `GITHUB_TOKEN` (`GH_TOKEN`). `AGENT_GITHUB_TOKEN` не используется: агент не меняет код и не создаёт PR |
| **Лимиты** | `timeout-minutes` 15 (`audit`) и 25 (`agent`), вызов модели — 15 минут; `concurrency: lighthouse-audit` без отмены: параллельные аудиты не запускаются |
| **Ограничения агента** | расширение [`.github/pi/audit-bash.ts`](.github/pi/audit-bash.ts): `bash` только `gh issue list\|view\|create\|comment` и `gh pr list\|view`, одной простой командой, без `--repo`, `--body-file` только с именем файла в рабочем каталоге (не `/proc/self/environ`); `read`, `grep`, `find`, `ls`, `write` только внутри рабочего каталога (иначе промпт-инъекция со страницы могла бы вынести секреты в issue) Закрыть или изменить чужой issue, поменять код нельзя. Названия и описания аудитов приходят со страницы и считаются недоверенными данными |
| **Где хранится результат** | артефакты прогона `lighthouse-report` (полный отчёт JSON и HTML, `summary.json`, `summary.md`) и `agent-output` (вывод агента, найденные issue), хранятся 30 дней; вывод агента и итоговая проверка — в Summary прогона. Срок хранения артефактов ограничен, поэтому суть находки агент переносит в сам issue. Отчёты лежат вне рабочего дерева и в `.gitignore`: в коммиты не попадают |
| **Секреты и переменные** | `PI_API_KEY` (ключ модели, как у остальных воркфлоу), переменная `APP_URL` |

Тесты скриптов (`node --test .github/scripts/*.test.mjs`, `node --experimental-strip-types .github/pi/audit-bash.test.ts`) запускаются в `check.yml`.

Модель, версия pi и способ запуска те же, что в [pi-agent](#агент-pi-в-github-actions). Результаты запусков и выводы — в разделе [«Результаты аудита и выводы»](#результаты-аудита-и-выводы).

## Результаты аудита и выводы

_Заполняется после ручных запусков._

## Релизы и release-PR

[`release-please.yml`](.github/workflows/release-please.yml) после каждого мержа в `main` создаёт или обновляет release-PR с версией и `CHANGELOG.md` по Conventional Commits. Он работает токеном `AGENT_GITHUB_TOKEN`, а не `GITHUB_TOKEN`: события от `GITHUB_TOKEN` не запускают воркфлоу, и на release-PR не стартовал бы обязательный статус `check` ruleset `main-protection`. Решение о мерже release-PR принимает человек. Для создания PR в Settings → Actions → General включён флаг **Allow GitHub Actions to create and approve pull requests**. Если проверки release-PR стоят в `action_required`, они ждут ручного подтверждения запуска.
