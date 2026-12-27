/* Portrait - Manhwa (id pnj-manhwa) — personnages à l'écran façon visual novel + « Montrer l'image » (ancien module Exposition)
   Données (réglage monde « data ») : groupes, surcharges par PNJ (nom affiché, sprite, réglages), Groupe actuel (fav), monde de chaque groupe principal (g.world).
   (d.presets = anciennes mises en scène : plus d'écran depuis la 4.5, la donnée est laissée telle quelle.)
   Scène (réglage monde « scene ») : ce qui est à l'écran (groupes affichés, orateurs) et le style (scene.style.look).
   4.4 : les PANNEAUX (affichage d'avant la 4.0) reviennent à côté des personnages : panels.js, scene.pan, choix par groupe (g.show).
   Affichage : stage.js (personnages) et panels.js (panneaux) · fenêtre MJ : manager.js · menus clic droit : menu.js · style : style.js · import / export des groupes : transfer.js · images nettes : sharp.js · Montrer l'image : montrer.js */
import { Stage } from "./stage.js";
import { Panels } from "./panels.js";
import { Manager } from "./manager.js";
import { StyleApp } from "./style.js";
import { IMAGE_SETTINGS } from "./montrer.js";

export const MOD = "pnj-manhwa";
export const UNKNOWN = "???";
export const NAME_FONTS = { sans: "Rajdhani", title: "Orbitron", serif: "Cinzel", mono: "Share Tech Mono", plain: "Signika", display: "Audiowide", brush: "Permanent Marker", gothic: "UnifrakturCook" };
export const FONT_CSS = { sans: "'Rajdhani', sans-serif", title: "'Orbitron', sans-serif", serif: "'Cinzel', serif", mono: "'Share Tech Mono', monospace", plain: "'Signika', sans-serif", display: "'Audiowide', sans-serif", brush: "'Permanent Marker', cursive", gothic: "'UnifrakturCook', serif" };
/* style de la scène : emplacements en bas de l'écran (leur nombre vient de leur largeur et de l'écart), verre / miroir, noms, orateur */
export const LOOK_DEFAULT = {
  layout: "slots", count: 0, slotW: 300, slotH: 64, gap: 16, align: "center", y: 0, side: 72, idleOp: 100,
  frame: "none", radius: 14, frW: 2, frColor: "#bfe6ff", frOp: 85, frGlow: 30, frBg: 0, fold: false, foldOpen: true, mirror: true, mirrorOp: 22, mirrorH: 9,
  spriteFit: "contain", boxAR: 85, spriteY: 0,
  sink: 9, op: 45, dim: 30, sc: 96, glow: 45, accent: "#bfe6ff", dur: 450,
  nmPos: "top", nmFont: "sans", nmSize: 19, nmColor: "#ffffff", nmPlate: true, nmOp: 100, nmX: 0, nmY: 0, nmOthers: true
};
export const LOOK_CHOICES = {
  align: { center: "Centrés", left: "À gauche", right: "À droite" },
  spriteFit: { contain: "Hauteur entière, largeur selon l’image", cover: "Rempli, cases de même format" },
  nmPos: { top: "Sur la tête", bottom: "En bas", above: "Au-dessus de l'emplacement" },
  frame: { none: "Aucun (sprite libre)", round: "Arrondi", square: "Carré", scifi: "Science-fiction", medieval: "Médiéval", glass: "Verre", manhwa: "Manhwa (trait net, ombre décalée)" }
};
/* 4.4 — PANNEAUX : l'affichage d'avant la 4.0 revient, à côté des personnages en bas de l'écran.
   scene.pan = { style (réglages communs), merged (panneau unique), panels (disposition du MJ par groupe principal) }.
   Chaque groupe choisit où il s'affiche (g.show : "" = comme son groupe principal, puis comme le mode général, "vn", "panels", "both"). */
