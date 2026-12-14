import type { PageLoad } from './$types';
import { createWordPressClient } from '#lib/content/runtime-client.ts';

const emptyHome = {
  frontPage: null,
  complete: false,
  featured: null,
  recipes: [],
  stories: [],
  balancedBitesArticle: null,
  balancedBitesCategory: null,
  categories: []
};

export const load: PageLoad = ({ fetch }) => {
  const wordpress = createWordPressClient(fetch);
  const home = wordpress.getHome()
    .then((result) => ({ data: result, contentState: result.complete ? 'ready' as const : 'incomplete' as const }))
    .catch(() => ({ data: emptyHome, contentState: 'unavailable' as const }));
  return { home };
};
