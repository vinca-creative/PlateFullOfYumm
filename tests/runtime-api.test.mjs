import assert from 'node:assert/strict';
import test from 'node:test';
import { WordPressRuntimeClient } from '../src/lib/content/runtime-api.ts';

const seo = { title: 'Post SEO', description: 'SEO description', canonical: 'https://example.test/post/', robots: 'index,follow', og_title: 'Open title', og_description: 'Open description', og_image: 'https://example.test/social.jpg' };
function post({ id = 1, slug = 'post', link = `https://example.test/${slug}/`, content = '<p>Hello <script>bad()</script><img src="javascript:evil()"></p>', embedded, seoData = seo } = {}) {
  return { id, slug, status: 'publish', link, title: { rendered: 'Post title' }, excerpt: { rendered: '<p>Summary</p>' }, content: { rendered: content }, date_gmt: '2025-01-01T00:00:00', modified_gmt: '2025-01-02T00:00:00', comment_status: 'open', yoast_head_json: seoData, _embedded: embedded ?? { author: [{ name: 'Writer', email: 'private@example.test' }], 'wp:term': [[], []] } };
}
function response(body, headers = {}, status = 200) { return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } }); }
function paged(values, page, size = 100) { return values.slice((page - 1) * size, page * size); }
function collection(values, page, size = 100) { return response(paged(values, page, size), { 'X-WP-TotalPages': String(Math.ceil(values.length / size)), 'X-WP-Total': String(values.length) }); }
function client(fetcher) { return new WordPressRuntimeClient('https://example.test/wp-json/', { fetcher, publicOrigin: 'https://example.test', cmsOrigin: 'https://example.test' }); }
function card(postId = 1, overrides = {}) { return { id: 82, type: 'recipe', canonical_post_id: String(postId), title: 'Create title', description: '<p>Create description</p>', supplies: [{ id: 100, original_text: 'Flour', group: 'Dry', position: '0' }, { id: 101, original_text: 'Sugar', group: 'Dry', position: '1' }, { id: 102, original_text: 'Egg', group: 'Wet', position: '2' }], instructions: '<ol><li>Mix <b>well</b>.</li><li>Bake.</li></ol>', prep_time: 'PT15M', active_time: '900', additional_time: 'PT30M', total_time: 'PT1H', yield: '1 loaf', nutrition: { serving_size: '1 slice', number_of_servings: '8', calories: '220', source: 'API' }, rating: { value: 4.5, count: 12 }, ...overrides }; }
function postEmbedded() { return { author: [{ name: 'Writer', email: 'private@example.test' }], 'wp:term': [[{ id: 4, name: 'Baking', slug: 'baking', taxonomy: 'category', link: 'https://example.test/category/baking/', description: '' }], []], 'wp:featuredmedia': [{ source_url: 'https://example.test/flour.jpg', alt_text: 'Flour', media_details: { width: 1200, height: 800, sizes: { medium: { source_url: 'https://example.test/flour-400.jpg', width: 400, height: 267 } } } }] }; }

 test('exact full path hit and miss, sanitized body and REST SEO are retained', async () => {
  const fetcher = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return response([post({ link: 'https://example.test/category/post/', embedded: postEmbedded() })]); if (url.pathname.endsWith('/wp/v2/pages')) return response([]); return response({}); };
  const api = client(fetcher);
  assert.equal(await api.getItem('/category/missing/'), null);
  const item = await api.getItem('/category/post/');
  assert.equal(item.path, '/category/post/');
  assert.equal(item.seo.og_title, 'Open title');
  assert.equal(item.image.variants[0].src, 'https://example.test/flour-400.jpg');
  assert.doesNotMatch(item.content_html, /<script|javascript:/i);
 });

