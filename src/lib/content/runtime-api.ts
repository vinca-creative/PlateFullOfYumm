import { parseFragment } from 'parse5';
import type { DefaultTreeAdapterMap } from 'parse5';
import { normalizeContentItem } from './normalize.ts';
import { parseContentPage, parseTaxonomyTerms } from './validate.ts';
import { projectRecipe } from './recipe-projection.ts';
import type { PublicComment, PublicContentItem, PublicRecipe, PublicSeo, TaxonomyTerm } from './types.ts';

const PAGE_SIZE = 100;
const RECIPE_PAGE_SIZE = 24;
const COMMENT_PAGE_SIZE = 50;
const MAX_PAGES = 1000;
const CONCURRENCY = 4;
const REQUEST_TIMEOUT_MS = 30_000;
type Obj = Record<string, unknown>;
type FetchOptions = { fetcher?: typeof fetch; publicOrigin?: string; cmsOrigin?: string };
type RecipeCard = ReturnType<typeof projectRecipe>;

function obj(value: unknown, at: string): Obj {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${at} must be an object`);
  return value as Obj;
}
function str(value: unknown, at: string, allowEmpty = false): string {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim())) throw new Error(`${at} must be ${allowEmpty ? 'a string' : 'a non-empty string'}`);
  return value;
}
function integer(value: unknown, at: string, min = 0): number {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(n) || (n as number) < min) throw new Error(`${at} must be an integer >= ${min}`);
  return n as number;
}
function htmlText(value: unknown, at: string, allowEmpty = false): string {
  const source = value && typeof value === 'object' && 'rendered' in value ? (value as Obj).rendered : value;
  if (typeof source !== 'string') throw new Error(`${at} must be rendered text`);
  const fragment = parseFragment(source);
  const read = (node: DefaultTreeAdapterMap['node']): string => 'value' in node ? node.value : 'childNodes' in node ? node.childNodes.map(read).join(' ') : '';
  const result = read(fragment).replace(/\s+/g, ' ').trim();
  if (!allowEmpty && !result) throw new Error(`${at} must not be empty`);
  return result;
}
function origin(value: string, at: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error(`${at} must be a valid HTTP(S) origin`); }
  if (!['https:', 'http:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) throw new Error(`${at} must be an HTTP(S) origin without credentials or a path`);
  return url.origin;
}
function createOrigins(apiRoot: string, options: FetchOptions) {
  let root: URL;
  try { root = new URL(apiRoot); } catch { throw new Error('apiRoot must be an absolute HTTP(S) URL'); }
  if (!['https:', 'http:'].includes(root.protocol) || root.username || root.password || root.search || root.hash) throw new Error('apiRoot must be an HTTP(S) URL without credentials, query, or fragment');
  const cms = origin(options.cmsOrigin ?? root.origin, 'cmsOrigin');
  const publicSite = origin(options.publicOrigin ?? cms, 'publicOrigin');
  if (root.origin !== cms) throw new Error('apiRoot origin must match cmsOrigin');
  return { root: root.href.endsWith('/') ? root.href : `${root.href}/`, cms, publicSite };
}
function wordpressDate(value: unknown, at: string): string {
  const raw = str(value, at);
  const result = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`;
  if (!Number.isFinite(Date.parse(result))) throw new Error(`${at} must be a valid date`);
  return result;
}
function seconds(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) return integer(value, 'Create duration');
  if (typeof value !== 'string') throw new Error('Create duration must be numeric or ISO-8601');
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(value);
  if (!match) throw new Error(`Invalid Create duration ${value}`);
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}
function htmlInstructionList(markup: string): string[] {
  const matches = [...markup.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)];
  return matches.map((match) => htmlText(match[1], 'Create instruction'));
}
function projectCreate(value: unknown, cardId: number, postId: number): PublicRecipe {
  const card = obj(value, `Create card ${cardId}`);
  if (integer(card.id, `Create card ${cardId} ID`, 1) !== cardId) throw new Error(`Create card ${cardId} returned a mismatched ID`);
  if (card.type !== 'recipe') throw new Error(`Create card ${cardId} is not type recipe`);
  if (![card.canonical_post_id, card.original_post_id].some((id) => id !== undefined && id !== null && String(id) === String(postId))) throw new Error(`Create card ${cardId} does not belong to WordPress post ${postId}`);
  if (!Array.isArray(card.supplies)) throw new Error(`Create card ${cardId} supplies must be an array`);
  const grouped = new Map<string, { order: number; items: Array<{ order: number; id: number; text: string }> }>();
  card.supplies.forEach((entry, index) => {
    const supply = obj(entry, `Create card ${cardId} supply ${index}`);
    const text = str(supply.original_text, `Create card ${cardId} supply`, true);
    if (!text.trim()) return;
    const id = integer(supply.id, `Create card ${cardId} supply ID`, 1);
    const order = integer(supply.position ?? index, `Create card ${cardId} supply position`);
    const name = typeof supply.group === 'string' && supply.group !== 'mv-has-no-group' ? supply.group.trim() : '';
    const group = grouped.get(name) ?? { order, items: [] };
    group.order = Math.min(order, group.order);
    group.items.push({ order, id, text });
    grouped.set(name, group);
  });
  const ingredients = [...grouped].sort((a, b) => a[1].order - b[1].order).map(([name, group]) => ({ name, items: group.items.sort((a, b) => a.order - b.order).map(({ id, text }) => ({ id, text })) }));
  if (!ingredients.length) throw new Error(`Create card ${cardId} must provide at least one ingredient`);
  let rawSteps: unknown[] = [];
  if (typeof card.instructions === 'string') rawSteps = htmlInstructionList(card.instructions);
  else if (Array.isArray(card.instructions)) rawSteps = card.instructions;
  else throw new Error(`Create card ${cardId} instructions must be an array or HTML`);
  const instructions = rawSteps.map((step, index) => {
    if (typeof step === 'string') return { id: `step-${index + 1}`, text: htmlText(step, `Create card ${cardId} instruction`) };
    const entry = obj(step, `Create card ${cardId} instruction ${index}`);
    return { id: entry.id == null || entry.id === '' ? `step-${index + 1}` : String(entry.id), text: htmlText(entry.text ?? entry.instruction, `Create card ${cardId} instruction`) };
  });
  if (!instructions.length) throw new Error(`Create card ${cardId} has no extractable instructions`);
  const nutritionData = card.nutrition == null ? null : obj(card.nutrition, `Create card ${cardId} nutrition`);
  let nutrition: PublicRecipe['nutrition'] = null;
  if (nutritionData && Object.keys(nutritionData).length) {
    const valuesSource = nutritionData.values == null ? nutritionData : obj(nutritionData.values, `Create card ${cardId} nutrition values`);
    const values: Record<string, string> = {};
    for (const key of ['calories','total_fat','saturated_fat','trans_fat','unsaturated_fat','cholesterol','sodium','carbohydrates','fiber','sugar','protein']) if (valuesSource[key] != null) values[key] = String(valuesSource[key]);
    nutrition = { serving_size: nutritionData.serving_size == null ? null : String(nutritionData.serving_size), servings: (nutritionData.servings ?? nutritionData.number_of_servings) == null ? null : String(nutritionData.servings ?? nutritionData.number_of_servings), values, source: nutritionData.source == null ? null : String(nutritionData.source) };
  }
  let rating: PublicRecipe['rating'] = null;
  for (const key of ['rating','aggregate_rating','aggregateRating']) {
    const raw = card[key]; if (raw == null) continue;
    const data = raw && typeof raw === 'object' ? obj(raw, `Create card ${cardId} rating`) : {};
    const value = raw && typeof raw === 'object' ? data.value ?? data.ratingValue : raw;
    const count = raw && typeof raw === 'object' ? data.count ?? data.ratingCount ?? card.rating_count : card.rating_count;
    if (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 5 && Number.isSafeInteger(Number(count)) && Number(count) > 0) rating = { value: Number(value), count: Number(count) };
    break;
  }
  const rawNotes = card.notes ?? card.recipe_notes;
  const notes = typeof rawNotes === 'string' ? rawNotes.split(/\r\n|\r|\n/).map((note) => htmlText(note, 'Create note', true)).filter(Boolean) : Array.isArray(rawNotes) ? rawNotes.map((note) => htmlText(note, 'Create note', true)).filter(Boolean) : [];
  return { title: htmlText(card.title, `Create card ${cardId} title`), description: htmlText(card.description ?? '', `Create card ${cardId} description`, true), ingredients, instructions, prep_seconds: seconds(card.prep_time ?? card.prep_seconds ?? card.prep_time_seconds ?? card.prepTime), active_seconds: seconds(card.active_time ?? card.active_seconds ?? card.active_time_seconds), additional_seconds: seconds(card.additional_time ?? card.additional_seconds ?? card.additional_time_seconds), total_seconds: seconds(card.total_time ?? card.total_seconds ?? card.total_time_seconds ?? card.totalTime), yield: (card.yield ?? card.recipe_yield) == null ? null : String(card.yield ?? card.recipe_yield), notes, nutrition, rating };
}
function seoFrom(post: Obj, title: string, excerpt: string, path: string, publicSite: string, cms: string): PublicSeo {
  const raw = obj(post.pfoy_seo ?? post.yoast_head_json ?? post.seo ?? post.rank_math_seo ?? {}, 'REST SEO');
  const canonical = str(raw.canonical ?? raw.permalink ?? new URL(path, publicSite).href, 'SEO canonical');
  const url = new URL(canonical);
  if (![publicSite, cms].includes(url.origin)) throw new Error(`Canonical URL ${canonical} is outside the configured origins`);
  let ogImage: string | null = null;
  const candidate = raw.og_image ?? raw['og:image'] ?? raw.open_graph_images;
  if (typeof candidate === 'string') ogImage = candidate;
  else if (Array.isArray(candidate)) { const first = candidate[0]; if (typeof first === 'string') ogImage = first; else if (first && typeof first === 'object') ogImage = typeof (first as Obj).url === 'string' ? (first as Obj).url as string : null; }
  return { title: htmlText(raw.title ?? title, 'SEO title'), description: htmlText(raw.description ?? raw.meta_description ?? excerpt, 'SEO description', true), canonical: new URL(`${url.pathname}${url.search}${url.hash}`, publicSite).href, robots: typeof raw.robots === 'string' ? raw.robots : 'index,follow', og_title: htmlText(raw.og_title ?? raw['og:title'] ?? title, 'SEO Open Graph title'), og_description: htmlText(raw.og_description ?? raw['og:description'] ?? raw.description ?? excerpt, 'SEO Open Graph description', true), og_image: ogImage };
}
function isRequestFailure(error: unknown): boolean {
  return error instanceof TypeError || (error instanceof Error && /^(Public REST request|Invalid JSON)/.test(error.message));
}

