/**
 * Lecture des contenus saisis par le client dans l'admin EmDash, dans la langue de la page.
 * Les composants passent par les fonctions `data.ts` de chaque module, qui s'appuient sur ces helpers.
 *
 * Site multilingue : chaque fiche est lue dans la langue de la page ; une fiche pas encore
 * traduite est affichée en français (langue par défaut).
 */
import { getEmDashCollection, getEmDashEntry, getTranslations } from "emdash";
import { definirAlternatives, langue, LANGUE_DEFAUT, LANGUES, lien, MULTILINGUE } from "./langue";

type Data = Record<string, any>;

/**
 * EmDash nomme les fiches traduites « en/mon-slug » : on garde le slug seul dans `id`
 * (comme pour le français), l'identifiant d'origine reste dans `idEmDash`.
 */
function slugSeul<T>(entry: T): T {
	const e = entry as any;
	if (e && typeof e.id === "string" && e.id.includes("/")) {
		const [prefixe, ...reste] = e.id.split("/");
		if (LANGUES.includes(prefixe)) {
			e.idEmDash ??= e.id;
			e.id = reste.join("/");
		}
	}
	return entry;
}

/**
 * Comme getEmDashEntry, dans la langue de la page (repli sur la langue par défaut).
 * `entry.slugDefaut` = slug de la fiche en langue par défaut : identifiant commun à toutes
 * ses traductions (ex. pour compter les inscrits d'un événement, quelle que soit la langue).
 */
export async function getEntreeTraduite(collection: string, slug: string, options: Record<string, unknown> = {}) {
	const code = langue();
	let res: any = await getEmDashEntry(collection as any, slug, (MULTILINGUE ? { locale: code, ...options } : options) as any);
	// Slug d'une autre langue (ex. « portes-ouvertes » sur une page anglaise) : on prend la traduction si elle existe
	const locale = res.entry?.data?.locale ?? res.entry?.locale;
	if (MULTILINGUE && res.entry && locale && locale !== code) {
		const { translations } = await getTranslations(collection, String(res.entry.data?.id ?? res.entry.id));
		const tr = translations.find((x) => x.locale === code && x.status === "published" && x.slug);
		if (tr) {
			const autre: any = await getEmDashEntry(collection as any, tr.slug!, { locale: code, ...options } as any);
			if (autre.entry) res = autre;
		}
	}
	// Traduction dont la fiche française n'est plus publiée : page masquée, comme en français
	if (MULTILINGUE && res.entry && (res.entry.data?.locale ?? res.entry.locale) !== LANGUE_DEFAUT && estTraduction(res.entry)) {
		const { translations } = await getTranslations(collection, String(res.entry.data?.id ?? res.entry.id));
		const source = translations.find((x) => x.locale === LANGUE_DEFAUT);
		if (source && source.status !== "published") res = { ...res, entry: null };
	}
	if (res.entry) {
		slugSeul(res.entry);
		res.entry.slugDefaut = await slugDefaut(collection, res.entry);
	}
	return res as Awaited<ReturnType<typeof getEmDashEntry>> & { entry: (Awaited<ReturnType<typeof getEmDashEntry>>["entry"] & { slugDefaut: string }) | null };
}

/** Fiche traduite depuis une autre fiche (et non créée directement dans sa langue) */
const estTraduction = (e: any) => !!e.data?.translationGroup && String(e.data.translationGroup) !== String(e.data.id ?? "");

async function slugDefaut(collection: string, entry: any): Promise<string> {
	const locale = entry.data?.locale ?? entry.locale;
	if (!MULTILINGUE || !locale || locale === LANGUE_DEFAUT) return entry.id;
	const { translations } = await getTranslations(collection, String(entry.data?.id ?? entry.id));
	return translations.find((tr) => tr.locale === LANGUE_DEFAUT)?.slug ?? entry.id;
}