test('Create card mismatch and invalid markers reject instead of downgrading', async () => {
  const fetcher = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return response([post({ content: '<div id="mv-creation-82">card</div>', embedded: postEmbedded() })]); if (url.pathname.endsWith('/creations/82')) return response(card(9)); if (url.pathname.endsWith('/wp/v2/pages')) return response([]); return response({}); };
  await assert.rejects(client(fetcher).getItem('/post/'), /does not belong/);
  const malformed = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return response([post({ content: '<div class="mv-create-card">bad</div>' })]); if (url.pathname.endsWith('/wp/v2/pages')) return response([]); return response({}); };
  await assert.rejects(client(malformed).getItem('/post/'), /invalid Create card marker/);
  const wrongType = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return response([post({ content: '<div id="mv-creation-82">card</div>', embedded: postEmbedded() })]); if (url.pathname.endsWith('/creations/82')) return response(card(1, { type: 'creation' })); return response([]); };
  await assert.rejects(client(wrongType).getItem('/post/'), /not type recipe/);
 });

test('Create projection preserves ingredient groups, time, yield, nutrition, rating and card projection', async () => {
  const fetcher = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return response([post({ content: '<div id="mv-creation-82">card</div>', embedded: postEmbedded() })]); if (url.pathname.endsWith('/creations/82')) return response(card()); if (url.pathname.endsWith('/wp/v2/pages')) return response([]); return response({}); };
  const item = await client(fetcher).getItem('/post/');
  assert.deepEqual(item.recipe.ingredients.map(group => group.name), ['Dry', 'Wet']);
  assert.equal(item.recipe.prep_seconds, 900); assert.equal(item.recipe.total_seconds, 3600); assert.equal(item.recipe.yield, '1 loaf');
  assert.equal(item.recipe.nutrition.values.calories, '220'); assert.deepEqual(item.recipe.rating, { value: 4.5, count: 12 });
 });

test('paginated collection rejects duplicate records and incomplete pages', async () => {
  const records = Array.from({ length: 101 }, (_, index) => post({ id: index + 1, slug: `post-${index + 1}`, embedded: postEmbedded() }));
  const fetcher = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return collection(records, Number(url.searchParams.get('page'))); if (url.pathname.endsWith('/wp/v2/categories') || url.pathname.endsWith('/wp/v2/tags')) return collection([], 1); return response([]); };
  const result = await client(fetcher).getRecipeDirectory(); assert.equal(result.recipes.length, 0);
  const duplicates = async input => { const url = new URL(input); if (url.pathname.endsWith('/wp/v2/posts')) return response([records[0]], { 'X-WP-TotalPages': url.searchParams.get('page') === '1' ? '2' : '2', 'X-WP-Total': '2' }); if (url.pathname.endsWith('/wp/v2/categories') || url.pathname.endsWith('/wp/v2/tags')) return collection([], 1); return response([]); };
  await assert.rejects(client(duplicates).getRecipeDirectory(), /incomplete|duplicate/i);
 });

test('tag archives resolve via tags endpoint and project exact item fields', async () => {
  const tag = { id: 8, name: 'Brunch', slug: 'brunch', description: '', link: 'https://example.test/tag/brunch/' };
  const calls = [];
  const fetcher = async input => { const url = new URL(input); calls.push(url); if (url.pathname.endsWith('/wp/v2/categories')) return collection([], 1); if (url.pathname.endsWith('/wp/v2/tags')) return collection([tag], 1); if (url.pathname.endsWith('/wp/v2/posts')) return collection([post({ embedded: postEmbedded() })], 1); return response([]); };
  const archive = await client(fetcher).getArchive('/tag/brunch/');
  assert.equal(archive.term.id, 8); assert.deepEqual(Object.keys(archive.items[0]).sort(), ['excerpt', 'image', 'kind', 'path', 'post_id', 'title']);
  assert.ok(calls.some(url => url.pathname.endsWith('/wp/v2/posts') && url.searchParams.get('tags') === '8'));
 });

