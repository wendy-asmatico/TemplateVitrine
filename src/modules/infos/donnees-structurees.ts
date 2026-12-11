/**
 * Données structurées « entreprise locale » (schema.org/LocalBusiness) pour Google :
 * nom, type d'activité, adresse, téléphone, horaires, réseaux… lus dans « Informations de l'entreprise ».
 * Google s'en sert pour la fiche de l'entreprise dans les résultats et sur Maps.
 */
import type { Infos } from "./data";

const JOURS: Record<string, string> = {
	lundi: "Monday",
	mardi: "Tuesday",
	mercredi: "Wednesday",
	jeudi: "Thursday",
	vendredi: "Friday",
	samedi: "Saturday",
	dimanche: "Sunday",
};
const ORDRE = Object.keys(JOURS);
const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** « Lundi – Vendredi », « Du mardi au samedi », « Lundi, mercredi et vendredi », « Week-end », « Tous les jours » → jours en anglais ; [] si illisible */
export function lireJours(texte: string): string[] {
	const t = sansAccents(texte);
	if (/tous les jours|7\s*j\s*\/\s*7|7 jours sur 7/.test(t)) return ORDRE.map((j) => JOURS[j]);
	if (/week-?end/.test(t) && !/lundi|mardi|mercredi|jeudi|vendredi/.test(t)) return ["Saturday", "Sunday"];
	const plage = t.match(/(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\s*(?:-|–|—|au|a)\s*(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)/);
	if (plage) {
		const [a, b] = [ORDRE.indexOf(plage[1]), ORDRE.indexOf(plage[2])];
		const jours = a <= b ? ORDRE.slice(a, b + 1) : [...ORDRE.slice(a), ...ORDRE.slice(0, b + 1)];
		return jours.map((j) => JOURS[j]);
	}
	return ORDRE.filter((j) => new RegExp(`\\b${j}s?\\b`).test(t)).map((j) => JOURS[j]);
}

/** « 8h–12h / 13h30–18h », « 9h00 - 19h », « 10:00 à 18:30 » → [["08:00","12:00"], …] ; [] si fermé ou illisible */
export function lireHeures(texte: string): [string, string][] {
	const h = (s: string) => {
		const m = s.match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/i);
		return m ? `${m[1].padStart(2, "0")}:${m[2] ?? "00"}` : null;
	};
	const creneaux: [string, string][] = [];
	for (const m of texte.matchAll(/(\d{1,2}\s*(?:h|:)\s*\d{0,2})\s*(?:-|–|—|à|a)\s*(\d{1,2}\s*(?:h|:)\s*\d{0,2})/gi)) {
		const [debut, fin] = [h(m[1]), h(m[2])];
		if (debut && fin) creneaux.push([debut, fin]);
	}
	return creneaux;
}

export function horairesStructures(horaires: Infos["horaires"]) {
	return horaires.flatMap(({ jours, heures }) => {
		const j = lireJours(jours ?? "");
		if (!j.length) return [];
		return lireHeures(heures ?? "").map(([opens, closes]) => ({
			"@type": "OpeningHoursSpecification",
			dayOfWeek: j.map((x) => `https://schema.org/${x}`),
			opens,
			closes,
		}));
	});
}

export function donneesEntreprise(infos: Infos, opts: { siteUrl: string; nomSite: string; logo?: string | null; image?: string | null }) {
	const nom = infos.nomCommercial || opts.nomSite;
	const horaires = horairesStructures(infos.horaires);
	return {
		"@context": "https://schema.org",
		"@type": infos.typeActivite,
		"@id": `${opts.siteUrl}/#entreprise`,
		name: nom,
		url: opts.siteUrl,
		...(opts.logo ? { logo: opts.logo } : {}),
		...(opts.image || opts.logo ? { image: opts.image || opts.logo } : {}),
		...(infos.telephone ? { telephone: infos.telephone.replace(/\s/g, "").replace(/^0/, "+33") } : {}),
		...(infos.email ? { email: infos.email } : {}),
		...(infos.adresse || infos.ville
			? {
					address: {
						"@type": "PostalAddress",
						...(infos.adresse ? { streetAddress: infos.adresse } : {}),
						...(infos.codePostal ? { postalCode: infos.codePostal } : {}),
						...(infos.ville ? { addressLocality: infos.ville } : {}),
						addressCountry: "FR",
					},
					hasMap: infos.itineraireUrl.replace("/dir/?api=1&destination=", "/search/?api=1&query="),
				}
			: {}),
		...(infos.zoneIntervention ? { areaServed: infos.zoneIntervention } : {}),
		...(horaires.length ? { openingHoursSpecification: horaires } : {}),
		...(infos.reseaux.length ? { sameAs: infos.reseaux.map((r) => r.url) } : {}),
		...(infos.legal.raisonSociale ? { legalName: infos.legal.raisonSociale } : {}),
		...(infos.legal.siret ? { identifier: { "@type": "PropertyValue", propertyID: "SIRET", value: infos.legal.siret.replace(/\s/g, "") } } : {}),
	};
}
