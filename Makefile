# Sudoklotz – alle Pipelines laufen in Containern, der Host braucht nur
# make + docker (oder podman). Node/npm werden NICHT lokal installiert.
#
#   make help        Übersicht

APP        := sudoklotz
NODE_IMAGE ?= node:22-alpine
IMAGE      ?= $(APP):latest
PORT       ?= 5173
WEB_PORT   ?= 8080
BASE_PATH  ?= /

# docker bevorzugen, sonst podman
DOCKER ?= $(shell command -v docker >/dev/null 2>&1 && echo docker || echo podman)

# Dateien im Projekt sollen dem Host-User gehören
ifeq ($(notdir $(DOCKER)),podman)
  USER_FLAGS := --userns=keep-id
else
  USER_FLAGS := --user $(shell id -u):$(shell id -g)
endif

# -it nur, wenn ein Terminal dran hängt (CI-tauglich)
TTY_FLAGS := $(shell [ -t 0 ] && echo -it)

NODE_RUN = $(DOCKER) run --rm $(TTY_FLAGS) $(USER_FLAGS) \
	-v "$(CURDIR)":/app -w /app \
	-e HOME=/tmp \
	-e npm_config_cache=/app/.npm-cache \
	-e npm_config_update_notifier=false \
	-e BASE_PATH=$(BASE_PATH) \
	$(NODE_IMAGE)

.DEFAULT_GOAL := help
.PHONY: help install lock dev test build preview icons shell ci \
        image run stop clean distclean

help: ## Diese Hilfe
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | \
	  awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-11s\033[0m %s\n", $$1, $$2}'

node_modules: package.json package-lock.json
	$(NODE_RUN) npm ci --no-audit --no-fund
	@touch node_modules

install: node_modules ## Abhängigkeiten im Container installieren (npm ci)

lock: ## package-lock.json neu erzeugen/aktualisieren
	$(NODE_RUN) npm install --package-lock-only --no-audit --no-fund

dev: node_modules ## Dev-Server mit Hot Reload auf http://localhost:$(PORT)
	$(DOCKER) run --rm -it $(USER_FLAGS) -p $(PORT):5173 \
	  -v "$(CURDIR)":/app -w /app -e HOME=/tmp $(NODE_IMAGE) npm run dev

test: node_modules ## Unit-Tests (Vitest)
	$(NODE_RUN) npm test

build: node_modules ## Statische Seite nach ./dist bauen (BASE_PATH=/repo/ möglich)
	$(NODE_RUN) npm run build

preview: build ## Gebaute Seite lokal ansehen auf http://localhost:$(PORT)
	$(DOCKER) run --rm -it $(USER_FLAGS) -p $(PORT):4173 \
	  -v "$(CURDIR)":/app -w /app -e HOME=/tmp $(NODE_IMAGE) \
	  npm run preview -- --port 4173

icons: ## App-Icons neu erzeugen (public/icons)
	$(NODE_RUN) node scripts/make-icons.mjs

shell: ## Shell im Node-Container
	$(DOCKER) run --rm -it $(USER_FLAGS) -v "$(CURDIR)":/app -w /app -e HOME=/tmp $(NODE_IMAGE) sh

ci: test build ## Was die CI macht: Tests + Build

image: ## Produktions-Image (nginx) bauen
	$(DOCKER) build --build-arg BASE_PATH=$(BASE_PATH) -t $(IMAGE) .

run: image ## Produktions-Image starten auf http://localhost:$(WEB_PORT)
	$(DOCKER) run -d --rm --name $(APP) -p $(WEB_PORT):8080 $(IMAGE)
	@echo "läuft auf http://localhost:$(WEB_PORT)  (stoppen: make stop)"

stop: ## Laufenden Produktions-Container stoppen
	-$(DOCKER) stop $(APP)

clean: ## Build-Ergebnisse und node_modules löschen
	rm -rf dist node_modules .npm-cache

distclean: clean stop ## Zusätzlich das Docker-Image entfernen
	-$(DOCKER) rmi $(IMAGE)
