/**
 * Module apparence — couleurs choisies par le client dans l'admin (rubrique « Apparence du site »).
 *
 * Le client choisit 4 couleurs (principale, secondaire, foncée, fond). Tout le reste est calculé
 * pour que le site reste lisible quoi qu'il choisisse :
 *  - la couleur du texte (foncée ou claire) selon le fond ;
 *  - les nuances (surface alternée, bordures, texte atténué) à partir du fond ;
 *  - la couleur du texte sur les boutons et sur la couleur foncée ;
 *  - la couleur principale est légèrement assombrie (ou éclaircie) si elle est trop peu
 *    contrastée avec le fond pour des liens lisibles (contraste minimum 3:1).
 *
 * Résultat : des variables CSS (--color-…) appliquées sur <html>, qui remplacent celles
 * de src/styles/global.css. Les composants n'ont rien à changer, tant qu'ils utilisent
 * les couleurs du thème (bg-primaire, text-accent…) et pas des couleurs fixes.
 */
import { getEmDashEntry } from "emdash";

type RGB = [number, number, number];
const SOMBRE = "#1c1917";
const CLAIR = "#ffffff";

const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (rgb: RGB) => "#" + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("");

/** Mélange a → b (t = 0 : a, t = 1 : b) */
const mix = (a: string, b: string, t: number) => {
	const [x, y] = [toRgb(a), toRgb(b)];
	return toHex(x.map((c, i) => c + (y[i] - c) * t) as RGB);
};

/** Luminance relative (WCAG) */
const luminance = (hex: string) => {
	const [r, g, b] = toRgb(hex).map((c) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Rapport de contraste WCAG entre deux couleurs (1 à 21) */
export const contraste = (a: string, b: string) => {
	const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (l1 + 0.05) / (l2 + 0.05);
};

/** La couleur de texte (sombre ou claire) la plus lisible sur un fond */
const texteSur = (fond: string) => (contraste(SOMBRE, fond) >= contraste(CLAIR, fond) ? SOMBRE : CLAIR);

/** Rapproche `couleur` de `vers` jusqu'à atteindre le contraste voulu avec `fond` */
const assurerContraste = (couleur: string, fond: string, vers: string, minimum: number) => {
	let c = couleur;
	for (let t = 0.05; contraste(c, fond) < minimum && t <= 1; t += 0.05) c = mix(couleur, vers, t);
	return c;
};

/** Variables CSS calculées à partir des choix du client, ou null (design d'origine) */
export async function getThemeVariables(): Promise<Record<string, string> | null> {
	const { entry } = await getEmDashEntry("apparence" as any, "couleurs");
	const d = (entry?.data ?? {}) as Record<string, unknown>;
	if (!d.personnaliser) return null;
	if (![d.couleur_principale, d.couleur_accent, d.couleur_fond].every(isHex)) return null;

	const fond = d.couleur_fond as string;
	const texte = texteSur(fond);
	const principale = assurerContraste(d.couleur_principale as string, fond, texte, 3);
	const accent = d.couleur_accent as string;

	return {
		"--color-fond": fond,
		"--color-texte": texte,
		"--color-attenue": mix(texte, fond, 0.3),
		"--color-surface": mix(fond, texte, 0.04),
		"--color-bordure": mix(fond, texte, 0.12),
		"--color-primaire": principale,
		"--color-primaire-fonce": mix(principale, texteSur(principale) === CLAIR ? "#000000" : "#ffffff", 0.18),
		"--color-primaire-texte": texteSur(principale),
		"--color-secondaire": isHex(d.couleur_secondaire) ? (d.couleur_secondaire as string) : mix(principale, fond, 0.6),
		"--color-accent": accent,
		"--color-accent-texte": texteSur(accent) === CLAIR ? mix(CLAIR, fond, 0.15) : SOMBRE,
	};
}
