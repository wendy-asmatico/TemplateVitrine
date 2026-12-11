import { getMenu, getSiteSettings } from "emdash";
import { langue, LANGUE_DEFAUT, MULTILINGUE } from "./langue";

/** Menu dans la langue de la page ; à défaut, celui de la langue par défaut */
async function menu(nom: string) {
	if (!MULTILINGUE) return getMenu(nom);
	const m = await getMenu(nom, { locale: langue() });
	return m?.items?.length || langue() === LANGUE_DEFAUT ? m : getMenu(nom, { locale: LANGUE_DEFAUT });
}

const DEFAULT_TITLE = "Mon site";

/** Identité du site + menus, pour le layout */
export async function getSite() {
	const [settings, primary, footer] = await Promise.all([getSiteSettings(), menu("primary"), menu("footer")]);
	return {
		title: settings?.title?.trim() || DEFAULT_TITLE,
		tagline: settings?.tagline?.trim() ?? "",
		logo: settings?.logo?.url ? settings.logo : null,
		favicon: settings?.favicon?.url ?? null,
		separator: settings?.seo?.titleSeparator?.trim() || "—",
		menu: primary?.items ?? [],
		footerMenu: footer?.items ?? [],
	};
}

export type Site = Awaited<ReturnType<typeof getSite>>;
