// The public pages every test walks through. Album pages come from the same list the site uses.
import { collections } from '../../src/data/home';

export const PAGES = [
  { path: '/', name: 'home' },
  { path: '/our-work', name: 'our work' },
  ...collections.map((c) => ({ path: `/our-work/${c.slug}`, name: `${c.name} album` })),
  { path: '/about', name: 'about' },
  { path: '/privacy', name: 'privacy' },
  { path: '/a-page-that-does-not-exist', name: 'page not found', status: 404 },
];
