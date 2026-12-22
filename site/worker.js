// The folder's page; every other path is a static file (wrangler.jsonc).
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/bike-nyc") return Response.redirect(url.origin + "/bike-nyc/", 301);
    if (url.pathname === "/bike-nyc/") return env.ASSETS.fetch(new Request(url.origin + "/bike-nyc/index.html", request));
    return new Response("not found", { status: 404 });
  },
};
