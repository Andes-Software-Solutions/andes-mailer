# UI design system

The UI looks the same on every screen, in light and dark, because every colour, font, and shape comes from one place. This page explains where that place is, what it holds, and how to add to it without breaking the match with the design. The source of truth for how things should look is the mockup, `docs/mockups/design-system.html`; the code in `andes-mailer-ui/` is that mockup translated onto Bootstrap 5.3. For the app shell that uses it, see [Users and permissions](users-and-permissions.md#how-the-ui-uses-permissions) and [Authentication](authentication.md#sign-in-states).

## How it fits together

Bootstrap is the base, not a theme on top of it. The design system works in three layers, and a change belongs in the first one that can hold it:

| Layer | File | Holds |
| --- | --- | --- |
| Bootstrap Sass variables | `src/styles.scss` | The mockup's palette, type, shape, and control sizes, mapped onto Bootstrap's own variables (`$primary`, `$body-bg`, `$border-radius`, and so on), with a `-dark` twin for each colour that changes in dark mode. |
| `--am-*` tokens | `src/styles/_tokens.scss` | Mockup colours and shadows that Bootstrap has no variable for, defined once for the light theme and once for dark. |
| Mockup-only components | `src/styles/_components.scss` | The few classes Bootstrap does not have. Everything else is stock Bootstrap classes. |

`styles.scss` ends with `@use 'styles/tokens'` and `@use 'styles/components'`, so one stylesheet carries all three. Components read `--bs-*` and `--am-*` custom properties and never write a hex value, which is what lets dark mode work without a second stylesheet.

## Colour

### The palette

The mockup's green and teal palette replaces the earlier navy one. These are the roles that matter most; `styles.scss` has the complete list, including the subtle backgrounds, borders, and emphasis text colours for each theme.

| Role | Light | Dark | Notes |
| --- | --- | --- | --- |
| Primary (buttons, active states) | `#167a5d` (Green 700) | `#167a5d` (Bootstrap keeps the primary in both themes) | Not Sea Green: white text on Sea Green is 3.9:1, which passes only for large text. |
| Page background | `#f8faf9` | `#0f1f1a` | |
| Text | `#1a2b26` | `#e8f0ed` | |
| Secondary text | `#5c6f68` | `#8da59c` | |
| Border | `#e5ebe8` | `rgba(255, 255, 255, 0.08)` | |
| Headings | `#0e5772` | `#e8f0ed` | |
| Links | `#105e48` | `#6ddbb5` | |

### `--am-*` tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--am-surface` | `#ffffff` | `#142a23` | Cards and input backgrounds |
| `--am-float` | `#ffffff` | `#1a3329` | Menus and other floating panels |
| `--am-field` | `#f3f6f5` | `#1a3329` | Quiet fills: ghost-button hover, progress track |
| `--am-border-field` | `#c9d4cf` | `rgba(255, 255, 255, 0.18)` | Borders of controls |
| `--am-sidebar`, `--am-topbar` | `#ffffff` | `#142a23` | The shell's chrome |
| `--am-icon` | `#6b7f78` | `#8da59c` | Icons only. It is 4.3:1 on white, short of the 4.5:1 text needs. |
| `--am-accent` | `#1b9270` | `#20a880` | Spinners, accent icons |
| `--am-accent-bg-2` | `#d4f5ea` | `rgba(32, 168, 128, 0.26)` | A stronger tint than `--bs-primary-bg-subtle` |
| `--am-hover` | `rgba(237, 251, 245, 0.7)` | `rgba(32, 168, 128, 0.08)` | Navigation hover |
| `--am-focus` | `#167a5d` | `#34c496` | The focus ring |
| `--am-bar` | `#1b9270` | `#1b9270` | The indeterminate progress bar |
| `--am-teal` | `#6aa49c` | `#6aa49c` | The ridgeline and hover borders |
| `--am-signin-top`, `--am-signin-bottom` | `#ffffff`, `#edfbf5` | `#0f1f1a`, `#142a23` | The sign-in page's gradient |
| `--am-shadow`, `--am-shadow-sm` | Teal-tinted | Black | Also assigned to `--bs-box-shadow` and `--bs-box-shadow-sm`, so Bootstrap's shadows follow |
| `--am-overlay` | `rgba(12, 40, 33, 0.45)` | `rgba(3, 10, 8, 0.64)` | The backdrop behind a modal dialog |
| `--am-accent-bg` | `#edfbf5` | `rgba(32, 168, 128, 0.14)` | The lightest accent tint, such as the icon tile in a confirmation |
| `--am-switch-off` | `#b7c4bf` | `rgba(255, 255, 255, 0.28)` | The track of a switch that is off |
| `--am-sk-a`, `--am-sk-b` | `#eef2f0`, `#e3e9e6` | `#1a3329`, `#213d32` | The two tones a loading skeleton shimmers between |
| `--am-team-<colour>-bg`, `--am-team-<colour>-fg` | See `_tokens.scss` | See `_tokens.scss` | A team avatar's background and initials, for each `TeamColors` preset: `mint`, `seafoam`, `mist`, `sky`, `green`, `ocean` |

### Type, shape, and size

- **Text** is Inter at 15 px on a 22 px line (`$font-size-base: 0.9375rem`); **headings** are Montserrat 600, except a page title (`h1`), which is 28 px at 700 (24 px on phones). Card and empty-state titles use `.h-card` (Inter, 16 px, 600) instead.
- **Radii:** 6 px for small controls, 8 px for buttons and inputs, 10 px for large buttons and alerts, 12 px for cards and menus, 16 px for modals.
- **Controls** are 40 px high; `btn-lg` is 48 px and `btn-sm` 32 px.

## Dark mode

`ThemeStore` (`src/app/core/theme/theme-store.ts`) is a root signal store with one piece of state, the person's `preference`: `light`, `dark`, or `system`. It resolves that to a theme and writes it to `data-bs-theme` on `<html>`, which is the attribute Bootstrap 5.3 and the `[data-bs-theme='dark']` block in `_tokens.scss` both key off.

- **System by default.** With no stored choice the store follows `prefers-color-scheme` and updates when the operating system changes.
- **Only explicit choices are stored.** Picking Light or Dark writes `localStorage['andes-mailer.theme']`; picking **Same as system** removes it, so a person who never chooses keeps following their device. Blocked storage is tolerated: the choice then lasts for the page.
- **No flash.** An inline script in the `<head>` of `src/index.html` sets `data-bs-theme` before the first paint, so the sign-in splash, which shows before the store exists, is already in the right theme even when the bundle loads slowly. It mirrors `applyInitialTheme` in `src/app/core/theme/theme-preference.ts`, which `src/main.ts` still calls before Angular boots but which alone runs too late to prevent a light flash on a slow load. Keep the script and the function in step. `index.html` carries no `data-bs-theme` attribute of its own, only the script and `<meta name="color-scheme" content="light dark">`.
- **Controls.** The top bar's toggle flips between light and dark (an explicit choice). The account menu and **My profile** (`/profile`) both offer Light, Dark, and Same as system, from the shared list in `core/theme/theme-options.ts`, so they stay in step. All three call the store, and a choice applies at once; after boot, nothing else sets the attribute on `<html>`.
- **Previews.** The theme cards on My profile set `data-bs-theme` on their own preview elements, so each shows its palette in either theme without a hex value. This affects only that part of the page.

To test a component in both themes, set `data-bs-theme` on a parent in the spec, or flip the toggle in the running app.

## Components

Use stock Bootstrap classes first. These are the mockup's additions, all in `src/styles/_components.scss`:

| Class | What it is |
| --- | --- |
| `btn-outline` | A neutral bordered button on the surface colour |
| `btn-ghost` | A borderless button for toolbars; hover shows `--am-field` |
| `btn-icon` (`btn-sm`) | A square 40 px (32 px) icon button; combine with `btn-ghost` |
| `badge-admin`, `badge-member` | Role badges: a solid primary fill for Administrator, a tinted outline for Member. `roleBadge()` in `core/layout/role-badge.ts` picks one. |
| `bar-indet` | An indeterminate progress bar that stops animating under `prefers-reduced-motion` |
| `avatar` (`avatar-team`, `avatar-lg`) | An initials disc, round for people and a rounded square for teams |
| `t-micro` | An uppercase 12 px section label |
| `h-card` | The card-title style above |
| `team-color-<colour>` | Sets a team avatar's colours from the `--am-team-*` tokens; `TeamAvatar` adds the class for its `color` input |
| `avatar-me`, `avatar-person`, `avatar-sm` | Person-avatar variants: the signed-in person set apart, a plain person disc, and a smaller size |
| `page-head`, `h-section` | A page's title row (heading and subtitle left, the action right) and a section heading |
| `input-icon` | A search field with its icon inside |
| `filters`, `seg` | A row of list filters, and a segmented control that picks one of a few options |
| `switch` | An on/off switch with its label beside it |
| `radio-card` | A choice drawn as a card, for options that each need a line of explanation or a preview |
| `badge-neutral` | A quiet badge for a status that is not a role |
| `tbl`, `tbl-wrap` | A data table with uppercase headers and row dividers, and its scroll wrapper |
| `btn-remove` | A remove button that turns red on hover, so the destructive action reads before it is pressed |
| `mcard`, `list-gap`, `mbar` | A list row's phone form, the gap between such rows, and a sticky bottom action bar clear of the compose button |
| `pk-row`, `chips`, `chip` | A person-picker row in a search dialog, and the removable chips of the people picked |
| `modal-ic` (`-danger`, `-warn`, `-ok`, `-info`) | The icon tile that leads a confirmation dialog, tinted by what the action does |
| `am-toast` | A toast; `ToastStack` renders them |
| `sk` | A loading skeleton that shimmers, or holds still under `prefers-reduced-motion` |
| `rte-doc`, `rte-message` | The document area of the rich-text editor, which TipTap renders outside Angular's component styles; `rte-message` adds the height and spacing of a whole message |
| `unsaved-bar` | A bar that floats over the bottom of a form while it has unsaved changes |

The same file restyles a few Bootstrap parts everywhere: one focus ring for every control, alerts that lead with an icon, `dropdown-item` and `dropdown-header`, and a lighter `btn-danger` fill in dark mode, where the standard red fails contrast.

Shared, reusable pieces in `src/app/shared/` follow the design too:

| Piece | Does |
| --- | --- |
| `SignInLayout` | The centred card for every sign-in state |
| `EmptyState` | An icon in an accent disc, a title, and text |
| `AppLogo`, `Ridgeline` | The brand mark and the ridgeline |
| `ModalDialog`, `ConfirmDialog` (`shared/dialog/`) | A modal on the native `<dialog>` and a ready-made confirmation. They deliberately do not use Bootstrap's `Modal`: the browser traps focus, makes the page inert, and closes on Escape, so no script or instance has to be disposed. They keep the `.modal-*` markup and styles, but Bootstrap sets its `--bs-modal-*` variables only on `.modal`, so `.am-dialog` sets them itself. A tall `.modal-body` scrolls between a fixed header and footer. Chromium lets a page refuse only one Escape per user activation, so a dialog that the browser forces closed reopens at once. Unless it is locked or busy, it then emits `dismissed`, and a parent that refuses, to keep unsaved edits for example, keeps it on screen. |
| `EmailAutocomplete` (`shared/email-autocomplete/`) | An ARIA combobox, built as a Signal Forms custom control (`[formField]`), that suggests directory mailboxes while someone types: it waits 300 ms after the last keystroke, starts at 2 characters, and still accepts a typed address. It offers suggestions only for the current text, showing a loading state until they arrive. The caller supplies the `suggest` function, can listen to `picked` for the chosen suggestion, and can call `replaceText()` after taking what was typed. A suggestion with a `group` shows as an email group, and `plain` drops the input's frame. |
| `RichTextEditor` (`shared/rich-text/`) | A TipTap editor and viewer for HTML that ends up in an email; see [Rich text](#rich-text) |
| `EmailComposer` and its companions (`shared/email-composer/`) | The editing surface of an email; see [The email composer](#the-email-composer) |
| `parseAddresses()` (`shared/email-addresses/`) | Reads typed or pasted address lists, skipping duplicates and reporting bad entries |
| `TeamAvatar` (`shared/team-avatar/`) | A team's initials on its avatar colour |
| `mediaQuery()` (`shared/layout/media-query.ts`) | A signal that follows a media query, with `PHONE_QUERY` and `TABLET_DOWN_QUERY` for the breakpoints where tables become cards |
| `unsavedChangesGuard`, `UnsavedChanges` (`shared/forms/`) | A `canDeactivate` guard that asks before leaving a form with unsaved changes, and a service for changes that replace a page's data without navigating, such as switching team. A page registers with `UnsavedChanges.track(this, destroyRef)`. |

Feedback toasts are not in `shared/`: `ToastStore` and `ToastStack` live in `core/feedback/`, because any feature raises one and the shell renders them.

### Rich text

`RichTextEditor` takes a required `label` and a `toolbar`, which also decides what the document can hold. The value is read once, when the editor is created.

| `toolbar` | Use it for | Offers |
| --- | --- | --- |
| `basic` (default) | A few lines, such as a signature | Bold, italic, and links, in a framed box |
| `full` | A whole message | Undo and redo, headings 1 to 3, bold, italic, underline, strikethrough, lists and indent, alignment, links, a horizontal line, and clear formatting |
| `none` | Showing stored HTML | No buttons; keeps everything `full` can hold |

To **show** a stored message, use `toolbar="none"` with `[readonly]="true"`, not `[innerHTML]`. Angular's sanitizer removes `style` attributes there, so text alignment would be lost.

```html
<app-rich-text-editor label="Message" toolbar="none" [readonly]="true" [value]="bodyHtml" />
```

### The email composer

A template and an email differ only around the message, so `shared/email-composer/` holds what they share. It is presentational, with no store and no HTTP calls, so that the Compose page can reuse it when it is built. Today only the [template editor](email-templates.md#the-ui) uses it.

| Piece | What the page gives it |
| --- | --- |
| `EmailComposer` | `fields` (a Signal Forms field of `EmailContent`: `to`, `cc`, `bcc`, `subject`, `bodyHtml`), `fromName`, `fromAddress`, `suggest`, and `expandGroup`. `viewOnly` shows the content instead of editing it. |
| `AttachmentList` | `items` and `editable`. It checks picked files and emits `added` and `removed`; the page uploads and removes them. |
| `EmailPreviewDialog` | `content` and `fromName`; emits `dismissed`. |

The page owns the rest:

- **The form.** `apply(path.content, emailContentSchema)` adds the subject and body limits. Rules of your own, such as a required body, go beside it. `toEmailContent()`, `toRecipients()`, and `sameContent()` in `email-content.ts` convert to and from the API and detect changes.
- **Lookups.** Wire `suggest` and `expandGroup` to `RecipientSuggestions` (`core/api/recipient-suggestions.ts`), with the team's id.
- **Saving.** Call `commitRecipients()` first and stop if it returns `false`: an address is typed but invalid, or a group is still loading. Include `unfinished()` in your unsaved-changes check. While saving, make the form read-only rather than setting `viewOnly`.
- **Layout.** Content marked `composerTop` goes above **From**; other projected content, such as the attachment list, goes below the message.

### Bootstrap JavaScript

Dialogs do not use Bootstrap's JavaScript: `ModalDialog` is built on the native `<dialog>`, not `Modal`. For everything else, import Bootstrap's JavaScript per component (`import { Dropdown } from 'bootstrap'`), create each instance in `afterNextRender`, and call `dispose()` on destroy. Shell code shows the three cases: `attachDropdown` for menus, `RailTooltip` for the icon rail, and `Offcanvas` for the phone menu. Bootstrap returns focus to the opener only for its data attributes, so these helpers do it themselves.

## Fonts

Inter (variable) and Montserrat (600 and 700) are self-hosted through the `@fontsource-variable/inter` and `@fontsource/montserrat` packages. `angular.json` lists their CSS ahead of `src/styles.scss`, so the browser requests the font files from the app's own origin and never from Google Fonts. To add a weight, add another `@fontsource/montserrat/<weight>.css` entry there; do not link a font from a CDN.

## Logo

Use `AppLogo` (`src/app/shared/brand/app-logo.ts`) and never an `<img>` of your own. It renders the official Andes mark: `public/andes-mark.png` in the light theme and `public/andes-mark-white.png` in the dark one (it swaps by CSS, with no script). It replaces the mockup's stand-in mark.

| Input | Default | Meaning |
| --- | --- | --- |
| `height` | 32 | The mark's height in pixels; the width follows the mark's 663 by 264 proportions |
| `wordmark` | `true` | Shows "Andes" and "Software Solutions" beside the mark |
| `product` | `Mailer` | The product name in the accent colour; set it to empty for the company wordmark |
| `priority` | `false` | Set where the logo is the page's largest image, such as the sign-in card |

The logo is decorative (`alt=""`); the link or heading around it carries the name. Do not recolour, crop, or stretch the files.

## Accessibility deviations from the mockup

Where the mockup fell short of WCAG 2.2 AA, the code departs from it on purpose:

- **Focus ring.** The mockup's light ring, `#34c496`, is 2.2:1 on white, short of the 3:1 a focus indicator needs. The light theme uses Green 700 (`#167a5d`); dark keeps `#34c496`. `--am-focus` holds the value.
- **Placeholders.** The mockup's `#9bada5` is 2.4:1. Placeholders use the secondary text colour (`$input-placeholder-color: var(--bs-secondary-color)`) for 4.5:1.
- **Primary.** The primary colour is Green 700, not the mockup's brighter Sea Green, because white text on Sea Green is 3.9:1.
- **Tertiary text.** `$body-tertiary-color` (`#9bada5`) is for decoration only. Never use it for text.
- **Icons.** `--am-icon` is for icons only, since it is below 4.5:1 on white.

Check any new text colour at 4.5:1 and any new control border or focus indicator at 3:1, in both themes.

## Add a colour

1. **Does Bootstrap have a variable for it?** If so, set it in the `with (...)` list in `src/styles.scss`, and set its `-dark` twin if dark mode needs a different value (`$link-color` and `$link-color-dark`). Every component that uses the Bootstrap variable follows.
2. **If not, add a token.** Add `--am-<name>` to both the `:root, [data-bs-theme='light']` block and the `[data-bs-theme='dark']` block in `src/styles/_tokens.scss`. A token with only one value breaks the other theme.
3. **Use it through the variable** (`var(--am-name)` or `var(--bs-primary)`), never as a hex value in a component. A comment that says why helps: the contrast numbers above are in the code for the same reason.
4. **Check contrast** in light and dark, and look at the result with the theme toggle.

## Add a component

1. **Look for a Bootstrap class first.** Cards, alerts, badges, buttons, dropdowns, and offcanvas all exist and already follow the palette.
2. **A style the mockup adds and several features will use** goes in `src/styles/_components.scss`, built from variables, with a comment naming the mockup piece. Add a row to the table above.
3. **A style for one component** goes in that component's `styleUrl` or `styles`, reading the same variables. The production build warns at 4 kB and fails at 8 kB per component stylesheet (`anyComponentStyle`).
4. **A reusable piece with markup** goes in `src/app/shared/` and takes content through inputs or projection, with no business logic and no `SessionStore`; see `angular-ui-architecture` for the layer rules.
5. **Check it in both themes, at phone, tablet, and desktop widths,** and with the keyboard: the focus ring comes from the shared `:focus-visible` rule, so do not remove outlines.

## Bundle size

The shell and home page are lazy-loaded, which keeps Bootstrap's JavaScript (Dropdown, Offcanvas, Tooltip) out of the bundle the sign-in screens need; `accessGuard` starts fetching the shell while the account loads, so there is no extra wait afterwards. The initial bundle is about 930 kB raw and 185 kB transferred, and the production budget is 1 MB warning, 1.2 MB error. A new global import, a font weight, or an eager route counts against it; run `npx ng build` and read the budget output before adding one.
