# Neon design system

> How to use the Neon brand and match the look of neon.com when you build an integration, a partner page, a "Deploy to Neon" button, or any UI that references Neon. Covers colors, typography, the logo and logomark, clear space, and the UI style of neon.com. Human-readable guidelines and downloads: https://neon.com/brand.

Last updated: 2026-12-10

## Brand at a glance

- **Primary color:** Neon Green, paired with black and white for a clean, high-contrast look.
- **Dark first.** neon.com renders on a black background by default. Green is the accent, not the background.
- **Pill buttons, square panels.** Call-to-action buttons are fully rounded. Cards, panels, code blocks, and small utility buttons have square corners and thin 1px borders.
- **The logo is never edited.** Use the supplied files as they are.

## Colors

### Brand colors

| Name       | Hex       | Use                                      |
| ---------- | --------- | ---------------------------------------- |
| Neon Green | `#34D59A` | Primary brand color, accents, highlights |
| Black      | `#000000` | Default background                       |
| Off-White  | `#E4F1EB` | Light surfaces and text on dark          |

The full-color logo for light backgrounds uses a slightly darker green, `#37C38F`, so the mark keeps contrast on white. Use the logo files instead of recreating these colors in the mark.

### UI neutrals (neon.com)

The site's interface uses a cool gray scale. Common values:

| Token         | Hex       | Typical use                                        |
| ------------- | --------- | -------------------------------------------------- |
| `gray-new-8`  | `#131415` | Raised surfaces on black (utility buttons, panels) |
| `gray-new-15` | `#242628` | Hover state for raised surfaces                    |
| `gray-new-20` | `#303236` | Dividers on dark                                   |
| `gray-new-30` | `#494B50` | 1px borders on dark                                |
| `gray-new-80` | `#C9CBCF` | Secondary text on dark                             |
| `gray-new-90` | `#E4E5E7` | Dividers on light                                  |
| `gray-new-94` | `#EFEFF0` | Text on raised dark surfaces                       |

## Typography

| Role                 | Font       | Weights      |
| -------------------- | ---------- | ------------ |
| Headings and display | ESBuild    | Medium (500) |
| Body and UI          | Inter      | 300 to 700   |
| Code                 | Geist Mono | Variable     |

Inter (Google Fonts) and Geist Mono (Vercel) are free to use. If ESBuild isn't available to you, set headings in Inter Medium.

Headings are short, sentence case, and tightly tracked. Body text is plain and developer-first.

## Logo

Neon has a full logo (the symbol and the NEON wordmark) and a logomark (the symbol alone).

- **Default to the full-color logo.** Use the monochrome version when the context requires one color.
- **Use the logomark only** when there isn't room for the full logo, or when only brand symbols are shown (for example, a row of partner icons).
- **Do not edit, change, distort, recolor, or reconfigure** the logo or logomark.
- **Clear space:** keep empty space around the logo equal to the height of the symbol. The `-safe-area` files include this space.
- **Pick by background:** `light` files are for light backgrounds, `dark` files are for dark backgrounds.

### Files

All files are at `https://neon.com/brand/<file>`, in SVG and PNG, each with a `-safe-area` variant (for example `neon-logo-dark-color-safe-area.svg`).

| File                            | Background | Colors                   |
| ------------------------------- | ---------- | ------------------------ |
| `neon-logo-light-color.svg`     | Light      | Green symbol, black text |
| `neon-logo-dark-color.svg`      | Dark       | Green symbol, white text |
| `neon-logo-light-mono.svg`      | Light      | All black                |
| `neon-logo-dark-mono.svg`       | Dark       | All white                |
| `neon-logomark-light-color.svg` | Light      | Green                    |
| `neon-logomark-dark-color.svg`  | Dark       | Green                    |
| `neon-logomark-light-mono.svg`  | Light      | Black                    |
| `neon-logomark-dark-mono.svg`   | Dark       | White                    |

The full logo's SVG viewBox is 157 × 45. The logomark's is 64 × 64.

- **All assets in one file:** https://neon.com/brand/neon-brand-assets.zip
- **On neon.com:** right-click the logo in the site header to copy it as SVG, download the logo pack, or open the brand guidelines.

## UI style (neon.com)

Match these when you build UI that sits next to Neon or should feel like it:

- **Call-to-action buttons:** pill-shaped (fully rounded), flat, no border. Most are white with black text, hovering to `gray-new-80`. A Neon Green (`#34D59A`) button with black text is the accent variant.
- **Utility buttons** (copy, download, small toolbar actions): square, `gray-new-8` with a 1px `gray-new-30` border and `gray-new-94` text, hovering to `gray-new-15`.
- **Panels, cards, and code blocks:** square corners with a 1px border (`gray-new-30` on dark).
- **Surfaces:** black page with slightly lighter raised surfaces (`gray-new-8`). Keep surfaces flat.
- **Accent:** Neon Green for highlights, links, and small markers, not large fills.
- **Code:** Geist Mono on a dark surface with a 1px border.

## Do and don't

| Do                                                                | Don't                                                                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Use the supplied logo files                                       | Redraw, recolor, stretch, or add effects to the logo                                                                           |
| Leave clear space equal to the symbol's height                    | Crowd the logo with text or other marks                                                                                        |
| Use the light file on light backgrounds and the dark file on dark | Put the full-color logo on a colored or busy background (use the mono logo; the brand page shows mono logos on blue and green) |
| Write "Neon" with a capital N in text                             | Write "NEON" or "neon" in running text (the all-caps form is only the wordmark)                                                |
| Use Neon Green as an accent on black                              | Use large Neon Green fills or gradients                                                                                        |

## Related

- Brand guidelines: https://neon.com/brand
- Neon docs index for agents: https://neon.com/docs/llms.txt
