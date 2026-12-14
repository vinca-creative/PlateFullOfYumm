import type { PageLoad } from './$types';
import { createWordPressClient } from '#lib/content/runtime-client.ts';

export const load: PageLoad = ({ fetch, url }) => {
  const wordpress = createWordPressClient(fetch);
  const pageValue = Number(url.searchParams.get('page') ?? 1);
  const page = Number.isSafeInteger(pageValue) && pageValue > 0 && pageValue <= 999999 ? pageValue : 1;
  const categoryValue = url.searchParams.get('category') ?? '';
  const categoryNumber = Number(categoryValue);
  const categoryId = /^\d+$/.test(categoryValue) && Number.isSafeInteger(categoryNumber) && categoryNumber > 0 ? categoryNumber : undefined;
  const category = categoryId === undefined ? '' : String(categoryId);
  const query = (url.searchParams.get('q') ?? '').trim();
  const loadDirectory = query ? wordpress.getRecipeDirectory() : wordpress.getRecipePage(page, categoryId);
  const directory = loadDirectory
    .then((result) => ({
      contentState: result.complete ? 'ready' as const : 'incomplete' as const,
      categories: result.categories,
      recipes: result.recipes.map(({ post_id, ...recipe }) => ({ id: post_id, ...recipe })),
      totalRecords: 'totalRecords' in result ? result.totalRecords : result.recipes.length,
      totalPages: 'totalPages' in result ? result.totalPages : 0
    }))
    .catch(() => ({ contentState: 'unavailable' as const, categories: [], recipes: [], totalRecords: 0, totalPages: 0 }));
  return { directory, page, category, query };
};
