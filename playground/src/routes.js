// The app's pages: each route's pattern, its page file from the playground's
// folder, and its component. The comment bar keys each page's comments by the
// pattern, so `/classes/9-maths` and `/classes/10-history` share them.

import { ClassPage } from './pages/ClassPage.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

export const ROUTES = [
  // `/` can't take comments, as an address needs a segment, so the root page is `/home`.
  { pattern: '/home', file: 'src/pages/HomePage.jsx', Page: HomePage },
  {
    pattern: '/classes/[classId]',
    file: 'src/pages/ClassPage.jsx',
    Page: ClassPage,
  },
  {
    pattern: '/settings',
    file: 'src/pages/SettingsPage.jsx',
    Page: SettingsPage,
  },
];

/**
 * Finds the route a path matches, with its params.
 *
 * @param pathname - The path, such as `/classes/9-maths`
 * @returns `{ route, params }`, or null when no route matches
 */
export function matchRoute(pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const route of ROUTES) {
    const pattern = route.pattern.split('/').filter(Boolean);
    if (pattern.length !== parts.length) continue;
    const params = {};
    const matches = pattern.every((segment, index) => {
      const param = /^\[(\w+)\]$/.exec(segment);
      if (param) params[param[1]] = decodeURIComponent(parts[index]);
      return param !== null || segment === parts[index];
    });
    if (matches) return { route, params };
  }
  return null;
}

/**
 * The page the comment bar shows a path's comments for.
 *
 * @param pathname - The path
 * @returns `{ address, file }`, or null to hide the bar
 */
export function resolvePage(pathname) {
  const match = matchRoute(pathname);
  return match && { address: match.route.pattern, file: match.route.file };
}
