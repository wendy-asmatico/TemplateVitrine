import { getFiche } from "../../lib/contenus";

/** Rubrique « Textes de page » : un bloc de texte (titre, texte, image, boutons) */
export const getTexte = (slug: string) => getFiche("textes", slug);
