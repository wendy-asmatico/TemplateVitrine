/**
 * /agenda/<slug>.ics — fichier « Ajouter à mon calendrier » (Google Agenda, Apple Calendrier, Outlook).
 */
import type { APIRoute } from "astro";
import { decodeSlug } from "emdash";
import { getEvenement, lieuComplet, ics } from "../../modules/agenda/data";
import { getInfos } from "../../modules/infos/data";

export const GET: APIRoute = async ({ params, url }) => {
	// Adresse traduite (/en/events/<slug>.ics) : Astro ne transmet pas le paramètre lors de la réécriture
	const slug = decodeSlug(params.slug ?? url.pathname.match(/([^/]+)\.ics$/)?.[1]);
	const { evenement: tout } = slug ? await getEvenement(slug) : { evenement: null };
	if (!tout) return new Response("Not found", { status: 404 });
	// Événement récurrent : ?date=2027-03-15 pour une date précise, sinon la prochaine
	const cle = url.searchParams.get("date");
	const o = (cle && tout.occurrences.find((x) => x.cle === cle)) || null;
	const e = o ? { ...tout, debut: o.debut, fin: o.fin } : tout;
	const [{ lieu, adresse }, infos] = await Promise.all([lieuComplet(e), getInfos()]);
	const corps = ics(e, {
		url: new URL(e.url, url.origin).href,
		lieu: [lieu, adresse].filter(Boolean).join(", "),
		organisateur: infos.nomCommercial || url.host,
	});
	return new Response(corps, {
		headers: {
			"Content-Type": "text/calendar; charset=utf-8",
			"Content-Disposition": `attachment; filename="${e.slug}.ics"`,
		},
	});
};
