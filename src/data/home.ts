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
    chapters: [
      { kicker: 'The groom', title: 'His day, <em>perfectly</em> planned', text: 'From the quiet of getting ready to the moment he steps out with his groomsmen, we keep every part of his morning calm and on time. All he has to do is enjoy his day.', video: '/media/weddings/the-groom.mp4', poster: '/media/weddings/the-groom.jpg' },
      { kicker: 'The bride', title: 'Every moment, <em>hers</em> to feel', text: 'Her coral beads, her bridal crown and her friends dancing around her. We look after the timings and the small details, so she can be present for every moment of her day.', video: '/media/weddings/the-bride.mp4', poster: '/media/weddings/the-bride.jpg' },
      { kicker: 'The wedding', title: 'Two hearts, <em>one</em> beautiful day', text: 'Their colours, their culture and a setting that lets them shine. We bring your theme to life and coordinate the whole day, so the two of you are free to simply be together.', video: '/media/weddings/the-wedding.mp4', poster: '/media/weddings/the-wedding.jpg' },
    ],
    finale: { kicker: 'Your day is next', title: 'Your love story, <em>beautifully</em> told.', text: 'Share your date, your colours and the feeling you want. A real member of our team will reply personally.', cta: 'Plan your wedding with us' },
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

// "What we do": one service at a time, each with its photo (src/assets/photos/event-<photo>.jpg) and short tags.
export const services = [
  { n: '01', name: 'Full event planning', ghost: 'PLANNING', photo: 'arch-walkway', alt: 'An outdoor walkway of white arches lined with portrait panels', text: 'From intimate celebrations to grand occasions, we plan an event that reflects your personality, your dreams and your story.', tags: ['Intimate to grand', 'Quoted for your event', 'A real person throughout'] },
  { n: '02', name: 'Styling and décor', ghost: 'STYLING', photo: 'reception-room', alt: 'Reception styled with candelabras, florals and teal draping', pos: '42% 50%', text: 'Where elegance meets artistry: the room, the tables and the small details that make an event feel personal.', tags: ['The room', 'The tables', 'The small details'] },
  { n: '03', name: 'Colour and theme matching', ghost: 'COLOUR', photo: 'head-table', alt: 'Crystal and floral ceiling above the head table', pos: '25% 30%', text: 'Bring your wedding colours or a theme you love. Our designer works with you personally on the look.', tags: ['Your colours', 'Your theme', 'Designed with you'] },
  { n: '04', name: 'Vendor sourcing and coordination', ghost: 'VENDORS', photo: 'stage', alt: 'A stage with white pillars, flowers and a screen, lit in purple and teal', text: 'We find competent vendors and coordinate them on the day, so your guests are comfortable from arrival to goodbye.', tags: ['Competent vendors', 'Coordinated on the day', 'Guests looked after'] },
  { n: '05', name: 'Travel events', ghost: 'TRAVEL', photo: 'tribute-wall', alt: 'A tribute wall of portraits and keepsake pages beside a white arch', text: 'Our studio is in Ugbor, GRA, Benin City, and we travel to plan and style your event anywhere in Nigeria.', tags: ['Anywhere in Nigeria', 'We come to you'] },
];

export const steps = [
  { name: 'Consultation', text: 'We listen to your story, your colours and what matters most.' },
  { name: 'Design', text: 'A theme, palette and plan made for you, quoted individually.' },
  { name: 'Coordination', text: 'We source and manage every vendor and every detail.' },
  { name: 'Your day', text: 'You live the moment. We take care of the rest.' },
];

export const faqs = [
  { q: 'How much do you charge?', a: 'Every event is different, so we only give a price after we have talked with you about yours. Plan your event with us (your date, guest count and location help), and a member of our team will reach out to discuss it and then give you a personal quote.' },
  { q: 'How do you handle the pressure of a big event?', a: 'With planning and a calm team. We agree a clear timeline, confirm every vendor ahead of time and manage the day on the ground, so you can enjoy it. If you would like to talk it through, call us during the day, or send your request and tell us the best time to call you.' },
  { q: 'Are you available to travel?', a: 'Yes. Our studio is in Ugbor, GRA, Benin City, and we plan and style events anywhere within Nigeria.' },
  { q: 'Can you help me find competent vendors?', a: 'Yes. We source trusted vendors such as caterers, venues, decorators, photographers and entertainment, matched to your style and budget.' },
  { q: 'Do you take a deposit before planning?', a: 'Yes. Once you are happy with your quote, a 30% deposit secures your date, and the balance can be paid in instalments. Our team will agree the details with you directly.' },
  { q: 'Can you match my wedding colours and theme?', a: 'Yes, we can. Tell us your colours and theme when we speak, and send any inspiration pictures on WhatsApp. Our designer will work with you personally on the look.' },
  { q: 'Can you coordinate the vendors so my guests are comfortable?', a: 'Yes. We coordinate every vendor on the day, from seating and service to timing, so your guests are looked after from arrival to goodbye.' },
  { q: 'Can I call you anytime about my event?', a: 'You can call us during the day on 0701 519 9071 or 0706 511 9471, or chat with us on WhatsApp. When you plan your event with us, choose the best time to call (morning or afternoon) and we will ring you then.' },
];
