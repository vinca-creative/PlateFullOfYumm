<script lang="ts">
  import { basePath as base, publicConfig } from '#lib/config.ts';
  import { isArticleAdEligible, selectAdPlacements } from '#lib/advertising.ts';
  import AdSlot from '#lib/components/AdSlot.svelte';
  import RecipeCard from '#lib/components/RecipeCard.svelte';
  import CommentSnapshot from '#lib/components/CommentSnapshot.svelte';
  import type { PageData } from './$types';
  let { data: routeData }: { data: PageData } = $props();
  type Content = Awaited<PageData['content']>;
  type ViewContent = Omit<Content, 'loadState'> & { loadState: Content['loadState'] | 'loading' };
  let pageData = $state<ViewContent>({
    loadState: 'loading',
    item: null,
    category: null,
    categoryItems: [],
    segments: [],
    schemas: [],
    canonical: `${publicConfig.siteOrigin}${base}/`,
    seo: null,
    commentsState: 'ready',
    dataComplete: true
  });
  $effect(() => {
    let active = true;
    void routeData.content.then((result) => { if (active) pageData = result; });
    return () => { active = false; };
  });
  const item = $derived(pageData.item);
  const isTaxonomyPath = $derived(routeData.path.startsWith('/category/') || routeData.path.startsWith('/tag/'));
  const loadingTaxonomyTitle = $derived(routeData.path.startsWith('/tag/') ? 'Tag' : 'Category');
  const adPlacements = $derived(item && isArticleAdEligible(item)
    ? selectAdPlacements(pageData.segments, publicConfig.adsEnabled, Boolean(item.recipe))
    : []);
  function adAfter(index: number, slot: 'first' | 'second') {
    return adPlacements.some((placement) => placement.afterSegment === index && placement.slot === slot);
  }
  const title = $derived(pageData.seo?.title ?? (pageData.category ? `${pageData.category.name} | Plate Full of Yum` : item ? `${item.title} | Plate Full of Yum` : isTaxonomyPath && pageData.loadState === 'loading' ? `${loadingTaxonomyTitle} | Plate Full of Yum` : pageData.loadState === 'not-found' ? 'Page not found | Plate Full of Yum' : 'Content unavailable | Plate Full of Yum'));
  const description = $derived(pageData.seo?.description ?? pageData.category?.description ?? item?.excerpt ?? (pageData.loadState === 'ready' ? `Browse ${pageData.category?.name ?? 'recipes'} from Asha's kitchen.` : ''));
  const socialImage = $derived(pageData.seo?.og_image ?? item?.image?.src ?? pageData.categoryItems.find((entry) => entry.image)?.image?.src ?? null);
</script>