export const DISPLAYS = { vn: "En bas", panels: "Devant", both: "Les deux" };
export const DISPLAY_ICONS = { vn: "fa-person", panels: "fa-table-cells-large", both: "fa-clone" };
export const PAN_CHOICES = {
  display: DISPLAYS,
  position: { top: "En haut", bottom: "En bas", left: "À gauche", right: "À droite", middle: "Au centre" },
  theme: { glass: "Verre", neon: "Néon", "": "Personnalisé (couleur d'accent)", eos: "Doré", system: "Fenêtre système", clockwork: "Rouages", nova: "Cyberpunk", inertia: "Velours", blood: "Sang", sobre: "Sobre" },
  frame: { rounded: "Arrondi", square: "Carré", round: "Rond", hex: "Hexagone" },
  ratio: { square: "Carré 1:1", portrait: "Portrait 3:4", tall: "Haut 2:3", wide: "Large 4:3" },
  names: { inside: "Dans le portrait", below: "Sous le portrait", hidden: "Masqués" },
  nmBg: { auto: "Selon le thème", glass: "Verre", solid: "Plein", gradient: "Dégradé", neon: "Bandeau néon", tag: "Étiquette", none: "Aucun" },
  nmW: { normal: "Normal", bold: "Gras", black: "Très gras" },
  nmSize: { s: "Petit", m: "Moyen", l: "Grand" },
  merge: { auto: "Automatique (au-delà du seuil)", always: "Toujours", never: "Jamais" },
  subMode: { free: "Chaque joueur choisit le sous-groupe qu'il regarde", forced: "Le MJ impose le sous-groupe affiché" }
};
export const PAN_DEFAULT = { display: "vn", position: "middle", size: 96, title: "", theme: "glass", accent: "#38e0ff", frame: "rounded", ratio: "portrait", border: 2, radius: 10, gap: 6,
  names: "inside", font: "sans", nmBg: "auto", nmBgc: "#05070f", nmTc: "#ffffff", nmW: "bold", nmSize: "m",
  bg: true, dim: true, groups: true, compact: true, fit: true, merge: "auto", mergeAt: 16, separators: true, subMode: "free" };
const PAN_SCENE = () => ({ style: { ...PAN_DEFAULT }, merged: {}, panels: {} });
const OLD_CATS = ["ally", "enemy", "neutral", "merchant", "boss", "family"];
const DEFAULT_DATA = { v: 5, tags: [], groups: [], npcs: {}, presets: [], cats: null, fav: "" };
const DEFAULT_SCENE = { v: 10, active: false, groups: [], speakers: [], up: [], order: [], title: "", style: { look: { ...LOOK_DEFAULT } }, pan: PAN_SCENE() };
export const DEFAULT_CROP = { x: 50, y: 25, z: 100 };
export const uid = () => foundry.utils.randomID(10);
export const esc = s => foundry.utils.escapeHTML(String(s ?? ""));

/* ───────── accès aux données ─────────
   4.5 : l'écran du MJ change TOUT DE SUITE (PEND = ce qui vient d'être décidé), l'écriture suit derrière ; des clics rapprochés font une seule écriture.
   getData / getScene donnent une copie qu'on peut modifier ; readData / readScene une lecture partagée, à ne pas modifier (affichage). */
const PEND = { data: null, scene: null }, READ = { data: null, scene: null }, FLUSH = { data: null, scene: null }, DIRTY = { data: false, scene: false }, SIG = { data: "", scene: "" };
const rawOf = k => PEND[k] ? foundry.utils.deepClone(PEND[k]) : (game.settings.get(MOD, k) || {});
export const readData = () => READ.data ||= getData();
export const readScene = () => READ.scene ||= getScene();
/** quelque chose a changé : on redessine une fois, et seulement si le contenu est vraiment différent */
function changed(k) { READ[k] = null; const sig = JSON.stringify(k === "data" ? readData() : readScene()); if (SIG[k] === sig) return; SIG[k] = sig; Stage.refresh(); Panels.refresh(); Manager.instance?.changed(k); StyleApp.instance?.sync(k); }
function write(k, v) { PEND[k] = foundry.utils.deepClone(v); changed(k); DIRTY[k] = true;
  return FLUSH[k] ||= (async () => { try { while (DIRTY[k]) { DIRTY[k] = false; await game.settings.set(MOD, k, foundry.utils.deepClone(PEND[k])); } }
    catch (e) { console.error(MOD, e); ui.notifications.error("Portrait : le dernier changement n'a pas pu être enregistré, il est annulé."); }
    finally { DIRTY[k] = false; PEND[k] = null; FLUSH[k] = null; changed(k); } })(); }
