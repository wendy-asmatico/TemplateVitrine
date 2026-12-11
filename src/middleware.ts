/**
 * Langue de la requête : /en/about → la page « /a-propos » affichée en anglais.
 * Sans le module multilingue, tout passe tel quel en français.
 * Les envois de formulaires (POST) gardent leur adresse française et précisent ?langue=en.
 */
import { defineMiddleware } from "astro:middleware";
import { analyser, avecContexte, LANGUE_DEFAUT, LANGUES } from "./lib/langue";

export const onRequest = defineMiddleware((ctx, next) => {
	const chemin = ctx.url.pathname;
	if (chemin.startsWith("/_")) return next();
	const trouve = analyser(chemin);
	if (trouve) {
		return avecContexte({ langue: trouve.langue, chemin }, () => next(trouve.cheminFr + ctx.url.search));
	}
	const demandee = ctx.url.searchParams.get("langue");
	const code = demandee && LANGUES.includes(demandee) ? demandee : LANGUE_DEFAUT;
	return avecContexte({ langue: code, chemin }, () => next());
});
