import type { PageLoad } from './$types';
import { createWordPressClient } from '#lib/content/runtime-client.ts';

export const load: PageLoad = ({ fetch }) => {
  const wordpress = createWordPressClient(fetch);
  const directory = wordpress.getRecipeDirectory()
    .then((result) => ({
      contentState: result.complete ? 'ready' as const : 'incomplete' as const,
      categories: result.categories,
      recipes: result.recipes.map(({ post_id, ...recipe }) => ({ id: post_id, ...recipe }))
    }))
    .catch(() => ({ contentState: 'unavailable' as const, categories: [], recipes: [] }));
  return { directory };
};
