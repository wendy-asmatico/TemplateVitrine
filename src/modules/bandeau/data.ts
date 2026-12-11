/**
 * Module « offre à durée limitée » (admin › Offre à durée limitée) :
 *  - le bloc <CompteARebours /> posé dans une page ;
 *  - en option, un bandeau rappel en haut de toutes les pages (<BandeauUrgence />, placé par le Layout).
 * Rien n'est affiché si l'offre est désactivée ou si la date de fin est passée.
 */
import { getEntreeTraduite } from "../../lib/contenus";
import { isHex, texteSur } from "../../lib/couleurs";

export type Offre = {
	surtitre: string;
	titre: string;
	texte: string;
	fin: Date | null;
	texteLien: string;
	lien: string;
	/** Couleur : classe du thème ou couleur libre */
	theme: "principale" | "foncee" | "libre";
	couleur: string | null;
	couleurTexte: string | null;
	bandeauHaut: boolean;
	fermable: boolean;
	/** Change avec le message : un nouveau bandeau réapparaît même si l'ancien a été fermé */
	cle: string;
};

export async function getOffre(): Promise<Offre | null> {
	const { entry } = await getEntreeTraduite("bandeau", "bandeau");
	const d = (entry?.data ?? {}) as Record<string, any>;
	const titre = String(d.titre ?? "").trim();
	if (!entry || !d.afficher || !titre) return null;
	const fin = d.fin ? new Date(d.fin) : null;
	if (fin && (Number.isNaN(fin.getTime()) || fin.getTime() <= Date.now())) return null;
	const libre = String(d.fond ?? "").startsWith("Couleur libre") && isHex(d.couleur);
	return {
		surtitre: String(d.surtitre ?? "").trim(),
		titre,
		texte: String(d.texte ?? "").trim(),
		fin,
		texteLien: String(d.texte_lien ?? "").trim(),
		lien: String(d.lien ?? "").trim(),
		theme: libre ? "libre" : d.fond === "Couleur principale" ? "principale" : "foncee",
		couleur: libre ? d.couleur : null,
		couleurTexte: libre ? texteSur(d.couleur) : null,
		bandeauHaut: !!d.bandeau_haut,
		fermable: d.fermable !== false,
		cle: `${titre}|${fin?.toISOString() ?? ""}`,
	};
}