/**
 * Comme getEmDashCollection, dans la langue de la page : chaque fiche est remplacée par
 * sa traduction quand elle existe ; les fiches non traduites restent en langue par défaut.
 */
export async function getCollectionTraduite(collection: string, filtre: Record<string, unknown> = {}) {
	if (!MULTILINGUE) return getEmDashCollection(collection as any, filtre as any);
	const base = await getEmDashCollection(collection as any, { ...filtre, locale: LANGUE_DEFAUT } as any);
	const code = langue();
	for (const e of base.entries as any[]) e.slugDefaut = e.id;
	if (code === LANGUE_DEFAUT) return base;
	const traduites = await getEmDashCollection(collection as any, { ...filtre, locale: code } as any);
	(traduites.entries as any[]).forEach(slugSeul);
	const groupe = (e: any) => String(e.data?.translationGroup || e.data?.id || e.id);
	const parGroupe = new Map((traduites.entries as any[]).map((e) => [groupe(e), e]));
	const utilisees = new Set<string>();
	const entries = (base.entries as any[]).map((e) => {
		e.slugDefaut = e.id;
		const tr = parGroupe.get(groupe(e));
		if (!tr) return e;
		utilisees.add(groupe(e));
		tr.slugDefaut = e.id;
		return tr;
	});
	// Fiches créées directement dans cette langue (sans version française). Une traduction dont la
	// fiche française a été supprimée ou dépubliée n'est plus affichée, comme en français.
	for (const e of traduites.entries as any[]) {
		if (utilisees.has(groupe(e)) || estTraduction(e)) continue;
		entries.push(Object.assign(e, { slugDefaut: e.id }));
	}
	return { ...base, entries };
}

/** Contenus « techniques » (inscriptions, abonnés…) : toujours dans la langue par défaut, jamais traduits */
export function getCollectionSysteme(collection: string, filtre: Record<string, unknown> = {}) {
	return getEmDashCollection(collection as any, (MULTILINGUE ? { ...filtre, locale: LANGUE_DEFAUT } : filtre) as any);
}
export function getEntreeSysteme(collection: string, slug: string) {
	return getEmDashEntry(collection as any, slug, (MULTILINGUE ? { locale: LANGUE_DEFAUT } : {}) as any);
}

/** Une fiche par son identifiant (slug), ou null si absente / non publiée */
export async function getFiche(collection: string, slug: string): Promise<Data | null> {
	const { entry } = await getEntreeTraduite(collection, slug);
	return entry ? (entry.data as Data) : null;
}

/** Toutes les fiches publiées d'une rubrique, triées par le champ « ordre » puis par titre */
export async function getListe(collection: string, where?: Record<string, unknown>): Promise<Data[]> {
	const { entries } = await getCollectionTraduite(collection, { status: "published", limit: 200, ...(where ? { where } : {}) });
	return (entries as any[])
		.map((e) => e.data as Data)
		.sort((a, b) => (a.ordre ?? 999) - (b.ordre ?? 999) || String(a.title).localeCompare(String(b.title), "fr"));
}

/**
 * Page d'une fiche (article, événement…) : indique au sélecteur de langue et à Google
 * l'adresse de cette fiche dans chaque langue (« /agenda/portes-ouvertes » ↔ « /en/events/open-house »).
 * Langue sans traduction : même fiche (affichée en langue par défaut).
 */
export async function signalerTraductions(collection: string, entree: { id: string; data: Record<string, any> }, prefixeFr: string) {
	if (!MULTILINGUE) return;
	const { translations } = await getTranslations(collection, String(entree.data.id ?? entree.id));
	const parDefaut = translations.find((tr) => tr.locale === LANGUE_DEFAUT)?.slug ?? entree.id;
	definirAlternatives(
		Object.fromEntries(
			LANGUES.map((code) => {
				const slug = translations.find((tr) => tr.locale === code && tr.status !== "draft")?.slug ?? parDefaut;
				return [code, lien(`${prefixeFr}/${slug}`, code)];
			}),
		),
	);
}
