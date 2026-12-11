/**
 * Module bandeau — annonce en haut de page avec compte à rebours (admin › Bandeau d'annonce).
 * Rien n'est affiché si le bandeau est décoché ou si la date de fin est passée.
 */
import { getEmDashEntry } from "emdash";
import { enStyle, isHex, texteSur } from "../../lib/couleurs";

export type Bandeau = {
	texte: string;
	fin: Date | null;
	texteLien: string;
	lien: string;
	classe: string;
	style: string | undefined;
	fermable: boolean;
	/** Identifiant qui change avec le message : un nouveau bandeau réapparaît même si l'ancien a été fermé */
	cle: string;
};

export async function getBandeau(): Promise<Bandeau | null> {
	const { entry } = await getEmDashEntry("bandeau" as any, "bandeau");
	const d = (entry?.data ?? {}) as Record<string, any>;
	const texte = String(d.texte ?? "").trim();
	if (!entry || !d.afficher || !texte) return null;
	const fin = d.fin ? new Date(d.fin) : null;
	if (fin && Number.isNaN(fin.getTime())) return null;
	if (fin && fin.getTime() <= Date.now()) return null;
	const libre = String(d.fond ?? "").startsWith("Couleur libre") && isHex(d.couleur);
	return {
		texte,
		fin,
		texteLien: String(d.texte_lien ?? "").trim(),
		lien: String(d.lien ?? "").trim(),
		classe: libre ? "" : d.fond === "Couleur foncée" ? "bg-accent text-accent-texte" : "bg-primaire text-primaire-texte",
		style: libre ? enStyle({ "background-color": d.couleur, color: texteSur(d.couleur) }) : undefined,
		fermable: d.fermable !== false,
		cle: `${texte}|${fin?.toISOString() ?? ""}`,
	};
}
