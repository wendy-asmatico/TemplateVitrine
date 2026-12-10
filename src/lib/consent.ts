/**
 * Consentement aux contenus externes (côté navigateur).
 * Partagé par le bandeau cookies et les contenus qui en dépendent (carte…).
 *
 * Catégories : "externes" (Google Maps, vidéos…), "mesure" (statistiques).
 * Stockage : localStorage, 6 mois (recommandation CNIL).
 */
export type ConsentCategory = "externes" | "mesure";
export type ConsentState = Record<ConsentCategory, boolean> & { date: string };

const KEY = "forge-consent";
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 182;
export const CONSENT_EVENT = "forge:consent";

export function readConsent(): ConsentState | null {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return null;
		const state = JSON.parse(raw) as ConsentState;
		if (Date.now() - new Date(state.date).getTime() > MAX_AGE_MS) return null;
		return state;
	} catch {
		return null;
	}
}

export function writeConsent(choice: Partial<Record<ConsentCategory, boolean>>): ConsentState {
	const prev = readConsent();
	const state: ConsentState = {
		externes: choice.externes ?? prev?.externes ?? false,
		mesure: choice.mesure ?? prev?.mesure ?? false,
		date: new Date().toISOString(),
	};
	try {
		localStorage.setItem(KEY, JSON.stringify(state));
	} catch {
		/* navigation privée : le choix vaut pour la page courante */
	}
	window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: state }));
	return state;
}

export function hasConsent(category: ConsentCategory): boolean {
	return readConsent()?.[category] === true;
}

/** Ouvre le panneau de gestion des cookies (si le module cookies est présent) */
export function openConsentPanel() {
	window.dispatchEvent(new CustomEvent("forge:consent-open"));
}
