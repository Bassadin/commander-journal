# Design system

This guide describes the visual language of the Commander Journal frontend (`apps/frontend`): its design tokens, the shadcn-vue primitives, how pages are composed, and the lint rules that keep new work consistent. It documents what the app does today. Where the current design is inconsistent, the [known gaps](#known-gaps) section says so instead of pretending otherwise.

## Where styles live

All styles are plain CSS on top of Tailwind CSS 4. [`src/style.css`](../apps/frontend/src/style.css) is the entry point. It imports Tailwind and the files below in this order, and the order matters for the cascade:

| File                                                                  | Contents                                                                                                             |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [`styles/tokens.css`](../apps/frontend/src/styles/tokens.css)         | **The single source of truth.** Every color, font stack, shadow, z-index and layout size, plus the Tailwind mapping. |
| [`styles/base.css`](../apps/frontend/src/styles/base.css)             | Element defaults on top of Tailwind's preflight (body font, form element fonts, default border color).               |
| [`styles/layout.css`](../apps/frontend/src/styles/layout.css)         | App shell, sidebar, top bar, page heading, eyebrow, loading/error states, footer.                                    |
| [`styles/components.css`](../apps/frontend/src/styles/components.css) | Patterns shared by several views: mana pips, deck avatars, tables, result badges, form controls, the deck combobox.  |
| [`styles/dashboard.css`](../apps/frontend/src/styles/dashboard.css)   | Metric tiles, section cards, the activity chart and deck performance list.                                           |
| [`styles/games.css`](../apps/frontend/src/styles/games.css)           | Game history filters and CSV transfer.                                                                               |
| [`styles/decks.css`](../apps/frontend/src/styles/decks.css)           | Deck library and deck editor.                                                                                        |
| `<style scoped>` blocks                                               | Styles used by only one component, such as the chart tooltip in `MonthlyActivityChart.vue`.                          |
| [`components/ui/`](../apps/frontend/src/components/ui)                | shadcn-vue primitives, styled with Tailwind utilities.                                                               |

All app stylesheets are unlayered, so they override Tailwind utilities (which live in `@layer utilities`) regardless of specificity. That is how a class such as `.metric-grid [data-slot='card']` can restyle a `Card` without `!important`.

## Tokens

Tokens are CSS custom properties on `:root` in `tokens.css`. Use them as `var(--token)` in CSS. Color tokens are also mapped to Tailwind in the `@theme inline` block, so `--primary` is available as `bg-primary`, `text-primary`, `border-primary` and so on.

The app has a light and a dark theme. The light values live on `:root`; the `.dark` block below them overrides colors and shadows. `useTheme()` (`src/lib/theme.ts`) puts the `dark` class on `<html>` when the user picks Dark in the top bar's theme button, or keeps System and the OS is dark; an inline script in `index.html` does the same before the first paint. The sidebar tokens have no dark override because the sidebar is always dark. When you add a color token, give it a dark value too, and check both themes.

### Color

Colors use `oklch()`. The neutrals are tinted green (hue 145–155), which gives the app its forest-green character. Text and surface tokens come in pairs: put `-foreground` text on the matching background.

**Surfaces and text.** These are the shadcn-vue semantic tokens. The primitives use them, and most app styles do too.

| Token                                    | Use                                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `--background` / `--foreground`          | Page background and default text.                                                                 |
| `--card` / `--card-foreground`           | Card surfaces (white).                                                                            |
| `--popover` / `--popover-foreground`     | Dialogs, menus, tooltips (white).                                                                 |
| `--primary` / `--primary-foreground`     | Primary buttons, active states, the "games" chart series. Deep green.                             |
| `--secondary` / `--secondary-foreground` | Secondary buttons, metric icon tiles, the selected deck in the library.                           |
| `--muted` / `--muted-foreground`         | Quiet surfaces (segmented control track, check rows) and secondary text: hints, captions, labels. |
| `--accent` / `--accent-foreground`       | Hover and keyboard highlight in option lists.                                                     |
| `--destructive`                          | Errors, invalid fields, destructive buttons.                                                      |
| `--border`, `--input`, `--ring`          | Dividers and card borders; form control borders; focus rings and selection outlines.              |

**App-specific colors.**

| Token                                                                      | Use                                                                                                |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `--cta`, `--cta-foreground`, `--cta-hover`                                 | The mint call-to-action: **Log game** and the floating **+** button. Use it for that action only.  |
| `--link`                                                                   | Inline text links (decklist, EDHREC) and checkbox accent color.                                    |
| `--eyebrow-foreground`                                                     | The small uppercase label above headings.                                                          |
| `--metric-icon-foreground`, `--highlight`, `--highlight-foreground`        | Metric tile icons; the yellow-green highlight marks the win-rate tile.                             |
| `--success`                                                                | Inline confirmation text such as "Saved".                                                          |
| `--win-foreground`, `--win-surface`, `--loss-foreground`, `--loss-surface` | Win and loss badges.                                                                               |
| `--win-selected*`, `--loss-emphasis`, `--loss-selected*`                   | The Win/Loss segmented control in the game dialog.                                                 |
| `--chart-games`, `--chart-wins`                                            | Chart series and their legend swatches. `--chart-games` is `--primary`.                            |
| `--sidebar*`, `--brand-mark*`                                              | The dark sidebar: text levels, hover/active item, borders, the season card and its progress bar.   |
| `--overlay`                                                                | The dimmed backdrop behind the phone navigation drawer.                                            |
| `--deck-avatar-surface`, `--deck-avatar-foreground`                        | The green gradient monogram tiles for decks.                                                       |
| `--mana-{w,u,b,r,g,c}`, `--mana-*-foreground`, `--mana-pip-border`         | Mana pips, matching the printed Magic colors. Only for color identity, never as general UI colors. |

### Typography

| Token            | Value                                         | Use                                                                  |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- |
| `--font-body`    | `Inter, ui-sans-serif, system-ui, sans-serif` | Everything, set once on `body`.                                      |
| `--font-display` | `Georgia, serif`                              | Big numbers in metric tiles and deck avatar monograms. Nowhere else. |

The type scale is dense and small, built for a data-heavy dashboard. Font sizes are written in `px` in the stylesheets and are not tokens yet. Use the existing steps instead of introducing new ones:

| Size                     | Weight  | Use                                                                                             |
| ------------------------ | ------- | ----------------------------------------------------------------------------------------------- |
| `clamp(30px, 4vw, 43px)` | 500     | Page title (`.page-heading h1`), letter-spacing `-0.035em`. 32px below 720px, 29px below 470px. |
| 30px                     | 500     | Metric tile value, in `--font-display`.                                                         |
| 26–28px                  | 600     | Large figures inside analytics cards.                                                           |
| 20px                     | 650     | Metric tile value that is a name (`.metric-name`).                                              |
| 14–15px                  | 500     | Card titles; page subtitle. Buttons use Tailwind `text-sm` (14px).                              |
| 12–13px                  | 400–600 | Navigation, dialog controls, form errors, check-row titles.                                     |
| 10–11px                  | 400–650 | Table cells, secondary lines, captions, tooltips, small links.                                  |
| 9px                      | 400–650 | Table headers (uppercase, `0.06em` tracking), legends, field hints, footer.                     |
| 10px uppercase           | 750     | Eyebrow labels (`.eyebrow`, `0.13em` tracking).                                                 |

Inside the dialog and forms, the shadcn-vue primitives use Tailwind's text scale (`text-sm`, `text-xs`).

### Spacing and layout

- Content is centered at a maximum of `--content-width` (1220px), with 34px side gutters on desktop and 16px on mobile.
- The sidebar is `--sidebar-width` (236px) and the sticky top bar is `--topbar-height` (66px).
- Dashboard cards sit 14px apart. Games and Decks sections sit 1.5rem apart (`.games-page`, `.decks-page`).
- Section cards use 19px 20px 14px header padding and 20px content padding.
- Form fields stack with Tailwind `gap-2` inside a field and `gap-5` between fields in the game dialog.
- Breakpoints: 1000px (grids collapse to fewer columns), 720px (sidebar becomes a drawer, single-column forms) and 470px (single-column metrics). The game dialog uses Tailwind's `sm:` (640px).

Spacing is written in `px` and Tailwind's spacing scale. It is not tokenized.

### Radius

shadcn-vue primitives use Tailwind's radius scale: `rounded-lg` for buttons and inputs, `rounded-xl` for cards and the dialog, `rounded-4xl` for badges. App styles use fixed values; reuse the closest existing one:

| Radius     | Use                                                              |
| ---------- | ---------------------------------------------------------------- |
| 50%, 999px | Mana pips, pill labels (`.deck-bracket`), the floating + button. |
| 14–16px    | Sidebar season card, empty/error state panels.                   |
| 9–11px     | Navigation items, list rows, menus, check rows, avatars, icons.  |
| 7–8px      | Selects, popovers, tooltips, options inside a menu.              |
| 2–5px      | Chart bars and legend swatches.                                  |

### Elevation

Shadows are tokens. Set `box-shadow` to one of them, never to a hand-written value.

| Token                                                   | Use                                                             |
| ------------------------------------------------------- | --------------------------------------------------------------- |
| `--shadow-card`                                         | The barely-there lift of dashboard and history cards.           |
| `--shadow-segment`                                      | The selected segment of a segmented control.                    |
| `--shadow-win-selected`, `--shadow-loss-selected`       | Tinted versions for the Win/Loss control.                       |
| `--shadow-tooltip`, `--shadow-popover`, `--shadow-menu` | Chart tooltip; card-name suggestions; deck combobox menu.       |
| `--shadow-dialog`                                       | The game dialog.                                                |
| `--shadow-drawer`                                       | The mobile sidebar drawer.                                      |
| `--shadow-focus`, `--shadow-selected`                   | Focus halo for native selects; selected color choice.           |
| `--shadow-indicator`, `--shadow-indicator-sidebar`      | The 3px left-edge marker on the selected list item or nav item. |
| `--shadow-brand-mark`                                   | The inset outline of the crown logo.                            |

Tailwind's `shadow-sm` and `shadow-lg` are also used on the two CTA buttons.

### Stacking order

| Token                 | Value | Use                                                                            |
| --------------------- | ----- | ------------------------------------------------------------------------------ |
| `--z-raised`          | 1     | An icon positioned over its input.                                             |
| `--z-topbar`          | 20    | Sticky top bar.                                                                |
| `--z-tooltip`         | 25    | Chart tooltip.                                                                 |
| `--z-sidebar`         | 30    | Sidebar. The floating + button uses `z-30`.                                    |
| `--z-drawer-backdrop` | 31    | The dimmed page behind the open phone drawer; it covers the floating + button. |
| `--z-drawer`          | 32    | The sidebar when it opens as the phone drawer.                                 |
| `--z-notice`          | 35    | The "New version available" notice (`UpdateNotice.vue`).                       |
| `--z-popover`         | 40    | Card-name suggestions.                                                         |
| `--z-menu`            | 60    | Deck combobox menu, which must sit above the dialog (`z-50`).                  |

## Primitives

The shadcn-vue primitives in [`src/components/ui`](../apps/frontend/src/components/ui) come from the shadcn-vue CLI (`components.json`: style `reka-nova`, base color `neutral`, Lucide icons). Treat them as vendored: restyle them from app CSS or with props, and keep edits to the files themselves rare so that regenerating them stays easy. Add a new primitive with the shadcn-vue CLI rather than hand-writing one.

| Primitive                                                                                       | Use it for                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                                                                        | Every clickable action. `default` for the main action in a form or dialog (Save game, Save deck). `outline` for secondary actions (Export, Import, Cancel, pagination, Try again). `ghost` for low-emphasis actions in headers and the mobile menu toggle. `destructive` only for confirming a delete. `size="sm"` for compact rows such as the date presets; `size="icon"` for icon-only buttons, always with `aria-label`. The **Log game** CTA is a `Button` with `bg-cta text-cta-foreground`. Use `as="a"` or `as-child` for links that look like buttons. |
| `Badge`                                                                                         | Short static labels. `outline` for scope labels in card headers ("Lifetime", "Last 7 months") and archived state. `secondary` for the Commander bracket. Game results use `GameResultBadge`, which adds `.result-win` / `.result-loss`.                                                                                                                                                                                                                                                                                                                         |
| `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardAction` | Every content section on a page. Put an `.eyebrow` and a `CardTitle` in the header, with a `Badge` or ghost `Button` on the right.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `Dialog` and its parts                                                                          | Focused tasks that should not leave the page: logging or editing a game, CSV import, delete confirmation. Always include `DialogTitle` and `DialogDescription`.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Input`, `Textarea`, `Label`                                                                    | Text fields. Wrap them in `FormField` or `FormInput`, which pair the label, `aria-invalid`, `aria-describedby` and the `.form-error` message.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `Progress`                                                                                      | Win-rate bars in the deck performance list and the sidebar season card.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `Separator`                                                                                     | A full-width rule between page regions, as above the Overview footer, when spacing alone is not enough.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

There is no select, checkbox or combobox primitive yet. The app uses:

- native `<select class="form-select">` for filters and sorting,
- `.check-row` (a label wrapping a native checkbox, a title and a hint) for boolean options,
- `.segmented-control` for a two-way choice such as Win/Loss,
- the `.deck-combobox` pattern in `LogGameDialog.vue` and `CardNameAutocomplete.vue` for searchable pickers.

Reuse these before adding a new pattern.

## Composition patterns

**Page.** Each view is a `<main>` that starts with a `.page-heading`: an `.eyebrow`, an `h1`, a one-sentence description and optionally actions or a date on the right. Below it come either a `.state-panel` (loading, with a spinning `RefreshCwIcon`, or `.error-state` with a **Try again** button) or the content.

**Sections.** Content is a stack of `Card`s. Use a CSS grid for side-by-side cards (`.metric-grid`, `.analytics-grid`, `.deck-manager`) and collapse it at the breakpoints above. Card headers are a row: eyebrow and title on the left, a scope `Badge` or a ghost `Button` on the right.

**Metric tiles.** A `Card` inside `.metric-grid` with a muted `CardTitle`, a `.metric-icon` tile, a large value in `--font-display` and a `<small>` caption.

**Tables.** Wrap tables in `.table-scroll`. Headers are uppercase 9px muted text, rows are separated by `--border`, and the deck column uses `GameDeckCell` (avatar, name and mana pips). Long notes use `.notes-cell`, which truncates and hides below 720px. Show `.empty-history` when there are no rows.

**Forms.** Lay out fields with Tailwind grids (`grid gap-5`, `sm:grid-cols-2`) or `.form-grid`. Every field has a visible label. Errors appear under the field in `.form-error` and mark the control with `aria-invalid`. Field hints use `.field-hint`. Put the submit button last, aligned right (`DialogFooter`, `.editor-actions`).

**Lists with selection.** Rows are full-width buttons (`.library-deck`, `.deck-combobox-option`) with `--muted` on hover, `--secondary` or `--accent` when selected, and `--shadow-indicator` for the current item.

**Floating controls and safe areas.** `index.html` sets `viewport-fit=cover`, so the page reaches under notches, rounded corners and system bars, which matters most in the installed app. The app shell in `layout.css` pads the sidebar, top bar and main column with `env(safe-area-inset-*)`, and anything `position: fixed` must add the matching inset to its offset, as `.floating-log-game` (the + button) and `.update-notice` do. The insets are 0 in a normal browser tab.

**Update notice.** `UpdateNotice.vue` appears at the bottom left when a new service worker is waiting: a popover-colored panel with `--shadow-menu`, a default `Button` labeled **Reload** and a ghost icon button to dismiss it. It has `role="status"`, so screen readers announce it without moving focus.

**Color identity.** Always show deck colors with `ManaPips` and name them with the helpers in `lib/colors.ts`. Never use mana colors for anything else.

## Do's and don'ts

**Do**

- Use a token for every color, font family, shadow and z-index: `var(--muted-foreground)` in CSS, `text-muted-foreground` in templates.
- Prefer the semantic token over a look-alike: a quiet label is `--muted-foreground`, not a specific grey.
- Reuse an existing pattern class (`.state-panel`, `.check-row`, `.form-select`) before writing a new one.
- Put styles shared by views in `components.css`, view-specific styles in that view's file, and single-component styles in a scoped `<style>` block.
- Keep CTA mint for the log-game action and mana colors for color identity.
- Give icon-only buttons an `aria-label`, and pair every input with a label.

**Don't**

- Don't write raw colors (`#fff`, `rgb()`, `oklch()`, `white`) outside `tokens.css`.
- Don't use Tailwind palette colors (`bg-emerald-300`, `text-white`) or arbitrary values (`text-[13px]`, `w-[calc(...)]`, `[mask-type:alpha]`) in app templates. Add a token or a class instead.
- Don't use static `style="..."` attributes. Bound styles for computed values, like chart bar heights, are fine.
- Don't hand-write `box-shadow` values or z-index numbers in CSS.
- Don't edit `components/ui` to change one screen. Override from app CSS (for example `.recent-card [data-slot='card-header']`) or pass a `class`.
- Don't reach for `!important` to beat Tailwind: unlayered app CSS already wins over utilities.

## Adding or changing a token

1. Add the custom property to the right group in `:root` in `tokens.css`. Name it by role (`--loss-surface`), not by appearance (`--light-red`).
2. If templates need it as a Tailwind utility and it is a color, add `--color-<name>: var(--<name>);` to the `@theme inline` block.
3. Don't reuse Tailwind's theme variable names in `:root` (for example `--radius-md`, `--shadow-sm`, `--font-sans`, `--text-xs`). The unlayered `:root` value would silently override Tailwind's theme and restyle the primitives.
4. Document the token in this guide.

## Enforcement

`pnpm lint` runs three checks, which run as separate steps in the "Formatting and lint" CI job:

- `pnpm lint:deno`: `deno lint` for the backend and shared package.
- `pnpm lint:frontend`: ESLint ([`eslint.config.mjs`](../apps/frontend/eslint.config.mjs)) for the frontend `.vue` and `.ts` files. It uses `eslint-plugin-vue` recommended rules, `typescript-eslint` recommended rules and `eslint-config-prettier`. [`eslint-plugin-better-tailwindcss`](https://github.com/schoero/eslint-plugin-better-tailwindcss) rejects arbitrary values, arbitrary properties and Tailwind palette colors in class lists, and reports duplicate, conflicting and deprecated classes. `vue/no-static-inline-styles` rejects static `style` attributes. `components/ui` is exempt from the class rules because it mirrors shadcn-vue upstream.
- `pnpm lint:styles`: Stylelint ([`stylelint.config.mjs`](../apps/frontend/stylelint.config.mjs)) for `.css` files and `<style>` blocks in `.vue` files. It extends `stylelint-config-standard` and `stylelint-config-recommended-vue`. Outside `tokens.css` it rejects hex colors, named colors and color functions (`rgb()`, `hsl()`, `oklch()` and similar). It requires `font-family` to be `inherit` or `var(--font-*)`, `box-shadow` to be `none` or `var(--shadow-*)`, and `z-index` to be `auto` or `var(--z-*)`. `color-mix()` with token arguments is allowed.

Run `pnpm --filter @commander-journal/frontend exec eslint . --fix` or `... exec stylelint "src/**/*.{css,vue}" --fix` to apply the automatic fixes.

## Known gaps

These are inconsistencies in the current design. They were kept as they are so that introducing the token system changed nothing visually, and are candidates for a deliberate design pass:

- **Font.** `components.json` names Geist, but the app renders `Inter` with a system fallback, and Inter is not loaded, so most machines show the system UI font. The unused Google Fonts request for Geist was removed.
- **Near-duplicate colors.** Several greens differ only slightly: `--link`, `--success`, `--win-foreground`, `--eyebrow-foreground` and `--metric-icon-foreground`. The Win badge text matches the Win segmented option, but the Loss badge (`--loss-foreground`) and the Loss option (`--loss-emphasis`) differ.
- **Two dropdown shadows.** `--shadow-popover` and `--shadow-tooltip` are neutral black; `--shadow-menu` and `--shadow-dialog` are green-tinted.
- **Type, spacing and radius are not tokens.** They use many close values (for example 7, 8, 9 and 10px font sizes, and radii from 7 to 11px). Many texts are below 12px, which is hard to read. Consolidating them into a scale would change the look, so it needs a design decision first.
- **Two input styles.** The game history date filters use native inputs with `.form-input`, while forms use the `Input` primitive.
