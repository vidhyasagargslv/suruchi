# Suruchi component library

Run `npm run dev` and open [the gallery](http://localhost:3000/components). It uses local examples. The production route returns 404.

## Where components live

| Location | Responsibility |
| --- | --- |
| `src/components/ui` | Buttons, fields, search, dropdowns, tabs, avatars, icons, feedback, stats, row loading, lists, dialogs and modal motion |
| `src/components/brand.tsx`, `theme`, `motion` | Brand mark, theme controls and animation provider |
| `src/features/tally/components` | Reporting period, snapshot date, overdue status, report summary, loading layouts, CSV export and ghee animation |
| `src/features/tally/analytics` | Interactive charts, rankings, invoice presentation and query hooks |
| `src/features/tally/outstanding` | Aging breakdown, balance filtering and party details |
| `src/app/components` | Development gallery and local fixtures |

Keep shared UI independent of Tally data, routes and authentication. Pass formatted values and callbacks into controls. Keep one-off compositions with their consumers. Add a live example to the gallery when adding a reusable control.

## Rendering and interaction

- The dashboard and preview route use the scoped `.suruchi` styles. `src/features/tally/suruchi.css` is the ordered import list. Keep the responsive rules and motion overrides in cascade order. The sign-in controls use CSS Modules independently.
- Use `Dropdown` for one choice and `Tabs` for visible choices. Give each a descriptive label. `PeriodControl` uses the reporting periods from the Tally contract.
- Keep animated controls inside `MotionProvider`. Preserve each tab group's layout ID, reserved bold label width and reduced-motion behavior.
- Mount `Modal` while open. The component handles native focus management, Escape, backdrop clicks and exit timing. Provide a title and an onClose callback. Use the sheet variant for mobile bill details.
- Keep report requests in containers. For example, `InvoiceDetails` starts the query on expansion. `InvoiceDisclosure` and `InvoiceLines` render either real data or gallery fixtures.
- Use the shared money and compact date formatters in `src/features/tally/format.ts`. Keep decimal values as strings until display. Apply `.money` to each displayed amount for Inter Medium (500) with tabular numerals. Keep labels outside the amount and use bold DM Sans for report headings.

## Visual regression checks

Run in light and dark mode at 320, 390, 768 and 1280 CSS pixels.

- On Dashboard, compare the chart legend with both bar colors. Hover or focus a pair and check the active navigation highlight.
- On Receivables and Payables, check the entire search placeholder, long party names, the sort arrow and both amounts. At 320 pixels the filters should stack.
- On Sales, check that a long invoice number wraps beside the amount. Expand and collapse the row.
- On the development modal test page, check for horizontal scrolling. Open the invoice list, press Escape and verify focus returns to the opener.
