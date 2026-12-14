import { publicConfig } from '#lib/config.ts';
import { WordPressRuntimeClient } from './runtime-api.ts';

/** Creates a public API client bound to the current SvelteKit load fetch. */
export function createWordPressClient(fetcher: typeof fetch): WordPressRuntimeClient {
  return new WordPressRuntimeClient(publicConfig.wordpressApiRoot, {
    publicOrigin: publicConfig.siteOrigin,
    cmsOrigin: publicConfig.cmsOrigin,
    fetcher
  });
}
