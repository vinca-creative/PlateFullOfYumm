<script lang="ts">
  import { basePath as base } from '#lib/config.ts';
  import '../../template/website/assets/theme.css';
  import '../../template/website/assets/pages.css';
  import '@fontsource-variable/inter/wght.css';
  import '@fontsource-variable/fraunces/wght.css';
  import SiteHeader from '#lib/components/SiteHeader.svelte';
  import Advertising from '#lib/components/Advertising.svelte';
  import { publicConfig } from '#lib/config.ts';
  import type { LayoutData } from './$types';
  let { data, children }: { data: LayoutData; children: import('svelte').Snippet } = $props();
  type Navigation = Awaited<LayoutData['navigation']>;
  let categories = $state<Navigation['categories']>([]);
  let pages = $state<Navigation['pages']>([]);
  let navigationState = $state<'loading' | 'ready' | 'unavailable'>('loading');
  $effect(() => {
    let active = true;
    void data.navigation.then((result) => {
      if (!active) return;
      categories = result.categories;
      pages = result.pages;
      navigationState = result.navigationState;
    });
    return () => { active = false; };
  });
  const aboutPage = $derived(pages.find((page) => /about|asha/i.test(`${page.title} ${page.path}`)));
  const legalPages = $derived(pages.filter((page) => /privacy|disclaimer|terms/i.test(`${page.title} ${page.path}`)));
  const navigationUnavailable = $derived(navigationState === 'unavailable');
</script>

<svelte:head>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#2f4639" />
</svelte:head>

<div class="top">A LITTLE EVERYDAY DELICIOUS.</div>
<div class="wrap">
  <SiteHeader categories={categories} aboutPath={aboutPage?.path ?? null} />
  {#if navigationState === 'loading'}
    <p class="load-notice" role="status">Loading navigation…</p>
  {:else if navigationUnavailable}
    <p class="load-notice" role="status">Some navigation is unavailable while content reloads. You can retry by reloading this page.</p>
  {/if}
</div>
{@render children()}
{#if publicConfig.adsEnabled}<Advertising />{/if}
<footer class="site-footer">
  <div class="footer-inner wrap">
    <div><a class="footer-brand" href="{base}/">plate full <em>of</em> yum ✳</a><p>Good food, thoughtful stories, and recipes from Asha’s kitchen.</p></div>
    <nav aria-label="Footer navigation"><a href="{base}/recipes/">Browse recipes</a>{#if aboutPage}<a href="{base}{aboutPage.path}">About Asha</a>{/if}{#each legalPages as page (page.post_id)}<a href="{base}{page.path}">{page.title}</a>{/each}<a href="{publicConfig.cmsOrigin}/feed/">RSS feed</a><a href="{publicConfig.cmsOrigin}{publicConfig.wordpressSitemapPath}">Sitemap</a></nav>
    <small class="copyright">© {new Date().getFullYear()} Plate Full of Yum</small>
  </div>
</footer>

<style>
  :global(body) { min-width: 320px; font-family: var(--font-body); }
  .footer-brand { color: inherit; font: 28px var(--font-display); letter-spacing: -1.6px; }
  .footer-brand em { color: #a9b69d; font-weight: normal; }
  .load-notice { margin: 0 auto 1rem; padding: .75rem 1rem; border: 1px solid var(--line); color: var(--muted); font-size: .9rem; }
  .footer-inner { gap: 1rem 2rem; }
  .footer-inner p { color: #becabb; font-size: 12px; }
  .footer-inner nav { flex-wrap: wrap; gap: .8rem 1.3rem; font-size: 12px; }
  .copyright { color: #becabb; }
  :global(.hero h1), :global(.page-intro h1), :global(.detail-hero h1), :global(h2), :global(.card h3), :global(.brand), :global(.footer-brand), :global(.browse p), :global(.photo-note h3), :global(.scribble) {
    font-family: var(--font-display);
  }
  :global(.page-intro p), :global(.lede) { font-family: var(--font-body); }
  @media (max-width: 600px) {
    .footer-inner { align-items: start; gap: 20px; flex-direction: column; }
    .footer-inner nav { flex-direction: column; gap: .5rem; }
  }
  @media (prefers-reduced-motion: reduce) { :global(html) { scroll-behavior: auto; } }
  @media print { .site-footer, .top { display: none !important; } }
</style>
