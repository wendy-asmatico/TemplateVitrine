/**
 * URL publique d'une image EmDash (pour un <link>, un style CSS…).
 * Pour afficher une image dans la page, préférer <Image image={…} /> de emdash/ui.
 */
export function mediaUrl(img: Record<string, any> | null | undefined): string | null {
	if (!img) return null;
	if (typeof img.src === "string" && img.src) return img.src;
	const key = img.meta?.storageKey ?? img.id;
	return key ? `/_emdash/api/media/file/${key}` : null;
}
