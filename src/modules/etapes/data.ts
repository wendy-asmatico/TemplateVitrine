/**
 * Module étapes — suites d'étapes gérées par le client (admin › Étapes), dans l'ordre choisi.
 * Le champ « parcours » permet d'avoir plusieurs suites sur un même site (ex. « seance » et « formation ») ;
 * par défaut tout est dans « principal ».
 */
import { getListe } from "../../lib/contenus";

export async function getEtapes(parcours = "principal") {
	const liste = await getListe("etapes");
	return liste.filter((e) => (String(e.parcours ?? "").trim() || "principal") === parcours);
}
