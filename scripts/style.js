/* Portrait - Manhwa 4.1 — réglages : fenêtre Paramètres (pour toute la scène), Personnaliser un groupe, Personnaliser un portrait.
   Fenêtre Paramètres : chaque curseur se voit tout de suite à l'écran (aperçu local), et s'enregistre au lâcher. */
import { MOD, LOOK_DEFAULT, LOOK_CHOICES, NAME_FONTS, PAN_DEFAULT, PAN_CHOICES, DISPLAYS, uid, getData, updateData, getScene, updateScene, ensureNpc, esc, descendants, pathOf, gmGroupList } from "./main.js";
import { Stage } from "./stage.js";
import { Panels } from "./panels.js";

const AppV2 = foundry.applications.api.ApplicationV2;
const DialogV2 = foundry.applications.api.DialogV2;
const FP = () => foundry.applications.apps.FilePicker.implementation;
const fa = i => `<i class="fa-solid ${i}"></i>`;
/* [clé, libellé, type, min, max, pas, unité] — type : r (curseur), c (couleur), b (case), s (liste) */
const SECTIONS = [
  ["Emplacements et noms seuls", "fa-table-columns", "#8fd3ff", [["count", "Emplacements fixes : nombre (0 = selon la place)", "r", 0, 12, 1, ""], ["slotW", "Emplacements fixes : largeur", "r", 100, 700, 10, "px"], ["fold", "Noms seulement : chacun se déplie en cliquant sur son nom", "b"], ["foldOpen", "Noms seulement : un personnage pris dans la colonne arrive déplié", "b"], ["side", "Marge à gauche", "r", 0, 500, 5, "px"]]],
  ["Cadre", "fa-vector-square", "#bfe6ff", [["frame", "Cadre", "s"], ["radius", "Arrondi", "r", 0, 60, 1, "px"], ["frW", "Épaisseur", "r", 0, 12, 1, "px"], ["frColor", "Couleur", "c"], ["frOp", "Opacité du cadre", "r", 0, 100, 5, "%"], ["frGlow", "Lueur", "r", 0, 100, 5, "%"], ["frBg", "Fond derrière l'image", "r", 0, 95, 5, "%"]]],
  ["Miroir", "fa-water", "#9fd8e8", [["mirror", "Reflet au sol", "b"], ["mirrorH", "Hauteur du reflet", "r", 0, 25, 1, "%"], ["mirrorOp", "Opacité du reflet", "r", 0, 70, 1, "%"]]],
  ["Personnages", "fa-person", "#ffd38a", [["spriteFit", "Image", "s"], ["boxAR", "Rempli : forme des cases (largeur en % de la hauteur)", "r", 40, 160, 5, "%"], ["spriteY", "Décalage haut / bas", "r", -200, 200, 2, "px"]]],
  ["Orateur et les autres", "fa-microphone", "#ff9ec7", [["accent", "Couleur de l'orateur", "c"], ["glow", "Lueur de l'orateur", "r", 0, 100, 5, "%"], ["sink", "Les autres s'enfoncent de", "r", 0, 30, 1, "%"], ["op", "Opacité de ceux qui ne parlent pas", "r", 0, 100, 5, "%"], ["idleOp", "Opacité de tous quand personne ne parle", "r", 0, 100, 5, "%"], ["dim", "Les autres assombris de", "r", 0, 80, 5, "%"], ["sc", "Taille des autres", "r", 60, 100, 1, "%"], ["dur", "Vitesse des changements", "r", 0, 1500, 50, " ms"]]],
  ["Noms", "fa-signature", "#c9b6ff", [["nmPos", "Position", "s"], ["nmFont", "Police", "s"], ["nmSize", "Taille", "r", 10, 48, 1, "px"], ["nmColor", "Couleur", "c"], ["nmPlate", "Trait fin sous le nom", "b"], ["nmOp", "Opacité", "r", 0, 100, 5, "%"], ["nmX", "Décalage gauche / droite", "r", -200, 200, 2, "px"], ["nmY", "Décalage haut / bas", "r", -200, 200, 2, "px"], ["nmOthers", "Nom de ceux qui ne parlent pas", "b"]]]
];
/* 4.4 — onglet Panneaux : mêmes champs, rangés dans scene.pan.style ; t = texte */
const PAN_SECTIONS = [
  ["Affichage", "fa-table-cells-large", "#8fd3ff", [["title", "Titre au-dessus des panneaux", "t"], ["fit", "Réduire les panneaux pour qu'ils tiennent à l'écran", "b"]]],
  ["Thème", "fa-palette", "#ffd38a", [["theme", "Thème", "s"], ["accent", "Couleur d'accent (thème Personnalisé)", "c"], ["bg", "Fond des panneaux", "b"], ["groups", "Titre des groupes", "b"]]],
  ["Cadres", "fa-vector-square", "#bfe6ff", [["frame", "Forme", "s"], ["ratio", "Proportions", "s"], ["border", "Bordure", "r", 0, 8, 1, "px"], ["radius", "Arrondi", "r", 0, 40, 1, "px"]]],
  ["Noms", "fa-signature", "#c9b6ff", [["names", "Position", "s"], ["font", "Police", "s"], ["nmBg", "Fond du nom", "s"], ["nmBgc", "Couleur du fond", "c"], ["nmTc", "Couleur du texte", "c"], ["nmW", "Graisse", "s"], ["nmSize", "Taille", "s"]]],
  ["Orateur", "fa-microphone", "#ff9ec7", [["dim", "Assombrir ceux qui ne parlent pas", "b"]]],
  ["Panneau unique", "fa-object-group", "#9fd8e8", [["merge", "Réunir tous les groupes dans un seul panneau", "s"], ["mergeAt", "Automatique : au-delà de", "r", 2, 60, 1, " portraits"], ["separators", "Séparer les groupes dans le panneau unique", "b"]]],
  ["Sous-groupes", "fa-layer-group", "#a8e6a1", [["subMode", "Défilement", "s"]]]
];
/* 4.6 — « Disposition par défaut » : deux encadrés toujours visibles en haut, un par mode ; p = boutons de placement */
const BOXES = [
  ["vn", "En bas (mode VN)", "fa-person", [["align", "Placement", "p"], ["slotH", "Hauteur", "r", 15, 95, 1, "%"], ["gap", "Écart", "r", -200, 160, 2, "px"], ["y", "Depuis le bas", "r", 0, 400, 5, "px"], ["layout", "Rangement", "s"]]],
  ["panels", "Devant", "fa-table-cells-large", [["position", "Placement", "p"], ["size", "Taille", "r", 40, 240, 4, "px"], ["gap", "Écart", "r", 0, 24, 1, "px"], ["compact", "Panneaux compacts", "b"]]]
];
const PLACES = { align: { left: "Gauche", center: "Centre", right: "Droite" }, position: { left: "Gauche", top: "Haut", middle: "Milieu", bottom: "Bas", right: "Droite" } };
const ALL_FIELDS = scope => [...BOXES.find(b => b[0] === scope)[3], ...(scope === "panels" ? PAN_SECTIONS : SECTIONS).flatMap(s => s[3])];
const panChoices = k => ({ ...PAN_CHOICES, font: NAME_FONTS })[k] || {};
/* lu à l'usage (et pas au chargement) : main.js n'a pas encore fini de se charger quand ce fichier est lu */
const choices = k => ({ ...LOOK_CHOICES, nmFont: NAME_FONTS })[k] || {};
const castVal = (type, el) => type === "b" ? el.checked : type === "r" ? Number(el.value) : type === "t" ? el.value.trim() : el.value;

