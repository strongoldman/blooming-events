# Blooming Events — One-page spec (v1)

Source: client brief (2 Dec 2026) and design_1.md, used as guides only.

## 1. Problem
Blooming Events is a new event planning and styling brand in Ugbor, GRA, Benin City with no online home: enquiries are scattered across social media, one rep answers the same questions by hand, and new clients have nothing to see.

## 2. Users and their one main action
| User | Main action |
|---|---|
| Prospective client | See her work, then request a quote (or WhatsApp / call by day) |
| Booked client | Book a daytime consultation call |
| Rep | See every enquiry in one place and approve a drafted reply |
| Owner | See all enquiries and bookings; stay in control of prices and decisions |

## 3. Must-haves (v1)
1. Beautiful public site: Home, About, Services, Our Work, FAQ, Contact
2. The blooming flower (Blender-rendered): three tap zones (Weddings, Birthdays, Tributes); tapping sets off a petal storm into that album's theatre page (/our-work/<album>): the name forms from petals or confetti, then up to three highlight chapters (writing beside a blooming film)
3. Lookbook albums that play like a slideshow
4. Quote-request form saved to the database
5. Staff area (login) with every enquiry, notes and status
6. AI reply drafts (via n8n) that the rep approves before sending
7. Consultation booking (daytime slots)

Nice-to-haves: planning guides (blog), date checker, theme picker, analytics, reviews (real only).
Not in v1: online payments (prices are set after a human conversation), client login.

## 4. Data to save
enquiries, reply_drafts, approved_answers, staff_notes, consultation_slots, consultations, staff users and invites.

## 5. How the client earns
Event planning and styling fees, quoted individually; 30% deposit secures the date (collected by the team, not the site).

## 6. Done when
- A test enquiry lands in the staff list, and the rep is alerted by n8n
- An AI draft for each of the 8 common questions appears and can be approved or edited
- A consultation slot can be booked once and not twice
- Logged-out visitors cannot open any /staff page
- Mobile Lighthouse performance, accessibility and SEO are 90+

## 7. Sitemap
Public (built, 3 Dec 2026): / (home: services, how we work, FAQ, contact; Plan your event popup) · /our-work (the rose) · /our-work/weddings · /our-work/birthdays · /our-work/tributes · /about · /privacy · 404 (any unknown address)
/about: written 3 Dec 2026 from what the owner has already told us (she gave a free hand); her answers in docs/about-questions.md can still enrich it
Staff (login, noindex, never in sitemap.xml): /staff/login · /staff/forgot-password · /staff/reset-password · /staff (enquiries) · /staff/enquiries/[ref] · /staff/account · /staff/join (invite link) · /admin (the team, admin only)
Dropped: /services, /faq, /contact (now sections of the home page), /book (best time to call instead), /staff/bookings, /staff/answers (with AI drafts, later)
For search engines: /sitemap.xml and /robots.txt are generated from the page data and `site` in astro.config.mjs

## 8. Main flow (prospective client)
Finds the brand → watches the flower bloom → taps a petal → browses the lookbook → reads FAQ → requests a quote → a person replies on WhatsApp/call → deposit agreed directly → booked.

## 9. Keywords per page (starting set, check with Search Console later)
- Home: event planner Benin City; event planning and styling Benin City
- Services: wedding planner Benin City; event decorator Benin City; vendor coordination
- Our Work: wedding decoration ideas Nigeria; birthday party styling Benin City
- FAQ: how much does an event planner cost in Benin City; do event planners travel in Nigeria

## 10. Content needed from the client
Original logo (SVG/PNG), original videos and photos, real event details per collection, TikTok and Instagram handles, her portrait and story, approved wording for the 8 answers, which slots she takes calls.
