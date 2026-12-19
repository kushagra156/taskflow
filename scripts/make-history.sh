#!/usr/bin/env bash
# Creates a clean, step-by-step commit history using YOUR git identity.
# Run once from the repo root, before the first push:  bash scripts/make-history.sh
set -e

git rev-parse --git-dir >/dev/null 2>&1 || git init -b main
git config user.name >/dev/null || { echo "Set your identity first: git config --global user.name / user.email"; exit 1; }

step() { # step "message" paths...
  msg="$1"; shift
  git add "$@" 2>/dev/null || true
  git diff --cached --quiet || git commit -q -m "$msg"
}

step "chore(server): scaffold Express project and Prisma schema" \
  .gitignore server/package.json server/package-lock.json server/.env.example server/prisma \
  server/src/config.js server/src/prisma.js server/src/utils/httpError.js
step "feat(auth): add register, login, refresh-token rotation and logout" \
  server/src/middleware/auth.js server/src/middleware/validate.js server/src/middleware/error.js server/src/routes/auth.js
step "feat(realtime): add Socket.io rooms and activity logging" \
  server/src/sockets server/src/utils/activity.js
step "feat(boards): add board CRUD, members and role-based access control" \
  server/src/middleware/rbac.js server/src/routes/boards.js server/src/routes/lists.js
step "feat(cards): add card CRUD, comments, search and position reordering" \
  server/src/routes/cards.js server/src/app.js server/src/server.js
step "test(server): add auth and board integration tests" \
  server/tests
step "chore(client): scaffold React app, API client and drag-and-drop helpers" \
  client/package.json client/package-lock.json client/vite.config.js client/index.html client/.env.example \
  client/src/api client/src/lib client/src/main.jsx client/src/App.jsx client/src/index.css
step "feat(client): add login, register and boards pages" \
  client/src/pages/AuthPage.jsx client/src/pages/BoardsPage.jsx
step "feat(client): add kanban board with drag-and-drop and live sync" \
  client/src/components client/src/pages/BoardPage.jsx
step "chore: add Docker setup" \
  docker-compose.yml server/Dockerfile server/.dockerignore client/Dockerfile client/nginx.conf client/.dockerignore
step "ci: run server and client tests on push" \
  .github
step "docs: add README and project scripts" \
  README.md docs scripts
step "chore: add remaining project files" .

git log --oneline
