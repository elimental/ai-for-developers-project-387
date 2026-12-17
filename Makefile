.PHONY: help install api-build api-lint backend-build backend-test backend-lint \
        frontend-install frontend-build frontend-test frontend-lint frontend-typecheck \
        e2e-install e2e check check-all generate generate-check frontend-generate \
        start stop hooks-install db-start db-stop

MAVEN_FLAGS := -B

help:
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
	  awk 'BEGIN {FS = ":.*?## "}; {printf "  %-28s %s\n", $$1, $$2}'

# ── API (TypeSpec) ─────────────────────────────────────────────────────────────

api-install: ## Install TypeSpec dependencies
	cd api && npm install

api-build: api-install ## Compile TypeSpec → openapi.yaml
	cd api && npm run build

api-lint: api-install ## Check TypeSpec formatting
	cd api && npm run lint

# ── Generation (контракт → openapi.yaml → клиент фронтенда) ────────────────────
# Сгенерированное руками не править: openapi.yaml, frontend/src/api/generated/

GENERATED_PATHS := openapi.yaml frontend/src/api/generated

frontend-generate: frontend-install ## Regenerate the TypeScript API client from openapi.yaml
	cd frontend && npm run generate-client

generate: ## Regenerate everything from api/main.tsp: openapi.yaml, then the frontend client
	$(MAKE) api-build
	$(MAKE) frontend-generate

generate-check: ## Regenerate openapi.yaml + client and fail if they differ from the working tree (new/changed/removed files)
	@snap=$$(mktemp -d); trap 'rm -rf "$$snap"' EXIT; \
	  cp openapi.yaml "$$snap/openapi.yaml"; \
	  cp -R frontend/src/api/generated "$$snap/generated"; \
	  $(MAKE) generate || exit 1; \
	  status=0; \
	  diff -u "$$snap/openapi.yaml" openapi.yaml || status=1; \
	  diff -ruN "$$snap/generated" frontend/src/api/generated || status=1; \
	  if [ -n "$$CI" ]; then \
	    out=$$(git status --porcelain --untracked-files=all -- $(GENERATED_PATHS)); \
	    if [ -n "$$out" ]; then echo "$$out"; status=1; fi; \
	  fi; \
	  if [ $$status -ne 0 ]; then \
	    echo "ERROR: openapi.yaml / клиент устарели. Запустите 'make generate' и закоммитьте результат." >&2; \
	    exit 1; \
	  fi; \
	  echo "OK: openapi.yaml и клиент соответствуют api/main.tsp"

# ── Backend ────────────────────────────────────────────────────────────────────

backend-build: ## Build backend (skips tests)
	cd backend && mvn $(MAVEN_FLAGS) package -DskipTests

backend-test: ## Run backend tests
	cd backend && mvn $(MAVEN_FLAGS) test

backend-lint: ## Run detekt on backend
	cd backend && mvn -B detekt:check

# ── Frontend ───────────────────────────────────────────────────────────────────

frontend-install: ## Install frontend dependencies
	cd frontend && npm install

frontend-build: frontend-install ## Build frontend
	cd frontend && npm run build

frontend-test: frontend-install ## Run frontend tests
	cd frontend && npm run test

frontend-lint: frontend-install ## Lint frontend
	cd frontend && npm run lint

frontend-typecheck: frontend-install ## Type-check frontend
	cd frontend && npm run typecheck

# ── E2E (Playwright) ───────────────────────────────────────────────────────────

e2e-install: ## Install e2e dependencies and the Chromium browser
	cd e2e && npm install && npx playwright install chromium

e2e: ## Run the browser e2e test on a throwaway docker compose stack (ports 5432, 8080, 5173 must be free)
	@status=0; \
	  docker compose -p calendar-e2e up -d --build && ./e2e/wait-for-stack.sh && (cd e2e && npm test) || status=$$?; \
	  if [ $$status -ne 0 ]; then docker compose -p calendar-e2e logs --no-color; fi; \
	  docker compose -p calendar-e2e down -v; \
	  exit $$status

# ── Combined ───────────────────────────────────────────────────────────────────

hooks-install: ## Install git hooks (symlinks from hooks/ into .git/hooks/)
	ln -sf ../../hooks/pre-commit .git/hooks/pre-commit
	ln -sf ../../hooks/commit-msg .git/hooks/commit-msg

install: api-install frontend-install hooks-install ## Install all dependencies

check: api-lint frontend-lint frontend-typecheck frontend-test backend-lint backend-test ## Fast checks (lint + typecheck + unit tests, no generation/e2e)

# Единая точка входа для локальной проверки и CI (.github/workflows/check.yml).
# Шаги идут строго по порядку; каждый печатает баннер, чтобы в логе были видны все этапы.
define step
	@echo ""
	@echo "════════ $(1) ════════"
	@$(MAKE) --no-print-directory $(2)
endef

check-all: ## Full pipeline: generation drift check, linters, typecheck, client tests, API tests, Playwright e2e
	$(call step,1/7 generate: TypeSpec → openapi.yaml → client (drift check),generate-check)
	$(call step,2/7 lint: TypeSpec + frontend + backend (detekt),api-lint frontend-lint backend-lint)
	$(call step,3/7 typecheck: frontend,frontend-typecheck)
	$(call step,4/7 tests: client (frontend),frontend-test)
	$(call step,5/7 tests: API (backend),backend-test)
	$(call step,6/7 e2e install: Playwright + Chromium,e2e-install)
	$(call step,7/7 e2e: Playwright against the real stack (docker compose),e2e)
	@echo ""
	@echo "════════ check-all: OK ════════"

# ── Dev environment ────────────────────────────────────────────────────────────

start: ## Start DB + backend + frontend via Docker Compose
	docker compose up -d

stop: ## Stop all services
	docker compose down

db-start: ## Start only the DB
	docker compose up -d db

db-stop: ## Stop only the DB
	docker compose stop db
