---
name: The Reading Vault
description: Visual guide for the library, reading workflows, statistics, and AI recommendations.
colors:
  canvas: "#F8FAFC"
  surface: "#FFFFFF"
  ink: "#0F172A"
  secondary-ink: "#475569"
  muted-ink: "#64748B"
  divider: "#E2E8F0"
  action: "#2563EB"
  action-hover: "#1D4ED8"
  action-pressed: "#1E40AF"
  on-action: "#FFFFFF"
  danger: "#DC2626"
typography:
  page-title-compact:
    fontSize: "28px"
    fontWeight: 800
  page-title-split:
    fontSize: "32px"
    fontWeight: 800
  section-heading:
    fontSize: "18px"
    fontWeight: 700
rounded:
  action: "10px"
spacing:
  page-compact: "16px"
  page-medium: "24px"
  page-wide: "32px"
  page-ultra-wide: "40px"
components:
  primary-button:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.action}"
---

# The Reading Vault Visual Guide

## Overview

Build a quiet reading workspace. Book covers, titles, progress, and the next action carry the visual hierarchy. Start a UI task by identifying what the reader came to do, then read the existing screen and reuse its patterns. The [product context](PRODUCT.md) sets the scope.

| Surface                  | First thing the reader should find                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| Library and book detail  | A book's cover, title, progress, and the action relevant to its current status.                 |
| Add Book and Log Session | The fields needed for the task, errors beside the relevant fields, and a visible submit action. |
| Reading Route            | Progress at a glance, the next book, and the month-by-month plan.                               |
| Statistics               | The period and main metric first, with units and supporting detail close to the chart.          |
| AI recommendations       | The suggested book or author, the reason for the suggestion, and any available next action.     |

## Colors

Use [colors.ts](packages/mobile/constants/colors.ts) for screen surfaces, text, interactions, statuses, and feedback. Use the blue action color for the primary task and the existing status mapping for reading states. Pair color with a visible status label or message. Reserve red for destructive actions and errors. Read [theme.ts](packages/mobile/constants/theme.ts) for navigation theming and platform font stacks. Check contrast on the rendered surface, including disabled controls, tinted badges, and dark summary panels.

## Typography

Use the page and section hierarchy in [pageLayout.tsx](packages/mobile/components/ui/pageLayout.tsx). Keep book titles prominent, use secondary text for authors and context, and keep labels and units adjacent to figures. Start with the existing system fonts. Check long titles, large text, and wrapped labels at compact widths before introducing truncation.

## Layout

Use the shared canvas and padding in [layout.ts](packages/mobile/constants/layout.ts). Choose page columns using [useResponsiveLayout](packages/mobile/hooks/useResponsiveLayout.ts) and the available content width after the sidebar and padding.

| Viewport                 | Shell and content                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Below 1024 px            | Bottom tabs and a single content column by default. Compact and medium spacing come from the shared tokens. |
| 1024 to 1439 px on web   | Sidebar and a fluid canvas. Split content only when there is room to read and use both columns.             |
| 1440 px and wider on web | Wider sidebar and page gutters. Use the shared content thresholds for splits and dense grids.               |

Keep existing routes and navigation behavior. Review compact, desktop, and wide layouts on pages that change structure.

## Elevation & Depth

Use a border or a small change in surface color for grouping. Reserve stronger contrast or elevation for a meaningful summary or overlay. The [Reading Route hero](packages/mobile/components/route/readingRouteHero.tsx) is an existing example of a dark summary against the light canvas.

## Shapes

Use the radius of the component already serving the same purpose. Keep pill shapes for compact statuses and tags. Group sections with headings and spacing before reaching for another container.

## Components

### PageLayout

Reuse [PageContainer, PageScroll, PageHeader, SectionHeading, and FormSection](packages/mobile/components/ui/pageLayout.tsx) for screen structure. Use PageContainer when a virtualized list owns scrolling.

### ActionButton and ConfirmDialog

Use [ActionButton](packages/mobile/components/ui/actionButton.tsx) for primary and secondary actions. Keep the label clear and expose disabled or pending feedback. Use [ConfirmDialog](packages/mobile/components/ui/confirmDialog.tsx) to name an action and its consequence.

### BookStatusBadge and ProgressBar

Use [BookStatusBadge](packages/mobile/components/ui/bookStatusBadge.tsx) and [ProgressBar](packages/mobile/components/ui/progressBar.tsx). Include readable values wherever the task depends on them.

### Loading, empty, and error states

Start with the affected flow's existing patterns. For example, reuse the [Reading Route skeleton](packages/mobile/components/route/readingRouteSkeleton.tsx) on the route screen. Keep a recovery or next action visible when available.

## Do's and Don'ts

- Use real book content and representative progress values in design reviews. Design for missing covers and long titles.
- Give each task one clear primary action. Show useful defaults and keep controls stable during loading.
- Check visible keyboard focus, meaningful control names, contrast, overflow, and whether feedback is understandable without color.
- Keep decoration subordinate to reading content. Remove badges, nested panels, or repeated headings that add no information.
- When verification is in scope, use Playwright on Expo Web. Start with a compact and a desktop capture, then check loading, empty, error, and populated states relevant to the change. For a reading session write, use the [web smoke skill](.agents/skills/reading-vault-web-smoke/SKILL.md) and its development database requirement.

For a focused design review in Codex, start with `$impeccable critique the Reading Route screen`. Use `audit` to check accessibility and responsive behavior, and `polish` for a refinement pass within the requested scope.
