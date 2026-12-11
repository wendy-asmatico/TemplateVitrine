#!/usr/bin/env node
/**
 * forge — outil de gestion des modules du template La Forge.
 *
 *   pnpm forge list                    Liste les modules et leur état
 *   pnpm forge build-seed              Régénère seed/seed.json à partir des modules présents
 *   pnpm forge remove <id> [<id>…]     Supprime des modules (composants, schéma, démo) et les retire des pages
 *   pnpm forge reset-db                Efface la base locale et les médias (data.db, uploads/)
 *   pnpm forge setup-forms [url]       Crée les formulaires des modules (dev uniquement, serveur lancé)
 *   pnpm forge init                    reset-db + build-seed + seed (contenu de démo)
 */
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MODULES_DIR = join(ROOT, "src/modules");
const SRC_DIR = join(ROOT, "src");
const COMPONENTS_DIR = join(ROOT, "src/components");
const CONFIG_PATH = join(ROOT, "forge.config.json");
const SEED_DIR = join(ROOT, "seed");

const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, "\t") + "\n");
const log = (...a) => console.log("•", ...a);
const fail = (msg) => {
	console.error(`✗ ${msg}`);
	process.exit(1);
};

function loadConfig() {
	return readJson(CONFIG_PATH);
}

/** Modules présents sur le disque, dans l'ordre de forge.config.json */
function loadModules() {
	const config = loadConfig();
	const onDisk = existsSync(MODULES_DIR)
		? readdirSync(MODULES_DIR, { withFileTypes: true })
				.filter((d) => d.isDirectory() && existsSync(join(MODULES_DIR, d.name, "module.json")))
				.map((d) => d.name)
		: [];
	const ordered = [...config.modules.filter((m) => onDisk.includes(m)), ...onDisk.filter((m) => !config.modules.includes(m))];
	return ordered.map((id) => {
		const dir = join(MODULES_DIR, id);
		const meta = readJson(join(dir, "module.json"));
		const seedPath = join(dir, "seed.json");
		return { id, dir, meta, seed: existsSync(seedPath) ? readJson(seedPath) : {} };
	});
}

// ─── build-seed ────────────────────────────────────────────────────
function buildSeed() {
	const modules = loadModules();
	const config = loadConfig();
	const seed = {
		$schema: "https://emdashcms.com/seed.schema.json",
		version: "1",
		meta: { name: config.client, description: `Site vitrine ${config.client} — template La Forge`, author: "La Forge" },
		settings: {},
		blockTypes: [],
		collections: [],
		taxonomies: [],
		menus: [],
		widgetAreas: [],
		sections: [],
		content: {},
	};

	for (const m of modules) {
		const s = m.seed;
		Object.assign(seed.settings, s.settings ?? {});
		for (const key of ["blockTypes", "collections", "taxonomies", "widgetAreas", "sections"]) {
			if (s[key]) seed[key].push(...s[key]);
		}
		// Menus fusionnés par nom : un module peut ajouter des liens à un menu existant
		for (const menu of s.menus ?? []) {
			const existing = seed.menus.find((m) => m.name === menu.name);
			if (existing) existing.items.push(...(menu.items ?? []));
			else seed.menus.push(structuredClone(menu));
		}
		for (const [col, entries] of Object.entries(s.content ?? {})) {
			(seed.content[col] ??= []).push(...entries);
		}
	}

	for (const key of ["taxonomies", "widgetAreas", "sections"]) if (!seed[key].length) delete seed[key];

	// Copie des médias de démo : src/modules/<id>/media → seed/media/<id>
	rmSync(join(SEED_DIR, "media"), { recursive: true, force: true });
	mkdirSync(SEED_DIR, { recursive: true });
	for (const m of modules) {
		const media = join(m.dir, "media");
		if (existsSync(media)) cpSync(media, join(SEED_DIR, "media", m.id), { recursive: true });
	}

	// Fiches « Sections des pages » : une par composant placé avec section="…" dans src/pages
	if (seed.collections.some((c) => c.slug === "reglages_sections")) {
		const fiches = sectionsDesPages();
		const existantes = new Set((seed.content.reglages_sections ?? []).map((e) => e.slug));
		seed.content.reglages_sections = [...(seed.content.reglages_sections ?? []), ...fiches.filter((f) => !existantes.has(f.slug))];
	}

	for (const key of ["blockTypes"]) if (!seed[key].length) delete seed[key];
	writeJson(join(SEED_DIR, "seed.json"), seed);
	log(`seed/seed.json régénéré : ${modules.length} modules, ${seed.collections.length} collections`);
}

/**
 * Parcourt src/pages et repère les composants placés avec un attribut section="…".
 * Pour chacun, prépare une fiche « Sections des pages » pré-remplie avec le titre et
 * l'introduction écrits dans le code (la cliente pourra les modifier dans l'admin).
 */
