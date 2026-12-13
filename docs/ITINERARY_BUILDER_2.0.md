# Charntrip 2.0 plan

## Direction

Make Charntrip feel like a calm travel field guide: the saved trip is the visual anchor, the active day is the working surface, and orange marks the route and the main action. Keep trip information readable in English and Thai, and make the phone layout comfortable to use with one hand.

| Token | Value | Use |
| --- | --- | --- |
| Limestone | `#faf9f6` | Workspace canvas |
| Porcelain | `#ffffff` | Forms, active planner and overlays |
| Ink | `#292a25` | Main text |
| Route orange | `#c3441f` | Primary actions and active route cue |
| Evergreen | `#355345` | Focused trip and secondary emphasis |
| Soft evergreen | `#e7eee9` | Quiet selected surfaces |

Keep Geist for English and Kanit for Thai. Use real trip covers for the memorable moment, restrained dividers for saved records, and sentence case for controls.

## Layout sketches

Desktop library:

```text
┌ brand / trips / account ──────────────────────────────────┐
│ Your trips                         New trip  More options │
│ short explanation                                          │
│ ┌ recent trip: large cover ──────────┬ title + details ┐ │
│ └────────────────────────────────────┴─────────────────┘ │
│ ┌ trip ─────┐   ┌ trip ─────┐   ┌ trip ─────┐            │
└───────────────────────────────────────────────────────────┘
```

Phone planner:

```text
┌ brand       current trip switcher        account ┐
│ trip title, dates, compact trip actions           │
│ four labeled tabs                                  │
│ day picker                                         │
│ day title / travelers / Add stop                   │
│ continuous itinerary timeline                      │
│       fixed, safe-area-aware four-tab bar          │
└───────────────────────────────────────────────────┘
```

## 2.0 delivery scope

- Give the most recently updated trip a larger, image-led place in the library; keep the other trips in a responsive one, two, or three-column collection and make its loading state match.
- Carry the limestone, porcelain, evergreen and route-orange system through the landing page, sign-in, planner, admin workspace, shared itinerary and print preview.
- Keep the selected trip visible in the compact phone header and make the trip overview, day controls and shared document navigation easier to scan.
- Preserve existing routes, data, permissions, sharing, editors, and planner actions.
- Keep the four labeled planner destinations reachable at the bottom of phone screens, including safe-area spacing and reduced-motion support.

## Browser review

- Captured Chromium renders at desktop, tablet, 390px and 320px phone widths, plus a 667 × 375 landscape phone viewport.
- Reviewed the landing and sign-in pages in English and Thai, and the trip library with disposable sample content. Reviewed library, planner, auth and shared-document loading states.
- Confirmed the reviewed layouts have no horizontal overflow. Fixed zero-width library and planner loading headings and an auth prerender diagnostic found during the review.

## Remaining review

1. Review real authenticated trip data and every planner editor on short and long phones, including keyboard-open states.
2. Check WebKit and physical-device keyboard and date-picker behavior.
3. Check the PDF in the target print engine after the screen-only toolbar and surface refinements.
