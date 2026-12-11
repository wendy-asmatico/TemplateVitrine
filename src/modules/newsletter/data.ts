/**
 * Module newsletter.
 *
 *  1. Le visiteur remplit le bloc <Newsletter /> → fiche « En attente de confirmation » dans
 *     admin › Abonnés newsletter + e-mail « Confirmez votre inscription ».
 *  2. Il clique sur le lien → « Inscrit », et l'adresse est envoyée à l'outil du client
 *     (Brevo, Resend… voir outils.ts) s'il y en a un.
 *  3. Lien de désinscription dans l'e-mail de bienvenue → « Désinscrit » (et dans l'outil).
 *     Dans les newsletters elles-mêmes, c'est l'outil (Brevo, Resend) qui gère la désinscription.
 *
 * Le slug d'un abonné est un code secret : il sert dans les liens de confirmation et de désinscription.
 */
import { getEmDashCollection, getEmDashEntry } from "emdash";
import { emdashServeur } from "../../lib/emdash-serveur";
import { getInfos } from "../infos/data";
import { outilNewsletter } from "./outils";

export const STATUTS = { attente: "En attente de confirmation", inscrit: "Inscrit", desinscrit: "Désinscrit" } as const;

type Data = Record<string, any>;
type Locals = { emdash?: any };

export type BlocNewsletter = {
	titre: string;
	description: string;
	icone: string;
	image: Data | null;
	demanderPrenom: boolean;
	texteBouton: string;
	texteAccord: string;
};

export async function getBlocNewsletter(): Promise<BlocNewsletter> {
	const { entry } = await getEmDashEntry("newsletter" as any, "bloc");
	const d = (entry?.data ?? {}) as Data;
	return {
		titre: d.title || "Newsletter",
		description: d.description || "",
		icone: d.icone || "Aucune",
		image: d.image ?? null,
		demanderPrenom: d.demander_prenom !== false,
		texteBouton: d.texte_bouton || "Je m'inscris",
		texteAccord: d.texte_accord || "J'accepte de recevoir la newsletter. Je peux me désinscrire à tout moment.",
	};
}

export type Abonne = { id: string; code: string; email: string; prenom: string; statut: string; source: string; synchro: string; creeLe: Date | null };

const versAbonne = (e: any): Abonne => ({
	id: String(e.data?.id ?? e.id),
	code: e.id,
	email: String(e.data?.title ?? ""),
	prenom: String(e.data?.prenom ?? ""),
	statut: String(e.data?.statut ?? STATUTS.attente),
	source: String(e.data?.source ?? ""),
	synchro: String(e.data?.synchro ?? ""),
	creeLe: e.data?.createdAt ? new Date(e.data.createdAt) : null,
});

export async function getAbonnes(): Promise<Abonne[]> {
	const { entries } = await getEmDashCollection("abonnes" as any, { status: "published", limit: 10000, orderBy: { created_at: "asc" } } as any);
	return (entries as any[]).map(versAbonne);
}

async function trouverParEmail(email: string) {
	const { entries } = await getEmDashCollection("abonnes" as any, { status: "published", limit: 5, where: { title: email } } as any);
	return (entries as any[]).map(versAbonne)[0] ?? null;
}

export async function trouverParCode(code: string) {
	if (!code || !/^[\w-]{10,}$/.test(code)) return null;
	const { entry } = await getEmDashEntry("abonnes" as any, code);
	return entry ? versAbonne(entry) : null;
}

async function envoyer(locals: Locals, message: { to: string; subject: string; text: string; replyTo?: string }) {
	const email = emdashServeur(locals).email;
	if (!email || (typeof email.isAvailable === "function" && !email.isAvailable())) {
		console.warn("[newsletter] aucun envoi d'e-mails configuré (admin › Paramètres › E-mail) : e-mail non envoyé à", message.to);
		return false;
	}
	try {
		await email.send(message, "newsletter");
		return true;
	} catch (err) {
		console.error("[newsletter] e-mail non envoyé :", err);
		return false;
	}
}

