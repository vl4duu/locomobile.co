// GET /country: the visitor's two-letter country code as plain text, or an empty body when unknown.
// It stores and logs nothing. The answer differs per visitor, so it must never be cached: leave
// `cache` out of the config below, and keep `no-store` for browsers.
export default (request, context) =>
  new Response(context.geo?.country?.code ?? '', {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

export const config = { path: '/country' };