test('approved comment endpoint retains thread context and rejects incomplete pagination', async () => {
  const comments = Array.from({ length: 51 }, (_, index) => ({ id: index + 1, post_id: 7, parent: index === 50 ? 200 : 0, author: 'Reader', date: '2025-01-01T00:00:00Z', content: 'Thanks', email: 'private@example.test', author_ip: '192.0.2.1' }));
  const fetcher = async input => { const url = new URL(input); if (!url.pathname.endsWith('/pfoy/v1/comments')) return response([]); const page = Number(url.searchParams.get('page')); const values = paged(comments, page, 50); return response({ post_id: 7, page, per_page: 50, total_records: 51, total_pages: 2, complete: page === 2, items: values, context: page === 2 ? [{ id: 200, post_id: 7, parent: 0, author: 'Parent', date: '2024-12-31T00:00:00Z', content: 'Earlier' }] : [] }); };
  const result = await client(fetcher).getComments(7); assert.equal(result.length, 52); assert.equal(result.find(comment => comment.id === 51).parent, 200); assert.doesNotMatch(JSON.stringify(result), /private@example|192\.0\.2\.1/);
  const incomplete = async input => { const url = new URL(input); if (url.pathname.endsWith('/pfoy/v1/comments')) return response({ post_id: 7, page: 1, per_page: 50, total_records: 2, total_pages: 2, complete: false, items: [], context: [] }); return response([]); };
  await assert.rejects(client(incomplete).getComments(7), /incomplete/);
 });

test('abort, request failures, 404 miss and non-JSON responses are distinguished', async () => {
  await assert.rejects(client(async () => response({}, {}, 503)).getItem('/post/'), /HTTP 503/);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(client(async (_url, init) => { assert.equal(init.signal.aborted, true); throw new DOMException('Aborted', 'AbortError'); }).getItem('/post/', controller.signal), { name: 'AbortError' });
  const missing = await client(async () => response({}, {}, 404)).getItem('/missing/'); assert.equal(missing, null);
  const html = await client(async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } }));
  await assert.rejects(html.getItem('/post/'), /did not return JSON/);
 });

test('bounded recipe directory validates paginated public recipe cards', async () => {
  const calls = [];
  const recipePost = post({ id: 25, slug: 'recipe-25', content: '<div id="mv-creation-82">card</div>', embedded: postEmbedded() });
  const category = { id: 4, name: 'Baking', slug: 'baking', taxonomy: 'category', link: 'https://example.test/category/baking/', description: '' };
  const fetcher = async input => {
    const url = new URL(input);
    calls.push(url);
    if (url.pathname.endsWith('/pfoy/v1/recipes')) return response({ page: 2, per_page: 24, total_records: 25, total_pages: 2, complete: true, items: [recipePost] });
    if (url.pathname.endsWith('/creations/82')) return response(card(25));
    if (url.pathname.endsWith('/wp/v2/categories')) return collection([category], 1);
    return response([]);
  };
  const result = await client(fetcher).getRecipePage(2, 4);
  assert.equal(result.recipes.length, 1);
  assert.equal(result.totalRecords, 25);
  assert.equal(result.totalPages, 2);
  assert.deepEqual(result.recipes[0].ingredients, ['Flour', 'Sugar', 'Egg']);
  const request = calls.find(url => url.pathname.endsWith('/pfoy/v1/recipes'));
  assert.equal(request.searchParams.get('page'), '2');
  assert.equal(request.searchParams.get('per_page'), '24');
  assert.equal(request.searchParams.get('category'), '4');
  assert.equal(request.searchParams.get('_embed'), '1');
});

test('bounded recipe directory rejects an incomplete response page', async () => {
  const fetcher = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith('/pfoy/v1/recipes')) return response({ page: 1, per_page: 24, total_records: 1, total_pages: 1, complete: true, items: [] });
    return response([]);
  };
  await assert.rejects(client(fetcher).getRecipePage(1), /page is incomplete/);
});
