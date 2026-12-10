/**
 * Modules actifs — lus depuis forge.config.json.
 * Utiliser `hasModule("contact")` dans le thème pour afficher un élément
 * seulement si le module est présent.
 */
import config from "../../forge.config.json";

export const forgeConfig = config as { client: string; modules: string[] };

export function hasModule(id: string): boolean {
	return forgeConfig.modules.includes(id);
}
