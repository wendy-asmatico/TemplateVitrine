/**
 * Prix, durées et nombres saisis une seule fois dans l'admin, écrits dans la langue de la page :
 *   prixTexte("À partir de", 1500)      → « À partir de 1 500 € » / « From €1,500 »
 *   dureeTexte(4, 6, "semaines")        → « 4 à 6 semaines » / « 4 to 6 weeks »
 *   dureeTexte(1.5, null, "heures")     → « 1 h 30 » / « 1 h 30 min »
 *   nombreTexte("4,9")                  → « 4,9 » / « 4.9 »
 */
import { locale, t } from "./langue";

const vide = (v: unknown) => v === null || v === undefined || v === "" || Number.isNaN(Number(v));

/** Montant en euros dans le format de la langue (« 1 500 € », « €1,500 », « 49,90 € ») */
export function montant(n: number): string {
	return new Intl.NumberFormat(locale(), {
		style: "currency",
		currency: "EUR",
		minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
		maximumFractionDigits: 2,
	}).format(n);
}

/**
 * Types de prix (listes de choix de l'admin) :
 * « Pas de prix affiché », « Gratuit », « Prix fixe », « À partir de », « Sur devis »
 */
export function prixTexte(type: unknown, valeur: unknown): string {
	const n = Number(valeur);
	switch (type) {
		case "Gratuit":
			return t("Gratuit");
		case "Sur devis":
			return t("Sur devis");
		case "Prix fixe":
			return vide(valeur) ? "" : montant(n);
		case "À partir de":
			return vide(valeur) ? "" : t("À partir de {prix}", { prix: montant(n) });
		default:
			return "";
	}
}

/** Prix pour Google (données structurées) : 0 si gratuit, null si pas de montant */
export function prixNombre(type: unknown, valeur: unknown): number | null {
	if (type === "Gratuit") return 0;
	if ((type === "Prix fixe" || type === "À partir de") && !vide(valeur)) return Number(valeur);
	return null;
}

const nombre = (n: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 2 }).format(n);

/** Unités (liste de choix de l'admin) : minutes, heures, jours, semaines, mois */
const UNITES: Record<string, [singulier: string, pluriel: string]> = {
	minutes: ["{n} min", "{n} min"],
	jours: ["{n} jour", "{n} jours"],
	semaines: ["{n} semaine", "{n} semaines"],
	mois: ["{n} mois", "{n} mois"],
};

/** « 1 h 30 » (heures avec décimales), « 2 h » */
function heures(h: number): string {
	const total = Math.round(h * 60);
	const [hh, mm] = [Math.floor(total / 60), total % 60];
	if (hh === 0) return t("{n} min", { n: mm });
	return mm ? t("{h} h {m}", { h: hh, m: String(mm).padStart(2, "0") }) : t("{n} h", { n: hh });
}

export function dureeTexte(valeur: unknown, max: unknown, unite: unknown): string {
	if (vide(valeur)) return "";
	const v = Number(valeur);
	const m = vide(max) || Number(max) <= v ? null : Number(max);
	if (unite === "heures") return m === null ? heures(v) : t("{min} à {max}", { min: heures(v), max: heures(m) });
	const [un, plusieurs] = UNITES[String(unite)] ?? UNITES.minutes;
	if (m === null) {
		if (unite === "mois" && v === 1) return t("1 mois");
		return t(v > 1 ? plusieurs : un, { n: nombre(v) });
	}
	// « 4 à 6 semaines » : l'unité n'est écrite qu'une fois
	return t(plusieurs, { n: t("{min} à {max}", { min: nombre(v), max: nombre(m) }) });
}

/** « 4,9 » saisi en français → « 4.9 » en anglais (texte laissé tel quel s'il ne s'agit pas d'un nombre) */
export function nombreTexte(texte: unknown): string {
	const s = String(texte ?? "").trim();
	if (!/^\d+(?:[.,]\d+)?$/.test(s)) return s;
	return nombre(Number(s.replace(",", ".")));
}
