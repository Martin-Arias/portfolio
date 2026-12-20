import MarkdownIt from "markdown-it";
const md = new MarkdownIt({ html: false }),
  esc = md.utils.escapeHtml;
const base = "https://armartin.dev";
const out = (body, status = 200, type = "text/plain", extra = {}) =>
  new Response(body, {
    status,
    headers: {
      "Content-Type": type + "; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
const json = (x) =>
  out(JSON.stringify(x), 200, "application/json", {
    "X-Robots-Tag": "noindex",
  });
const valid = /^[a-z0-9]+(-[a-z0-9]+)*$/;
async function api(req, db) {
  if (
    req.method !== "POST" ||
    req.headers.get("Content-Type") !== "application/json"
  )
    return out("Invalid request", 405);
  const key = req.headers.get("Authorization") || "";
  if (!/^Bearer [a-f0-9]{64}$/.test(key)) return out("Clave inválida", 401);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key.slice(7)),
  );
  const digest = Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  if (
    !(await db
      .prepare("SELECT id FROM owner WHERE id=1 AND digest=?")
      .bind(digest)
      .first())
  )
    return out("Clave inválida", 401);
  const { action, slug, title, summary, body, rev } = await req.json();
  if (action === "list")
    return json(
      (
        await db
          .prepare(
            "SELECT slug,json_extract(draft,'$.title') title,published,rev,live=draft synced FROM posts ORDER BY rowid DESC",
          )
          .all()
      ).results,
    );
  if (action === "preview" && typeof body === "string" && body.length <= 100000)
    return json(md.render(body));
  if (typeof slug !== "string" || slug.length > 100 || !valid.test(slug))
    return out("Revisá la URL", 400);
  if (action === "read")
    return json(
      await db
        .prepare("SELECT draft,rev,published FROM posts WHERE slug=?")
        .bind(slug)
        .first(),
    );
  if (
    !["save", "publish", "hide"].includes(action) ||
    !Number.isSafeInteger(rev) ||
    ![title, summary, body].every((x) => typeof x === "string") ||
    !title.trim() ||
    title.length > 150 ||
    summary.length > 350 ||
    body.length > 100000
  )
    return out("Revisá los campos", 400);
  if (action === "publish" && (!body.trim() || !summary.trim()))
    return out("Completá resumen y contenido", 400);
  const draft = JSON.stringify({ title, summary, body });
  const update = {
    save: "",
    publish: ",live=?1,published=coalesce(published,CURRENT_TIMESTAMP)",
    hide: ",live=NULL,published=NULL",
  }[action];
  const result =
    rev === 0
      ? await db
          .prepare(
            "INSERT OR IGNORE INTO posts(draft,slug,rev,live,published) VALUES(?1,?2,1,CASE WHEN ?3 THEN ?1 END,CASE WHEN ?3 THEN CURRENT_TIMESTAMP END)",
          )
          .bind(draft, slug, action === "publish" ? 1 : 0)
          .run()
      : await db
          .prepare(
            "UPDATE posts SET draft=?1,rev=rev+1" +
              update +
              " WHERE slug=?2 AND rev=?3",
          )
          .bind(draft, slug, rev)
          .run();
  return result.meta.changes
    ? json({ rev: rev + 1 })
    : out(
        "URL ocupada o versión desactualizada. Copiá tus cambios antes de recargar.",
        409,
      );
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const admin = url.pathname.startsWith("/admin");
    let response;
    if (url.pathname === "/admin/api") {
      const origin = req.headers.get("Origin");
      if (origin && origin !== url.origin) return out("Forbidden", 403);
      const { success } = await env.EDITOR_LIMIT.limit({
        key: req.headers.get("CF-Connecting-IP") || "local",
      });
      if (!success)
        return out("Too many requests", 429, "text/plain", {
          "Retry-After": "60",
        });
    }
    response = await site.fetch(req, env);
    const result = new Response(response.body, response);
    const h = result.headers;
    h.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    );
    h.set("X-Frame-Options", "DENY");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "no-referrer");
    h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    h.set("Strict-Transport-Security", "max-age=31536000");
    if (admin) {
      h.set("Cache-Control", "private, no-store");
      h.set("X-Robots-Tag", "noindex");
    }
    return result;
  },
};
const site = {
  async fetch(req, env) {
    const url = new URL(req.url),
      path = url.pathname,
      db = env.DB;
    if (path === "/admin/api") return api(req, db);
    if (path === "/blog") return Response.redirect(url.origin + "/blog/", 301);
    if (!path.startsWith("/blog/") && path !== "/sitemap.xml")
      return env.ASSETS.fetch(req);
    const listing = () =>
      db
        .prepare(
          "SELECT slug,published,json_extract(live,'$.title') title,json_extract(live,'$.summary') summary FROM posts WHERE live IS NOT NULL ORDER BY published DESC,slug",
        )
        .all();
    if (path === "/sitemap.xml") {
      const urls = [
        "/",
        "/blog/",
        ...(await listing()).results.map((p) => "/blog/" + p.slug + "/"),
      ];
      return out(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          urls.map((x) => "<url><loc>" + base + x + "</loc></url>").join("") +
          "</urlset>",
        200,
        "application/xml",
      );
    }
    let title = "Blog",
      summary =
        "Notes on backend development, cloud infrastructure and fintech.",
      content;
    const date = (p) =>
      '<time datetime="' +
      p.published.slice(0, 10) +
      '">' +
      new Date(p.published.replace(" ", "T") + "Z").toLocaleDateString(
        "en-GB",
        { dateStyle: "medium", timeZone: "UTC" },
      ) +
      "</time>";
    if (path === "/blog/") {
      const rows = (await listing()).results
        .map(
          (p) =>
            `<a class="entry" href="/blog/${p.slug}/"><small>${date(p)}</small><div><h2>${esc(p.title)}</h2><p>${esc(p.summary)}</p></div><span aria-hidden="true">↗</span></a>`,
        )
        .join("");
      content = `<h1>Blog<em>.</em></h1><p class="deck">${summary}</p>${rows || '<p class="empty">No articles published yet.</p>'}`;
    } else {
      const slug = path.split("/")[2];
      if (
        !valid.test(slug) ||
        !["/blog/" + slug, "/blog/" + slug + "/"].includes(path)
      )
        return out("Not found", 404);
      const p = await db
        .prepare(
          "SELECT live,published FROM posts WHERE slug=? AND live IS NOT NULL",
        )
        .bind(slug)
        .first();
      if (!p) return out("Not found", 404);
      if (!path.endsWith("/"))
        return Response.redirect(url.origin + path + "/", 301);
      const data = JSON.parse(p.live);
      title = esc(data.title);
      summary = esc(data.summary);
      content = `<article class="post"><a href="/blog/">← All articles</a><small>Martin Arias · ${date(p)}</small><h1>${title}</h1><p class="deck">${summary}</p><div class="prose">${md.render(data.body)}</div></article>`;
    }
    const home = await (await env.ASSETS.fetch(new URL("/", url))).text();
    const html = home
      .replace(
        /<title>.*?<\/title>/,
        () => "<title>" + title + " — Martin Arias</title>",
      )
      .replace(
        /name="description"\s+content="[^"]*"/,
        () => 'name="description" content="' + summary + '"',
      )
      .replace('href="index.css"', 'href="/index.css"')
      .replace('href="#"', 'href="/"')
      .replace('href="#experience"', 'href="/#experience"')
      .replace(
        'href="/blog/"',
        'href="/blog/" aria-current="' + (path ? "true" : "page") + '"',
      )
      .replace(
        /<main [\s\S]*?<\/main>/,
        () => '<main id="main" class="shell journal">' + content + "</main>",
      );
    return out(
      html.replace(
        "</head>",
        () => '<link rel="canonical" href="' + base + path + '"></head>',
      ),
      200,
      "text/html",
    );
  },
};