function sectionsDesPages() {
	const pagesDir = join(ROOT, "src/pages");
	const walk = (dir) =>
		readdirSync(dir).flatMap((f) => {
			const p = join(dir, f);
			return statSync(p).isDirectory() ? walk(p) : p.endsWith(".astro") ? [p] : [];
		});
	const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? "";
	const fiches = [];
	for (const file of walk(pagesDir)) {
		const src = readFileSync(file, "utf8");
		const rel = file.slice(pagesDir.length + 1).replace(/\.astro$/, "");
		const pageTitre = src.match(/<Layout[^>]*\btitle="([^"]+)"/)?.[1] ?? (rel === "index" ? "Accueil" : rel);
		for (const m of src.matchAll(/<([A-Z][A-Za-z]+)\b([^>]*?\bsection="([^"]+)"[^>]*)>/gs)) {
			const [, composant, tag, id] = m;
			const titre = attr(tag, "titre");
			const noms = { Texte: "Texte", TexteImage: "Texte + image", AppelAction: "Appel à l'action", Contact: "Formulaire de contact", Chiffres: "Chiffres clés", Services: "Services", DerniersArticles: "Derniers articles", Reseaux: "Réseaux sociaux" };
			const libelle = titre || `${noms[composant] ?? composant}${attr(tag, "texte") ? ` (${attr(tag, "texte")})` : ""}`;
			fiches.push({
				id: `section-${id}`,
				slug: id,
				status: "published",
				data: {
					title: `${pageTitre} — ${libelle}`,
					afficher: true,
					surtitre: "",
					titre,
					intro: attr(tag, "intro"),
					fond: "Couleur prévue par le design",
					couleur_fond: "#ffffff",
				},
			});
		}
	}
	return fiches;
}

// ─── list ──────────────────────────────────────────────────────────
function list() {
	const modules = loadModules();
	console.log(`\nClient : ${loadConfig().client}\n`);
	for (const m of modules) {
		const comps = (m.meta.components ?? []).map((c) => c.replace(".astro", ""));
		console.log(`  ${m.meta.required ? "■" : "□"} ${m.id.padEnd(13)} ${m.meta.label}${m.meta.required ? " (obligatoire)" : ""}`);
		console.log(`      ${m.meta.description}`);
		if (comps.length) console.log(`      composants : ${comps.map((c) => `<${c} />`).join(" ")}`);
		if (m.meta.pages?.length) console.log(`      pages : ${m.meta.pages.map((p) => `src/pages/${p}`).join(", ")}`);
	}
	console.log("");
}

// ─── remove ────────────────────────────────────────────────────────
function remove(ids) {
	if (!ids.length) fail("Indiquez au moins un module : pnpm forge remove galerie");
	const modules = loadModules();
	const byId = Object.fromEntries(modules.map((m) => [m.id, m]));
	for (const id of ids) {
		const m = byId[id];
		if (!m) fail(`Module inconnu : ${id}`);
		if (m.meta.required) fail(`Le module « ${id} » est obligatoire.`);
		const dependents = modules.filter((o) => !ids.includes(o.id) && (o.meta.dependsOn ?? []).includes(id)).map((o) => o.id);
		if (dependents.length) fail(`Le module « ${id} » est utilisé par : ${dependents.join(", ")}. Supprimez-les en même temps.`);
	}

	const removedComponents = [];
	for (const id of ids) {
		const m = byId[id];
		for (const file of m.meta.components ?? []) {
			const path = join(COMPONENTS_DIR, file);
			if (existsSync(path)) {
				rmSync(path);
				removedComponents.push(file);
				log(`composant src/components/${file} supprimé`);
			}
		}
		for (const page of m.meta.pages ?? []) {
			const path = join(ROOT, "src/pages", page);
			if (existsSync(path)) {
				rmSync(path, { recursive: true, force: true });
				log(`page(s) src/pages/${page} supprimée(s)`);
			}
		}
		rmSync(m.dir, { recursive: true, force: true });
		log(`module « ${id} » supprimé`);
	}
	cleanUsages(removedComponents);

	const config = loadConfig();
	config.modules = config.modules.filter((m) => !ids.includes(m));
	writeJson(CONFIG_PATH, config);
	buildSeed();
	console.log("\nLe schéma n'est appliqué qu'à la création de la base : lancez `pnpm forge init` pour repartir d'une base propre.");
}

/**
 * Retire des pages / layouts / composants les imports et les balises
 * des composants supprimés (ex. `import Galerie from "…/Galerie.astro"` et `<Galerie … />`).
 */
function cleanUsages(files) {
	if (!files.length) return;
	const walk = (dir) =>
		readdirSync(dir).flatMap((f) => {
			const p = join(dir, f);
			return statSync(p).isDirectory() ? walk(p) : p.endsWith(".astro") ? [p] : [];
		});
	for (const path of walk(SRC_DIR)) {
		let src = readFileSync(path, "utf8");
		const before = src;
		for (const file of files) {
			const importRe = new RegExp(`^import\\s+(\\w+)\\s+from\\s+["'][^"']*/${file.replace(".", "\\.")}["'];?\\s*\\n`, "m");
			const match = src.match(importRe);
			if (!match) continue;
			const name = match[1];
			src = src.replace(importRe, "");
			// balises auto-fermantes <Nom ... /> (sur une ou plusieurs lignes) et paires <Nom>…</Nom>
			src = src.replace(new RegExp(`^[ \\t]*<${name}\\b[^>]*?/>[ \\t]*\\n?`, "gms"), "");
			src = src.replace(new RegExp(`<${name}\\b[^>]*?/>`, "gs"), "");
			src = src.replace(new RegExp(`^[ \\t]*<${name}\\b[\\s\\S]*?</${name}>[ \\t]*\\n?`, "gm"), "");
		}
		if (src !== before) {
			writeFileSync(path, src);
			log(`nettoyé : ${path.slice(ROOT.length + 1)}`);
		}
	}
}

