# Style guide (living)

North star: **Blooming = beautiful, alive, unfolding.** design_1.md is only a guide; design decisions are ours (recorded in docs/adr).

Direction: **C · Garden light**: soft linen hero, the red flower centred with the headline beneath, pearl and linen sections, charcoal only for the process band and footer.

## Colour: "red rose at dusk"
The flower is a deep red bloom; the site's colours come from it.

| Token | Hex | Use | Contrast |
|---|---|---|---|
| rose | #B4233A | Main brand red: buttons (pearl text), key lines, the petals | pearl on rose 5.9:1 |
| garnet | #8E1B2E | Accent words on light, button hover, petal bases | 8.1:1 on pearl |
| petal | #F2B8BF | Accent words and labels on charcoal, soft glows | 8.8:1 on charcoal |
| champagne | #CDB08A | Flower centre, photo corners, fine rules | 7.2:1 on charcoal |
| charcoal | #26272C | "How we work" band and footer only; body text on light | 13.5:1 with pearl |
| pearl | #F7F3EE | Main light background, text on charcoal | |
| linen | #EFE8E1 | Alternate light sections | |
| muted | #5E595D | Secondary text on light | 5.6:1 on linen |
| mist | #C9C2C5 | Secondary text on charcoal | 8.5:1 |

Rules: red is the hero of the flower and of ONE action per section; never red text on charcoal (use petal); never large red blocks behind body text.

## Type
- Headings: Cormorant, 400 (500 on charcoal); italic for one accent phrase per section
- Body and UI: Jost 400, 18px (19px on phones), line height 1.6
- Labels: Jost 500 uppercase, 0.22em tracking, 13px minimum

## Space, shape, motion
- Spacing 4/8/16/24/32/48/64/96; max width 1200px
- Buttons: pill; images: 4px radius; one soft shadow only on floating cards
- Motion: slow (600–1200ms) ease-out; no bounce; respects reduced motion

## Flower (Blender)
Garden-rose style bloom: garnet at the petal base → rose red body → slightly lighter, velvety tips with a petal-pink sheen; translucent edges (subsurface); champagne-gold centre.
