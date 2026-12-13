# AI conversation records

This folder is for the complete, unedited exports of every AI session used to build this project. Only credentials, personal information and local paths may be redacted.

| Session | Tool | Scope | File |
|---|---|---|---|
| `83df8790-c918-41e7-8a72-b81e43809bb6` | Claude Code (Claude Opus 5.5), Claude desktop app, Code tab | Phases 0–10: planning, backend, frontend, tests, docs; deployment configuration | _to be added by the author (steps below)_ |

The session is a single conversation; it was automatically summarised twice when its context filled up, and the original file keeps every message from before and after those summaries. It used no sub-agents.

## How to add the Claude Code session (author)

The export is added by hand because it must be reviewed first: it contains the author's email address, local file paths, a generated test-account password, and session tokens (JWTs) printed during checks.

1. **Wait until the session is finished,** so the export is complete.
2. **Get the original record:** Claude Code stores each session as a JSON Lines file, its original format, at
   `%USERPROFILE%\.claude\projects\<project-folder>\83df8790-c918-41e7-8a72-b81e43809bb6.jsonl`.
   The project folder is named after the repository's path (for this repository it starts with `C--Users-`).
   Copy it here in PowerShell, from the repository root:

   ```powershell
   Copy-Item "$env:USERPROFILE\.claude\projects\*TDD-Kata\83df8790-c918-41e7-8a72-b81e43809bb6.jsonl" prompts\claude-code-session.jsonl
   ```

3. **Optionally add a readable copy:** open the session in a terminal with `claude --resume 83df8790-c918-41e7-8a72-b81e43809bb6`, run `/export prompts/claude-code-session.txt`, and commit it next to the `.jsonl`.
4. **Redact before committing.** Replace each of these with `[REDACTED]` everywhere it appears in the copied files:
   - your email address and your name;
   - your Windows user folder in paths (`C:\Users\<you>` and `/c/Users/<you>`);
   - any password, including the generated test-account password;
   - every JWT (long strings starting `eyJ`).

   Then search the files for `password`, `secret`, `eyJ`, your email, and the values in your `backend/.env`, to confirm nothing is left.
5. **Commit** the redacted files, and update the table above.

Add any other AI tool you used (for example to write the master prompt) the same way, in its own original export format.
