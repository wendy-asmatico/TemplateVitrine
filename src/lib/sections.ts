/**
 * Sections personnalisables par le client (rubrique « Sections des pages »).
 *
 * Dans une page, donner un identifiant à la section :   <Services section="accueil-services" titre="…" />
 * Le client peut alors, dans l'admin, pour cette section : la masquer, changer surtitre / titre /
 * introduction, et choisir une couleur de fond libre (le texte s'adapte pour rester lisible).
 * Sans fiche dans l'admin (ou sans identifiant), la section garde ce qui est prévu dans le code.
 *
 * Les fiches sont créées automatiquement par `pnpm forge init` à partir des pages
 * (tous les composants qui ont un attribut section="…").
 */
import { getEntreeTraduite } from "./contenus";
import { enStyle, isHex, variablesPourFond } from "./couleurs";

export type ReglageSection = {
	afficher: boolean;
	surtitre?: string;
	titre?: string;
	intro?: string;
	/** Style à appliquer sur la section (fond libre + couleurs de texte adaptées) */
	style?: string;
};

const texte = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export async function getSection(id?: string | null): Promise<ReglageSection> {
	if (!id) return { afficher: true };
	const { entry } = await getEntreeTraduite("reglages_sections", id);
	if (!entry) return { afficher: true };
	const d = entry.data as Record<string, unknown>;
	const fondLibre = typeof d.fond === "string" && d.fond.startsWith("Couleur libre") && isHex(d.couleur_fond);
	return {
		afficher: d.afficher !== false,
		surtitre: texte(d.surtitre),
		titre: texte(d.titre),
		intro: texte(d.intro),
		style: fondLibre
			? enStyle({ "background-color": d.couleur_fond as string, color: variablesPourFond(d.couleur_fond as string)["--color-texte"], ...variablesPourFond(d.couleur_fond as string) })
			: undefined,
	};
}