// ─── reset-db / init ───────────────────────────────────────────────
/**
 * Garde-fou : si `pnpm dev` tourne, il garde l'ancienne base ouverte et continue de l'utiliser
 * même après l'effacement (nouveaux champs invisibles, connexion impossible…). On refuse donc.
 */
function devEnCours() {
	const fichier = join(ROOT, ".astro", "dev.json");
	if (!existsSync(fichier)) return null;
	try {
		const { pid, url } = JSON.parse(readFileSync(fichier, "utf8"));
		process.kill(pid, 0); // lève une erreur si le processus n'existe plus
		return { pid, url };
	} catch {
		return null;
	}
}

function resetDb() {
	const dev = args.includes("--force") ? null : devEnCours();
	if (dev) {
		console.error(`\n✋ Le site tourne encore (pnpm dev, ${dev.url ?? "pid " + dev.pid}).`);
		console.error("   Arrêtez-le d'abord : Ctrl + C dans son terminal, ou `npx astro dev stop`,");
		console.error("   puis relancez cette commande. Rien n'a été effacé.\n");
		process.exit(1);
	}
	for (const p of ["data", "data.db", "data.db-wal", "data.db-shm", "uploads", ".emdash"]) rmSync(join(ROOT, p), { recursive: true, force: true });
	log("base locale et médias effacés");
}

function init() {
	resetDb();
	buildSeed();
	mkdirSync(join(ROOT, "data"), { recursive: true });
	execSync("npx emdash seed seed/seed.json --database ./data/data.db --uploads-dir ./data/uploads", { cwd: ROOT, stdio: "inherit" });
	log("base initialisée avec le contenu de démo. Lancez `pnpm dev`, puis `pnpm forge setup-forms`.");
}

// ─── setup-forms ───────────────────────────────────────────────────
async function setupForms(baseUrl = "http://localhost:4321") {
	const defs = loadModules().flatMap((m) => {
		const dir = join(m.dir, "forms");
		return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => readJson(join(dir, f))) : [];
	});
	if (!defs.length) return log("aucun formulaire à créer");

	// Session admin de développement (endpoint disponible uniquement avec `astro dev`)
	baseUrl = baseUrl.replace(/\/$/, "");
	const bypass = await fetch(`${baseUrl}/_emdash/api/setup/dev-bypass?content=0`, { redirect: "manual" }).catch(() => null);
	if (!bypass) fail(`Le site ne répond pas sur ${baseUrl} : lancez d'abord \`pnpm dev\` dans un autre terminal, puis relancez \`pnpm forge setup-forms\`.`);
	const cookie = (bypass.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
	if (!cookie) fail(`Impossible d'ouvrir une session de dev sur ${baseUrl} (le serveur \`pnpm dev\` tourne-t-il ?)`);
	const headers = { cookie, "content-type": "application/json", origin: baseUrl, "x-emdash-request": "1" };
	const api = (route, body) =>
		fetch(`${baseUrl}/_emdash/api/plugins/emdash-forms/${route}`, { method: "POST", headers, body: JSON.stringify(body ?? {}) }).then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => null) }));

	const existing = await api("forms/list");
	if (!existing.ok) fail(`forms/list a échoué (${existing.status}) : ${JSON.stringify(existing.body)}`);
	const items = existing.body?.data?.items ?? existing.body?.items ?? [];
	const slugs = new Set(items.map((f) => f.slug ?? f.data?.slug));
	for (const def of defs) {
		if (slugs.has(def.slug)) {
			log(`formulaire « ${def.slug} » déjà présent`);
			continue;
		}
		const r = await api("forms/create", def);
		if (!r.ok) fail(`création du formulaire « ${def.slug} » : ${r.status} ${JSON.stringify(r.body)}`);
		log(`formulaire « ${def.slug} » créé`);
	}
}

// ─── CLI ───────────────────────────────────────────────────────────
const [cmd, ...args] = process.argv.slice(2);
switch (cmd) {
	case "list": list(); break;
	case "build-seed": buildSeed(); break;
	case "remove": remove(args); break;
	case "reset-db": resetDb(); break;
	case "init": init(); break;
	case "setup-forms": await setupForms(args[0] ?? devEnCours()?.url ?? "http://localhost:4321"); break;
	default:
		console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(2, 11).map((l) => l.replace(/^ \* ?/, "")).join("\n"));
}
