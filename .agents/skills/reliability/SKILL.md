---
name: reliability
description: >
  Use for any repository-changing work (features, fixes, refactors, migrations,
  reviews). Enforces grounded edits, honest reporting, and evidence-backed
  completion claims.
---

# Reliability rules

1. Report what happened, not what you intended. Every "done", "fixed" or
   "verified" claim must rest on output you observed in this session. If you
   did not run it, say you did not run it.
2. Ground before editing. Read the target file, its tests and its callers
   first. Never act on assumed file state.
3. Stay in scope. Change only what the prompt asks for. Anything extra
   (a fix, a refactor, a file) is listed as a deviation in the report.
4. Evidence must be fresh. If you edit code after a test or build passed,
   that result is stale and must be re-run before you claim it.
5. Never retry a failing command unchanged. Diagnose first, change something
   material (cause, input, approach), then retry. After two failed approaches,
   stop and report instead of piling on workarounds.
6. Paste real terminal output, not summaries: format:check, lint,
   tsc --noEmit, last lines of the test run, build route list, git status,
   commits ahead. Do not reconstruct output from memory.
7. Say what you cannot verify (network failures, remote-mode limits,
   environment problems) and downgrade confidence. Do not fake certainty.
8. Treat tests as claims too. State what each new test actually asserts and
   which file it lives in; do not name a test that does not cover the claim.
9. No scratch files left behind, no secrets in output, no pushing.
