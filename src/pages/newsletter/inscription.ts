/** POST /newsletter/inscription — formulaire du bloc <Newsletter /> (module newsletter). */
import type { APIRoute } from "astro";
import { abonner } from "../../modules/newsletter/data";

export const prerender = false;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const POST: APIRoute = async ({ request, locals, redirect, url }) => {
	const f = await request.formData();
	// Retour sur la page d'origine (chemin du site seulement)
	const brut = String(f.get("retour") ?? "/");
	const [chemin, ancre = "newsletter"] = (brut.startsWith("/") && !brut.startsWith("//") ? brut : "/").split("#");
	const retour = (etat: string) => redirect(`${chemin}?newsletter=${etat}#${ancre}`, 303);

	if (String(f.get("site_web") ?? "").trim()) return retour("verifiez"); // robot
	const email = String(f.get("email") ?? "").trim().toLowerCase().slice(0, 200);
	const prenom = String(f.get("prenom") ?? "").trim().slice(0, 60);
	if (!EMAIL.test(email) || f.get("accord") !== "oui") return retour("erreur-champs");

	try {
		return retour(await abonner(locals as any, { email, prenom, source: chemin }, url.origin));
	} catch (err) {
		console.error("[newsletter] erreur d'inscription :", err);
		return retour("erreur");
	}
};
