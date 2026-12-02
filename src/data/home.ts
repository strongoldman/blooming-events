// Homepage content. Albums use the client's real footage only; empty albums say so honestly.
export type Chapter = { kicker: string; title: string; text: string; video: string; poster: string };
export type Collection = {
  slug: string;
  name: string;
  line: string;
  theme: 'petals' | 'celebration';
  chapters: Chapter[];
  finale: { kicker: string; title: string; text: string; cta: string };
  /** Facts about the featured event. Only what is confirmed: leave place/date/guests out until the client gives them. */
  event?: { occasion: string; theme?: string; palette: { name: string; hex: string }[]; highlights: string[]; place?: string; date?: string; guests?: string };
};

// Three albums on the rose. Each chapter is a 6-8 s highlight (see scripts/media/highlights.py).
// Titles may contain <em> for the accent words.
export const collections: Collection[] = [
  {
    slug: 'weddings',
    name: 'Weddings',
    line: 'Vows, colour and every detail in place',
    theme: 'petals',
    chapters: [],
    finale: { kicker: 'Our wedding album', title: 'Your love story, <em>beautifully</em> told.', text: 'We are adding our latest weddings soon. In the meantime, tell us about your day and a real member of our team will reply personally.', cta: 'Plan your wedding with us' },
  },
  {
    slug: 'birthdays',
    name: 'Birthdays',
    line: 'Milestones styled to feel like you',
    theme: 'celebration',
    chapters: [
      { kicker: 'Chapter one', title: 'Made <em>for her</em>', text: 'Her portraits, a love letter from her husband and a cake with her name on it. Every birthday we plan begins with the person being celebrated.', video: '/media/birthdays/made-for-her.mp4', poster: '/media/birthdays/made-for-her.jpg' },
      { kicker: 'Chapter two', title: 'A table set <em>for celebration</em>', text: 'Long white tables, gold chairs, lilies and sunflowers under soft draped light, so every guest feels part of the moment.', video: '/media/birthdays/the-table.mp4', poster: '/media/birthdays/the-table.jpg' },
      { kicker: 'Chapter three', title: 'In <em>every</em> detail', text: 'Silver chargers, named place cards and a black, white and silver palette carried through the room. Tell us your colours and we will bring them to life.', video: '/media/birthdays/the-details.mp4', poster: '/media/birthdays/the-details.jpg' },
    ],
    event: {
      occasion: 'Birthday celebration',
      theme: 'A White Affair',
      palette: [{ name: 'Black', hex: '#1E1E22' }, { name: 'White', hex: '#F4F1EC' }, { name: 'Silver', hex: '#C9CDD2' }, { name: 'Gold', hex: '#D4AF6A' }],
      highlights: ['Portrait displays', 'Balloon installations', 'Lilies and sunflowers', 'Silver chargers'],
    },
    finale: { kicker: 'Your day is next', title: 'Let us plan <em>your</em> celebration.', text: 'Share your date, your colours and the feeling you want. A real member of our team will reply personally.', cta: 'Plan a birthday with us' },
  },
  {
    slug: 'tributes',
    name: 'Tributes',
    line: 'Celebrating a life with grace and warmth',
    theme: 'petals',
    chapters: [
      { kicker: 'Chapter one', title: 'A life, <em>beautifully</em> remembered', text: 'When you say goodbye to someone you love, every detail should feel like them. Blooming Events quietly takes care of the planning, so your family can be present for one another.', video: '/media/tributes/arrival.mp4', poster: '/media/tributes/arrival.jpg' },
      { kicker: 'Chapter two', title: 'Their story, <em>told with care</em>', text: 'Portraits, tribute walls and keepsake displays let every guest pause and remember. We design each one around the photographs and words your family chooses.', video: '/media/tributes/tributes.mp4', poster: '/media/tributes/tributes.jpg' },
      { kicker: 'Chapter three', title: 'A gathering that feels <em>like home</em>', text: 'From the ceiling to the last place setting, we create a calm, beautiful space for family and friends to celebrate a life well lived.', video: '/media/tributes/reception.mp4', poster: '/media/tributes/reception.jpg' },
    ],
    event: {
      occasion: 'Memorial tribute',
      theme: 'A celebration of life',
      palette: [{ name: 'Teal', hex: '#1E8C8E' }, { name: 'White', hex: '#F4F1EC' }, { name: 'Gold', hex: '#CDB08A' }, { name: 'Cornflower blue', hex: '#8AA8E0' }],
      highlights: ['Portrait and tribute walls', 'Draped ceiling with crystals', 'Gold candelabras', 'Serpentine head table'],
    },
    finale: { kicker: 'Whenever you are ready', title: 'Let us honour <em>them</em> beautifully.', text: 'Tell us about the person you are celebrating. A real member of our team will reply, gently and personally.', cta: 'Plan a tribute with us' },
  },
];

export const services = [
  { n: '01', name: 'Full event planning', text: 'From the first idea to the last guest leaving: budget, timeline, design and a calm team on the day.' },
  { n: '02', name: 'Styling and décor', text: 'Colour and theme matching, florals, tablescapes and lighting that tell your story.' },
  { n: '03', name: 'Vendor sourcing and coordination', text: 'Trusted caterers, venues, photographers and more, coordinated so your guests are comfortable.' },
  { n: '04', name: 'Destination and travel events', text: 'We plan and travel to celebrate with you anywhere within Nigeria.' },
];

export const steps = [
  { name: 'Consultation', text: 'We listen to your story, your colours and what matters most.' },
  { name: 'Design', text: 'A theme, palette and plan made for you, quoted individually.' },
  { name: 'Coordination', text: 'We source and manage every vendor and every detail.' },
  { name: 'Your day', text: 'You live the moment. We take care of the rest.' },
];

export const faqs = [
  { q: 'How much do you charge?', a: 'Every event is different, so we quote each one individually. Tell us your date, guest count, location and ideas in the quote form and a member of our team will get back to you with a personal quote.' },
  { q: 'How do you handle the pressure of a big event?', a: 'With planning and a calm team. We agree a clear timeline, confirm every vendor ahead of time and manage the day on the ground, so you can enjoy it. If you would like to talk it through, book a call.' },
  { q: 'Are you available to travel?', a: 'Yes. Our studio is in Ugbor, GRA, Benin City, and we plan and style events anywhere within Nigeria.' },
  { q: 'Can you help me find competent vendors?', a: 'Yes. We source trusted vendors such as caterers, venues, decorators, photographers and entertainment, matched to your style and budget.' },
  { q: 'Do you take a deposit before planning?', a: 'Yes. Once you are happy with your quote, a 30% deposit secures your date, and the balance can be paid in instalments. Our team will agree the details with you directly.' },
  { q: 'Can you match my wedding colours and theme?', a: 'Absolutely. Share your colours, theme or inspiration pictures in the quote form, and our designer will work with you personally on the look.' },
  { q: 'Can you coordinate the vendors so my guests are comfortable?', a: 'Yes. We coordinate every vendor on the day, from seating and service to timing, so your guests are looked after from arrival to goodbye.' },
  { q: 'Can I call you anytime about my event?', a: 'You can call us during the day on 0701 519 9071 or 0706 511 9471, chat with us on WhatsApp, or book a consultation call at a time that suits you.' },
];
