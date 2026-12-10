/**
 * Module blog — lecture des articles, catégories et étiquettes.
 * Les noms de taxonomies « category » et « tag » doivent correspondre au seed.json.
 */
import { getEmDashCollection, getEmDashEntry, getEntryTerms, getTaxonomyTerms, getTerm } from "emdash";

export const BLOG_URL = "/blog";
export const ARTICLES_PAR_PAGE = 9;

type Data = Record<string, any>;
export type Terme = { slug: string; label: string; count?: number };

export type ArticleResume = {
	slug: string;
	url: string;
	titre: string;
	extrait: string;
	image: Data | null;
	date: Date | null;
	categories: Terme[];
};

const termes = (list: any[] | undefined): Terme[] => (list ?? []).map((t) => ({ slug: t.slug, label: t.label }));

function resume(entry: { id: string; data: Data }): ArticleResume {
	const d = entry.data;
	return {
		slug: entry.id,
		url: `${BLOG_URL}/${entry.id}`,
		titre: d.title,
		extrait: d.extrait ?? "",
		image: d.image ?? null,
		date: d.publishedAt ?? d.createdAt ?? null,
		categories: termes(d.terms?.category),
	};
}

/** Liste paginée des articles publiés, du plus récent au plus ancien, filtrable par catégorie ou étiquette */
export async function getArticles(opts: { limite?: number; suite?: string | null; categorie?: string; etiquette?: string } = {}) {
	const where: Record<string, string> = {};
	if (opts.categorie) where.category = opts.categorie;
	if (opts.etiquette) where.tag = opts.etiquette;
	const { entries, nextCursor, cacheHint } = await getEmDashCollection("articles" as any, {
		status: "published",
		limit: opts.limite ?? ARTICLES_PAR_PAGE,
		orderBy: { published_at: "desc" },
		...(opts.suite ? { cursor: opts.suite } : {}),
		...(Object.keys(where).length ? { where } : {}),
	} as any);
	return { articles: entries.map((e: any) => resume(e)), suite: (nextCursor as string | undefined) ?? null, cacheHint };
}

/** Un article complet, ou null */
export async function getArticle(slug: string) {
	const { entry, error, cacheHint } = await getEmDashEntry("articles" as any, slug);
	if (error) throw error;
	if (!entry) return { article: null, entry: null, cacheHint };
	const d = entry.data as Data;
	const [categories, etiquettes] = await Promise.all([
		d.terms?.category ? Promise.resolve(d.terms.category) : getEntryTerms("articles", d.id, "category"),
		d.terms?.tag ? Promise.resolve(d.terms.tag) : getEntryTerms("articles", d.id, "tag"),
	]);
	return {
		entry,
		cacheHint,
		article: {
			...resume(entry as any),
			contenu: d.contenu ?? [],
			categories: termes(categories),
			etiquettes: termes(etiquettes),
			modifie: (d.updatedAt as Date | null) ?? null,
		},
	};
}

/** Catégories ayant au moins un article publié */
export async function getCategories(): Promise<Terme[]> {
	const list = await getTaxonomyTerms("category", { includeCounts: true } as any);
	return list.filter((t) => (t.count ?? 1) > 0).map((t) => ({ slug: t.slug, label: t.label, count: t.count }));
}

export const getCategorie = (slug: string) => getTerm("category", slug);
export const getEtiquette = (slug: string) => getTerm("tag", slug);

/** Date au format français : « 10 décembre 2026 » */
export const formatDate = (date: Date | string | null | undefined) =>
	date ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(date)) : "";
