/** Flux RSS du blog : /blog/rss.xml (module blog) */
import type { APIRoute } from "astro";
import { getSiteSettings } from "emdash";
import { getArticles, BLOG_URL } from "../../modules/blog/data";
import { langue, lien, t } from "../../lib/langue";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const GET: APIRoute = async ({ url }) => {
	const [settings, { articles }] = await Promise.all([getSiteSettings(), getArticles({ limite: 30 })]);
	const titre = `${settings?.title || "Blog"} — Blog`;
	const items = articles
		.map((a) => {
			const lien = new URL(a.url, url.origin).href;
			return `    <item>
      <title>${esc(a.titre)}</title>
      <link>${lien}</link>
      <guid>${lien}</guid>
      ${a.date ? `<pubDate>${new Date(a.date).toUTCString()}</pubDate>` : ""}
      <description>${esc(a.extrait)}</description>
    </item>`;
		})
		.join("\n");
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(titre)}</title>
    <link>${new URL(lien(BLOG_URL), url.origin).href}</link>
    <description>${esc(settings?.tagline || t("Articles du blog"))}</description>
    <language>${langue()}</language>
${items}
  </channel>
</rss>
`,
		{ headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
	);
};
