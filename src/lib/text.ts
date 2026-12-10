/** Découpe un texte brut en paragraphes (lignes vides) */
export function toParagraphs(text: string | null | undefined): string[] {
	return (text ?? "")
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean);
}