export function getData() { const d = foundry.utils.mergeObject(foundry.utils.deepClone(DEFAULT_DATA), rawOf("data"), { inplace: false }); d.presets ||= []; if (!Array.isArray(d.cats)) d.cats = []; d.fav ??= "";
  if ((d.v || 0) < 4) { d.cats = d.cats.filter(c => !OLD_CATS.includes(c.id)); for (const n of Object.values(d.npcs || {})) if (OLD_CATS.includes(n.cat)) n.cat = ""; d.v = 4; }   /* 3.1 : catégories par défaut retirées */
  for (const c of d.cats) { c.font ??= ""; c.icon ||= "fa-tag"; c.color ||= "#5ef0ff"; }
  for (const g of d.groups) { g.color ??= ""; g.zone ??= ""; g.parent ??= ""; g.gmg ??= ""; g.font ??= ""; g.members ||= []; g.look ||= {}; g.show ??= ""; g.world ??= ""; }
  const groupIds = new Set(d.groups.map(g => g.id));
  for (const g of d.groups) if (g.parent && (!groupIds.has(g.parent) || g.parent === g.id)) g.parent = "";   /* parent supprimé : redevient principal */
  return d; }
/* ── sous-groupes : arbre sans limite (un groupe peut être rattaché à un groupe principal, lui-même rattaché…) ── */
export const childrenOf = (d, id) => d.groups.filter(g => g.parent === id);
export function descendants(d, id, depth = 1, seen = new Set([id])) { const out = []; for (const c of childrenOf(d, id)) { if (seen.has(c.id)) continue; seen.add(c.id); out.push({ g: c, depth }, ...descendants(d, c.id, depth + 1, seen)); } return out; }
export function rootOf(d, id) { let g = d.groups.find(x => x.id === id); const seen = new Set(); while (g?.parent && !seen.has(g.id)) { seen.add(g.id); const p = d.groups.find(x => x.id === g.parent); if (!p) break; g = p; } return g || null; }
export const pathOf = (d, id) => { const out = []; let g = d.groups.find(x => x.id === id); const seen = new Set(); while (g && !seen.has(g.id)) { seen.add(g.id); out.unshift(g.name); g = d.groups.find(x => x.id === g.parent); } return out; };
/* ── Groupes MJ (Fiche Manhwa) : un groupe principal peut être réservé à un Groupe MJ ; ses sous-groupes suivent ── */
export const gmGroupsApi = () => globalThis.MANHWA?.gmGroups || null;
export const gmGroupList = () => { try { return gmGroupsApi()?.list() || []; } catch (e) { return []; } };
export function visibleFor(d, g, user = game.user) {
  if (user?.isGM) return true;
  const r = g.parent ? rootOf(d, g.id) : g;
  if (!r || r.parent) return false;
  if (!r.gmg) return true;
  if (!user) return false;
  // Une indisponibilité de Fiche ne rend jamais un groupe privé public.
  try { return !!gmGroupsApi()?.ofUser?.(user)?.some(x => x.id === r.gmg); }
  catch { return false; }
}
export async function setData(d) { if (!game.user.isGM) return; await write("data", d); }
export function getScene() {
  const s = foundry.utils.mergeObject(foundry.utils.deepClone(DEFAULT_SCENE), rawOf("scene"), { inplace: false });
  if (!Array.isArray(s.groups)) s.groups = []; if (!Array.isArray(s.speakers)) s.speakers = [];
  for (const g of s.groups) g.shown ||= [];
  if (!Array.isArray(s.up)) s.up = []; if (!Array.isArray(s.order)) s.order = [];
  s.style ||= {}; s.style.look = { ...LOOK_DEFAULT, ...(s.style.look || {}) };
  // Les anciens mondes gardent leurs dimensions et leurs autres préférences.
  // Normaliser la copie en mémoire sans écrire dans le monde à l'ouverture.
  s.style.look.layout = "slots";
  if (s.style.look.nmPos === "pane") s.style.look.nmPos = "top";   /* 4.1 : plus de plaque de verre */
  if (!s.pan || typeof s.pan !== "object") s.pan = PAN_SCENE(); s.pan.style = { ...PAN_DEFAULT, ...(s.pan.style || {}) }; s.pan.merged ||= {}; s.pan.panels ||= {};
  /* 4.6 : « devant » = au milieu par défaut. Un monde qui n'a jamais affiché de panneaux gardait « En haut » sans l'avoir choisi */
  if ((s.v || 0) < 10) { if (s.pan.style.display === "vn" && s.pan.style.position === "top" && !(rawOf("data").groups || []).some(g => g.show && g.show !== "vn")) s.pan.style.position = "middle"; s.v = 10; }
  for (const k of ["display", "position", "theme", "frame", "ratio", "names", "nmBg", "nmW", "nmSize", "merge", "subMode"]) if (!(s.pan.style[k] in PAN_CHOICES[k])) s.pan.style[k] = PAN_DEFAULT[k];
  return s;
}
/** où s'affiche un groupe : son propre choix, sinon celui du groupe auquel il est rattaché (en remontant), sinon le mode général */
export function showOf(data, scene, gid) { let g = data.groups.find(x => x.id === gid); const seen = new Set(); while (g && !(g.show in DISPLAYS) && g.parent && !seen.has(g.id)) { seen.add(g.id); g = data.groups.find(x => x.id === g.parent); } const v = g?.show; return v && v in DISPLAYS ? v : (scene.pan?.style?.display in DISPLAYS ? scene.pan.style.display : "vn"); }
/** Le rendu et les paramètres doivent retrouver le même groupe, y compris via un sous-groupe. */
export function lookGroup(scene = readScene(), data = readData(), user = game.user) {
  for (const entry of scene.groups) {
    if (!entry.shown.length || showOf(data, scene, entry.id) === "panels") continue;
    const g = rootOf(data, entry.id);
    if (g && visibleFor(data, g, user)) return g;
  }
  return null;
}
export const customLook = (g, key) => key !== "layout" && g?.look?.[key] != null && g.look[key] !== "";
/** style effectif : global, puis réglages du premier groupe affiché (s'il en a) */
export function lookOf(scene = readScene(), data = readData(), user = game.user) {
  const L = { ...scene.style.look };
  const g = lookGroup(scene, data, user);
  for (const key of Object.keys(g?.look || {})) if (customLook(g, key)) L[key] = g.look[key];
  return L;
}
/* fn modifie la copie qu'on lui donne ; elle répond false pour ne rien changer. fn doit être immédiate (pas de await dedans). */
export async function setScene(patch) { if (!game.user.isGM) return; await write("scene", foundry.utils.mergeObject(getScene(), patch, { inplace: false })); }
export async function updateData(fn) { if (!game.user.isGM) return getData(); const d = getData(); if (fn(d) !== false) await write("data", d); return d; }
export async function updateScene(fn) { if (!game.user.isGM) return getScene(); const s = getScene(); if (fn(s) !== false) await write("scene", s); return s; }

