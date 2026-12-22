# Suruchi design system

The component gallery at `/components` is the reference for variants and sample states. Screens should reuse these tokens and components rather than define their own palette.

## Theme

- **System** follows the operating system. **Light** and **Dark** override it for the current browser. The choice is local, not tied to an account.
- Set colors by purpose: `--background` for the page, `--surface` for cards, `--surface-subtle` for nested content, `--text` and `--muted` for copy, and `--border` and `--control-border` for separation and controls.
- Pair status text with its soft background (`--positive` and `--positive-soft`, for example). Never use color alone to communicate a status. Chart series use the themed `--chart-*` palette along with text labels and an accessible data representation.
- Use the shared focus ring, radius, and spacing tokens. Typography is DM Sans; financial figures use tabular numerals.

## Motion

- Wrap animated route groups in `MotionProvider`. Use `Reveal` for a short one-time fade and lift after a component first enters view; keep important content visible before hydration.
- Use numeric values and a serializable format preset for opt-in metric count-ups. Animate KPI figures, not every cell or chart label.
- Use the shared `Button` for native press behavior and light visual feedback. Keep animation out of keyboard focus management, filtering, and data updates.
- Reduced motion renders the final state without count-ups or slide animations. Components must remain functional if animation is disabled.

No Supabase or dashboard state is needed to use these components.
