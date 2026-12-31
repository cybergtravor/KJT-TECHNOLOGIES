# SKULORA product assets

SKULORA is a product of KJT TECHNOLOGIES. These files come from the official SKULORA
logo that KJT TECHNOLOGIES supplied.

| File | What it is | Use |
|---|---|---|
| `skulora-logo.png` | The official logo, exactly as supplied (1000×257, transparent) | Master copy; do not edit |
| `skulora-logo-trimmed.png` | The same logo with only the transparent margin removed (955×210) | Website (`src/data/skulora.ts` → `logo`) |
| `skulora-symbol.png` | The book symbol cropped from the logo, padded to 512×512, colours unchanged | Small icon in the interface previews |
| `skulora-og.jpg` | 1200×630 sharing image: the logo, the slogan and "A product of KJT TECHNOLOGIES" | Open Graph and Twitter image for `/products/skulora` |

## Rules

- **Shape:** never stretch, recolour or redraw the logo.
- **Dark backgrounds:** place the logo on a white tile. The supplied logo has a navy wordmark, and no official on-dark version was provided.
- **Colours** sampled from the logo:
  - Navy `#142B4A`.
  - Teal `#16B8A6`: for fills and icons only.
  - Teal text on white: use `#0B7A6F`, which meets WCAG AA.
- **Still needed:** if KJT produces an official white or on-dark SKULORA logo, or an app icon, add it here and update `SkuloraLogo` in `src/components/skulora/SkuloraBrand.tsx`.

## Regenerating the sharing image

```bash
node scripts/render-skulora-og.cjs
```
