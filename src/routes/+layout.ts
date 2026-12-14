import type { LayoutLoad } from './$types';
import { createWordPressClient } from '#lib/content/runtime-client.ts';

export const ssr = false;
export const prerender = true;
export const trailingSlash = 'always';

export const load: LayoutLoad = ({ depends, fetch }) => {
  depends('wordpress:navigation');
  const wordpress = createWordPressClient(fetch);
  const navigation = wordpress.getNavigation()
    .then((result) => ({ ...result, navigationState: 'ready' as const }))
    .catch(() => ({ categories: [], pages: [], navigationState: 'unavailable' as const }));
  return { navigation };
};
