# Push TaskFlow to GitHub

## 1. One-time setup

```bash
git config --global user.name "Kushagra Gurudev"
git config --global user.email "your-github-email@example.com"
```

## 2. Create an empty repo on GitHub

github.com, then New repository, name `taskflow`. Leave README, .gitignore and license **unchecked**. Create it.

## 3. Create the commit history and push

From the project root (the folder containing `client/` and `server/`):

```bash
bash scripts/make-history.sh
git remote add origin https://github.com/<your-username>/taskflow.git
git push -u origin main
```

`make-history.sh` makes about a dozen small commits (`feat(auth): ...`, `feat(boards): ...`, `test(server): ...`) using your identity, instead of one giant commit.

GitHub does not accept your account password for pushes. Use a Personal Access Token (Settings, Developer settings, Personal access tokens, tick `repo`) when prompted, or sign in through Git Credential Manager, or use an SSH remote.

## 4. Check CI

Open the repo's Actions tab. The `CI` workflow runs the server tests against a Postgres service and the client tests and build. Add the green badge to the README once it passes.

## 5. Working on features afterwards (PR workflow)

```bash
git checkout -b feat/notifications
# edit code
git add .
git commit -m "feat(notifications): add due-date reminders"
git push -u origin feat/notifications
# open a Pull Request on GitHub, wait for CI, merge
git checkout main && git pull && git branch -d feat/notifications
```

## 6. After deploying

Put the live URL and a screenshot or GIF at the top of the README, and pin the repo on your GitHub profile.

## Resume bullets

- Built TaskFlow, a real-time Kanban platform with React, Node.js, PostgreSQL and Socket.io, where board changes sync instantly across all connected users.
- Designed JWT authentication with rotating refresh tokens and a three-level role-based access control layer enforced in Express middleware.
- Wrote Jest/Supertest integration tests and Vitest unit tests, containerised the stack with Docker Compose, and automated testing with GitHub Actions CI.
