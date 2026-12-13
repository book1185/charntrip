# Charntrip UI design guide

Read this guide before changing any user-facing route. Charntrip is a shared trip workspace. Keep the day, decision, or cost someone is working on visible and put related actions nearby.

## Brand identity

Charntrip's mark is a C shaped route with a hollow departure point and a solid arrival point. Pair it with the lowercase wordmark that accents “trip” in burnt orange. Use [the shared artwork](src/app/icon.svg) in the header, document toolbar, browser icon, and loading placeholders. Keep the softly rounded burnt-orange tile. The mark is the product signature; avoid adding extra compass, pin, or route decoration beside it.

Use the established burnt orange `#c3441f` with warm limestone `#faf9f6`, porcelain `#ffffff`, ink `#292a25`, and sage `#e8eee7`. Add deep evergreen `#355345` as a supporting focus color for the current trip and featured library item; orange remains the action and route color. Keep the landing photo and its sample route as the first travel scene. Use Geist for English and the wordmark, and Kanit for Thai.

## Visual design

Use a warm limestone canvas, porcelain working surfaces and the existing burnt-orange accent. Soft apricot surfaces carry active costs and actions; sage, river blue, amber and berry add quiet category cues across the travel workspace. Routes, dates, travelers and decisions should feel calm and easy to scan. Pair the public travel photo with a sample day route. Inside a trip, give user-supplied images a predictable crop.

Keep the hierarchy quiet and deliberate. Give the active planner section a porcelain surface against the workspace canvas. Use restrained dividers and reserve inner outlined surfaces for records that need their own actions. Use orange for actions and active navigation; keep statuses legible without relying on color alone.

| Token | Value | Role |
| --- | --- | --- |
| Background | `#faf9f6` | Warm limestone canvas behind working content |
| Card and popover | `#ffffff` | Porcelain forms, trip content and overlays |
| Subtle surface | `#f6f3ee` | Budget summaries and quiet supporting panels |
| Foreground | `#292a25` | Headings and primary text |
| Primary | `#c3441f` | Main actions, selected navigation and budget total |
| Secondary | `#f8e9df` | Soft apricot for active surfaces and hover states |
| Muted foreground | `#716b63` | Metadata and field hints |
| Accent | `#e8eee7` | Sage selected states and light emphasis |
| Evergreen | `#355345` / `#e7eee9` | Focused trip surfaces and quiet navigation emphasis |
| Travel cues | Sage, river blue, amber, berry | Category icons and small supporting accents |
| Border and input | `#e7e2da` / `#c9c0b5` | Warm surface dividers and form boundaries |
| Focus | `#d35a36` | Visible keyboard focus |
| Shadow | `--foreground` at 14% | Warm charcoal elevation for overlays |
| Destructive | `#a52d38` | Destructive actions and validation |
| Success | `#3f7051` / `#e8f0e9` | Paid and completed states |
| Warning | `#89611e` / `#f7eedb` | Partial payment and attention states |
| Illustration scene | `--illustration-surface`, `--illustration-sage`, `--illustration-blue`, `--illustration-sun`, `--illustration-line` | Shared travel artwork only |

Use `--border` for dividers and panel edges, `--input` for editable controls, and `--ring` for keyboard focus. Use semantic color tokens or mixes for category and status edges. Give an outline to a surface when it defines a panel or interactive target; let simple records use dividers.

Use the shared spacing steps (`--space-1` through `--space-8`, 4px to 40px) for repeatable gaps. Give titles, date ranges, traveler names and actions distinct alignment. Keep a duration attached to its full date range, with enough space to read as a summary.

Use 16px corners on controls, 24px corners on panels, and 28px corners on media. On phones, use 48px control targets, 16px editable text, softly rounded working surfaces, and a floating rounded planner tab bar that clears the safe area.

The tokens live in [globals.css](src/app/globals.css). Use semantic Tailwind classes like `bg-card`, `text-muted-foreground` and `border-input`. Use the shared control, panel and media radii to distinguish their scale. Keep semantic statuses distinct with a text label as well as color. Use Geist for English and Kanit for Thai. Use 16px for editable text on phones and tabular numerals for figures that need to be compared. Keep text labels in sentence case.

Use the shared layout and type tokens for cross-route alignment: `--content-wide` for the public landing composition, `--content-workspace` for account pages and their header, and `--content-planner` for planner content. Use `--type-page-title` for account and trip titles, `--type-section-title` for planner section headings, `--type-body` for primary supporting copy, and `--type-meta` for trip and account metadata. The landing hero may keep its larger display scale.

## Layout and interaction