const lien = (origine: string, chemin: string, code: string) => new URL(`${chemin}?code=${encodeURIComponent(code)}`, origine).href;

/** Étape 1 : inscription depuis le formulaire */
export async function abonner(locals: Locals, demande: { email: string; prenom: string; source: string }, origine: string): Promise<"verifiez" | "deja" | "erreur"> {
	const serveur = emdashServeur(locals);
	const infos = await getInfos();
	const nomSite = infos.nomCommercial || new URL(origine).host;
	const existant = await trouverParEmail(demande.email);
	if (existant?.statut === STATUTS.inscrit) return "deja";

	let code = existant?.code;
	if (existant) {
		// Déjà en attente ou désinscrit : on renvoie un e-mail de confirmation
		await serveur.handleContentUpdate("abonnes", existant.id, {
			data: { statut: STATUTS.attente, ...(demande.prenom ? { prenom: demande.prenom } : {}), source: demande.source },
		});
	} else {
		code = crypto.randomUUID();
		const res = await serveur.handleContentCreate("abonnes", {
			slug: code,
			status: "published",
			data: { title: demande.email, prenom: demande.prenom, statut: STATUTS.attente, source: demande.source, synchro: "" },
		});
		if (!res?.success) {
			console.error("[newsletter] abonné non enregistré :", res?.error);
			return "erreur";
		}
	}

	await envoyer(locals, {
		to: demande.email,
		replyTo: infos.email || undefined,
		subject: `Confirmez votre inscription à la newsletter — ${nomSite}`,
		text: [
			`Bonjour${demande.prenom ? ` ${demande.prenom}` : ""},`,
			"",
			`Merci de votre intérêt pour la newsletter de ${nomSite} !`,
			`Pour confirmer votre inscription, cliquez sur ce lien :`,
			lien(origine, "/newsletter/confirmation", code!),
			"",
			`Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail : vous ne recevrez rien.`,
			"",
			nomSite,
		].join("\n"),
	});
	return "verifiez";
}

async function synchroniser(locals: Locals, a: Abonne, action: "inscrire" | "desinscrire") {
	const outil = outilNewsletter();
	if (!outil) return "";
	try {
		await outil[action]({ email: a.email, prenom: a.prenom });
		return `${outil.nom} : ${action === "inscrire" ? "ajouté" : "désinscrit"} le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}`;
	} catch (err) {
		console.error(`[newsletter] ${outil.nom} :`, err);
		return `${outil.nom} : ERREUR le ${new Date().toLocaleString("fr-FR", { timeZone: "Europe/Paris" })} — à ajouter à la main (${String((err as Error).message).slice(0, 120)})`;
	}
}

/** Étape 2 : clic sur le lien de confirmation */
export async function confirmer(locals: Locals, a: Abonne, origine: string) {
	if (a.statut === STATUTS.inscrit) return;
	const synchro = await synchroniser(locals, a, "inscrire");
	await emdashServeur(locals).handleContentUpdate("abonnes", a.id, { data: { statut: STATUTS.inscrit, synchro } });
	const infos = await getInfos();
	const nomSite = infos.nomCommercial || new URL(origine).host;
	await envoyer(locals, {
		to: a.email,
		replyTo: infos.email || undefined,
		subject: `Bienvenue dans la newsletter — ${nomSite}`,
		text: [
			`Bonjour${a.prenom ? ` ${a.prenom}` : ""},`,
			"",
			`Votre inscription est confirmée : vous recevrez nos prochaines nouvelles.`,
			"",
			`Pour vous désinscrire à tout moment : ${lien(origine, "/newsletter/desinscription", a.code)}`,
			"",
			nomSite,
		].join("\n"),
	});
}

/** Désinscription */
export async function desinscrire(locals: Locals, a: Abonne) {
	if (a.statut === STATUTS.desinscrit) return;
	const synchro = a.statut === STATUTS.inscrit ? await synchroniser(locals, a, "desinscrire") : a.synchro;
	await emdashServeur(locals).handleContentUpdate("abonnes", a.id, { data: { statut: STATUTS.desinscrit, synchro } });
}
