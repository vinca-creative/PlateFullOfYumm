import { validateAdsConfig } from './advertising.ts';
const env = import.meta.env;
const ads = validateAdsConfig({
  enabled: env.VITE_ADS_ENABLED,
  cmpUrl: env.VITE_ADS_CMP_URL,
  publisherId: env.VITE_ADS_PUBLISHER_ID,
  firstSlot: env.VITE_ADS_FIRST_SLOT,
  secondSlot: env.VITE_ADS_SECOND_SLOT,
  privacyUrl: env.VITE_ADS_PRIVACY_URL,
  sellerLine: env.VITE_ADS_SELLER_LINE
});

export const basePath = env.BASE_URL === '/' ? '' : env.BASE_URL.replace(/\/$/, '');

function publicOrigin(value: string, name: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error(`${name} must be an absolute HTTP(S) origin.`, { cause: error });
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`${name} must be an HTTP(S) origin without credentials, path, query, or fragment.`);
  }
  return url.origin;
}

function apiRoot(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch (error) {
    throw new Error('VITE_WORDPRESS_API_ROOT must be an absolute HTTP(S) URL.', { cause: error });
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || !url.pathname.endsWith('/wp-json/')) {
    throw new Error('VITE_WORDPRESS_API_ROOT must be the public WordPress REST root ending in /wp-json/.');
  }
  return url.href;
}

const cmsOrigin = publicOrigin(env.VITE_CMS_ORIGIN || env.VITE_PUBLIC_SITE_ORIGIN || 'https://platefullofyum.com', 'VITE_CMS_ORIGIN');
function cmsPath(value: string): string {
  let url: URL;
  try { url = new URL(value, cmsOrigin); } catch (error) { throw new Error('VITE_WORDPRESS_SITEMAP_PATH must be an absolute path on the CMS origin.', { cause: error }); }
  if (!value.startsWith('/') || value.startsWith('//') || url.origin !== cmsOrigin || url.search || url.hash) throw new Error('VITE_WORDPRESS_SITEMAP_PATH must be an absolute path on the CMS origin without query or fragment.');
  return url.pathname;
}

export const publicConfig = {
  siteOrigin: publicOrigin(env.VITE_PUBLIC_SITE_ORIGIN || 'https://platefullofyum.com', 'VITE_PUBLIC_SITE_ORIGIN'),
  cmsOrigin,
  wordpressApiRoot: apiRoot(env.VITE_WORDPRESS_API_ROOT || new URL('/wp-json/', cmsOrigin).href),
  wordpressSitemapPath: cmsPath(env.VITE_WORDPRESS_SITEMAP_PATH || '/wp-sitemap.xml'),
  adsEnabled: ads.enabled,
  ads,
  turnstileSiteKey: env.VITE_TURNSTILE_SITE_KEY || ''
} as const;

