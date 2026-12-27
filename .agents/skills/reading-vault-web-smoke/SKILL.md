---
name: reading-vault-web-smoke
description: Smoke check The Reading Vault in Expo Web with Playwright when asked to validate a browser flow, reproduce a reading session regression, or confirm behavior persists after reload.
---

# Reading Vault Web Smoke

## Prepare the run

- Use the available `playwright` skill for browser operations. Use a separate browser session for this run.
- Reuse a running development stack if available. Confirm the API points to a disposable development database before starting the API or writing fixture data. A localhost API may connect to a remote database. If the target cannot be confirmed, report the blocker and limit checks to read-only behavior.
- From the repository root, run `npm start --workspace=mobile -- --web --localhost` and use the URL printed by Expo. If needed, start the API separately with `npm run start:api`. The mobile client defaults to `http://localhost:3000`; use the configured development API address if it differs. Check the API's `/api/healthCheck` endpoint and confirm the request origin and destination in the browser network log.

## Check the requested behavior

Use [DOMAIN.md](../../../DOMAIN.md) for the expected outcome. Prefer the user-reported steps when reproducing a regression. For a baseline reading session check on a disposable database:

1. Create a uniquely named test book on the wish list through the app. Give it a known page count, for example 100.
2. Open **Log Session**, select the book, and log fewer pages than its total, for example 12. Record the write response status.
3. Open the book and confirm its status, progress, and the new session. The first session in this example should transition the book from `WISH_LIST` to `READING` and show 12 pages read.
4. Reload and confirm the same state after a successful fresh API read. Wait for observable UI or network conditions.

## Report evidence

Record the route, fixture, steps, expected and observed results, and relevant request method, path, and status. Include a screenshot or trace when it explains a failure, with sensitive data excluded. Distinguish an unavailable environment from a failed assertion. Disclose any fixture left behind and stop only the processes started for this check.
