/**
 * Cloudflare Workers entrypoint.
 * Serves static assets under both the subdirectory (/vidi-studio/) and root (/).
 */

const BASE_PATH = '/vidi-studio';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Redirect /vidi-studio to /vidi-studio/ so relative asset paths resolve properly
    if (url.pathname === BASE_PATH) {
      url.pathname = `${BASE_PATH}/`;
      return Response.redirect(url.toString(), 301);
    }

    // Strip the /vidi-studio prefix and serve from static assets
    if (url.pathname.startsWith(`${BASE_PATH}/`)) {
      const rewritten = new URL(request.url);
      rewritten.pathname = url.pathname.slice(BASE_PATH.length) || '/';
      return env.ASSETS.fetch(new Request(rewritten.toString(), request));
    }

    // Serve root-level requests (e.g., workers.dev) directly
    return env.ASSETS.fetch(request);
  },
};
