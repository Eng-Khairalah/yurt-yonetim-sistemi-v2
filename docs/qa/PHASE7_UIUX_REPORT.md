# Phase 7 UI/UX report

- **Date:** 13 December 2026 (Europe/Istanbul)
- **Review database:** `YYS_Demo_Realistic`
- **Human-review URL:** <http://localhost:5174>

## Findings and corrections

| Finding | Root cause | Correction | Result |
| --- | --- | --- | --- |
| YYS-UX-011 — Historical dates took many month clicks | The shared calendar exposed only previous/next month navigation. | Added direct Turkish month selection and a four-digit year field, local text entry, leap/month-length validation, context-specific bounds, Monday-first weekdays, focus-managed arrow/Home/End/PageUp/PageDown/Enter/Escape navigation, optional clear, and theme-aware popup positioning. Student birth dates are optional, limited to 1900 through the current UTC date, and stored as SQL `DATE` to avoid timezone shifts. | PASS. Browser selected 15 April 2003 directly, then selected 16 April with keyboard navigation. Invalid 29 February 2003 was rejected and 29 February 2004 accepted. Popup bounds passed at 360, 390, 768, 1024, 1440, and 1920 px. |
| YYS-UX-012 — Sidebar labels and groups were too small | Navigation sizing inherited compact defaults. | Raised labels to 15 px, group titles to 13 px, icons to 20 px, and rows to 46 px; kept the desktop rail at 264 px, with responsive widths and a scrollable nav region. Existing role filters and routes remain in place. | PASS. Desktop and 360 px mobile drawer screenshots show the refreshed navigation. |
| YYS-UX-013 — Page text and operational labels were hard to scan | Several components used 9–13 px text and pale secondary colors. | Added shared spacing/type tokens; set page titles to 26–30 px, section headings to 20 px, body/forms to 15 px, table text to 14 px, and secondary labels to at least 13 px. Kept the existing Inter/system font stack, so no external font dependency was added. | PASS. Turkish labels including “En uzun izin süresi” render without clipping in the settings view. |
| YYS-UX-014 — Settings and data views felt crowded | Setting labels, help text, values, and actions shared unstructured rows. | Added separated setting cards, readable descriptions, aligned numeric inputs/actions, larger card/form spacing, and consistent responsive wrapping. Table frames retain horizontal overflow locally rather than widening the page. | PASS. User administration, system settings, student registration, and tables were visually checked. |
| Theme readability — muted text and chart controls needed stronger contrast | Light secondary colors were below 4.5:1, and dark primary controls used a bright blue behind white text. | Darkened shared light-theme secondary text, made chart grid/ticks and tooltips theme-aware, and changed dark primary/selected controls to a deeper blue. | PASS for the measured tokens: light secondary text 5.31:1, light primary control 6.67:1, dark secondary text 9.85:1, and dark primary control/selected day 5.17:1. |

The contrast ratios are calculations for the shared secondary-text and primary-control colors against their theme surfaces. They are targeted checks, not a complete WCAG audit of every page, chart, status color, or disabled control.

## Browser evidence

- [Before/after evidence index](EVIDENCE_INDEX.md)
- [Light dashboard and desktop sidebar](../screenshots/phase7/after/dashboard-light.png)
- [Direct year/month calendar for April 2003](../screenshots/phase7/after/student-date-picker-2003.png)
- [Dark calendar](../screenshots/phase7/after/student-date-picker-dark.png)
- [Student registration form](../screenshots/phase7/after/student-registration.png)
- [Student table](../screenshots/phase7/after/students-table.png)
- [User management and leave policy settings](../screenshots/phase7/after/users-and-settings.png)
- [Dark dashboard](../screenshots/phase7/after/dashboard-dark.png)
- [Mobile navigation drawer](../screenshots/phase7/after/mobile-navigation.png)

The screenshots use fictional records from the realistic demo database. The date-picker test opened but did not submit a student form.

## Data preservation

The Phase 7 schema/procedure/index migrations were applied to `YYS_Demo_Realistic`; they did not alter business rows. Final counts match the Phase 6 dataset: 450 students, 5,410 fees, 3,238 payments, 10,020 access logs, 480 placements, and 21,146 audit logs. The Phase 7 regression suite ran against `YYS_Phase7Test`; stress reads ran against `YYS_StressTest`.
