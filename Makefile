.PHONY: test format format-check lint test-backend test-frontend frontend-install \
	browser-up browser-down browser-status browser-check

# Read-only: checks formatting and lint, then runs both test suites.
# `make format` rewrites files to fix what format-check reports.
test: format-check lint test-backend test-frontend

format:
	$(MAKE) -C backend format
	cd frontend && npm run format

format-check:
	$(MAKE) -C backend format-check
	cd frontend && npm run format:check

lint:
	$(MAKE) -C backend lint
	cd frontend && npm run lint

test-backend:
	$(MAKE) -C backend test

test-frontend: frontend-install
	cd frontend && npm test

# Reinstalls only when package-lock.json is newer than the last install.
# Skipped when node_modules is a symlink (a worktree sharing the main
# checkout's install): a fresh worktree's lockfile always looks newer, and
# npm ci through the link would empty the main checkout's node_modules.
frontend-install:
	@if [ -L frontend/node_modules ]; then \
		target=$$(readlink frontend/node_modules); \
		if [ ! -e "$$target" ]; then \
			echo "Error: frontend/node_modules is a dangling symlink to $$target"; \
			exit 1; \
		fi; \
		main_checkout=$$(dirname $$(dirname "$$target")); \
		if ! cmp -s frontend/package-lock.json "$$main_checkout/frontend/package-lock.json"; then \
			echo "Error: frontend/package-lock.json differs from the main checkout"; \
			echo "  Worktree: frontend/package-lock.json"; \
			echo "  Main: $$main_checkout/frontend/package-lock.json"; \
			echo "Run 'npm install' in the main checkout to sync dependencies."; \
			exit 1; \
		fi; \
		echo "frontend/node_modules is a symlink; using the linked install"; \
	else \
		$(MAKE) --no-print-directory frontend/node_modules/.package-lock.json; \
	fi

frontend/node_modules/.package-lock.json: frontend/package-lock.json
	cd frontend && npm ci

# Headless browser checks against a test-database backend (docs/browser-checks.md).
# `make browser-up FRESH=1` restarts and re-seeds; `make browser-check
# CHECK=mobile-shell` runs frontend/browser/checks/mobile-shell.mjs.
CHECK ?= smoke

browser-up: frontend-install
	$(MAKE) -C backend install
	frontend/browser/servers.sh up $(if $(FRESH),--fresh)

browser-down:
	frontend/browser/servers.sh down

browser-status:
	frontend/browser/servers.sh status

browser-check: browser-up
	cd frontend && node browser/checks/$(CHECK).mjs