/* panneau d'un groupe (créé si absent) */
export function sceneGroup(scene, groupId, create = false) { let g = scene.groups.find(x => x.id === groupId); if (!g && create) { g = { id: groupId, shown: [], collapsed: false, pos: null, size: null, compact: false }; scene.groups.push(g); } return g; }
export function isShown(scene, actorId) { return scene.groups.some(g => g.shown.includes(actorId)); }
export function prune(s) { s.groups = s.groups.filter(g => g.shown.length); const all = new Set(s.groups.flatMap(g => g.shown)); s.speakers = s.speakers.filter(x => all.has(x)); s.up = (s.up || []).filter(x => all.has(x)); s.order = (s.order || []).filter(x => all.has(x)); }

/* fiche d'affichage d'un PNJ : acteur + surcharges + révélations ; o.look = réglages propres (décalage, échelle, emplacement fixe, couleur du nom…) */
export function npcView(actorId, data = readData(), scene = readScene()) {
  const a = game.actors.get(actorId); const o = data.npcs[actorId] || {};
  const revealed = !!o.revealed; const hidePortrait = !!o.hidePortrait;
  const realName = o.alias || a?.name || "PNJ supprimé";
  const img = o.img || a?.img || "icons/svg/mystery-man.svg"; const sprite = o.vnImg || img;
  const cat = (data.cats || []).find(c => c.id === o.cat) || null;
  /* cadrage dans un panneau : le recadrage 4.3 quand le panneau montre la même image que la scène (pas de sprite à part), sinon l'ancien cadrage (haut du corps) */
  const lc = !o.vnImg && o.look?.crop && typeof o.look.crop === "object" ? o.look.crop : null; const crop = { ...DEFAULT_CROP, ...(o.crop || {}) };
  if (lc) for (const k of ["x", "y", "z"]) if (Number.isFinite(Number(lc[k]))) crop[k] = Number(lc[k]);
  return { id: actorId, exists: !!a, actor: a, realName, img, sprite, hasSprite: !!o.vnImg, revealed, hidePortrait, look: o.look || {}, cat, crop,
    name: (revealed || game.user.isGM) ? realName : UNKNOWN, shown: isShown(scene, actorId), speaker: scene.speakers.includes(actorId) };
}
export function ensureNpc(data, actorId) { data.npcs[actorId] ||= { alias: "", img: "", vnImg: "", tags: [], revealed: false, hidePortrait: false, cat: "", crop: { ...DEFAULT_CROP }, look: {} }; data.npcs[actorId].look ||= {}; return data.npcs[actorId]; }

