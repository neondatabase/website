---
version: alpha
name: Neon website
description: Visual principles and flexible design patterns for the Neon marketing website.
---

# Neon website design system

## Design concept

Neon combines an editorial marketing layout with the precision of a developer tool. Black canvases, large regular-weight typography, generous whitespace, fine rules, and purposeful technical graphics establish the visual identity. Give each section one clear argument and choose its composition around the content.

This guide covers marketing, product, company, pricing, customer, and editorial pages. Documentation retains its own reading layout and MDX components.

Use these principles as a visual baseline, not a fixed page template. Patterns can be combined and developed to suit the subject. When a task supplies explicit design requirements, follow them for that task. Reuse suitable repository components and assets, and read their implementation for responsive behavior.

## Colors

```yaml
colors:
  primary: "#34D59A"
  green-muted: "#39A57D"
  green-highlight: "#CAE6DC"
  surface: "#000000"
  surface-panel: "#131415"
  surface-band: "#18191B"
  on-surface: "#FFFFFF"
  text-body: "#AFB1B6"
  text-secondary: "#94979E"
  text-quiet: "#797D86"
  text-label: "#C9CBCF"
  border: "#303236"
  border-subtle: "#242628"
  surface-mint: "#E4F1EB"
  on-mint: "#000000"
  text-on-mint-secondary: "#61646B"
  marker: "#FF3621"
```

Keep most of the page neutral. Black is the main canvas; charcoal supports larger chapters and technical visuals. White carries primary text and actions, with gray establishing secondary levels. Green is selective emphasis, especially for established feature icons and small signals.

Pale mint creates a deliberate full-width chapter for trust, community, or supporting explanations. Use black text, gray supporting copy, fine dividers, and occasional flat green text highlights.

Large explanatory statements can use a white opening clause followed by a gray continuation. On mint, use black followed by gray. Other headings follow their component's color treatment; FAQ headings remain a single color.

Colorful editorial artwork, official logos, syntax highlighting, and charts may extend beyond the page palette within their own visual context. Choose text colors for readable contrast against the actual surface.

## Typography

Use **Inter** for all headings and for prose, navigation, buttons, and descriptive labels. **Section headings use Regular, weight 400.** Card and component titles use their appropriate local weight; social-card names, for example, use Medium. FAQ questions use Regular.

Use **Geist Mono** for uppercase section eyebrows, code, technical identifiers, category/date metadata, and numbered markers. Use the official wordmark asset.

| Role                        | Desktop size     | Weight       | Line height | Tracking |
| --------------------------- | ---------------- | ------------ | ----------- | -------- |
| Large display               | 80px             | 400          | 1           | -0.04em  |
| Product hero                | 72px             | 400          | 1           | -0.04em  |
| Editorial page title        | 56px             | 400          | 1.125       | -0.04em  |
| Section heading             | 44–48px          | 400          | 1.125       | -0.04em  |
| Feature heading             | 28–32px          | By component | 1.25–1.375  | -0.04em  |
| Body                        | 16–20px          | 400          | 1.5         | -0.02em  |
| Button and directional link | 16px             | 500          | 1           | -0.02em  |
| Navigation                  | 15px             | 400          | 1           | -0.02em  |
| Section eyebrow             | 12px, Geist Mono | 500          | 1           | 0        |

Hero headings must not exceed **72px at any viewport width**. The 80px display role is reserved for suitable non-hero sections.

These are role defaults rather than a mandatory scale for every page. Scale, intentional line breaks, color, and whitespace carry the hierarchy. Keep paragraphs at a comfortable reading measure, even alongside a wide illustration.

Descriptive labels beside benefit rows use Inter Regular in secondary gray, typically 20px/25px, aligned with the first heading line. Section eyebrows are a separate role: compact uppercase mono with a small red-orange triangle. Use that triangle in the hero and at most one or two middle-page sections.

Headings and action labels use sentence case. Technical identifiers and official acronyms retain their correct capitalization.

## Layout and spacing

Use centered content with full-width section backgrounds and shared alignment across the page. In approximately 90% of cases, choose a desktop section content width of **1216px, 1344px, or 1536px**. These widths describe the overall content area inside a section, not each individual column. Choose among them to suit the content and page composition. Other widths are individual design decisions for specific needs, such as a narrower article reading column. On smaller viewports, adapt the content width to the available space and page gutters.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  gutter-desktop: 32px
  gutter-mobile: 20px
  xl: 48px
  xxl: 64px
  section-half: 80px
  section: 160px
