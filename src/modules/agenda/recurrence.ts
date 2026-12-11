import { locale, t } from "../../lib/langue";
/**
 * Récurrence des événements (« tous les mois », « chaque semaine »…).
 *
 * Les dates sont calculées à l'heure de Paris : un atelier à 14h reste à 14h
 * après le passage à l'heure d'été ou d'hiver.
 */
export const FUSEAU = "Europe/Paris";

export const RECURRENCES = {
	aucune: "Non",
	semaine: "Chaque semaine",
	deuxSemaines: "Toutes les 2 semaines",
	moisDate: "Chaque mois, à la même date (ex. le 15)",
	moisJour: "Chaque mois, le même jour de la semaine (ex. le 2e samedi)",
} as const;

/** Nombre maximum de dates calculées pour un événement (garde-fou) */
const MAX_DATES = 120;
/** Sans date de fin, on calcule les dates sur 12 mois */
const HORIZON_JOURS = 366;

export type Occurrence = {
	/** Identifiant de la date, ex. « 2027-03-15 » (utilisé pour les inscriptions) */
	cle: string;
	debut: Date;
	fin: Date | null;
};

type Local = { y: number; m: number; d: number; h: number; min: number };

const partsFmt = new Intl.DateTimeFormat("en-GB", {
	timeZone: FUSEAU,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

/** Date → heure de Paris décomposée */
export function versLocal(date: Date): Local {
	const p = Object.fromEntries(partsFmt.formatToParts(date).map((x) => [x.type, x.value]));
	return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, min: +p.minute };
}

/** Heure de Paris → Date (UTC), en tenant compte de l'heure d'été */
export function depuisLocal(l: Local): Date {
	const approx = Date.UTC(l.y, l.m - 1, l.d, l.h, l.min);
	let t = approx;
	for (let i = 0; i < 2; i++) {
		const v = versLocal(new Date(t));
		const decalage = Date.UTC(v.y, v.m - 1, v.d, v.h, v.min) - t;
		t = approx - decalage;
	}
	return new Date(t);
}

export const cleDuJour = (date: Date) => {
	const l = versLocal(date);
	return `${l.y}-${String(l.m).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`;
};

const joursDansMois = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const jourSemaine = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();

/** « 14/04/2027 », « 14/4/27 », « 2027-04-14 » → « 2027-04-14 » */
export function lireDatesExclues(texte: string): Set<string> {
	const cles = new Set<string>();
	for (const morceau of texte.split(/[\n,;]+/)) {
		const t = morceau.trim();
		let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
		if (m) cles.add(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
		m = t.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/);
		if (m) cles.add(`${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
	}
	return cles;
}

/** Toutes les dates d'un événement (une seule s'il ne se répète pas). */
export function calculerOccurrences(opts: {
	debut: Date;
	fin: Date | null;
	recurrence: string;
	jusquau: Date | null;
	exclues: Set<string>;
}): Occurrence[] {
	const { debut, fin, recurrence, exclues } = opts;
	const duree = fin ? fin.getTime() - debut.getTime() : null;
	const type = (Object.keys(RECURRENCES) as (keyof typeof RECURRENCES)[]).find((k) => RECURRENCES[k] === recurrence) ?? "aucune";
	const creer = (d: Date): Occurrence => ({ cle: cleDuJour(d), debut: d, fin: duree !== null ? new Date(d.getTime() + duree) : null });
	if (type === "aucune") return [creer(debut)];

	const limite = opts.jusquau ? cleDuJour(opts.jusquau) : cleDuJour(new Date(Date.now() + HORIZON_JOURS * 86400000));
	const base = versLocal(debut);
	const rang = Math.ceil(base.d / 7); // 1er, 2e… samedi du mois (5 = le dernier)
	const jour = jourSemaine(base.y, base.m, base.d);

	const dates: Occurrence[] = [];
	for (let i = 0; dates.length < MAX_DATES && i < MAX_DATES * 3; i++) {
		let l: Local | null = null;
		if (type === "semaine" || type === "deuxSemaines") {
			const pas = type === "semaine" ? 7 : 14;
			const j = new Date(Date.UTC(base.y, base.m - 1, base.d + i * pas));
			l = { ...base, y: j.getUTCFullYear(), m: j.getUTCMonth() + 1, d: j.getUTCDate() };
		} else {
			const total = base.m - 1 + i;
			const y = base.y + Math.floor(total / 12);
			const m = (total % 12) + 1;
			if (type === "moisDate") {
				if (base.d <= joursDansMois(y, m)) l = { ...base, y, m };
			} else {
				const premier = ((jour - jourSemaine(y, m, 1) + 7) % 7) + 1;
				let d = premier + (rang - 1) * 7;
				if (rang >= 5 || d > joursDansMois(y, m)) d = premier + Math.floor((joursDansMois(y, m) - premier) / 7) * 7;
				l = { ...base, y, m, d };
			}
		}
		if (!l) continue;
		const occ = creer(depuisLocal(l));
		if (occ.cle > limite) break;
		if (!exclues.has(occ.cle)) dates.push(occ);
	}
	return dates;
}

/** « Tous les mois, le 2e samedi », « Chaque semaine, le mardi »… ; null si pas de récurrence */
export function recurrenceTexte(recurrence: string, debut: Date): string | null {
	const l = versLocal(debut);
	const nomJour = new Intl.DateTimeFormat(locale(), { timeZone: FUSEAU, weekday: "long" }).format(debut);
	switch (recurrence) {
		case RECURRENCES.semaine:
			return t("Chaque semaine, le {jour}", { jour: nomJour });
		case RECURRENCES.deuxSemaines:
			return t("Un {jour} sur deux", { jour: nomJour });
		case RECURRENCES.moisDate:
			return t("Tous les mois, le {date}", { date: l.d === 1 ? t("1er") : l.d });
		case RECURRENCES.moisJour: {
			const rang = Math.ceil(l.d / 7);
			const ordinal = rang >= 5 ? t("dernier") : t(["1er", "2e", "3e", "4e"][rang - 1]);
			return t("Tous les mois, le {rang} {jour}", { rang: ordinal, jour: nomJour });
		}
		default:
			return null;
	}
}
