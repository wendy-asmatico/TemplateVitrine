/**
 * Lecture des contenus saisis par le client dans l'admin EmDash.
 * Les composants passent par les fonctions `data.ts` de chaque module, qui s'appuient sur ces helpers.
 */
import { getEmDashCollection, getEmDashEntry } from "emdash";

type Data = Record<string, any>;

/** Une fiche par son identifiant (slug), ou null si absente / non publiée */
export async function getFiche(collection: string, slug: string): Promise<Data | null> {
	const { entry } = await getEmDashEntry(collection as any, slug);
	return entry ? (entry.data as Data) : null;
}

/** Toutes les fiches publiées d'une rubrique, triées par le champ « ordre » puis par titre */
export async function getListe(collection: string, where?: Record<string, unknown>): Promise<Data[]> {
	const { entries } = await getEmDashCollection(collection as any, { status: "published", limit: 200, ...(where ? { where } : {}) } as any);
	return entries
		.map((e) => e.data as Data)
		.sort((a, b) => (a.ordre ?? 999) - (b.ordre ?? 999) || String(a.title).localeCompare(String(b.title), "fr"));
}
