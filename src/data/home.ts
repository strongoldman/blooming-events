// Homepage content. Event stories are samples until the client sends real ones.
export type AlbumPage = { title: string; caption: string; video: string; poster: string };
export type Collection = { slug: string; name: string; line: string; pages: AlbumPage[] };

// Albums open from the rose's petals. Pages hold real footage only; empty albums say so honestly.
export const collections: Collection[] = [
  { slug: 'weddings', name: 'Weddings', line: 'Vows, colour and every detail in place', pages: [] },
  { slug: 'birthdays', name: 'Birthdays', line: 'Milestones styled to feel like you', pages: [] },
  { slug: 'engagements', name: 'Engagements', line: 'Intimate moments, beautifully set', pages: [] },
  {
    slug: 'tributes',
    name: 'Tributes',
    line: 'Celebrating a life with grace and warmth',
    pages: [
      {
        title: 'The tribute walk',
        caption: 'Portraits, framed tributes and a garden arch welcomed family and friends as they arrived.',
        video: '/media/tributes/tribute-walk.mp4',
        poster: '/media/tributes/tribute-walk.jpg',
      },
      {
        title: 'The reception',
        caption: 'A teal and white ceiling of florals and crystals over gold-legged tables and candelabras.',
        video: '/media/tributes/reception.mp4',
        poster: '/media/tributes/reception.jpg',
      },
    ],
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
