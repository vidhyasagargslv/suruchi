# Suruchi component library

[Documentation](README.md) · [Shared UI RFC](rfcs/0015-design-system.md) · [Theme and motion RFC](rfcs/0016-motion.md)

Run `npm run dev` and open [the gallery](http://localhost:3000/components). It uses local examples. The production route returns 404.

## Where components live

| Location | Responsibility |
| --- | --- |
| `src/components/ui` | Buttons, fields, search, dropdowns, tabs, avatars, icons, feedback, stats, row loading, lists, dialogs and modal motion |
| `src/components/brand.tsx`, `theme`, `motion` | Brand mark, theme controls and animation provider |
| `src/features/tally/components` | Reporting period, snapshot date, overdue status, report summary, loading layouts, CSV export, user creation and sidebar artwork |
| `src/app/sign-in` | Sign-in form, workshop artwork and device-aware effects |
| `src/features/tally/analytics` | Interactive charts, rankings, invoice presentation and query hooks |
| `src/features/tally/outstanding` | Aging breakdown, balance filtering and party details |
| `src/app/components` | Development gallery and local fixtures |

Keep shared UI independent of Tally data, routes and authentication. Pass formatted values and callbacks into controls. Keep one-off compositions with their consumers. Add a live example to the gallery when adding a reusable control.

## Rendering and interaction

- The dashboard and preview route use the scoped `.suruchi` styles. `src/features/tally/suruchi.css` is the ordered import list. Keep the responsive rules and motion overrides in cascade order. Put account-specific sizing in `styles/account.css` and aging legend breakpoints in `outstanding/aging-breakdown.css`. Import gallery-only styles from the demo component. The sign-in controls use CSS Modules independently.
- Use `Dropdown` for one choice and `Tabs` for visible choices. Give each a descriptive label. `PeriodControl` uses the reporting periods from the Tally contract.
- Keep animated controls inside `MotionProvider`. Preserve each tab group's layout ID, reserved bold label width and reduced-motion behavior.
- Mount `Modal` while open. The component handles native focus management, Escape, backdrop clicks and exit timing. Provide a title and an onClose callback. Use the sheet variant for mobile bill details.
- Keep report requests in containers. For example, `InvoiceDetails` starts the query on expansion. `InvoiceDisclosure` and `InvoiceLines` render either real data or gallery fixtures.
- Use the shared money and compact date formatters in `src/features/tally/format.ts`. Keep decimal values as strings until display. Apply `.money` to each displayed amount for Inter Medium (500) with tabular numerals. Keep labels outside the amount and use bold DM Sans for report headings.
- Use [Amount](../src/components/ui/amount.tsx) for long currency values. Enable `fit` where space is limited. Preserve the currency symbol, grouping and decimal digits. DM Sans Variable is the default interface typeface. Reserve Georgia for the Suruchi wordmark.
- Keep the [workshop](../src/app/sign-in/sign-in.module.css) and form separated by a responsive gap. The desktop illustration is capped at 500 pixels and can shrink on short screens. The [sidebar scene](../src/features/tally/components/golden-countryside.css) occupies leftover space at widths of 1,051 pixels or more. It disappears below 155 pixels of remaining height.

## Visual regression checks

Run in light and dark mode at 320, 390, 768 and 1280 CSS pixels.

- On Dashboard, compare the chart legend with both bar colors. Hover or focus a pair and check the active navigation highlight.
- On Receivables and Payables, check the entire search placeholder, long party names, the sort arrow and both amounts. At 320 pixels the filters should stack.
- On Sales, check that a long invoice number wraps beside the amount. Expand and collapse the row.
- On Purchases, hover the ring and focus the corresponding material buttons. Check the center value, the unlisted remainder and the drill-down dialog.
- On sign-in, check the form and validation text at high zoom and on a short screen. Verify theme changes in both directions and confirm the form stays usable with reduced motion.
- On the development modal test page, check for horizontal scrolling. Open the invoice list, press Escape and verify focus returns to the opener.
