/**
 * POST /agenda/<slug>/inscription — formulaire « Je m'inscris » de la page d'un événement.
 * Fonctionne sans JavaScript : on revient sur la page de l'événement avec un message.
 */
import type { APIRoute } from "astro";
import { decodeSlug } from "emdash";
import { getEvenement } from "../../../modules/agenda/data";
import { inscrire, MAX_PERSONNES } from "../../../modules/agenda/inscriptions";

export const prerender = false;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const POST: APIRoute = async ({ params, request, locals, redirect, url }) => {
	const slug = decodeSlug(params.slug);
	const { evenement: e } = slug ? await getEvenement(slug) : { evenement: null };
	if (!e) return new Response("Événement introuvable", { status: 404 });
	const retour = (etat: string) => redirect(`${e.url}?inscription=${etat}#inscription`, 303);

	const f = await request.formData();
	// Champ piège invisible : rempli = robot
	if (String(f.get("site_web") ?? "").trim()) return retour("ok");

	const nom = String(f.get("nom") ?? "").trim().slice(0, 120);
	const email = String(f.get("email") ?? "").trim().toLowerCase().slice(0, 200);
	const telephone = String(f.get("telephone") ?? "").trim().slice(0, 40);
	const personnes = Math.round(Number(f.get("personnes") ?? 1));
	const cle = String(f.get("date") ?? e.prochaines[0]?.cle ?? "");
	const max = Math.min(MAX_PERSONNES, e.places ?? MAX_PERSONNES);
	if (nom.length < 2 || !EMAIL.test(email) || !(personnes >= 1 && personnes <= max)) return retour("erreur-champs");

	let etat: string;
	try {
		etat = await inscrire(locals as any, e, { cle, nom, email, telephone, personnes }, url.origin);
	} catch (err) {
		console.error("[agenda] erreur d'inscription :", err);
		etat = "erreur";
	}
	return retour(etat);
};
