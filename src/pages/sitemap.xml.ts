/**
 * Plan du site pour Google.
 *  - les pages fixes de src/pages (hors 404, pages dynamiques et fichiers techniques) ;
 *  - les adresses fournies par les modules : un module peut exporter
 *    `sitemapUrls()` depuis `src/modules/<module>/sitemap.ts` (ex. les articles du blog).
 */
import type { APIRoute } from "astro";

const pages = Object.keys(import.meta.glob("./*.astro"))
	.map((p) => p.replace(/^\.\//, "").replace(/\.astro$/, ""))
	.filter((p) => !["404", "icones"].includes(p) && !p.startsWith("[") && !p.startsWith("_"))
	.map((p) => (p === "index" ? "/" : `/${p}`));

type ModuleSitemap = { sitemapUrls: () => Promise<{ loc: string; lastmod?: Date | null }[]> };
const moduleSitemaps = import.meta.glob<ModuleSitemap>("../modules/*/sitemap.ts", { eager: true });

export const GET: APIRoute = async ({ url }) => {
	const entries: { loc: string; lastmod?: Date | null }[] = pages.map((loc) => ({ loc }));
	for (const mod of Object.values(moduleSitemaps)) entries.push(...(await mod.sitemapUrls()));

	const xml = entries
		.map(({ loc, lastmod }) => {
			const date = lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : "";
			return `  <url><loc>${new URL(loc, url.origin).href}</loc>${date}</url>`;
		})
		.join("\n");
	return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`, {
		headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
	});
};
