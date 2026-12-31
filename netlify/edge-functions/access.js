// Hides the live site behind the loading screen until launch. See "Hidden until launch" in the README.
//
// Netlify runs inline functions in file name order, and the first one to answer ends the chain. This
// file's name must sort before the others (country.js), or they answer while the site is hidden.
import { LOADING_SCREEN } from '../loading-screen.js';

const COOKIE = '__Host-shop-access';
const COOKIE_SECONDS = 90 * 24 * 60 * 60;

// Emails already sent load the first two. The last one is the tab icon.
const PUBLIC_FILES = ['/email/wordmark.png', '/email/radio-tower.png', '/vinyl-icon.png'];

const NO_STORE = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };

export default async (request, context) => {
  const url = new URL(request.url);

  // Only the contexts named here are open. Production, or one we don't recognise, is hidden.
  if (['deploy-preview', 'dev'].includes(context.deploy.context)) {
    return url.searchParams.has('loading-screen') ? loadingScreen(request, url) : undefined;
  }

  const key = Netlify.env.get('SHOP_ACCESS_KEY')?.trim();
  if (key) {
    const token = await tokenFor(key);
    const givenKey = url.searchParams.get('access');
    // Before the SHOP_LIVE check, so the key leaves the address bar after launch too.
    if (givenKey && (await tokenFor(givenKey)) === token) {
      url.searchParams.delete('access');
      return new Response(null, {
        status: 302,
        headers: {
          ...NO_STORE,
          location: url.href,
          'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=${COOKIE_SECONDS}; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    if (context.cookies.get(COOKIE) === token) return;
  }

  if (Netlify.env.get('SHOP_LIVE') === 'true') return;
  if (PUBLIC_FILES.includes(url.pathname)) return;
  return loadingScreen(request, url);
};

// The cookie holds this instead of the key. A new key makes a new token, which ends all access.
async function tokenFor(key) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`shop-access:${key}`));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Addresses that look like files get a 404, so nothing takes this page for a script, model or picture.
// Never cacheable: a copy kept for /assets/ or /models/ would break the shop for that visitor later.
function loadingScreen(request, url) {
  const isFile = url.pathname.split('/').pop().includes('.');
  return new Response(request.method === 'HEAD' ? null : LOADING_SCREEN, {
    status: isFile ? 404 : 200,
    headers: { ...NO_STORE, 'content-type': 'text/html; charset=utf-8' },
  });
}

// If this function fails, Netlify must show its error page, never the shop. Don't change onError.
export const config = { path: '/*', onError: 'fail' };
