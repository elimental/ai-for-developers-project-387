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

Задание получает `contents: read`, `issues: write`, `pull-requests: write`. Комментарии и issue (в том числе `gh` из скиллов) идут через `GITHUB_TOKEN`: его события не запускают воркфлоу, и агент не отвечает сам себе. Заданы `timeout-minutes: 20` и `concurrency` по номеру issue/PR. Остановить: Cancel workflow (текущий прогон) или Disable workflow (будущие); при необходимости ключ отзывается у провайдера.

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
