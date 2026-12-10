/**
 * Plan du site pour Google : liste automatiquement les pages de src/pages
 * (hors 404 et fichiers techniques).
 */
import type { APIRoute } from "astro";

const pages = Object.keys(import.meta.glob("./*.astro"))
	.map((p) => p.replace(/^\.\//, "").replace(/\.astro$/, ""))
	.filter((p) => p !== "404" && !p.startsWith("[") && !p.startsWith("_"))
	.map((p) => (p === "index" ? "/" : `/${p}`));

export const GET: APIRoute = ({ url }) => {
	const urls = pages.map((p) => `  <url><loc>${new URL(p, url.origin).href}</loc></url>`).join("\n");
	return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
		headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
	});
};
