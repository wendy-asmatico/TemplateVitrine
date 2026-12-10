import { getMenu, getSiteSettings } from "emdash";

const DEFAULT_TITLE = "Mon site";

/** Identité du site + menus, pour le layout */
export async function getSite() {
	const [settings, primary, footer] = await Promise.all([getSiteSettings(), getMenu("primary"), getMenu("footer")]);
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
