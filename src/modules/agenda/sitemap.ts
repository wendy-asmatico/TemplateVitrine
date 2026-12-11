/** Adresses (dans la langue en cours : sitemap.xml appelle cette fonction pour chaque langue) de l'agenda et des événements publiés, ajoutées au sitemap.xml du site */
import { getCollectionTraduite } from "../../lib/contenus";
import { lien } from "../../lib/langue";
import { AGENDA_URL } from "./data";

export async function sitemapUrls() {
	const { entries } = await getCollectionTraduite("evenements", { status: "published", limit: 1000 });
	return [
		{ loc: lien(AGENDA_URL) },
		...entries.map((e: any) => ({ loc: lien(`${AGENDA_URL}/${e.id}`), lastmod: e.data.updatedAt ?? null })),
	];
}