```

Use smaller gaps to group related elements and larger gaps to separate ideas. Major desktop content groups commonly have about 160px of breathing room, counting the combined padding of adjacent sections. Adjust spacing to density and viewport rather than applying a rigid grid.

Alternate surfaces to establish meaningful chapters. When two light sections have one or two content blocks or sections between them, use `#18191B` across that intervening content.

The section immediately before the closing CTA must have a visibly different background. Choose a contrasting preceding section or place a meaningful light section between matching dark sections.

### Responsive principles

Use the relevant component's code for breakpoint behavior. Tailwind breakpoint aliases in this repository are desktop-first maximum widths; for example, `lg:` applies at or below 1023px and `md:` at or below 767px.

As space narrows, reduce typography and section padding, stack columns in a clear reading order, move descriptive rails above content, and retain comfortable gutters. Search and category navigation can become a horizontal scrollable row. Tables and code may scroll locally while preserving their labels and meaning.

Keep paired hero actions together horizontally. When they no longer fit beside the heading, move the pair below the text. Use compact sizing and spacing at narrow widths. Verify the actual layout in the browser.

## Shapes, depth, and motion

The page is predominantly flat. Use whitespace, surface contrast, nesting, and fine borders to establish hierarchy. Structural panels, forms, grids, and technical blocks have square corners; buttons have a full pill silhouette. Avatars and small diagram nodes may use their own geometry.

Borders and dividers are generally 1px, using quiet gray. Wide horizontal graphics provide their own visual separation; leave out an additional divider beneath the graphic or its caption. Texture, directional light, and localized glow can support a particular explanation. Keep text and controls on a readable surface.

Use restrained color, opacity, and border transitions for interactive elements, typically around 200ms. Product animation should explain behavior or state. Honor reduced motion and preserve a clear static state.

## Components and section patterns

Choose patterns by the information they need to communicate. A product explanation, customer story, and event listing should have different content structures while sharing the same visual language.

### Header and footer

Keep navigation compact, with the logo and product links on the left and account actions on the right. A fine divider separates the header from content. Use an outlined login action and a small white signup pill. The footer returns to black, with a brand/status area and grouped links. Reuse the existing navigation's keyboard, touch, and mobile behavior.

### Buttons and links

Primary actions are white pills with dark text. Secondary actions use a fine gray outline. Standard hero and CTA buttons are **44px tall**; compact controls use their component's size. Keep one clear primary action per local group and use short, action-oriented labels.

Directional text links use Inter Medium 16px, an 8px arrow gap, and a small existing arrow asset. On dark surfaces use white text and a `#AFB1B6` arrow; on light surfaces use black text and a `#61646B` arrow. Standalone directional links have no underline; inline links follow the surrounding text treatment. **A link's font size must not exceed its related descriptive text.**

Keep hover, keyboard focus, selected, disabled, and loading states recognizable. Preserve labels or a clear progress state during interaction.

### Hero and product explanations

A product hero combines a left-aligned title, an action pair, and a large technical visual. Supporting customer logos may follow. Editorial heroes can prioritize a featured story, image, or introduction instead.

Benefit rows combine a descriptive category, a heading, and supporting text, with an illustration where useful. Thin horizontal rules establish rhythm. Text-only rows and illustrated rows are both valid.

For a broader editorial explanation, combine a strong statement with a large diagram or unequal visual/text regions. Let the importance and relationship of the content determine the proportions.

### Feature groups

Use open columns and fine dividers for related features. Spacious groups of three main capabilities can combine white dotted icons, short headings, and descriptions. Numbered columns suit principles or a sequence. Denser capability grids use compact filled geometric green icons and short text with a white feature name followed by gray explanation.

Choose one marker family within a group: zero-padded numbers, existing filled green icons, or existing white dotted icons. Small interface controls and technical diagrams may use their own appropriate outlined glyphs. Preserve official logo proportions and clear space.

### Statistics, testimonials, and community

Use pale-mint chapters for customer proof or value statements. A statement with metrics can sit beside explanatory copy or a customer quote. Metrics are large regular-weight numbers with short explanations. Use verified claims appropriate to the page.

Standalone testimonials use open columns with a customer logo, quote, and attribution. Quote text can use Geist Mono; restrained flat green highlights emphasize selected words. Let longer quotes determine the necessary height.

Community sections can use square darker-mint cards with official platform logos, Medium-weight names, short descriptions, and specific directional links. Keep these cards distinct from the open-column treatment of metrics and testimonials.

### Calls to action

A mid-page CTA is a charcoal band with a centered statement and one white pill action beneath it. The statement can combine white and muted-gray clauses, with low-contrast branching artwork behind it.

The closing CTA is broader and left aligned, with a white lead statement, supporting copy, and a clear action. Branching artwork can extend from the right while keeping the text region clear.

### Forms

