/** /newsletter/abonnes.csv — abonnés pour Excel ou pour import dans un outil. Réservé à l'admin connecté. */
import type { APIRoute } from "astro";
import { getAbonnes } from "../../modules/newsletter/data";

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
	const user = (locals as any).user;
	if (!user || (user.role ?? 0) < 40) return new Response("Connectez-vous à l'administration pour exporter les abonnés.", { status: 403 });
	const cellule = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
	const lignes = [
		["E-mail", "Prénom", "Statut", "Inscrit le", "Page", "Envoi vers l'outil"],
		...(await getAbonnes()).map((a) => [a.email, a.prenom, a.statut, a.creeLe ? a.creeLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) : "", a.source, a.synchro]),
	];
	return new Response("﻿" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n"), {
		headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="abonnes-newsletter.csv"', "Cache-Control": "private, no-store" },
	});
};