/* ───────── réglages ───────── */
// Une seule définition pour les réglages de la régie et leur stockage Foundry.
// Les clés, les portées et les valeurs existantes restent inchangées.
const visibility = {
  scope: "world", type: String, default: "auto",
  choices: { auto: "Masquer quand un portrait est visible", always: "Toujours masquer", show: "Toujours afficher" },
  onChange: () => Stage.refresh()
};
export const GM_SETTINGS = {
  ...IMAGE_SETTINGS,
  sound: { name: "Son à la prise de parole", scope: "world", type: String, default: "", filePicker: "audio" },
  soundVolume: { name: "Volume", scope: "world", type: Number, range: { min: 0, max: 1, step: 0.05 }, default: 0.25 },
  gmClickSpeaker: { name: "Changer d’orateur en cliquant sur un portrait (mon compte MJ)", scope: "user", type: Boolean, default: true },
  personalLayout: { name: "Autoriser les joueurs à déplacer, replier et redimensionner leurs panneaux", scope: "world", type: Boolean, default: true, onChange: () => Panels.refresh() },
  hideHotbar: { ...visibility, name: "Barre de macros" },
  hidePlayers: { ...visibility, name: "Liste des joueurs" }
};

Hooks.once("init", () => {
  game.settings.register(MOD, "data", { scope: "world", config: false, type: Object, default: DEFAULT_DATA });
  game.settings.register(MOD, "scene", { scope: "world", config: false, type: Object, default: DEFAULT_SCENE });
  for (const [key, config] of Object.entries(GM_SETTINGS)) {
    game.settings.register(MOD, key, {
      ...config, config: false,
      onChange: value => { config.onChange?.(value); StyleApp.instance?.sync("general"); }
    });
  }
  game.settings.registerMenu?.(MOD, "portrait", {
    name: "Portrait", label: "Paramètres de la régie", icon: "fa-solid fa-sliders", type: StyleApp, restricted: true
  });
  game.settings.register(MOD, "playerScale", { name: "Taille des personnages (ce poste)", hint: "Multiplie la taille choisie par le MJ sur cet écran uniquement.", scope: "client", config: true, type: Number, range: { min: 0.5, max: 1.5, step: 0.05 }, default: 1, onChange: () => { Stage.refresh(); Panels.refresh(); } });
  game.settings.register(MOD, "byWorld", { scope: "user", config: false, type: Boolean, default: false });
  game.settings.register(MOD, "worldShut", { scope: "user", config: false, type: Array, default: [] });
});

Hooks.once("ready", () => {
  SIG.data = JSON.stringify(readData()); SIG.scene = JSON.stringify(readScene()); Stage.refresh(); Panels.refresh();
  const api = game.modules.get(MOD).api ||= {};
  Object.assign(api, { open: () => Manager.open(), style: () => StyleApp.open(), settings: () => StyleApp.open(), refresh: () => { Stage.refresh(); Panels.refresh(); }, getData, getScene });
  Hooks.on("manhwaGmGroups", () => { Stage.refresh(); Panels.refresh(); Manager.instance?.render(); });
});

/* createSetting : la toute première écriture d'un monde neuf */
for (const h of ["createSetting", "updateSetting"]) Hooks.on(h, setting => { if (setting.key === `${MOD}.scene`) changed("scene"); else if (setting.key === `${MOD}.data`) changed("data"); });
Hooks.on("updateActor", (a, changes) => { if ("name" in changes || "img" in changes) { Stage.refresh(); Panels.refresh(); Manager.instance?.render(); } });
Hooks.on("updateUser", (u, changes) => { if (u.id === game.user.id && changes.flags?.[MOD]) Panels.userChanged(); });
Hooks.on("deleteActor", () => { Stage.refresh(); Panels.refresh(); Manager.instance?.render(); });

Hooks.on("getSceneControlButtons", (controls) => {
  if (!game.user?.isGM) return;
  const tool = { name: "pnjManhwa", title: "Portrait - Manhwa · Régie MJ", icon: "fa-solid fa-people-group", button: true, visible: true, order: 99, onChange: () => Manager.open() };
  if (Array.isArray(controls)) { const t = controls.find(c => c.name === "token"); if (t?.tools && !t.tools.some(b => b.name === tool.name)) t.tools.push({ ...tool, onClick: tool.onChange }); }
  else { const t = controls.tokens || controls.token; if (t?.tools) t.tools.pnjManhwa = tool; }
});
