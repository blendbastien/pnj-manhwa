/* Aperçu de contenu dans la régie du MJ. Les moteurs fournissent les vues,
   sans modifier la scène ni lire la disposition personnelle des joueurs. */
import { esc, lookOf, rootOf, visibleFor, UNKNOWN } from "./main.js";
import { Stage } from "./stage.js";
import { Panels } from "./panels.js";

const num = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;

/** Vignette chargée par thumbs() avec les autres portraits de la fenêtre. */
export function picture(src, crop) {
  if (!src) return '<div class="rg-photo"><i class="fa-solid fa-user-secret" role="img" aria-label="Silhouette"></i></div>';
  const x = num(crop?.x, 50), y = num(crop?.y, 12), z = Math.max(.3, num(crop?.z, 100) / 100);
  return `<div class="rg-photo"><img data-th="${esc(src)}" alt="" draggable="false" style="--x:${x}%;--y:${y}%;--z:${z}"></div>`;
}

function audienceScene(data, scene, viewer) {
  // Le poste est celui du MJ. Filtrer avant le choix des pages, des styles
  // et du premier groupe qui présente chaque acteur en bas de l'écran.
  const access = new Map();
  const groups = scene.groups.filter(sg => {
    if (!sg.shown?.length) return false;
    const root = rootOf(data, sg.id);
    if (!root) return false;
    // null représente le public. undefined sélectionnerait le MJ local.
    if (!access.has(root.id)) access.set(root.id, visibleFor(data, root, viewer ?? null));
    return access.get(root.id);
  });
  return { ...scene, groups };
}

function card(v, names, front, folded = false) {
  // v.name est le nom vu par le MJ. Aucun nom privé ni chemin d'image
  // masquée ne doit entrer dans le HTML, même comme attribut de vignette.
  const name = names ? `<span class="rg-name">${esc(v.revealed ? v.realName : UNKNOWN)}</span>` : "";
  const photo = folded
    ? '<div class="rg-photo"><i class="fa-solid fa-chevron-up" role="img" aria-label="Portrait replié"></i></div>'
    : picture(v.hidePortrait ? "" : front ? v.img : v.sprite, front ? v.crop : v.look.crop);
  return `<article class="rg-card${v.speaker ? " talk" : ""}${folded ? " folded" : v.hidePortrait ? " masked" : ""}"${v.speaker ? ' aria-label="Orateur"' : ""}>${photo}${name}</article>`;
}

function groupHTML(label, cards) {
  if (!cards) return "";
  return `<div class="rg-agroup">${label ? `<h4>${esc(label)}</h4>` : ""}<div class="rg-acards">${cards}</div></div>`;
}

function frontHTML(scene, data) {
  const style = scene.pan.style;
  const groups = Panels.display(scene, data);
  const draw = (views, collapsed, label) => {
    const names = !collapsed && style.names !== "hidden";
    return groupHTML(style.groups ? label : "", views.map(v => card(v, names, true)).join(""));
  };
  return groups.map(g => {
    if (g.sections && style.separators && !g.collapsed) {
      return g.sections.map(sec => draw(sec.views, false, sec.page.path.join(" › "))).join("");
    }
    const sub = g.page?.depth && g.pages.length > 1 && !g.collapsed;
    return draw(g.views, g.collapsed, sub ? `${g.name} › ${g.page.name}` : g.name);
  }).join("");
}

function bottomHTML(scene, data) {
  const views = Stage.views(scene, data);
  const look = lookOf(scene, data);
  const up = new Set(scene.up);
  const speaking = views.some(({ v }) => v.speaker);
  const cards = views.map(({ v }) => {
    const folded = look.fold && !up.has(v.id);
    if (!folded && (speaking ? !v.speaker && num(look.op, 45) <= 0 : num(look.idleOp, 100) <= 0)) return "";
    // En mode « noms seulement », les onglets restent visibles même si
    // le nom a été désactivé sur le portrait en mode ordinaire.
    const names = num(look.nmOp, 100) > 0 && (look.fold || (!v.look.noName && (look.nmOthers || v.speaker)));
    if (folded && !names) return "";
    return card(v, names, false, folded);
  }).join("");
  return groupHTML("", cards);
}

export function previewHTML(data, scene, userId = "") {
  const players = Array.from(game.users?.contents ?? game.users?.values?.() ?? []).filter(u => !u.isGM);
  const viewer = players.find(u => u.id === userId);
  const header = `<header class="rg-ahead">
      <button type="button" data-a="preview"><i class="fa-solid fa-arrow-left"></i> Retour régie</button>
      <label>Vue de <select name="audience"><option value=""${viewer ? "" : " selected"}>Public</option>${players.map(u => `<option value="${esc(u.id)}"${u === viewer ? " selected" : ""}>${esc(u.name)}</option>`).join("")}</select></label>
    </header>
    <p class="rg-anote">Aperçu local du contenu partagé. La disposition et la page affichée peuvent varier selon le joueur.</p>`;
  if (!scene.active) return header + '<p class="rg-empty">La scène est masquée.</p>';
  const visible = audienceScene(data, scene, viewer);
  const section = (title, body) => body ? `<section class="rg-aarea"><h3>${title}</h3>${body}</section>` : "";
  const content = section("Devant", frontHTML(visible, data)) + section("En bas", bottomHTML(visible, data));
  return header + (content || '<p class="rg-empty">Aucun portrait visible pour ce public.</p>');
}
