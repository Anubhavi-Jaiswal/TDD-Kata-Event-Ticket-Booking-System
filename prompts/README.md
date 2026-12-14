# AI prompts

This project was built with **Claude Code** (model: Claude Opus 5.5) in the Claude desktop app, in one session (`83df8790-c918-41e7-8a72-b81e43809bb6`), on 13–14 December 2026.

The files below are the prompts I gave it, copied verbatim from the session record. Short follow-ups and casual chat are left out.

| # | File | When | What it did |
|---|---|---|---|
| 1 | [01-master-prompt.txt](01-master-prompt.txt) | Start | Defines the whole assessment: stack, roles, API, business rules, TDD process, commit rules, README and AI-documentation requirements, and phases 0–11. Claude answered with the Phase 0 blueprint ([docs/BLUEPRINT.md](../docs/BLUEPRINT.md)) and waited for approval. |
| 2 | [02-phase-prompts.txt](02-phase-prompts.txt) | Phases 1–9 | One short prompt per phase ("Approve, start Phase 1", "Start Phase 2", …). Each phase ran red → green → refactor → commit and ended with a summary of what was built and verified. |
| 3 | [03-finalization-prompt.txt](03-finalization-prompt.txt) | End of Phase 9 | Stops polishing and switches to finalization: a responsive check, real screenshots, the full verification run, the README and Git checks. |
| 4 | [04-deployment-and-submission-prompt.txt](04-deployment-and-submission-prompt.txt) | Submission | Makes the repo deployment-ready for Vercel + Render + managed PostgreSQL, completes the docs, reruns every check and commits. |

## How the prompts were used

- **The master prompt was the contract.** It required tests before code, no claims without command output, an AI co-author trailer on commits, and no secrets in Git, and every phase was held to it.
- **Phases were started one at a time,** so each one could be checked before the next began. The commit history shows the same order: 39 `(red)` test commits, each followed by the commit that made it pass.
- **The finalization and deployment prompts narrowed the scope,** from polishing to "finish, verify, document and hand off". They also asked for honesty: nothing claimed as done unless it was verified.

## Full session log

The complete session, including Claude's replies, tool calls and command output, is Claude Code's local session log (a JSON Lines file). It isn't committed because it contains local file paths, test-account passwords and session tokens printed during testing.
