# ADR 0001: Key decisions (2 Dec 2026)

| Decision | Reason |
|---|---|
| Hybrid Astro site (static pages + a few server routes) | Fast on mobile data and search-friendly; server only for form, booking, staff area |
| No online payments | Prices are only set after a human conversation; deposits handled by the team |
| n8n for all automations | Alerts, AI drafts, reminders and daily summary without custom job code |
| Staff login at /staff only | Enquiries contain personal data (NDPA); visitors never log in |
| Flower rendered in Blender | Real bloom states and realistic petals; code drawing looked illustrated |
| Charcoal #26272C used sparingly | Pure graphite can be hard to read on cheap/bright screens |
| Red palette (rose #B4233A, garnet #8E1B2E, petal #F2B8BF) replaces blush | User chose red; a deep red rose flower ties the site together; all text pairs pass WCAG AA |
| Homepage direction C "Garden light" (2 Dec 2026) | Chosen by the user from three previews: linen hero, flower centred, headline beneath; charcoal only for "How we work" and footer |
| Three collections: Weddings, Birthdays, Engagements (2 Dec 2026) | User decision; the rose keeps 6 outer petals for realism, each collection taps a 120° wedge (two petals), with buttons under the flower on phones |
| Client event photos used without blurring (2 Dec 2026) | User confirmed the client has permission to use these memorial event photos (already published elsewhere). Originals in design/media-source/photos (not in git); web copies in src/assets/photos |
| Four collections: Weddings, Birthdays, Engagements, Tributes (2 Dec 2026) | User added Tributes. Rose now has 8 outer petals, two per collection (90° tap zones). Petal -> /our-work album: closed cover, tap to open, video pages inside |
| Albums: Weddings, Birthdays, Tributes; book scrapped (2 Dec 2026) | User removed Engagements and the logbook. Petal tap -> petal storm -> album theatre page with up to 3 highlight chapters (6-8 s). Birthdays has a celebration theme (balloons, confetti); Tributes and Weddings use petals |
| Homepage motion upgrade (2 Dec 2026) | From the approved preview (design/preview/upgrade-preview.html). Hero petals drift evenly left and right, timed in seconds to the screen width (slower on phones) and fade behind the headline. "What we do" is one service at a time in an arch window, changing by itself every ~3.3 s (longer for longer text), with tabs, pause and swipe; no hover pause. Footer finale: her logo writes in, a small rose blooms, petals ride her flowing line out to each tip and fall beside the words. No intro/loading screen and no spotlight section (user: felt copied) |
| Weddings album from the client's videos (2 Dec 2026) | Three chapters: The groom, The bride, The wedding (scripts/media/highlights.py, segments can mix source videos). Copy describes only what the footage shows |
