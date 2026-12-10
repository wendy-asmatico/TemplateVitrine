import { getListe } from "../../lib/contenus";

/** Rubrique « Galerie photos » ; sans album = toutes les photos */
export const getPhotos = async (album?: string) => {
	const liste = (await getListe("photos")).filter((p) => p.image);
	return album ? liste.filter((p) => (p.album || "").trim() === album) : liste;
};