Show the choices needed for the current task first. Use the trip’s saved defaults for routine entries, and show those defaults where they affect a result. Put optional fields behind a short, specific label such as “Cover and currency” or “What to include.” Keep existing values and validation visible when the disclosure is opened. On list screens, show saved information first and reveal editing controls for the record the person chooses.

- Use the shared header on entry screens and workspaces. Keep trip and admin destinations together, and group language and sign-out under the account avatar. On smaller screens, include workspace destinations in the account menu.
- Use the same recent-trip rows in the planner sidebar and the Switch trip sheet, with the current trip highlighted. Keep trip creation with trip navigation. Preserve the state of Itinerary, Travelers, Bookings and Budget when switching views.
- On phones with enough vertical space, put the four labeled planner tabs at the bottom. Keep the tabs in the page when the viewport is short. Reserve space for the bar and use scroll padding so content and focused controls stay above it. Restore the reader’s place when returning to a section.
- On phones, show a single date in the day heading. Use the date picker and previous and next buttons for trips with several days. Keep attendance, Add stop, and the day menu together under the heading. Keep trip date editing in the day menu. The wider layout can show a strip of dates.
- Use the porcelain `--card` canvas for the phone planner and its bottom navigation. Give saved cover photos the full content width. Use a subtle background to group booking schedules and budget totals, and keep timeline stops in a single continuous list. Use shared side gutters, with space and light dividers between the trip summary, day controls, and content. Place Add stop in the empty state when the day has no stops.
- Give each section one primary action. Use consistent trip cover crops in a library grid with one column on phones, two on tablets, and three on wide screens. Keep itinerary times on a quiet route spine; show booking and cost records as divided rows. Give account actions, filters and detailed pricing their own disclosure or overlay when they would interrupt the main task.
- Keep prices and their currencies together. Use explicit labels for booking dates, split methods and payment status. Show the saved names people entered, including long Thai names and emails.
- On phones, give cost titles and linked names their own line above the amount and status. Keep budget filters together and label the control that opens them.
- Give controls and interactive rows at least 44 × 44 CSS pixels of usable touch area. Preserve pinch zoom. Use safe-area padding on edge-aligned content and allow controlled horizontal scrolling only inside components that need it, such as the day strip and the attendance table.
- Use CSS grid tracks with a zero minimum where content can shrink. Allow long names, notes and links to wrap. Keep dates and amounts legible when a row stacks.
- Support visible keyboard focus, labeled icon controls and reduced motion. Use actual buttons for commands and links for navigation. Provide a tap and keyboard option when drag is available.
- Use a pointer cursor for enabled actions and preserve the grab cursor on drag handles.
- Use brief empty and error states. Tell people what they can do from the current screen and put field errors next to the relevant control. Write Thai and English labels with the same intent when the route supports both.

## Motion

Use the shared `--charntrip-motion-*` tokens in [motion.css](src/app/styles/motion.css) and [MotionBoundary](src/components/motion-boundary.tsx). Keep the motion recognizable as Charntrip: quick control feedback, a quiet route fade with a small arrival shift, and short surface entrances with no spring or bounce. Let the orange active-route underline carry the route cue.

- Keep shared headers and navigation outside a route `MotionBoundary`; animate only the content that changes. Use `mode="update"` for state-driven content and wrap its update in React `startTransition`.
- Use the shared surface entrance for menus and dialogs. Dismiss popovers and dialogs immediately when an exit would reveal another open surface underneath.
- Keep loading shimmer and progress motion specific to their status. Respect `prefers-reduced-motion` for all other transitions.

## Components and overlays

Use the local shadcn/Radix components in [src/components/ui](src/components/ui). Prefer `Button`, `Input`, `Select` with `SelectValue`, `Tabs`, and `Popover` for their established interactions. Use the shared shadcn `Select` for every dropdown choice, and native date/time inputs where platform pickers help. Keep server action field names and persisted enum values stable.

- [AppDialog](src/components/ui/app-dialog.tsx) gives every modal an accessible title, a close control and focus restoration. Use a centered dialog on desktop for short tasks and a bottom sheet on phones. Use the editor placement for longer forms and the bottom placement for phone navigation.
- Put long form content in `app-dialog-body` and primary and secondary actions in `app-dialog-footer`. A submit button outside the body should point to its form with the `form` attribute. Keep the footer visible while the middle scrolls.
- Focus the dialog header on entry so the phone keyboard waits for a tap. Keep Save reachable as the viewport shrinks. Use an explicit confirmation for delete or cancel actions. Include the affected record and the effect in the confirmation.
- Show the currently selected option in a select. Keep errors and pending states readable and make it clear when a save has completed.
- Use the shared toast for transient action success and failure feedback. Keep field validation beside its control and persistent record states in place.
- Keep page and permission checks in the existing server routes and server actions. UI visibility helps people navigate, and server checks enforce access.