export class StyleApp extends AppV2 {
  static instance = null;
  static DEFAULT_OPTIONS = { id: "pm-style", classes: ["pm-manager", "pm-styleapp"], window: { title: "Portrait — Paramètres", icon: "fa-solid fa-gear", resizable: true }, position: { width: 660, height: 760 } };
  tab = "vn";
  static open(tab = null) { if (!game.user.isGM) return; StyleApp.instance ??= new StyleApp(); if (tab === "panels" || tab === "vn") StyleApp.instance.tab = tab; StyleApp.instance.render(true); }
  _onClose() { StyleApp.instance = null; Stage.preview(null); Panels.preview(null); }
  sync() { if (this.rendered && !this._editing) this.render(); }
  async _renderHTML() {
    const pan = this.tab === "panels"; const sc = getScene();
    const LS = { panels: { ...PAN_DEFAULT, ...(sc.pan.style || {}) }, vn: { ...LOOK_DEFAULT, ...(sc.style.look || {}) } };
    const field = ([k, label, t, min, max, step, unit], scope) => { const L = LS[scope], ch = scope === "panels" ? panChoices : choices; const v = L[k];
      if (t === "p") return `<div class="pm-f pick"><span>${esc(label)}</span><span class="pm-seg">${Object.entries(PLACES[k]).map(([a, n]) => `<a data-a="place" data-p="${k}" data-v="${a}" class="${a === v ? "on" : ""}">${esc(n)}</a>`).join("")}</span></div>`;
      if (t === "t") return `<label class="pm-f"><span>${esc(label)}</span><input type="text" data-sc="${scope}" data-k="${k}" data-t="t" value="${esc(v || "")}"></label>`;
      if (t === "r") return `<label class="pm-f"><span>${esc(label)}</span><input type="range" data-sc="${scope}" data-k="${k}" data-t="r" min="${min}" max="${max}" step="${step}" value="${v}"><output>${v}${unit}</output></label>`;
      if (t === "c") return `<label class="pm-f"><span>${esc(label)}</span><input type="color" data-sc="${scope}" data-k="${k}" data-t="c" value="${esc(v)}"></label>`;
      if (t === "b") return `<label class="pm-f cb"><input type="checkbox" data-sc="${scope}" data-k="${k}" data-t="b"${v ? " checked" : ""}><span>${esc(label)}</span></label>`;
      return `<label class="pm-f"><span>${esc(label)}</span><select data-sc="${scope}" data-k="${k}" data-t="s">${Object.entries(ch(k)).map(([a, b]) => `<option value="${a}"${a === v ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>`; };
    /* catégories : une couleur (et une police) qu'on donne à un portrait dans « Personnaliser » ; elle souligne son cadre dans les panneaux */
    const cats = getData().cats || [];
    const catBox = pan ? `<section style="--sc:#ffb38a"><h4>${fa("fa-tags")} Catégories de portraits</h4>${cats.map(c => `<div class="pm-catrow" data-cat="${esc(c.id)}"><input type="text" data-ck="name" value="${esc(c.name || "")}" placeholder="Nom"><input type="color" data-ck="color" value="${esc(c.color || "#5ef0ff")}"><select data-ck="font"><option value="">Police des Paramètres</option>${Object.entries(NAME_FONTS).map(([a, b]) => `<option value="${a}"${a === c.font ? " selected" : ""}>${esc(b)}</option>`).join("")}</select><a data-a="catdel">${fa("fa-trash")}</a></div>`).join("")}
      <div class="pm-catadd"><button data-a="catadd">${fa("fa-plus")}Ajouter une catégorie</button></div></section>` : "";
    const cur = LS.panels.display; const schema = (id, L) => id === "vn" ? `<i class="scr"><b class="vn ${L.align}">${"<u></u>".repeat(4)}</b></i>` : `<i class="scr"><b class="pn ${L.position}">${"<u></u>".repeat(4)}</b></i>`;
    const boxes = `<section class="pm-defs"><h4>${fa("fa-table-columns")} Disposition par défaut</h4><div class="pm-f pick wide"><span>Mode général</span><span class="pm-seg">${Object.entries(DISPLAYS).map(([k, n]) => `<a data-a="place" data-p="display" data-v="${k}" class="${k === cur ? "on" : ""}">${esc(n)}</a>`).join("")}</span></div>
      <div class="pm-boxes">${BOXES.map(([id, n, ic, fs]) => `<div class="pm-box${cur === id || cur === "both" ? " on" : ""}"><header>${schema(id, LS[id])}<b>${fa(ic)} ${esc(n)}</b></header>${fs.map(f => field(f, id)).join("")}</div>`).join("")}</div></section>`;
    return `<div class="pm-m pm-glass-app pm-sty">${boxes}<nav class="pm-stabs"><a data-a="tab" data-tab="vn" class="${pan ? "" : "on"}">${fa("fa-person")}En bas (mode VN)</a><a data-a="tab" data-tab="panels" class="${pan ? "on" : ""}">${fa("fa-table-cells-large")}Devant</a></nav>
      ${(pan ? PAN_SECTIONS : SECTIONS).map(([n, ic, c, fs]) => `<section style="--sc:${c}"><h4>${fa(ic)} ${esc(n)}</h4>${fs.map(f => field(f, pan ? "panels" : "vn")).join("")}</section>`).join("")}${catBox}
      <footer><button data-a="reset">${fa("fa-rotate-left")}Par défaut</button></footer></div>`;
  }
  _replaceHTML(r, c) { const top = c.querySelector(".pm-sty")?.scrollTop || 0; c.innerHTML = r; const b = c.querySelector(".pm-sty"); if (b) b.scrollTop = top; if (c.dataset.pmb) return; c.dataset.pmb = "1";
    const unitOf = (k, sc) => ALL_FIELDS(sc).find(f => f[0] === k)?.[6] ?? "";
    const show = (sc, k, v) => sc === "panels" ? Panels.preview({ [k]: v }) : Stage.preview({ [k]: v });
    const save = (sc, k, v) => updateScene(s => { if (sc === "panels") s.pan.style = { ...PAN_DEFAULT, ...(s.pan.style || {}), [k]: v }; else s.style.look = { ...LOOK_DEFAULT, ...(s.style.look || {}), [k]: v }; });
    c.addEventListener("input", ev => { const t = ev.target; if (!t.dataset.k) return; this._editing = true; const v = castVal(t.dataset.t, t); if (t.dataset.t === "r") t.nextElementSibling.textContent = `${v}${unitOf(t.dataset.k, t.dataset.sc)}`; show(t.dataset.sc, t.dataset.k, v); });
    c.addEventListener("change", async ev => { const t = ev.target;
      if (t.dataset.ck) { const id = t.closest("[data-cat]")?.dataset.cat; const k = t.dataset.ck, v = t.value; await updateData(d => { const x = (d.cats || []).find(y => y.id === id); if (!x) return false; x[k] = k === "name" ? v.trim() : v; }); return; }
      if (!t.dataset.k) return; const v = castVal(t.dataset.t, t); show(t.dataset.sc, t.dataset.k, v); await save(t.dataset.sc, t.dataset.k, v); this._editing = false; });
    c.addEventListener("click", async ev => { const b = ev.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a;
      if (a === "place") { const k = b.dataset.p, v = b.dataset.v, sc = k === "align" ? "vn" : "panels"; this._editing = false; if (sc === "panels" && Panels._preview) delete Panels._preview[k]; if (sc === "vn" && Stage._preview) delete Stage._preview[k]; return save(sc, k, v); }
      if (a === "tab") { if (this.tab === b.dataset.tab) return; this.tab = b.dataset.tab; this._editing = false; return this.render(); }
      if (a === "catadd") return updateData(d => { d.cats ||= []; d.cats.push({ id: uid(), name: "", color: "#5ef0ff", font: "", icon: "fa-tag" }); });
      if (a === "catdel") { const id = b.closest("[data-cat]")?.dataset.cat; return updateData(d => { d.cats = (d.cats || []).filter(x => x.id !== id); for (const n of Object.values(d.npcs || {})) if (n.cat === id) n.cat = ""; }); }
      if (a === "reset") { const pan = this.tab === "panels"; const ok = await DialogV2.confirm({ window: { title: "Paramètres par défaut" }, classes: ["pm-dialog"], content: `<p>Remettre par défaut tous les paramètres ${pan ? "des panneaux" : "des personnages en bas de l'écran"} ?</p>`, rejectClose: false }).catch(() => false); if (!ok) return;
        if (pan) { Panels.preview(null); await updateScene(s => { s.pan.style = { ...PAN_DEFAULT }; }); } else { Stage.preview(null); await updateScene(s => { s.style.look = { ...LOOK_DEFAULT }; }); } this.render(); } });
  }
}

/* ── Personnaliser un groupe : nom, couleur, Groupe MJ, rattachement, et ses propres réglages d'affichage (vide = comme les Paramètres) ── */
const G_KEYS = [["slotH", "Hauteur des personnages (% écran)", 15, 95, 1], ["gap", "Écart (px)", -200, 160, 2], ["count", "Emplacements fixes : nombre", 0, 12, 1], ["slotW", "Emplacements fixes : largeur (px)", 100, 700, 10]];
const G_COLORS = [["frColor", "Couleur du cadre"], ["accent", "Couleur de l'orateur"]];
const frameSelect = (name, cur, def) => `<select name="${name}"><option value="">Comme les Paramètres (${esc(choices("frame")[def] || def)})</option>${Object.entries(choices("frame")).map(([a, b]) => `<option value="${a}"${a === cur ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
export async function editGroup(gid) {
  const d = getData(); const g = d.groups.find(x => x.id === gid); if (!g) return; const L = { ...LOOK_DEFAULT, ...(getScene().style.look || {}) }; const o = g.look || {};
  const worlds = [...new Set(d.groups.map(x => x.world).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")); const banned = new Set([gid, ...descendants(d, gid).map(x => x.g.id)]); const GG = gmGroupList();
  const content = `<div class="pm-form pm-edit2">
    <label><b>Nom</b><input type="text" name="name" value="${esc(g.name)}"></label>
    <div class="row"><label><b>Couleur</b><input type="color" name="color" value="${esc(g.color || "#9fb0d4")}"></label><label class="cb"><input type="checkbox" name="nocolor"${g.color ? "" : " checked"}> sans couleur</label></div>
    ${g.parent ? "" : `<label><b>Réservé à un Groupe MJ</b><select name="gmg"><option value="">Tous les joueurs</option>${GG.map(x => `<option value="${x.id}"${g.gmg === x.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`}
    ${g.parent ? "" : `<label><b>Monde</b><input type="text" name="world" value="${esc(g.world)}" list="pm-worlds" placeholder="aucun"><datalist id="pm-worlds">${worlds.map(w => `<option value="${esc(w)}"></option>`).join("")}</datalist></label>`}
    <label><b>Rattaché à</b><select name="parent"><option value="">— groupe principal —</option>${d.groups.filter(x => !banned.has(x.id)).map(x => `<option value="${x.id}"${g.parent === x.id ? " selected" : ""}>${esc(pathOf(d, x.id).join(" › "))}</option>`).join("")}</select></label>
    ${`<div class="grid"><label><b>Mode d'affichage</b><select name="show"><option value="">${g.parent ? "Comme le groupe principal" : `Comme le mode général (${esc(DISPLAYS[getScene().pan.style.display])})`}</option>${Object.entries(DISPLAYS).map(([a, b]) => `<option value="${a}"${g.show === a ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>
      ${g.parent ? "" : `<label><b>Placement quand il est devant</b><select name="zone"><option value="">Comme les Paramètres (${esc(PAN_CHOICES.position[getScene().pan.style.position])})</option>${Object.entries(PAN_CHOICES.position).map(([a, b]) => `<option value="${a}"${g.zone === a ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>`}</div>`}
    <h5>Personnages en bas : réglages de ce groupe <small>(vide = comme les Paramètres)</small></h5>
    <div class="grid">${G_KEYS.map(([k, n, mn, mx, st]) => `<label><b>${esc(n)}</b><input type="number" name="l.${k}" min="${mn}" max="${mx}" step="${st}" value="${o[k] ?? ""}" placeholder="${L[k]}"></label>`).join("")}
      ${G_COLORS.map(([k, n]) => `<label><b>${esc(n)}</b><span class="row"><input type="color" name="l.${k}" value="${esc(o[k] || L[k])}"><label class="cb"><input type="checkbox" name="x.${k}"${o[k] ? "" : " checked"}> comme les Paramètres</label></span></label>`).join("")}
      <label><b>Cadre</b>${frameSelect("l.frame", o.frame || "", L.frame)}</label></div></div>`;
  const r = await DialogV2.prompt({ window: { title: `Personnaliser — ${g.name}`, icon: "fa-solid fa-sliders" }, classes: ["pm-dialog"], position: { width: 520 }, content, rejectClose: false,
    ok: { label: "Enregistrer", icon: "fa-solid fa-check", callback: (ev, btn) => { const f = btn.form.elements; const look = {};
      for (const [k] of G_KEYS) { const v = f[`l.${k}`].value; if (v !== "") look[k] = Number(v); }
      for (const [k] of G_COLORS) if (!f[`x.${k}`].checked) look[k] = f[`l.${k}`].value; if (f["l.frame"].value) look.frame = f["l.frame"].value;
      return { name: f.name.value.trim() || g.name, color: f.nocolor.checked ? "" : f.color.value, gmg: f.gmg ? f.gmg.value : g.gmg, parent: f.parent.value, world: f.world && !f.parent.value ? f.world.value.trim() : "", look, show: f.show ? f.show.value : (g.show || ""), zone: f.zone ? f.zone.value : (g.zone || "") }; } } }).catch(() => null);
  if (!r) return; await updateData(dd => { const x = dd.groups.find(y => y.id === gid); if (!x) return false; Object.assign(x, r); if (x.parent) x.gmg = ""; });
}

/* ── Personnaliser un portrait : nom affiché, image, sprite, emplacement fixe, taille, décalages, couleur du nom, cadre ── */
export async function editPortrait(id) {
  const d = getData(); const a = game.actors.get(id); const n = { ...ensureNpc(d, id) }; const o = n.look || {}; const L = { ...LOOK_DEFAULT, ...(getScene().style.look || {}) };
  const img = n.vnImg || n.img || a?.img || "";
  const content = `<div class="pm-form pm-edit2 pm-editp"><div class="pv${o.crop ? " crop" : ""}"${o.crop ? ` style="aspect-ratio:${Number(o.crop.ar) || L.boxAR || 85} / 100"` : ""}><img src="${esc(img)}" alt=""${o.crop ? ` style="object-position:${Number(o.crop.x) || 0}% ${Number(o.crop.y) || 0}%;transform-origin:${Number(o.crop.x) || 0}% ${Number(o.crop.y) || 0}%;transform:scale(${(Number(o.crop.z) || 100) / 100})"` : ""}></div><div>
    <label><b>Nom affiché</b><input type="text" name="alias" value="${esc(n.alias)}" placeholder="${esc(a?.name || "")}"></label>
    <label><b>Sprite (en pied, fond transparent)</b><span class="row"><input type="text" name="vnImg" value="${esc(n.vnImg || "")}" placeholder="vide = l'image du portrait"><button type="button" data-pick="vnImg">${fa("fa-folder-open")}</button></span></label>
    <label><b>Image du portrait</b><span class="row"><input type="text" name="img" value="${esc(n.img || "")}" placeholder="vide = l'image de l'acteur"><button type="button" data-pick="img">${fa("fa-folder-open")}</button></span></label>
    <div class="grid"><label><b>Emplacement fixe</b><input type="number" name="slot" min="0" max="12" value="${o.slot || 0}"></label><label><b>Taille (%)</b><input type="number" name="scale" min="30" max="250" value="${o.scale ?? 100}"></label>
      <label><b>Décalage gauche / droite (px)</b><input type="number" name="x" value="${o.x ?? 0}"></label><label><b>Décalage haut / bas (px)</b><input type="number" name="y" value="${o.y ?? 0}"></label>
      <label><b>Couleur du nom</b><span class="row"><input type="color" name="nmColor" value="${esc(o.nmColor || L.nmColor)}"><label class="cb"><input type="checkbox" name="xnm"${o.nmColor ? "" : " checked"}> par défaut</label></span></label>
      <label><b>Cadre</b>${frameSelect("frame", o.frame || "", L.frame)}</label>
      <label><b>Couleur du cadre</b><span class="row"><input type="color" name="frColor" value="${esc(o.frColor || L.frColor)}"><label class="cb"><input type="checkbox" name="xfr"${o.frColor ? "" : " checked"}> par défaut</label></span></label></div>
    ${(d.cats || []).length ? `<label><b>Catégorie (couleur dans les panneaux)</b><select name="cat"><option value="">Aucune</option>${d.cats.map(c => `<option value="${esc(c.id)}"${n.cat === c.id ? " selected" : ""}>${esc(c.name || "Sans nom")}</option>`).join("")}</select></label>` : ""}
    <label class="cb"><input type="checkbox" name="revealed"${n.revealed ? " checked" : ""}> Nom visible des joueurs</label>
    <label class="cb"><input type="checkbox" name="noName"${o.noName ? " checked" : ""}> Ne pas afficher de nom</label>
    <label class="cb"><input type="checkbox" name="hidePortrait"${n.hidePortrait ? " checked" : ""}> Silhouette (personnage masqué)</label></div></div>`;
  const r = await DialogV2.prompt({ window: { title: `Personnaliser — ${n.alias || a?.name || "Portrait"}`, icon: "fa-solid fa-sliders" }, classes: ["pm-dialog"], position: { width: 640 }, content, rejectClose: false,
    ok: { label: "Enregistrer", icon: "fa-solid fa-check", callback: (ev, btn) => { const f = btn.form.elements; const look = {};
      const num = k => Number(f[k].value) || 0; if (num("slot") > 0) look.slot = num("slot"); if (num("scale") && num("scale") !== 100) look.scale = num("scale"); if (num("x")) look.x = num("x"); if (num("y")) look.y = num("y");
      if (!f.xnm.checked) look.nmColor = f.nmColor.value; if (f.frame.value) look.frame = f.frame.value; if (!f.xfr.checked) look.frColor = f.frColor.value; if (f.noName.checked) look.noName = true;
      if (o.crop) look.crop = o.crop;   /* 4.3 : le recadrage se règle dans sa propre fenêtre, on le garde */
      return { alias: f.alias.value.trim(), vnImg: f.vnImg.value.trim(), img: f.img.value.trim(), revealed: f.revealed.checked, hidePortrait: f.hidePortrait.checked, look, cat: f.cat ? f.cat.value : (n.cat || "") }; } },
    render: (ev, dlg) => { const el = dlg.element; const pv = el.querySelector(".pv img");
      el.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => { const inp = el.querySelector(`[name="${b.dataset.pick}"]`); new (FP())({ type: "image", current: inp.value, callback: p => { inp.value = p; if (b.dataset.pick === "vnImg" || !el.querySelector('[name="vnImg"]').value) pv.src = p; } }).render(true); })); } }).catch(() => null);
  if (!r) return; await updateData(dd => { Object.assign(ensureNpc(dd, id), r); });
}
