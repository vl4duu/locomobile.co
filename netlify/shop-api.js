// The shop's own API, for edge functions. Read-only. Answers are kept in Netlify's cache, which is shared by
// all visitors in a region and emptied by each deploy, so only ask for things that are the same for everyone.

// The same address as VITE_API_BASE_URL in Netlify. Change both together.
const API_URL = 'https://locomobile-co-api.onrender.com';

// How long a request may run in the background to fill the cache, after the page stopped waiting for it.
const GIVE_UP_MS = 15000;

// GET `path`. Returns { status, body }, or null when there's no answer before `deadline` (a Date.now() time).
// An answer is reused for `freshFor` seconds. For `staleFor` seconds it's still returned at once, while a
// new one is fetched for the next visitor. Callers of the same `path` share one stored answer, so they must
// all pass the same `keepFor` (how many seconds it's stored), however fresh they need it.
export async function shopApi(
  path,
  { context, deadline, freshFor, staleFor = 0, keepFor = Math.max(freshFor, staleFor) },
) {
  const url = API_URL + path;
  const cache = await openCache();

  const kept = await readCache(cache, url);
  const age = kept ? (Date.now() - kept.at) / 1000 : Infinity;
  if (age < freshFor) return kept;

  const request = fetchAnswer(cache, url, keepFor).catch((error) => {
    // Without the query, which holds the visitor's country.
    console.error(`shop API: ${path.split('?')[0]}: ${error.name}: ${error.message}`);
    return null;
  });
  context.waitUntil?.(request);
  if (age < staleFor) return kept;

  let timer;
  const tooLate = new Promise((resolve) => {
    timer = setTimeout(resolve, Math.max(0, deadline - Date.now()), null);
  });
  const answer = await Promise.race([request, tooLate]);
  clearTimeout(timer);
  return answer;
}

async function fetchAnswer(cache, url, keepFor) {
  const response = await fetch(url, { signal: AbortSignal.timeout(GIVE_UP_MS) });
  const answer = { at: Date.now(), status: response.status, body: await response.json().catch(() => null) };
  // Failures are kept too, for a minute at most, so repeated visits to a wrong address don't all reach the API.
  // But never in place of an older good answer that could still be shown.
  const ok = response.ok && answer.body;
  if (ok || keepFor <= 60) {
    await cache
      ?.put(
        url,
        new Response(JSON.stringify(answer), {
          headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${keepFor}` },
        }),
      )
      .catch(() => {});
  }
  return answer;
}

// The cache only saves time: without it, everything still works.
async function openCache() {
  try {
    return await caches.open('shop-api');
  } catch {
    return null;
  }
}

async function readCache(cache, url) {
  try {
    return await (await cache?.match(url))?.json();
  } catch {
    return undefined;
  }
}