async function mapLimit<T, R>(values: T[], mapper: (value: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(values.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, values.length) }, async () => { while (true) { const index = next++; if (index >= values.length) return; results[index] = await mapper(values[index]!, index); } }));
  return results;
}

export class WordPressRuntimeClient {
  private readonly api: string;
  private readonly publicSite: string;
  private readonly cms: string;
  private readonly fetcher: typeof fetch;
  constructor(apiRoot: string, options: FetchOptions = {}) {
    const config = createOrigins(apiRoot, options);
    this.api = config.root; this.publicSite = config.publicSite; this.cms = config.cms; this.fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
  }
  private async request(url: URL, signal?: AbortSignal): Promise<{ value: unknown; response: Response }> {
    const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response: Response;
    try { response = await this.fetcher(url, { method: 'GET', headers: { accept: 'application/json' }, cache: 'default', redirect: 'error', signal: combined }); }
    catch (error) { if (timeout.aborted && !signal?.aborted) throw new Error(`Public REST request timed out: ${url.href}`); throw error; }
    if (response.status === 404) return { value: null, response };
    if (!response.ok) throw new Error(`Public REST request ${url.href} returned HTTP ${response.status}`);
    if (!(response.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) throw new Error(`Public REST request ${url.href} did not return JSON`);
    try { return { value: await response.json(), response }; } catch (error) { throw new Error(`Invalid JSON from ${url.href}: ${String(error)}`); }
  }
  private async contentItem(value: unknown, type: 'posts' | 'pages', signal?: AbortSignal): Promise<PublicContentItem> {
    const post = obj(value, 'REST content');
    const id = integer(post.id, 'WordPress post ID', 1);
    if (post.status !== 'publish' || post.password) throw new Error(`Post ${id} is not public`);
    const rawContent = str(obj(post.content, `Post ${id} content`).rendered, `Post ${id} content`, true);
    const marker = [...rawContent.matchAll(/\bid=["']mv-creation-(\d+)["']/gi)];
    const marked = /(?:id=["']mv-creation-\d+|class=["'][^"']*mv-create-card|data-mv-create-id)/i.test(rawContent);
    if (marker.length > 1 || (marked && marker.length !== 1)) throw new Error(`Post ${id} contains an invalid Create card marker`);
    const cardId = type === 'posts' && marker.length ? integer(marker[0]![1], `Post ${id} Create ID`, 1) : null;
    const recipe = cardId === null ? null : await this.loadRecipe(cardId, id, signal);
    const link = str(post.link, `Post ${id} link`); const linked = new URL(link);
    if (![this.publicSite, this.cms].includes(linked.origin) || !linked.pathname.endsWith('/') || linked.search || linked.hash) throw new Error(`Post ${id} has an invalid public link`);
    const path = linked.pathname;
    const title = htmlText(post.title, `Post ${id} title`);
    const excerpt = htmlText(obj(post.excerpt, `Post ${id} excerpt`).rendered ?? '', `Post ${id} excerpt`, true);
    const embedded = obj(post._embedded ?? {}, `Post ${id} embeds`);
    const terms = Array.isArray(embedded['wp:term']) ? (embedded['wp:term'] as unknown[]).flatMap((set) => Array.isArray(set) ? set : []) : [];
    const taxonomy = (wanted: string): TaxonomyTerm[] => terms.filter((entry) => obj(entry, 'term').taxonomy === wanted).map((entry) => { const term = obj(entry, 'term'); const termLink = str(term.link, 'term link'); const url = new URL(termLink); if (![this.publicSite, this.cms].includes(url.origin) || !url.pathname.endsWith('/') || url.search || url.hash) throw new Error('Term link is not a canonical public path'); return { id: integer(term.id, 'term ID', 1), name: htmlText(term.name, 'term name'), slug: str(term.slug, 'term slug'), path: url.pathname, description: htmlText(term.description ?? '', 'term description', true) }; });
    const authorRecords = embedded.author;
    if (!Array.isArray(authorRecords) || !authorRecords.length) throw new Error(`Post ${id} is missing author data`);
    const author = obj(authorRecords[0], `Post ${id} author`);
    const mediaRecords = embedded['wp:featuredmedia'];
    let image: PublicContentItem['image'] = null;
    if (Array.isArray(mediaRecords) && mediaRecords.length) {
      const media = obj(mediaRecords[0], `Post ${id} media`); const details = obj(media.media_details ?? {}, `Post ${id} media details`);
      const sizes = obj(details.sizes ?? {}, `Post ${id} media sizes`);
      const variants = Object.values(sizes).filter((value): value is Obj => !!value && typeof value === 'object' && !Array.isArray(value) && typeof (value as Obj).source_url === 'string').map((size) => ({ src: str(size.source_url, 'image variant URL'), width: integer(size.width, 'image variant width', 1), height: integer(size.height, 'image variant height', 1) }));
      image = { src: str(media.source_url, `Post ${id} image URL`), alt: typeof media.alt_text === 'string' ? media.alt_text : '', width: integer(details.width, `Post ${id} image width`, 1), height: integer(details.height, `Post ${id} image height`, 1), variants };
    }
    if (cardId !== null && !image) throw new Error(`Post ${id} is missing its required featured image`);
    const kind = type === 'pages' ? 'page' : cardId === null ? 'article' : 'recipe';
    const seo = seoFrom(post, title, excerpt, path, this.publicSite, this.cms);
    const item: PublicContentItem = { post_id: id, card_id: cardId, kind, path, title: seo.title, excerpt, content_html: rawContent, date_published: wordpressDate(post.date_gmt, `Post ${id} date_gmt`), date_modified: wordpressDate(post.modified_gmt, `Post ${id} modified_gmt`), author: { name: htmlText(author.name, `Post ${id} author name`) }, categories: taxonomy('category'), tags: taxonomy('post_tag'), image, seo, comments_open: post.comment_status === 'open', recipe };
    const parsed = parseContentPage({ contract_version: 1, revision: 'runtime', page: 1, per_page: 1, total_pages: 1, total_records: 1, complete: true, items: [item] }).items[0]!;
    return normalizeContentItem(parsed, { publicOrigin: this.publicSite, cmsOrigin: this.cms });
  }
  private async loadRecipe(cardId: number, postId: number, signal?: AbortSignal): Promise<PublicRecipe> {
    const result = await this.request(new URL(`mv-create/v1/creations/${cardId}`, this.api), signal);
    if (result.response.status === 404 || result.value === null) throw new Error(`Create card ${cardId} was not found`);
    return projectCreate(result.value, cardId, postId);
  }
  async getItem(path: string, signal?: AbortSignal): Promise<PublicContentItem | null> {
    if (!path.startsWith('/') || !path.endsWith('/') || path.includes('?') || path.includes('#')) throw new Error('path must be an absolute canonical path');
    const slug = path.split('/').filter(Boolean).at(-1) ?? '';
    for (const type of ['posts', 'pages'] as const) {
      const url = new URL(`wp/v2/${type}`, this.api);
      for (const [key, value] of Object.entries({ status: 'publish', context: 'view', _embed: '1', per_page: '100', slug })) url.searchParams.set(key, value);
      const response = await this.request(url, signal);
      if (response.response.status === 404) continue;
      if (!Array.isArray(response.value)) throw new Error(`${type} slug lookup must return an array`);
      for (const record of response.value) {
        const raw = obj(record, 'REST content'); const link = new URL(str(raw.link, 'REST content link'));
        if ([this.publicSite, this.cms].includes(link.origin) && link.pathname === path) return this.contentItem(record, type, signal);
      }
    }
    return null;
  }
  private async collect(type: 'posts' | 'pages', signal?: AbortSignal, extra: Record<string, string> = {}): Promise<unknown[]> {
    const url = new URL(`wp/v2/${type}`, this.api);
    for (const [key, value] of Object.entries({ status: 'publish', context: 'view', _embed: '1', per_page: String(PAGE_SIZE), page: '1', ...extra })) url.searchParams.set(key, value);
    const first = await this.request(new URL(url), signal);
    if (first.response.status === 404) throw new Error(`${type} REST collection was not found`);
    if (!Array.isArray(first.value)) throw new Error(`${type} page 1 must be an array`);
    const totalPages = integer(first.response.headers.get('x-wp-totalpages'), `${type} X-WP-TotalPages`, 0);
    const totalRecords = integer(first.response.headers.get('x-wp-total'), `${type} X-WP-Total`, 0);
    if (totalPages > MAX_PAGES || ((totalPages === 0) !== (totalRecords === 0))) throw new Error(`${type} pagination totals are inconsistent`);
    const records = [...first.value];
    for (let start = 2; start <= totalPages; start += CONCURRENCY) {
      const batch = await Promise.all(Array.from({ length: Math.min(CONCURRENCY, totalPages - start + 1) }, async (_, offset) => {
        const pageUrl = new URL(url); pageUrl.searchParams.set('page', String(start + offset));
        const page = await this.request(pageUrl, signal);
        if (page.response.status === 404 || !Array.isArray(page.value) || integer(page.response.headers.get('x-wp-totalpages'), `${type} page count`, 0) !== totalPages || integer(page.response.headers.get('x-wp-total'), `${type} record count`, 0) !== totalRecords) throw new Error(`${type} pagination changed or failed`);
        return page.value;
      }));
      records.push(...batch.flat());
    }
    if (records.length !== totalRecords) throw new Error(`${type} pagination is incomplete`);
    const ids = new Set<number>();
    for (const value of records) { const id = integer(obj(value, `${type} record`).id, `${type} record ID`, 1); if (ids.has(id)) throw new Error(`${type} pagination contains duplicate record ${id}`); ids.add(id); }
    return records;
  }
  private async recentPosts(signal?: AbortSignal, limit = 24): Promise<unknown[]> {
    const url = new URL('wp/v2/posts', this.api);
    for (const [key, value] of Object.entries({ status: 'publish', context: 'view', _embed: '1', per_page: String(limit), page: '1', orderby: 'date', order: 'desc' })) url.searchParams.set(key, value);
    const result = await this.request(url, signal);
    if (result.response.status === 404 || !Array.isArray(result.value)) throw new Error('Recent WordPress posts are unavailable or malformed');
    const total = integer(result.response.headers.get('x-wp-total'), 'Recent posts X-WP-Total', 0);
    const expected = Math.min(total, limit);
    if (result.value.length !== expected) throw new Error('Recent WordPress posts are incomplete');
    return result.value;
  }
  private async collectTerms(type: 'categories' | 'tags', signal?: AbortSignal): Promise<TaxonomyTerm[]> {
    const url = new URL(`wp/v2/${type}`, this.api);
    for (const [key, value] of Object.entries({ context: 'view', hide_empty: 'false', per_page: String(PAGE_SIZE), page: '1' })) url.searchParams.set(key, value);
    const first = await this.request(new URL(url), signal);
    if (first.response.status === 404 || !Array.isArray(first.value)) throw new Error(`${type} page 1 is unavailable or malformed`);
    const pages = integer(first.response.headers.get('x-wp-totalpages'), `${type} X-WP-TotalPages`, 0);
    const count = integer(first.response.headers.get('x-wp-total'), `${type} X-WP-Total`, 0);
    if (pages > MAX_PAGES || ((pages === 0) !== (count === 0))) throw new Error(`${type} pagination totals are inconsistent`);
    const values = [...first.value];
    for (let start = 2; start <= pages; start += CONCURRENCY) {
      const group = await Promise.all(Array.from({ length: Math.min(CONCURRENCY, pages - start + 1) }, async (_, index) => {
        const pageUrl = new URL(url); pageUrl.searchParams.set('page', String(start + index)); const result = await this.request(pageUrl, signal);
        if (result.response.status === 404 || !Array.isArray(result.value) || integer(result.response.headers.get('x-wp-totalpages'), `${type} page count`, 0) !== pages || integer(result.response.headers.get('x-wp-total'), `${type} record count`, 0) !== count) throw new Error(`${type} pagination changed or failed`);
        return result.value;
      })); values.push(...group.flat());
    }
    if (values.length !== count) throw new Error(`${type} pagination is incomplete`);
    const terms = values.map((value) => { const term = obj(value, `${type} term`); const link = str(term.link, `${type} term link`); const parsed = new URL(link); if (![this.publicSite, this.cms].includes(parsed.origin)) throw new Error(`${type} link outside configured origins`); return { ...term, path: parsed.pathname }; });
    const result = parseTaxonomyTerms(terms, `Public ${type}`);
    if (new Set(result.map(({ id }) => id)).size !== result.length || new Set(result.map(({ path }) => path)).size !== result.length) throw new Error(`${type} contains duplicate IDs or paths`);
    return result;
  }
  async getNavigation(signal?: AbortSignal) {
    const [categories, pages] = await Promise.all([this.collectTerms('categories', signal), this.collect('pages', signal)]);
    return {
      categories,
      pages: pages.flatMap((value) => {
        const page = obj(value, 'page');
        const title = htmlText(page.title, 'page title', true);
        if (!title) return [];
        const link = new URL(str(page.link, 'page link'));
        if (![this.publicSite, this.cms].includes(link.origin) || !link.pathname.endsWith('/') || link.search || link.hash) throw new Error('Page link is not a canonical public path');
        return [{ post_id: integer(page.id, 'page ID', 1), title, path: link.pathname }];
      })
    };
  }
  private async projectRecords(records: unknown[], type: 'posts' | 'pages', signal?: AbortSignal) {
    let complete = true;
    const results = await mapLimit(records, async (record) => {
      try { return await this.contentItem(record, type, signal); }
      catch (error) {
        if (signal?.aborted || isRequestFailure(error)) throw error;
        complete = false;
        return null;
      }
    });
    return { items: results.filter((item): item is PublicContentItem => item !== null), complete };
  }
  async getRecipePage(page: number, categoryId?: number, signal?: AbortSignal) {
    integer(page, 'recipe page', 1);
    if (categoryId !== undefined) integer(categoryId, 'recipe category ID', 1);
    const url = new URL('pfoy/v1/recipes', this.api);
    url.searchParams.set('page', String(page));
    url.searchParams.set('per_page', String(RECIPE_PAGE_SIZE));
    url.searchParams.set('_embed', '1');
    if (categoryId !== undefined) url.searchParams.set('category', String(categoryId));
    const response = await this.request(url, signal);
    if (response.response.status === 404 || response.value === null) throw new Error('Recipe directory endpoint is unavailable');
    const result = obj(response.value, 'Recipe directory');
    const resultPage = integer(result.page, 'Recipe directory page', 1);
    const perPage = integer(result.per_page, 'Recipe directory page size', 1);
    const totalRecords = integer(result.total_records, 'Recipe directory total records', 0);
    const totalPages = integer(result.total_pages, 'Recipe directory total pages', 0);
    if (resultPage !== page || perPage !== RECIPE_PAGE_SIZE || totalPages !== Math.ceil(totalRecords / perPage) || result.complete !== true || !Array.isArray(result.items)) {
      throw new Error('Recipe directory pagination is invalid or incomplete');
    }
    const expected = Math.max(0, Math.min(perPage, totalRecords - (page - 1) * perPage));
    if (result.items.length !== expected) throw new Error('Recipe directory page is incomplete');
    const records = result.items;
    const [projected, categories] = await Promise.all([
      mapLimit(records, async (record) => {
        const item = await this.contentItem(record, 'posts', signal);
        if (item.kind !== 'recipe') throw new Error(`Post ${item.post_id} is not a recipe`);
        return item;
      }),
      this.collectTerms('categories', signal)
    ]);
    return {
      recipes: projected.map((item) => ({
        ...projectRecipe(item),
        ingredients: item.recipe?.ingredients.flatMap((group) => group.items.map((ingredient) => ingredient.text)) ?? []
      })),
      categories: categories.sort((a, b) => a.name.localeCompare(b.name)),
      complete: true,
      page,
      perPage,
      totalRecords,
      totalPages
    };
  }
  async getRecipeDirectory(signal?: AbortSignal) {
    const records = await this.collect('posts', signal);
    const projected = await this.projectRecords(records, 'posts', signal);
    const recipes = projected.items.filter((item) => item.kind === 'recipe');
    return {
      recipes: recipes.map((item) => ({
        ...projectRecipe(item),
        ingredients: item.recipe?.ingredients.flatMap((group) => group.items.map((ingredient) => ingredient.text)) ?? []
      })),
      categories: [...new Map(recipes.flatMap((item) => item.categories.map((category) => [category.id, category] as const))).values()].sort((a, b) => a.name.localeCompare(b.name)),
      complete: projected.complete
    };
  }
  async getArchive(path: string, signal?: AbortSignal) {
    const [categories, tags] = await Promise.all([this.collectTerms('categories', signal), this.collectTerms('tags', signal)]);
    const term = [...categories, ...tags].find((item) => item.path === path);
    if (!term) return null;
    const isCategory = categories.some((item) => item.id === term.id && item.path === term.path);
    const records = await this.collect('posts', signal, { [isCategory ? 'categories' : 'tags']: String(term.id) });
    const content = await this.projectRecords(records, 'posts', signal);
    return { term, items: content.items.map(({ post_id, path: itemPath, kind, title, excerpt, image }) => ({ post_id, path: itemPath, kind, title, excerpt, image })), complete: content.complete };
  }
  async getComments(postId: number, signal?: AbortSignal): Promise<PublicComment[]> {
    integer(postId, 'postId', 1);
    const base = new URL('pfoy/v1/comments', this.api);
    base.searchParams.set('post_id', String(postId)); base.searchParams.set('per_page', String(COMMENT_PAGE_SIZE)); base.searchParams.set('page', '1');
    const readPage = (value: unknown, page: number) => {
      const data = obj(value, 'public comment page');
      const totalPages = integer(data.total_pages, 'comment total_pages', 0); const totalRecords = integer(data.total_records, 'comment total_records', 0);
      if (integer(data.post_id, 'comment post_id', 1) !== postId || integer(data.page, 'comment page', 1) !== page || integer(data.per_page, 'comment per_page', 1) !== COMMENT_PAGE_SIZE || data.complete !== (page >= totalPages) || totalPages > MAX_PAGES || ((totalPages === 0) !== (totalRecords === 0)) || !Array.isArray(data.items) || !Array.isArray(data.context) || data.items.length > COMMENT_PAGE_SIZE) throw new Error('Public comment page is incomplete or inconsistent');
      return { totalPages, totalRecords, items: data.items, context: data.context };
    };
    const first = await this.request(new URL(base), signal);
    if (first.response.status === 404) throw new Error(`Approved comments unavailable for post ${postId}`);
    const initial = readPage(first.value, 1); const records = [...initial.items]; const contexts = [...initial.context];
    for (let page = 2; page <= initial.totalPages; page++) {
      const url = new URL(base); url.searchParams.set('page', String(page)); const result = await this.request(url, signal);
      if (result.response.status === 404) throw new Error(`Comment page ${page} unavailable for post ${postId}`);
      const next = readPage(result.value, page);
      if (next.totalPages !== initial.totalPages || next.totalRecords !== initial.totalRecords) throw new Error('Comment pagination changed');
      records.push(...next.items); contexts.push(...next.context);
    }
    if (records.length !== initial.totalRecords) throw new Error(`Comment pagination incomplete: expected ${initial.totalRecords}, received ${records.length}`);
    const seen = new Map<number, PublicComment>();
    for (const value of [...contexts, ...records]) {
      const comment = obj(value, 'public comment');
      if (integer(comment.post_id, 'comment post_id', 1) !== postId) throw new Error('Comment belongs to another post');
      const projected: PublicComment = { id: integer(comment.id, 'comment ID', 1), post_id: postId, parent: integer(comment.parent, 'comment parent'), author: htmlText(comment.author, 'comment author'), date: wordpressDate(comment.date, 'comment date'), content: htmlText(comment.content, 'comment content', true) };
      const existing = seen.get(projected.id);
      if (existing && JSON.stringify(existing) !== JSON.stringify(projected)) throw new Error(`Conflicting comment duplicate ${projected.id}`);
      seen.set(projected.id, projected);
    }
    return [...seen.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id - b.id);
  }
  async getHome(signal?: AbortSignal) {
    const [posts, categories] = await Promise.all([this.recentPosts(signal), this.collectTerms('categories', signal)]);
    const recipes: unknown[] = [];
    const articles: unknown[] = [];
    for (const value of posts) {
      const post = obj(value, 'recent WordPress post');
      const content = str(obj(post.content, 'recent post content').rendered, 'recent post content', true);
      const markers = [...content.matchAll(/\bid=["']mv-creation-(\d+)["']/gi)];
      const marked = /(?:id=["']mv-creation-\d+|class=["'][^"']*mv-create-card|data-mv-create-id)/i.test(content);
      if (markers.length > 1 || (marked && markers.length !== 1)) continue;
      if (markers.length === 1) {
        if (recipes.length < 12) recipes.push(value);
      } else if (articles.length < 6) {
        articles.push(value);
      }
      if (recipes.length >= 12 && articles.length >= 6) break;
    }

    const loadOptional = async (post: unknown): Promise<PublicContentItem | null> => {
      try { return await this.contentItem(post, 'posts', signal); }
      catch (error) {
        if (signal?.aborted || isRequestFailure(error)) throw error;
        return null;
      }
    };
    const [recipeCandidates, articleCandidates] = await Promise.all([
      mapLimit(recipes, loadOptional),
      mapLimit(articles, loadOptional)
    ]);
    const recipeItems = recipeCandidates.filter((item): item is PublicContentItem => item?.kind === 'recipe').slice(0, 6);
    const articleItems = articleCandidates.filter((item): item is PublicContentItem => item?.kind === 'article').slice(0, 3);
    const complete = recipeCandidates.every((item) => item !== null) && articleCandidates.every((item) => item !== null);
    const categoriesSorted = categories.sort((a, b) => a.name.localeCompare(b.name));
    const balancedCategory = categoriesSorted.find((category) => category.slug === 'balanced-bites') ?? null;
    const balanced = articleItems.find((item) => item.categories.some((category) => category.slug === 'balanced-bites')) ?? null;

    return {
      frontPage: null,
      complete,
      featured: recipeItems[0] ? projectRecipe(recipeItems[0]) : null,
      recipes: recipeItems.map(projectRecipe),
      stories: articleItems.filter((item) => item.post_id !== balanced?.post_id).map(({ post_id, path, title }) => ({ post_id, path, title })),
      balancedBitesArticle: balanced ? {
        path: balanced.path,
        title: balanced.title,
        excerpt: balanced.excerpt,
        image: balanced.image ? { src: balanced.image.src, alt: balanced.image.alt, width: balanced.image.width, height: balanced.image.height } : null
      } : null,
      balancedBitesCategory: balancedCategory ? { path: balancedCategory.path, name: balancedCategory.name } : null,
      categories: categoriesSorted.map(({ id, name, path }) => ({ id, name, path }))
    };
  }
}
