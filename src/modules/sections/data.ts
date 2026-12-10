import { getFiche, getListe } from "../../lib/contenus";

/** Rubrique « En-têtes de page » */
export const getHero = (page: string) => getFiche("heros", page);
/** Rubrique « Services » ; `accueil: true` = seulement ceux cochés « Afficher sur la page d'accueil » */
export const getServices = async (opts: { accueil?: boolean } = {}) => {
	const liste = await getListe("services");
	return opts.accueil ? liste.filter((s) => s.accueil) : liste;
};
export const getChiffres = () => getListe("chiffres");
export const getTemoignages = () => getListe("temoignages");
/** Rubrique « Questions fréquentes », filtrée par rubrique si précisée */
export const getFaq = async (rubrique?: string) => {
	const liste = await getListe("faq");
	return rubrique ? liste.filter((q) => (q.rubrique || "general").trim() === rubrique) : liste;
};
export const getEquipe = () => getListe("equipe");