On desktop, place introductory copy beside a bounded dark form. Use square corners, a 1px gray border, visible labels, and generous internal spacing. Related short fields may share a row; the message spans the form width.

**Fields are 44px tall** with Inter Regular 16px text; labels use Inter Regular 15px. Message fields are taller. **Submit buttons inside forms are 40px tall**, with Inter Medium 16px labels. Stack fields on mobile and keep labels, errors, focus, loading, and success states clear.

### FAQ

Use a complete, coherent FAQ treatment: either a compact black section or a wider charcoal chapter. Keep the heading monochrome, questions Inter Regular, answers secondary gray, and rows separated by fine rules. Use existing chevrons and make the entire question row the disclosure control. The first answer is initially open.

Match the title's scale to the section's overall proportions. On narrow screens, place the heading above the list. Preserve accessible disclosure behavior and links within expanded answers.

### Editorial, search, and categories

A content hub combines featured content with a searchable or categorized stream. Vary the composition for the material: stories, guides, events, and resources can have different imagery, metadata, and supporting content.

Use an open search/category rail beside desktop results. Search is a compact **40px** square-cornered field with a fine border. Categories use uppercase Geist Mono Regular with a clear selected state. At narrow widths, keep search accessible and allow categories to scroll horizontally. Provide clear-query and empty-results states.

Category/date metadata uses Geist Mono Medium 13px, uppercase, with a centered 4px square separator and 8px gaps. Standard category text is blue `#648DFF`, dates gray `#797D86`, and the separator `#61646B`; featured metadata can use green.

Article pages prioritize a readable text column, title, subtitle, author/date information, and cover art. Use the existing article prose styles for headings, lists, code, and images. Supplemental navigation stays outside the main reading column where space permits.

### Pricing and structured data

Use aligned columns, fine shared rules, and consistent numeric baselines. Highlight a selected plan or important value through restrained emphasis. Keep selectors near the values they affect and preserve comparison labels when adapting to narrow screens.

## Graphic style

Illustrations explain recognizable product behavior through interface fragments, technical blocks, diagrams, charts, and relationships. Create a composition for the current subject while carrying over the visual language; existing assets and primitives are building blocks.

Keep graphics predominantly black, charcoal, gray, and white, with selective muted color. A contained illustration can use an overall `#131415` canvas; floating-window compositions can remain transparent over the page. Use surface contrast and overlapping or nested square panels for depth.

The available accent families are **orange `#F99D51`, muted green `#39A57D`, and blue `#648DFF`**. Apply them locally to categories, states, chart series, or a focused operation. Bright brand green is an occasional small signal. Pale mint can highlight an active region. Keep the color assignment consistent within each graphic.

Use fine gray borders and connectors, generally around 1px. Solid outlines describe panels; dashed boundaries can group an environment or subsystem. Inter suits human-readable interface labels, while Geist Mono suits code and technical identifiers. Keep explanatory content legible.

Optional low-contrast grain, dithering, and data rows add texture. The vertical-line background pattern is optional and mainly suited to large illustrations. Charts use subdued grids and quiet fills. Official provider logos retain their colors within their own slots.

Interactive code panels use readable mono text, restrained syntax highlighting, a clear copy action, and local scrolling where needed.

## Implementation starting points

Read the relevant component before extending a pattern:

- Fonts and theme: `@src/app/fonts.js`, `@tailwind.config.js`.
- Layout: `@src/components/shared/container/container.jsx`.
- Actions: `@src/components/shared/button/button.jsx`.
- Product hero: `@src/components/pages/backend-platform/hero/hero.jsx`.
- Benefit rows: `@src/components/shared/product-benefits/product-benefits.jsx`.
- Feature markers: `@src/components/shared/numbered-steps/numbered-steps.jsx`, `@src/components/pages/pricing/features/features.jsx`, `@src/components/pages/backend-platform/built-for-agents/built-for-agents.jsx`.
- Metrics and testimonials: `@src/components/pages/about/vision/vision.jsx`, `@src/components/pages/backend-platform/backed-by/backed-by.jsx`, `@src/components/pages/case-studies/testimonials/testimonials.jsx`.
- Community: `@src/components/pages/about/connections/connections.jsx`.
- CTA: `@src/components/shared/cta-new/cta-new.jsx`.
- FAQ: `@src/components/shared/faq/faq.jsx`.
- Forms: `@src/components/pages/contact-sales/hero/contact-form/contact-form.jsx`.
- Search and categories: `@src/components/pages/blog/sidebar/sidebar.jsx`, `@src/components/shared/blog-search/search-input.jsx`, `@src/components/pages/case-studies/cards/cards.jsx`.
- Article typography: `@src/styles/blog-content.css`.
