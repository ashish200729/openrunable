# OpenRunable design system

OpenRunable uses one warm, neutral, light-first theme across the desktop app and the site. The site has an editorial pace; the desktop uses a compact working layout. Both are composed with Tailwind utilities and the shared shadcn-style components in `packages/ui`.

## Color source of truth

`packages/ui/src/styles.css` holds the semantic tokens. Use these roles rather than introducing new accent colors:

| Role | Value | Use |
| --- | --- | --- |
| Background | `#F7F6F2` | Main site and app canvas |
| Foreground / primary | `#111111` | Text, icons, actions, waveform |
| Muted foreground | `#6B6B67` | Supporting text |
| Border / input | `#E5E4DF` | Quiet separation |
| Secondary / muted | `#F0EFEB` | Subtle panels and sidebar |
| Card / popover | `#FFFFFF` | Elevated content surfaces |
| Dark section | `#111110` | One strong site section |
| Dark-section text | `#F7F6F2` | Text on the dark section |

Contrast and hierarchy come from surface changes, type, and whitespace. Avoid colored feature cards, blue glows, decorative gradients, and repeated shadows. Use a border for ordinary separation; reserve one soft shadow for the site’s workspace preview.

## Typography

- **Hedvig Letters Serif Variable**: self-hosted editorial display face for the site’s hero and major section headings.
- **Manrope Variable**: self-hosted sans face for body text, navigation, components, and the entire desktop interface.
- Headings use restrained negative tracking and comfortable line height. Desktop product titles stay compact so the workspace remains the focus.
- These fonts ship under OFL-1.1. Proprietary reference fonts such as Satoshi and IDGrotesk are not bundled.

## Shape and density

- Controls and navigation use modest 6–12px radii. Large previews may use a 16px frame.
- The site uses centered editorial introduction, one honest workspace preview, alternating product explanations, and one dark principles section. Product preview content is marked as illustrative.
- The desktop has a 250px sidebar and a quiet 70px top region. Chat centers one heading, one layered composer preview, and three static examples. Flow and Notetaker retain their own work surfaces.
- Responsive site layouts stack at smaller widths. The desktop has a 960px minimum width and scrolls the content pane independently.

## Behavior and state

- Desktop navigation and Flow permission setup are active. Search, new tasks, attachments, agent selection, voice input, sending, dictation, and recording stay unavailable and labeled honestly. The chat textarea is read-only.
- Provider settings uses a card overview and dedicated setup pages. Brand marks are bundled locally. Connection, model, test, and error states stay visible on the provider page; the only confirmation dialog is for removing a saved connection.
- The site links only to real sections. There are no placeholder authentication, download, pricing, or provider actions.
- Focus rings, readable muted text, keyboard navigation, and reduced-motion behavior are part of the shared theme.
- No preview text should imply that provider calls, audio capture, or saved user data already work.
