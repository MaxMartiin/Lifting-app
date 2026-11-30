## Rules for agents
1. Read docs/ARCHITECTURE.md and docs/STATUS.md before changing anything. If a change contradicts the architecture doc, update the doc in the same PR.
2. One milestone at a time. Start each with a short plan and wait for Max's OK. Commit after each working piece.
3. Before any schema change, remind Max to back up the Postgres database (he has lost data to a bad deploy before), then write an Alembic migration. If Alembic isn't set up, say so before doing anything.
4. Don't break existing endpoints. Check every caller before changing one.
5. Commands are Windows PowerShell, run natively, never WSL. Write and edit files with the Edit/Write tools, not PowerShell Set-Content (PowerShell 5.1 adds a byte-order mark and mangles characters like → and …).
6. Never print or commit secrets. Public values (Vercel URLs, VAPID public keys and similar) are fine.
7. Do everything you can yourself: git, gh, npm, builds, lint, and checking the running app in Chrome. Hand Max only
<!-- Rule 7 was cut off in the message that defined these rules. Max: supply the rest and replace this comment. -->
