/** Adresses des articles publiés, ajoutées au sitemap.xml du site */
import { getEmDashCollection } from "emdash";
import { BLOG_URL } from "./data";

export async function sitemapUrls() {
	const { entries } = await getEmDashCollection("articles" as any, { status: "published", limit: 1000 } as any);
	return [
		{ loc: BLOG_URL },
		...entries.map((e: any) => ({ loc: `${BLOG_URL}/${e.id}`, lastmod: e.data.updatedAt ?? e.data.publishedAt ?? null })),
	];
}
