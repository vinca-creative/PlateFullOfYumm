<script lang="ts">
  import { basePath as base, publicConfig } from '#lib/config.ts';
  import type { PageData } from './$types';

  type Directory = Awaited<PageData['directory']>;
  type SearchRecipe = Directory['recipes'][number];
  let { data: routeData }: { data: PageData } = $props();
  let query = $state('');
  let category = $state('');
  let recipes = $state<SearchRecipe[]>([]);
  let categories = $state<Directory['categories']>([]);
  let searchState = $state<'loading' | 'ready' | 'incomplete' | 'failed'>('loading');
  $effect(() => {
    let active = true;
    void routeData.directory.then((result) => {
      if (!active) return;
      recipes = result.recipes;
      categories = result.categories;
      searchState = result.contentState === 'ready' ? 'ready' : result.contentState === 'incomplete' ? 'incomplete' : 'failed';
    });
    return () => { active = false; };
  });
  const socialImage = $derived(recipes.find((recipe) => recipe.image)?.image?.src ?? null);

  const matches = $derived.by(() => {
    if (searchState !== 'ready' && searchState !== 'incomplete') return [];
    const needle = query.trim().toLocaleLowerCase();
    return recipes.filter((recipe) => (!category || recipe.categories.some((term) => String(term.id) === category)) && (!needle || `${recipe.title} ${recipe.excerpt} ${recipe.ingredients.join(' ')}`.toLocaleLowerCase().includes(needle)));
  });
</script>

<svelte:head>
  <title>Recipes | Plate Full of Yum</title>
  <meta name="description" content="Browse and search recipes from Asha’s kitchen." />
  <link rel="canonical" href={`${publicConfig.siteOrigin}${base}/recipes/`} />
  <meta name="robots" content="index,follow" />
  <meta property="og:title" content="Recipes | Plate Full of Yum" />
  <meta property="og:description" content="Browse and search recipes from Asha’s kitchen." />
  <meta property="og:url" content={`${publicConfig.siteOrigin}${base}/recipes/`} />
  {#if socialImage}<meta property="og:image" content={socialImage} />{/if}
  <meta name="twitter:card" content={socialImage ? 'summary_large_image' : 'summary'} />
</svelte:head>

<main id="main" class="wrap listing">
  <section class="page-intro"><p class="eyebrow">Find something good</p><h1>Recipes</h1>
  <p class="intro">Search Asha’s recipes by name or ingredient, or browse by category.</p></section>
  <noscript><p class="empty">Recipe browsing requires JavaScript. Enable it to load current recipe content.</p></noscript>
  <section id="search" aria-label="Search recipes">
    <div class="filters index-controls"><label class="search" for="recipe-search"><span aria-hidden="true">⌕</span><input id="recipe-search" type="search" bind:value={query} placeholder="Search recipes or ingredients…" aria-label="Recipe or ingredient" /></label><label class="category-filter" for="category-filter"><span class="eyebrow">Category</span><select id="category-filter" bind:value={category} aria-label="Filter by category"><option value="">All categories</option>{#each categories as item (item.id)}<option value={String(item.id)}>{item.name}</option>{/each}</select></label></div>
    {#if searchState === 'loading'}
      <p class="empty" role="status">Loading content…</p>
    {:else if searchState === 'failed'}
      <p class="empty" role="alert">Recipe search is unavailable right now. <button type="button" onclick={() => location.reload()}>Try again</button></p>
    {:else if searchState === 'ready' || searchState === 'incomplete'}
      <p class="result-count" aria-live="polite">{query || category ? `${matches.length} ${matches.length === 1 ? 'recipe' : 'recipes'} found` : `${matches.length} recipes`}</p>
      {#if matches.length}
        <div class="grid">{#each matches as recipe (recipe.id)}<a class="card" href="{base}{recipe.path}">{#if recipe.image}<img src={recipe.image.src} alt={recipe.image.alt} width={recipe.image.width} height={recipe.image.height} loading="lazy" />{/if}<div><h3>{recipe.title}</h3><p>{recipe.excerpt}</p>{#if recipe.categories.length}<span>{recipe.categories.map((term) => term.name).join(' · ')}</span>{/if}</div></a>{/each}</div>
      {:else if query || category}
        {#if searchState === 'incomplete'}<p class="empty" role="status">Some recipe cards were unavailable, so results may be incomplete.</p>{:else}<p class="empty" role="status">No recipes match your search. Try another word or category.</p>{/if}
      {:else}
        <p class="empty">{searchState === 'incomplete' ? 'Some recipe cards are unavailable, so this list may be incomplete.' : 'Recipes will appear here when they are available in the published content.'}</p>
      {/if}
    {/if}
  </section>
</main>

<style>
  .wrap { max-width: 1440px; min-height: 70vh; margin: auto; padding: 0 5.5% 3rem; }
  .listing { padding-bottom: 45px; }
  .page-intro { padding: 25px 0 40px; max-width: 850px; }
  .eyebrow { margin: 0 0 .5rem; color: var(--forest); font: 700 .75rem/1.4 var(--font-body); letter-spacing: .1em; text-transform: uppercase; }
  .page-intro h1 { margin: 20px 0; font: normal clamp(38px,5vw,64px)/1.06 var(--font-display); letter-spacing: -2px; }
  .intro { color: var(--muted); font: 16px/1.8 var(--font-body); }
  .filters.index-controls { margin-bottom: 30px; }
  .filters.index-controls .search { flex: 1; min-width: 220px; }
  .category-filter { display: flex; align-items: center; gap: 12px; }
  .category-filter .eyebrow { margin: 0; }
  .category-filter select { min-width: 0; padding: 12px; border: 1px solid var(--sage); border-radius: 20px; background: transparent; color: var(--ink); font: 12px var(--font-body); }
  .result-count { margin: 0 0 25px; color: var(--muted); font: 12px var(--font-body); }
  .grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 24px; row-gap: 35px; }
  .card { display: block; min-width: 0; color: var(--ink); text-decoration: none; }
  .card:hover img { filter: brightness(.92); }
  .card img { display: block; width: 100%; height: 285px; border-radius: 4px; object-fit: cover; transition: filter .2s; }
  .card > div { padding: 0; }
  .card h3 { margin: 0 0 12px; font: normal 23px/1.2 var(--font-display); letter-spacing: -.4px; }
  .card p { margin: 0 0 12px; color: var(--muted); font: 15px/1.6 var(--font-body); }
  .card span { color: var(--muted); font: 9px var(--font-body); letter-spacing: 1.3px; text-transform: uppercase; }
  .empty { padding: 30px 0; color: var(--muted); font: 15px/1.6 var(--font-body); }
  .empty button { border: 0; background: transparent; color: var(--forest); text-decoration: underline; cursor: pointer; font: inherit; }
  @media(max-width:900px) { .grid { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 23px 15px; } .card img { height: 330px; } }
  @media(max-width:600px) { .grid { gap: 23px 15px; } .card img { height: 210px; } .category-filter { width: 100%; justify-content: space-between; } }
</style>
