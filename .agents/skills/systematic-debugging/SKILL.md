---
name: systematic-debugging
description: Diagnose bugs and failing checks in The Reading Vault before proposing fixes, especially across Expo Web, the API, and PostgreSQL.
license: MIT
metadata:
  upstream: https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills/systematic-debugging
---

# Systematic Debugging

Adapted from the four-phase [Superpowers skill](https://github.com/obra/superpowers/blob/522986dabe61efd8bee711a6ffe30df679cf6195/skills/systematic-debugging/SKILL.md). Follow [AGENTS.md](../../../AGENTS.md) and use [DOMAIN.md](../../../DOMAIN.md) for expected behavior.

1. **Reproduce and locate.** Record the runtime, inputs, expected outcome, and actual outcome. For a screen mutation, check whether the browser sends a request, what the API returns, and what a fresh read shows. Trace the first mismatch through the relevant route, controller, service, model, or repository. Use logs and status codes with sensitive values removed. Use `reading-vault-web-smoke` for an authorized browser check.
2. **Compare with a working path.** Try a known good input, a related flow, or another supported platform. Inspect relevant recent changes. If a fresh read is correct but the browser is stale, check React Query keys and invalidation. If a fresh read is wrong, trace persistence and transaction behavior.
3. **Test one hypothesis.** State the suspected cause and what would disprove it. Change one variable at a time. Prefer a narrow observation over a speculative edit. Remove temporary instrumentation before delivery.
4. **Fix and verify within scope.** Make the smallest change at the layer that owns the behavior. When verification is in scope, repeat the original reproducer and run the relevant checks. Use [api-testing](../../../.github/skills/api-testing/SKILL.md) for API test work. Report the cause, supporting evidence, and any check you could not perform.
