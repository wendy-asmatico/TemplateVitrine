/** Adresses (dans la langue en cours : sitemap.xml appelle cette fonction pour chaque langue) des articles publiés, ajoutées au sitemap.xml du site */
import { getCollectionTraduite } from "../../lib/contenus";
import { lien } from "../../lib/langue";
import { BLOG_URL } from "./data";

export async function sitemapUrls() {
	const { entries } = await getCollectionTraduite("articles", { status: "published", limit: 1000 });
	return [
		{ loc: lien(BLOG_URL) },
		...entries.map((e: any) => ({ loc: lien(`${BLOG_URL}/${e.id}`), lastmod: e.data.updatedAt ?? e.data.publishedAt ?? null })),
	];
}
