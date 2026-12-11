/**
 * Outils couleurs partagés (module apparence, sections personnalisables).
 * Calculs de contraste selon les règles d'accessibilité WCAG.
 */
type RGB = [number, number, number];
export const SOMBRE = "#1c1917";
export const CLAIR = "#ffffff";

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (rgb: RGB) => "#" + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("");

/** Mélange a → b (t = 0 : a, t = 1 : b) */
export const mix = (a: string, b: string, t: number) => {
	const [x, y] = [toRgb(a), toRgb(b)];
	return toHex(x.map((c, i) => c + (y[i] - c) * t) as RGB);
};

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
export const texteSur = (fond: string) => (contraste(SOMBRE, fond) >= contraste(CLAIR, fond) ? SOMBRE : CLAIR);

/** Rapproche `couleur` de `vers` jusqu'à atteindre le contraste voulu avec `fond` */
export const assurerContraste = (couleur: string, fond: string, vers: string, minimum: number) => {
	let c = couleur;
	for (let t = 0.05; contraste(c, fond) < minimum && t <= 1.0001; t += 0.05) c = mix(couleur, vers, t);
	return c;
};

/** Variables de texte et de nuances pour un fond donné (texte lisible garanti) */
export function variablesPourFond(fond: string): Record<string, string> {
	const texte = texteSur(fond);
	return {
		"--color-texte": texte,
		"--color-attenue": mix(texte, fond, 0.3),
		"--color-bordure": mix(fond, texte, 0.12),
	};
}

/** Variables d'une carte / d'un encadré posé sur la couleur `carte` */
export function variablesPourCarte(carte: string): Record<string, string> {
	const texte = texteSur(carte);
	return {
		"--color-carte": carte,
		"--color-carte-texte": texte,
		"--color-carte-attenue": mix(texte, carte, 0.3),
	};
}

export const enStyle = (vars: Record<string, string>) =>
	Object.entries(vars)
		.map(([k, v]) => `${k}: ${v}`)
		.join("; ");