<svelte:head>
  <title>{title}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={pageData.canonical} />
  <meta name="robots" content={pageData.loadState === 'ready' ? pageData.seo?.robots ?? 'index,follow' : 'noindex,nofollow'} />
  <meta property="og:title" content={pageData.seo?.og_title ?? title} />
  <meta property="og:description" content={pageData.seo?.og_description ?? description} />
  <meta property="og:url" content={pageData.canonical} />
  {#if socialImage}<meta property="og:image" content={socialImage} />{/if}
  <meta name="twitter:card" content={socialImage ? 'summary_large_image' : 'summary'} />
  {@html pageData.schemas.map((schema) => `<script type="application/ld+json">${schema}</script>`).join('')}
</svelte:head>

{#if pageData.loadState === 'loading'}
  <main id="main" class="wrap listing" aria-busy="true">
    {#if isTaxonomyPath}
      <section class="page-intro"><p class="eyebrow">{loadingTaxonomyTitle}</p><h1>{loadingTaxonomyTitle}</h1><p>Browse published recipes and stories.</p></section>
    {:else}
      <section class="page-intro"><p class="eyebrow">Plate Full of Yum</p><h1>Loading page</h1></section>
    {/if}
    <p role="status">Loading content…</p>
  </main>
{:else if pageData.loadState === 'unavailable'}
  <main id="main" class="wrap listing" aria-labelledby="load-error-title">
    <h1 id="load-error-title">Content is temporarily unavailable.</h1>
    <p>WordPress could not provide this page. Try again in a moment.</p>
    <button class="retry" type="button" onclick={() => location.reload()}>Try again</button>
  </main>
{:else if pageData.loadState === 'not-found'}
  <main id="main" class="wrap listing" aria-labelledby="not-found-title">
    <h1 id="not-found-title">We couldn’t find that page.</h1>
    <p>The address may have changed, or the content is no longer public.</p>
    <a href="{base}/">Return home</a>
  </main>
{:else if pageData.category}
  <main id="main" class="listing wrap">
    {#if !pageData.dataComplete}<p class="load-notice" role="status">Some published items here are unavailable; the list may be incomplete.</p>{/if}
    <section class="page-intro"><p class="eyebrow">Category</p><h1>{pageData.category.name}</h1><p>{pageData.category.description || `Recipes and stories in ${pageData.category.name.toLowerCase()}.`}</p></section>
    <div class="category-grid">{#each pageData.categoryItems as entry (entry.post_id)}<a class="category-card" href="{base}{entry.path}">
      {#if entry.image}<img src={entry.image.src} alt={entry.image.alt} width={entry.image.width} height={entry.image.height} loading="lazy" />{/if}
      <div><p class="eyebrow">{entry.kind === 'recipe' ? 'Recipe' : 'Story'}</p><h2>{entry.title}</h2>{#if entry.excerpt}<p>{entry.excerpt}</p>{/if}</div>
    </a>{/each}</div>
    {#if pageData.categoryItems.length === 0}<p>No published items are currently filed here.</p>{/if}
  </main>
{:else if item}
  <main id="main" class="article wrap">
    <nav class="breadcrumbs crumb" aria-label="Breadcrumb"><a href="{base}/">Home</a>{#if item.categories[0]}<span aria-hidden="true"> / </span><a href="{base}{item.categories[0].path}">{item.categories[0].name}</a>{/if}</nav>
    <article>
      <header class="detail-hero">
        <div>
          {#if item.kind === 'recipe'}<p class="eyebrow">{item.categories[0]?.name ?? 'From Asha’s kitchen'}</p>{/if}
          <h1>{item.title}</h1>
          {#if item.excerpt}<p class="dek lede">{item.excerpt}</p>{/if}
          {#if item.kind !== 'page'}<p class="byline">By {item.author.name} <span aria-hidden="true">·</span> <time datetime={item.date_published}>{new Date(item.date_published).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })}</time></p>{/if}
          {#if item.recipe?.rating}<p class="rating" aria-label="Rating summary">Rated {item.recipe.rating.value} out of 5 from {item.recipe.rating.count} ratings</p>{/if}
          {#if item.recipe}
            <div class="quick-actions actions"><a class="outline" href="#recipe-card">Jump to recipe</a><button class="outline" type="button" onclick={() => window.print()}>Print</button></div>
          {/if}
        </div>
        {#if item.image}<figure class="hero-figure"><img class="hero-image" src={item.image.src} srcset={item.image.variants.map((variant) => `${variant.src} ${variant.width}w`).join(', ')} sizes="(max-width: 760px) 100vw, 68rem" alt={item.image.alt} width={item.image.width} height={item.image.height} fetchpriority="high" /><figcaption>{item.image.alt}</figcaption></figure>{/if}
      </header>
      <div class="article-layout">
        <div class="editorial-body prose">{#each pageData.segments as segment, index (`${index}-${segment.card}`)}{#if segment.card && item.recipe}<RecipeCard recipe={item.recipe} postId={item.post_id} cardId={item.card_id} canonicalUrl={item.seo.canonical} />{:else if segment.html}{@html segment.html}{/if}{#if adAfter(index, 'first')}<AdSlot slot={publicConfig.ads.firstSlot} />{/if}{#if adAfter(index, 'second') && publicConfig.ads.secondSlot}<AdSlot slot={publicConfig.ads.secondSlot} />{/if}{/each}</div>
        {#if item.kind !== 'page'}<aside class="author-box side-note" aria-label="About the author"><p class="eyebrow">A note from the kitchen</p><h2>{item.author.name}</h2><p>Thanks for cooking along. Find more recipes and stories on <a href="{base}/recipes/">Plate Full of Yum</a>.</p></aside>{/if}
      </div>
      {#if item.comments_open || item.kind !== 'page' || (item.comments_count ?? 0) > 0 || (item.comments?.length ?? 0) > 0}
        {#key item.post_id}<CommentSnapshot comments={item.comments} count={item.comments_count} state={pageData.commentsState} />{/key}
      {/if}
    </article>
  </main>
{/if}

<style>
  .retry { min-height: 2.75rem; padding: .5rem 1rem; border: 1px solid var(--sage); border-radius: 2rem; background: transparent; color: var(--forest); cursor: pointer; }
  .wrap { max-width: 1440px; margin: 0 auto; padding: 0 5.5%; }
  .article { padding-bottom: 3rem; }
  article { width: 100%; margin: auto; }
  .crumb { padding: 30px 0; color: var(--muted); font: 11px var(--font-body); }
  .breadcrumbs a { border-bottom: 1px solid var(--sage); }
  .detail-hero { border: 0; }
  .detail-hero h1 { margin: 20px 0; font: normal clamp(38px,5vw,64px)/1.06 var(--font-display); letter-spacing: -2px; }
  .eyebrow { margin: 0 0 .5rem; color: var(--forest); font: 700 .75rem/1.4 var(--font-body); letter-spacing: .1em; text-transform: uppercase; }
  .dek, .byline, .rating, figcaption { color: var(--muted); font-family: var(--font-body); }
  .byline, .rating { font-size: .85rem; line-height: 1.6; }
  .actions { margin-top: 25px; }
  .quick-actions a, .quick-actions button { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 15px 20px; border: 1px solid var(--sage); border-radius: 30px; background: transparent; color: var(--forest); font: 12px var(--font-body); text-decoration: none; cursor: pointer; }
  .hero-figure { margin: 0; }
  .hero-image { width: 100%; height: 480px; object-fit: cover; border-radius: 140px 140px 5px 5px; }
  .article-layout { display: grid; grid-template-columns: minmax(0,760px) 240px; gap: 8%; align-items: start; padding: 20px 0 50px; }
  .prose { min-width: 0; color: var(--ink); font: 16px/1.9 var(--font-body); overflow-wrap: anywhere; }
  .prose :global(p) { margin: 0 0 24px; }
  .prose :global(h2) { margin: 35px 0 20px; font-size: 32px; }
  .prose :global(h3) { margin: 28px 0 15px; font: normal 27px var(--font-display); }
  .prose :global(img) { max-width: 100%; height: auto; border-radius: 6px; }
  .prose :global(figure) { margin: 25px 0; }
  .prose :global(a) { color: var(--forest); border-bottom: 1px solid var(--sage); }
  .prose :global(ul), .prose :global(ol) { padding-left: 26px; }
  .prose :global(li) { padding: 5px 0; }
  .author-box { font: 13px/1.8 var(--font-body); }
  .author-box h2 { font: normal 25px var(--font-display); }
  .side-note { background: #e6ebdf; padding: 28px; }
  .side-note a { display: block; border-bottom: 1px solid #bdc9b2; padding: 12px 0; }
  .listing { padding-bottom: 45px; min-height: 70vh; }
  .page-intro { padding: 25px 0 40px; max-width: 850px; }
  .page-intro h1 { font: normal clamp(38px,5vw,64px)/1.06 var(--font-display); letter-spacing: -2px; margin: 20px 0; }
  .page-intro > p:not(.eyebrow) { color: var(--muted); font: 16px/1.8 var(--font-body); }
  .category-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 24px; row-gap: 35px; padding-bottom: 50px; }
  .category-card { display: block; min-width: 0; color: var(--ink); text-decoration: none; }
  .category-card:hover img { filter: brightness(.92); }
  .category-card img { display: block; width: 100%; height: 285px; border-radius: 4px; object-fit: cover; transition: filter .2s; }
  .category-card > div { padding: 0; }
  .category-card h2 { margin: 0 0 12px; font: normal 23px/1.2 var(--font-display); letter-spacing: -.4px; }
  .category-card p:not(.eyebrow) { margin: 0 0 12px; color: var(--muted); font: 15px/1.6 var(--font-body); }
  @media(max-width:900px) { .detail-hero { grid-template-columns:1fr; gap: 1.5rem; } .hero-figure { order:-1; } .hero-image { height:360px; border-radius:90px 90px 4px 4px; } .article-layout { grid-template-columns:1fr; gap:30px; } .article-layout aside { display:none; } .category-grid { grid-template-columns:repeat(2,minmax(0,1fr)); gap:23px 15px; } .category-card img { height:330px; } .detail-hero h1,.page-intro h1 { font-size:43px; } }
  @media(max-width:600px) { .category-card img { height:210px; } }
  @media print { .breadcrumbs, .quick-actions, .author-box, figcaption { display:none !important; } .wrap { width:100%; padding:0; } .article { padding:0; } .hero-image { margin:1rem 0; } .article-layout { display:block !important; } }
</style>
