# Project instructions

- Never run `npm run dev` or any watch mode. Only run commands that finish.
- Never run Git commands. The user commits manually.
- Before each user commit, the user must run `git status` and verify `.env`, `node_modules`, and any `.db` files are not listed. Copilot must not run Git commands.
- Follow `ARCHITECTURE.md` and do only the part the user asks for, then stop.
- Never fake test results; show the real output.
