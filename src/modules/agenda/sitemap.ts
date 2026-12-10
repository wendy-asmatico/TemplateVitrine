/** Adresses de l'agenda et des événements publiés, ajoutées au sitemap.xml du site */
import { getEmDashCollection } from "emdash";
import { AGENDA_URL } from "./data";

export async function sitemapUrls() {
	const { entries } = await getEmDashCollection("evenements" as any, { status: "published", limit: 1000 } as any);
	return [
		{ loc: AGENDA_URL },
		...entries.map((e: any) => ({ loc: `${AGENDA_URL}/${e.id}`, lastmod: e.data.updatedAt ?? null })),
	];
}
