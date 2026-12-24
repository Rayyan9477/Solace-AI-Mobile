# Design review, December 2026

Every page was looked at on a phone (390 px) and a computer (1440 px), with five
weeks of entries, and compared with the current guidelines.

## Sources
- Apple, Human Interface Guidelines: tab bars (June 2026), toolbars (December 2025),
  materials (September 2025), layout (September 2026), typography (December 2025)
- Google, Material 3 Expressive: the values in the source of Jetpack Compose
  (`material3/tokens`, main branch, December 2026)
- W3C, WCAG 2.2: target size, focus not obscured, consistent help
- NHS digital service manual: buttons, layout, focus, health literacy

## What was found, and what is done about it
| Found | Guideline | Now |
|---|---|---|
| Tab bar as a flat strip with a line on top | Apple: "floats above content"; Material: 64 high, a pill of 56 × 32 behind the icon | A rounded bar with a word under each icon and a pill behind the current one |
| Five kinds of title bar; back and close change sides; three pages touch the upper edge | Apple: large titles, one main action on the trailing side, at most three groups; no solid bars | One `PageHeader` for all pages |
| Help is a phone icon on some pages, elsewhere a link or nothing | WCAG 2.2, 3.2.6: help in the same place | "Help", in words, at the top right of every page |
| `[ LABELS IN BRACKETS ]`, 11 px, typewriter letters | NHS: more than 4 in 10 adults struggle with health information; Apple: 11 pt is the least, 17 pt the usual size | Plain words from 13 px, running text 16 px, one typeface for text |
| About thirty corner sizes | Apple: concentric corners; Material: a scale | Five sizes in `src/shared/theme/shape.ts` |
| A blur behind every card | Apple: "Don't use Liquid Glass in the content layer" | Plain surfaces |
| Round "+" buttons | NHS: one main button on a page, that says what it does | `MainAction`: "Check in", "Write", "New chat" |
| Practices are empty colored boxes | | An icon, the length and the name in the box |
| Sleep, Mindful, Search and Notifications open as phone-shaped windows on a computer | Apple: use the room by size class | Pages beside the menu |

Not taken over: glass that shows the page through the bar. It makes words harder to
read, and Apple itself made it less transparent in 2026.
