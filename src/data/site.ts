export const site = {
  name: 'Blooming Events',
  tagline: 'Turning moments into memories',
  line: 'We curate exquisite events where elegance meets artistry.',
  address: 'Ugbor, GRA, Benin City, Edo State',
  phones: [
    { display: '0701 519 9071', tel: '+2347015199071' },
    { display: '0706 511 9471', tel: '+2347065119471' },
  ],
  whatsapp:
    'https://wa.me/2347015199071?text=' +
    encodeURIComponent('Hello Blooming Events, I would like to plan an event.'),
  // Her Instagram and TikTok links are kept out of the code (private for now):
  // they come from INSTAGRAM_URL and TIKTOK_URL in .env / Vercel, see src/lib/socials.ts.
  // Menu. "plan: true" opens the Plan your event popup (the link still works without JavaScript).
  // About comes back once her story and photos arrive (questions in docs/about-questions.md).
  nav: [
    { href: '/#services', label: 'Services' },
    { href: '/our-work', label: 'Our work' },
    { href: '/#plan', label: 'Contact', plan: true },
  ] as { href: string; label: string; plan?: boolean }[],
};
