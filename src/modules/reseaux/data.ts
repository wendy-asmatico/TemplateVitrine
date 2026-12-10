/**
 * Module réseaux — publications (vidéos, photos) ajoutées par la cliente avec leur lien.
 *
 *  - TikTok et YouTube : la vidéo peut se lire sur le site (après consentement) ;
 *    si aucune image n'est fournie, la miniature est récupérée automatiquement.
 *  - Instagram, Snapchat, Facebook : la publication s'ouvre sur le réseau ;
 *    la cliente fournit l'image (ces réseaux ne donnent pas la miniature à partir d'un simple lien).
 */
import { getListe } from "../../lib/contenus";

export type Reseau = "Instagram" | "TikTok" | "Snapchat" | "Facebook" | "YouTube";

export type Publication = {
	id: string;
	legende: string;
	type: "Vidéo" | "Photo";
	reseau: Reseau;
	lien: string;
	/** Image EmDash (objet) fournie par la cliente */
	image: Record<string, any> | null;
	/** Miniature distante récupérée automatiquement (TikTok, YouTube) */
	miniature: string | null;
	/** Adresse du lecteur intégré, si la vidéo peut se lire sur le site */
	lecteur: string | null;
};

const idTikTok = (url: string) => url.match(/tiktok\.com\/.*\/video\/(\d+)/)?.[1] ?? null;
const idYouTube = (url: string) =>
	url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1] ?? null;

// Miniatures TikTok gardées en mémoire 12 h (évite d'interroger TikTok à chaque visite)
const cache = new Map<string, { url: string | null; expire: number }>();
async function miniatureTikTok(lien: string): Promise<string | null> {
	const enCache = cache.get(lien);
	if (enCache && enCache.expire > Date.now()) return enCache.url;
	let url: string | null = null;
	try {
		const r = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(lien)}`, { signal: AbortSignal.timeout(3000) });
		if (r.ok) url = ((await r.json()) as { thumbnail_url?: string }).thumbnail_url ?? null;
	} catch {
		/* TikTok injoignable : pas de miniature */
	}
	cache.set(lien, { url, expire: Date.now() + 12 * 3600 * 1000 });
	return url;
}

export async function getPublications(opts: { reseau?: Reseau; limite?: number } = {}): Promise<Publication[]> {
	let liste = await getListe("publications");
	if (opts.reseau) liste = liste.filter((p) => p.reseau === opts.reseau);
	if (opts.limite) liste = liste.slice(0, opts.limite);

	return Promise.all(
		liste.map(async (p) => {
			const lien = String(p.lien ?? "");
			const tiktok = p.reseau === "TikTok" ? idTikTok(lien) : null;
			const youtube = p.reseau === "YouTube" ? idYouTube(lien) : null;
			const lecteur = p.type !== "Photo" && tiktok ? `https://www.tiktok.com/player/v1/${tiktok}` : youtube ? `https://www.youtube-nocookie.com/embed/${youtube}` : null;
			let miniature: string | null = null;
			if (!p.image && tiktok) miniature = await miniatureTikTok(lien);
			if (!p.image && youtube) miniature = `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg`;
			return {
				id: String(p.id ?? p.title),
				legende: p.title,
				type: p.type === "Photo" ? "Photo" : "Vidéo",
				reseau: p.reseau,
				lien,
				image: p.image ?? null,
				miniature,
				lecteur,
			} satisfies Publication;
		}),
	);
}
