/**
 * Accès « serveur » à EmDash pour écrire du contenu depuis une page publique
 * (ex. un visiteur qui s'inscrit à un événement).
 *
 * Pour aller vite, EmDash ne donne aux visiteurs anonymes qu'une version réduite de
 * `Astro.locals.emdash` (lecture seule). Les fonctions d'écriture existent sur le
 * « runtime » EmDash, partagé par tout le serveur : on le récupère ici.
 *
 * ⚠ Détail interne d'EmDash (testé avec emdash 1.7) : après une mise à jour d'EmDash,
 * vérifier que les inscriptions fonctionnent toujours.
 */
type Ecriture = {
	handleContentCreate: (collection: string, body: Record<string, unknown>) => Promise<any>;
	handleContentUpdate: (collection: string, id: string, body: Record<string, unknown>) => Promise<any>;
	email?: { send: (message: Record<string, unknown>, source: string) => Promise<void>; isAvailable?: () => boolean } | null;
};

export function emdashServeur(locals: { emdash?: any }): Ecriture {
	if (typeof locals.emdash?.handleContentCreate === "function") return locals.emdash;
	const holder = (globalThis as Record<symbol, any>)[Symbol.for("emdash:runtime-holder")];
	const runtime = holder?.instance;
	if (!runtime || typeof runtime.handleContentCreate !== "function") {
		throw new Error("EmDash n'est pas prêt : impossible d'enregistrer le contenu.");
	}
	return {
		handleContentCreate: runtime.handleContentCreate.bind(runtime),
		handleContentUpdate: runtime.handleContentUpdate.bind(runtime),
		email: runtime.email ?? null,
	};
}