## Planner interaction patterns

- Organize itinerary work around the day header, then the cards. Put headcount and attendance together. For a stop or booking, put editing and price capture next to the record. Put moves and destructive actions in the shadcn DropdownMenu.
- Use one labeled three-dot trigger when a record has several secondary actions. Put Edit first and separate destructive actions. For rows with a single edit action, use the whole row as the target and show an Edit label. Use a chevron for controls that expand details in place.
- Keep times, routes, costs, notes, photos and web links visible in the timeline. Show the stop image in Photos and let readers open it without leaving the planner. Keep every uploaded file, including image uploads, in Attachments with a type label and a thumbnail for image files. Show the file count and formats before opening attachments. Give file rows an action and their size when available. Give each editable cost row one target and keep its amount legible.
- Start editors with the fields people need to save. Put optional fields in disclosures with a Lucide icon and a short label. Use a summary value when it helps people decide which section to open. Open a collapsed section when one of its fields needs attention.
- Use the shared Checkbox in editable checklists and keep each traveler name in the label. Use the shared Select for every dropdown choice. Keep native date and time pickers where their built-in behavior helps.
- Put stop reordering in the action menu on phones. On wider screens, give draggable cards a dedicated grip with a 44px target. Start the preview after a small pointer movement. Dim the source, mark the insertion edge or destination day, and clear the preview on cancellation. Persist the order when dropped and restore the previous order if saving fails. Support arrow keys on the grip.
- Keep the cost editor focused on the name, who covers it, and the amount. Show a traveler list, personal traveler, or rate field only when relevant. Keep the optional category, estimate status, context link, and payment details in disclosures. Store the share and payer independently.
- Use a document layout for JSON import and editing. Give the text the available height, keep file actions in one toolbar, and put format help in a popover. Use a centered window on desktop and the full available height on phones. Show errors beside the document and ask for confirmation when a plan removes records.

## Review before shipping

- Open the changed route and its dialogs in Chromium with an Android phone profile and WebKit with an iPhone profile. Check 320px, a wider phone, tablet and desktop. Review landscape when controls sit near the screen edges.
- Capture the screen before and after changing a layout. Open the screenshots and check clipping, readability, focus, safe-area spacing and the position of modal actions. Exercise long names, empty states, read-only accounts and records with multiple currencies when relevant.
- Test the keyboard, Escape, focus restoration and dialog scrolling. Open the native keyboard and date picker on physical devices when the change depends on their behavior.
- Verify successful, pending and failed submissions as applicable. Exercise create, edit and delete flows with disposable data. Run lint, type checking and the production build.

## AI-assisted planning

Use trip details, AI reply, and review as the three steps for external AI planning. Let travelers prepare a prompt before deciding to copy it. Keep the prompt, copy action, and reply field together during the handoff. Show Plan with AI in the trip library and trip toolbar, and a concise invitation on empty itineraries. Keep the prompt preview available for manual copying. Never send trip data automatically; let users opt into including current stop context. Use a readable, editable day route for review rather than making people edit JSON. Keep estimates visibly labeled and save through the existing authorized importer. Existing-trip imports add stops while preserving saved records. Keep advanced JSON editing separate. On phones use the full editor dialog, labeled steps, a scrolling body and a reachable footer; retain pasted text and review edits when moving between steps.

## Illustration system

Use `TravelIllustration` for illustrated travel guidance, missing covers, and empty states. The folded map, dotted orange route, sage terrain, blue foreground and restrained sun belong to one shared visual family. Keep populated page and section headings focused on the title, useful context, and nearby actions; do not place decorative artwork beside them. Use the public travel photo and cover fallbacks to carry the visual identity through populated trip lists. Keep the AI planner focused on the prompt, reply, and review. Keep illustrations decorative and hidden from assistive technology. Use Lucide for interface icons and illustration markers. Preserve user photos as the primary cover when present. Keep artwork compact on phones and out of populated itinerary rows so the actual plan stays prominent. In the trip library, place the title and trip details below the cover. Use the route infographic for trips without a photo.

Carry the illustration family through the landing photo, authentication panel, cover fallbacks and section empty states. Use section-specific artwork through the explicit `illustration` prop on `EmptyState`; populated lists use their real trip photos, category icons, and data. Keep commands aligned with section titles and give them their own usable touch area. Hide document artwork when printing so it does not consume itinerary space.
