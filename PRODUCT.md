# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

People who keep a personal book library, track their reading over time, and plan what to read next.

## Product Purpose

The Reading Vault links a book catalog to reading sessions, progress, and statistics. A reader can record what they read, see how their habits change, and decide what to read next.

## Operating Context

Expo Web is the primary interface. Preserve existing native iOS and Android support when working in the shared React Native codebase. See the [approved product brief](productDecisionBrief.md) and the [visual guide](DESIGN.md).

## Capabilities and Constraints

- Readers can manage books, log sessions, review progress and statistics, and follow a reading route. Route progress reflects linked books and sessions.
- The AI tab offers reading recommendations and book or author analysis. Its output is advisory.
- [DOMAIN.md](DOMAIN.md) defines business rules, status transitions, and metric semantics. The interface presents those results without redefining them.

## Accessibility & Inclusion

Follow the repository's [accessibility guidance](.github/skills/mobile-accessibility/SKILL.md). Verify keyboard access in Expo Web and preserve touch and screen reader access in shared components.
