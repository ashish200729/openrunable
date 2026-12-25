# OpenRunable design system

OpenRunable uses one warm, neutral, light-first theme across the desktop app and the site. The site has an editorial pace; the desktop uses a compact working layout. Both are composed with Tailwind utilities and the shared shadcn-style components in `packages/ui`.

## Color source of truth

`packages/ui/src/styles.css` holds the semantic tokens. Use these roles rather than introducing new accent colors:

| Role | Value | Use |
| --- | --- | --- |
| Background | `#F7F6F2` | Main site and app canvas |
| Foreground / primary | `#111111` | Text, icons, actions, waveform |
| Muted foreground | `#6B6B67` | Supporting text |
| Border | `#E5E4DF` | Quiet separation |
| Input | `#918F88` | Form field outlines, at 3:1 contrast |
| Secondary / muted | `#F0EFEB` | Subtle panels and sidebar |
| Card / popover | `#FFFFFF` | Elevated content surfaces |
| Sidebar | `#F3F2EE` | Desktop navigation surface |
| Success | `#2F6B4A` on `#EEF4EF` | A verified connection, a granted permission, a passed test |
| Destructive | `#A63A2B` on `#FBF1EE` | Failures, denied permissions, removal |
| Dark section | `#111110` | One strong site section |
| Dark-section text | `#F7F6F2` | Text on the dark section |

Contrast and hierarchy come from surface changes, type, and whitespace. Success and destructive describe state only; never use them for decoration. Do not write raw hex values in components. Avoid colored feature cards, blue glows, decorative gradients, and repeated shadows. Use a border for ordinary separation; reserve one soft shadow for the site’s workspace preview.

## Typography

- **Hedvig Letters Serif Variable**: self-hosted editorial display face for the site’s headings, the Chat greeting, and the Notetaker empty state.
- **Manrope Variable**: self-hosted sans face for body text, navigation, components, and all other desktop text.
- Desktop sizes: 28px page title, 24px detail title, 15px section title, 14px body, 13px navigation, 12px supporting text. Nothing is smaller than 12px.
- Headings use restrained negative tracking and comfortable line height. Desktop product titles stay compact so the workspace remains the focus.
- These fonts ship under OFL-1.1. Proprietary reference fonts such as Satoshi and IDGrotesk are not bundled.

## Shape and density

- Controls and navigation use modest 6–12px radii. Large previews may use a 16px frame.
- The site uses centered editorial introduction, one honest workspace preview, alternating product explanations, and one dark principles section. Product preview content is marked as illustrative.
- The desktop has a 240px sidebar that collapses to a 72px icon rail, and a 48px drag region above the content. The sidebar shows product navigation at the top and Providers and the version at the bottom.
- Desktop pages share one frame: 32px gutters and a 880px maximum width, so content does not jump between sections. Provider detail and Flow settings use a 720px column. Chat centers a 720px column.
- Radii are 8px for controls, 12px for cards, and 20px for the Chat composer.
- Responsive site layouts stack at smaller widths. The desktop has a 960px minimum width and scrolls the content pane independently.

## Behavior and state

- Do not render a control that cannot work. A planned capability is described once per screen in plain text, not shown as a disabled button.
- Chat, Flow, and Notetaker show the saved default model for their capability and link to its provider page. They never imply that the model is in use.
- Each asynchronous action owns its pending label and reports its result next to the control that started it. Successes and failures use the shared `Notice` tones.
- Loading uses skeletons that match the final layout. Every load failure offers a retry.
- A permission that has been denied links to the operating system's privacy pane, because the system will not prompt again.
- Provider settings separates connected providers from available ones. Setup lives on a page per provider. The only confirmation dialog is for removing a saved connection.
- Brand marks are bundled locally and must stay legible at 20px.
- The site links only to real sections. There are no placeholder authentication, download, pricing, or provider actions.
- Keyboard shortcuts: `Ctrl`/`Cmd` with `1`, `2`, `3` opens Chat, Flow, and Notetaker, with `,` opens Providers, and with `B` toggles the sidebar.
- Focus rings, readable muted text, keyboard navigation, and reduced-motion behavior are part of the shared theme.
- No text should imply that Chat generation, audio capture, or transcription already work in the product.
