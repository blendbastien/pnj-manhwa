/* Portrait - Manhwa — réglages : fenêtre Paramètres (pour toute la scène), Personnaliser un groupe, Personnaliser un portrait.
   Fenêtre Paramètres : chaque curseur se voit tout de suite à l'écran (aperçu local), et s'enregistre au lâcher. */
import { MOD, GM_SETTINGS, readScene, readData, LOOK_DEFAULT, LOOK_CHOICES, NAME_FONTS, PAN_DEFAULT, PAN_CHOICES, DISPLAYS, uid, getData, updateData, getScene, updateScene, ensureNpc, esc, descendants, pathOf, gmGroupList, lookGroup, customLook } from "./main.js";
import { Stage } from "./stage.js";
import { Panels } from "./panels.js";
import { portraitSliders, bindPortraitPreview } from "./quick.js";
import { byWorld, setByWorld } from "./manager.js";

const AppV2 = foundry.applications.api.ApplicationV2;
const DialogV2 = foundry.applications.api.DialogV2;
const FP = () => foundry.applications.apps.FilePicker.implementation;
const fa = i => `<i class="fa-solid ${i}"></i>`;
/* [clé, libellé, type, min, max, pas, unité] — type : r (curseur), c (couleur), b (case), s (liste) */
const SECTIONS = [
  ["Disposition", "fa-person", "#86e1c8", [
    ["align", "Placement", "p"], ["slotH", "Hauteur", "r", 15, 95, 1, "%"],
    ["gap", "Écart", "r", -200, 160, 2, "px"], ["y", "Depuis le bas", "r", 0, 400, 5, "px"],
    ["spriteFit", "Image", "s"], ["boxAR", "Largeur en mode Rempli (% de la hauteur)", "r", 40, 160, 5, "%"],
    ["spriteY", "Décalage haut / bas", "r", -200, 200, 2, "px"]
  ]],
  ["Emplacements et repli", "fa-table-columns", "#8fd3ff", [["count", "Cases fixes (0 = automatique)", "r", 0, 12, 1, ""], ["slotW", "Largeur des cases", "r", 100, 700, 10, "px"], ["fold", "Mode Dépli", "b"], ["foldOpen", "Déplier à l’arrivée depuis la colonne", "b"], ["side", "Marge à gauche", "r", 0, 500, 5, "px"]]],
  ["Cadre", "fa-vector-square", "#bfe6ff", [["frame", "Cadre", "s"], ["radius", "Arrondi", "r", 0, 60, 1, "px"], ["frW", "Épaisseur", "r", 0, 12, 1, "px"], ["frColor", "Couleur", "c"], ["frOp", "Opacité du cadre", "r", 0, 100, 5, "%"], ["frGlow", "Lueur", "r", 0, 100, 5, "%"], ["frBg", "Fond derrière l'image", "r", 0, 95, 5, "%"]]],
  ["Miroir", "fa-water", "#9fd8e8", [["mirror", "Reflet au sol", "b"], ["mirrorH", "Hauteur du reflet", "r", 0, 25, 1, "%"], ["mirrorOp", "Opacité du reflet", "r", 0, 70, 1, "%"]]],
  ["Prise de parole", "fa-microphone", "#ff9ec7", [["accent", "Couleur de l'orateur", "c"], ["glow", "Lueur de l'orateur", "r", 0, 100, 5, "%"], ["sink", "Retrait des autres portraits", "r", 0, 30, 1, "%"], ["op", "Opacité de ceux qui ne parlent pas", "r", 0, 100, 5, "%"], ["idleOp", "Opacité de tous quand personne ne parle", "r", 0, 100, 5, "%"], ["dim", "Assombrissement des autres", "r", 0, 80, 5, "%"], ["sc", "Taille des autres", "r", 60, 100, 1, "%"], ["dur", "Durée des transitions", "r", 0, 1500, 50, " ms"]]],
  ["Noms", "fa-signature", "#c9b6ff", [["nmPos", "Position", "s"], ["nmFont", "Police", "s"], ["nmSize", "Taille", "r", 10, 48, 1, "px"], ["nmColor", "Couleur", "c"], ["nmPlate", "Trait fin sous le nom", "b"], ["nmOp", "Opacité", "r", 0, 100, 5, "%"], ["nmX", "Décalage gauche / droite", "r", -200, 200, 2, "px"], ["nmY", "Décalage haut / bas", "r", -200, 200, 2, "px"], ["nmOthers", "Nom de ceux qui ne parlent pas", "b"]]]
];
/* 4.4 — onglet Panneaux : mêmes champs, rangés dans scene.pan.style ; t = texte */
const PAN_SECTIONS = [
  ["Disposition", "fa-table-cells-large", "#86e1c8", [["position", "Placement", "p"], ["size", "Taille", "r", 40, 240, 4, "px"], ["gap", "Écart", "r", 0, 24, 1, "px"], ["compact", "Panneaux compacts", "b"]]],
  ["Affichage", "fa-table-cells-large", "#8fd3ff", [["title", "Titre au-dessus des panneaux", "t"], ["fit", "Réduire les panneaux pour qu'ils tiennent à l'écran", "b"]]],
  ["Thème", "fa-palette", "#ffd38a", [["theme", "Thème", "s"], ["accent", "Couleur d'accent (thème Personnalisé)", "c"], ["bg", "Fond des panneaux", "b"], ["groups", "Titre des groupes", "b"]]],
  ["Cadres", "fa-vector-square", "#bfe6ff", [["frame", "Forme", "s"], ["ratio", "Proportions", "s"], ["border", "Bordure", "r", 0, 8, 1, "px"], ["radius", "Arrondi", "r", 0, 40, 1, "px"]]],
  ["Noms", "fa-signature", "#c9b6ff", [["names", "Position", "s"], ["font", "Police", "s"], ["nmBg", "Fond du nom", "s"], ["nmBgc", "Couleur du fond", "c"], ["nmTc", "Couleur du texte", "c"], ["nmW", "Graisse", "s"], ["nmSize", "Taille", "s"]]],
  ["Orateur", "fa-microphone", "#ff9ec7", [["dim", "Assombrir ceux qui ne parlent pas", "b"]]],
  ["Panneau unique", "fa-object-group", "#9fd8e8", [["merge", "Réunir tous les groupes dans un seul panneau", "s"], ["mergeAt", "Automatique : au-delà de", "r", 2, 60, 1, " portraits"], ["separators", "Séparer les groupes dans le panneau unique", "b"]]],
  ["Sous-groupes", "fa-layer-group", "#a8e6a1", [["subMode", "Défilement", "s"]]]
];
/* Paramètres de la régie. Chaque onglet n'affiche que les champs qu'il modifie. */
const PLACES = { align: { left: "Gauche", center: "Centre", right: "Droite" }, position: { left: "Gauche", top: "Haut", middle: "Milieu", bottom: "Bas", right: "Droite" } };
const GENERAL = [
  ["Prise de parole", "fa-microphone", "#86e1c8", ["gmClickSpeaker", "sound", "soundVolume"]],
  ["Panneaux des joueurs", "fa-users", "#b9d1ff", ["personalLayout"]],
  ["Interface Foundry", "fa-desktop", "#d9bce9", ["hideHotbar", "hidePlayers"]],
  ["Montrer l’image", "fa-image", "#ffd38a", ["xSelf", "xDim", "xBlur", "xSfxDir"]]
];
// Les imports de main.js sont disponibles après le démarrage du module.
const choices = k => k === "nmFont" ? NAME_FONTS : LOOK_CHOICES[k];
const options = (scope, k) => scope === "general" ? GM_SETTINGS[k].choices
  : scope === "panels" ? (k === "font" ? NAME_FONTS : PAN_CHOICES[k]) : choices(k);
const styleOf = (scope, s = readScene()) => scope === "panels" ? s.pan.style : s.style.look;
const engine = scope => scope === "panels" ? Panels : Stage;
const castVal = el => el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value.trim();
const printVal = (k, v, unit) => k === "soundVolume" ? `${Math.round(100 * v)}%` : `${v}${unit}`;
// En pause, aucun portrait n'est diffusé et le MJ peut régler la hauteur générale.
function heightGroup() {
  const scene = readScene();
  const group = scene.active ? lookGroup(scene) : null;
  return customLook(group, "slotH") ? group : null;
}

function saveGroupHeight(id, height) {
  return updateData(data => {
    const group = data.groups.find(g => g.id === id);
    if (!customLook(group, "slotH") || group.look.slotH === height) return false;
    if (height == null) delete group.look.slotH;
    else group.look.slotH = height;
  });
}
function generalField(k) {
  const { name, range, type, choices } = GM_SETTINGS[k];
  return range ? [k, name, "r", range.min, range.max, range.step] : [k, name, type === Boolean ? "b" : choices ? "s" : "t"];
}

// La couleur reste l'unique donnée partagée. Les nuances ouvertes sont locales.
const COLORS = [
  ["Perle", "#f2f4fb"], ["Argent", "#a4b7ce"], ["Ardoise", "#657993"], ["Encre", "#344259"],
  ["Rubis", "#ee6377"], ["Corail", "#ff9476"], ["Ambre", "#ffc465"], ["Citron", "#f0e78c"],
  ["Anis", "#abd87f"], ["Jade", "#53ca98"], ["Menthe", "#86e1c8"], ["Lagon", "#4fcde0"],
  ["Glace", "#bfe6ff"], ["Azur", "#659dff"], ["Iris", "#a38afb"], ["Orchidée", "#ee91cc"]
];
function swatch(hex, label, active) {
  const title = esc(`${label} · ${hex.toUpperCase()}`);
  return `<button type="button" data-a="swatch" data-color="${hex}" style="--swatch:${hex}"
    title="${title} · Clic droit pour les nuances" aria-label="${title}" aria-pressed="${hex === active}"></button>`;
}
function paletteHTML(key, attrs, value) {
  const label = key === "frColor" ? "Couleur du cadre" : "Couleur de l’orateur";
  const active = /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : LOOK_DEFAULT[key];
  return `<div class="pm-f pm-palette" data-palette="${key}" role="group" aria-label="${label}">
    <div class="pm-color-tools">
      <span>${label}</span>
      <label class="pm-custom" title="Choisir une couleur personnalisée">
        <input type="color" ${attrs} value="${active}" aria-label="${label} personnalisée">
        <output>${active.toUpperCase()}</output>
      </label>
      <button type="button" data-a="shades" aria-controls="pm-tones-${key}" aria-expanded="false">Nuances ${fa("fa-chevron-down")}</button>
    </div>
    <div class="pm-tones">
      <div class="pm-swatches">
        ${COLORS.map(([name, hex]) => swatch(hex, name, active)).join("")}
      </div>
      <div id="pm-tones-${key}" class="pm-shades" role="group" aria-label="Nuances" hidden></div>
    </div>
  </div>`;
}
function updatePalette(input) {
  const palette = input.closest(".pm-palette");
  if (!palette) return;
  const value = input.value;
  palette.querySelector("output").textContent = value.toUpperCase();
  for (const b of palette.querySelectorAll("[data-color]")) {
    b.setAttribute("aria-pressed", String(b.dataset.color === value));
  }
}
function shadesOf(hex) {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c, 16));
  const mix = (end, amount) => "#" + rgb.map(c =>
    Math.round(c + (end - c) * amount).toString(16).padStart(2, "0")).join("");
  // Les extrêmes personnalisés (blanc pur, noir pur) n'ont qu'un côté utile.
  const light = Math.min(...rgb) < 245, dark = Math.max(...rgb) > 10;
  const n = light && dark ? 4 : 8;
  const steps = Array.from({ length: n }, (_, i) => (i + 1) * .8 / n);
  return [...(light ? steps.map(t => mix(255, t)).reverse() : []), ...(dark ? steps.map(t => mix(0, t)) : [])];
}
function toggleShades(palette, base) {
  const row = palette.querySelector(".pm-shades");
  const input = palette.querySelector("input");
  const open = row.hidden || !!base && row.dataset.base !== base;
  const toggle = palette.querySelector("[data-a=shades]");
  toggle.setAttribute("aria-expanded", String(open));
  row.hidden = !open;
  for (const b of palette.querySelectorAll(".pm-swatches [data-origin]")) b.removeAttribute("data-origin");
  if (!open) return;
  // Rouvrir une rangée après avoir choisi l'une de ses nuances garde le même dégradé.
  base ||= row.querySelector('[aria-pressed="true"]') ? row.dataset.base : input.value;
  row.dataset.base = base;
  const anchor = palette.querySelector(`.pm-swatches [data-color="${base}"]`);
  anchor?.setAttribute("data-origin", "");
  const name = anchor?.getAttribute("aria-label") || base.toUpperCase();
  row.setAttribute("aria-label", `Nuances de ${name}`);
  row.innerHTML = shadesOf(base).map(hex => swatch(hex, "Nuance", input.value)).join("");
}

function fieldHTML(scope, spec) {
  const [k, label, t, min, max, step, unit = ""] = scope === "general" ? generalField(spec) : spec;
  const v = scope === "general" ? game.settings.get(MOD, k) : styleOf(scope)[k];
  const attrs = `data-sc="${scope}" data-k="${k}" data-t="${t}"`;
  const name = `<span>${esc(label)}</span>`;
  if (scope === "vn" && (k === "frColor" || k === "accent")) return paletteHTML(k, attrs, v);
  if (t === "p") {
    const buttons = Object.entries(PLACES[k]).map(([a, n]) =>
      `<button type="button" data-a="place" data-p="${k}" data-v="${a}" aria-pressed="${a === v}">${esc(n)}</button>`).join("");
    return `<div class="pm-f">${name}<span class="pm-seg" role="group" aria-label="${esc(label)}">${buttons}</span></div>`;
  }
  if (k === "sound") return `<div class="pm-f"><label for="pm-sound">${esc(label)}</label><div class="pm-path">
    <input id="pm-sound" type="text" ${attrs} value="${esc(v)}" placeholder="Aucun son">
    <button type="button" data-a="sound" aria-label="Choisir le fichier audio">${fa("fa-folder-open")}</button></div></div>`;
  if (t === "b") return `<label class="pm-f cb"><input type="checkbox" ${attrs}${v ? " checked" : ""}>${name}</label>`;
  if (t === "r") {
    const height = scope === "vn" && k === "slotH";
    const slider = `<label class="pm-f range">${name}<input type="range" ${attrs} data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${esc(v)}"><output>${esc(printVal(k, v, unit))}</output></label>`;
    return height ? `${slider}<div class="pm-height-source" id="pm-height-source" hidden>
      <span></span><button type="button" data-a="inherit-height"></button>
    </div>` : slider;
  }
  if (t === "t" || t === "c") return `<label class="pm-f">${name}<input type="${t === "c" ? "color" : "text"}" ${attrs} value="${esc(v)}"></label>`;
  const list = Object.entries(options(scope, k)).map(([a,b]) => `<option value="${esc(a)}"${a === v ? " selected" : ""}>${esc(b)}</option>`).join("");
  return `<label class="pm-f">${name}<select ${attrs}>${list}</select></label>`;
}

function categoriesHTML() {
  const rows = readData().cats.map(c => `<div class="pm-catrow" data-cat="${esc(c.id)}">
    <input type="text" data-ck="name" aria-label="Nom de catégorie" value="${esc(c.name)}" placeholder="Nom">
    <input type="color" data-ck="color" aria-label="Couleur" value="${esc(c.color || "#5ef0ff")}">
    <select data-ck="font" aria-label="Police"><option value="">Police des panneaux</option>${Object.entries(NAME_FONTS).map(([a, b]) => `<option value="${a}"${a === c.font ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>
    <button type="button" data-a="catdel" aria-label="Supprimer la catégorie ${esc(c.name)}">${fa("fa-trash")}</button>
  </div>`).join("");
  return `<section class="pm-cats"><h4>${fa("fa-tags")} Catégories de portraits</h4>${rows}
    <button type="button" data-a="catadd">${fa("fa-plus")} Ajouter une catégorie</button></section>`;
}

export class StyleApp extends AppV2 {
  static instance = null;
  static DEFAULT_OPTIONS = { id: "pm-style", classes: ["pm-manager", "pm-styleapp"], window: { title: "Portrait — Paramètres", icon: "fa-solid fa-gear", resizable: true }, position: { width: 610, height: 640 } };
  tab = "general";
  constructor(...args) {
    // Foundry appelle le constructeur directement depuis son menu de configuration.
    if (StyleApp.instance) return StyleApp.instance;
    super(...args);
    StyleApp.instance = this;
  }
  static open(tab = null) {
    if (!game.user.isGM) return;
    const app = StyleApp.instance ?? new StyleApp();
    if (["general", "panels", "vn"].includes(tab)) app.tab = tab;
    if (app.rendered) app.bringToFront();
    return app.render(true);
  }
  _onClose() {
    StyleApp.instance = null;
    this.clearPreview();
  }
  clearPreview() {
    cancelAnimationFrame(this._previewFrame);
    this._editing = null;
    if (Stage._preview) Stage.preview(null);
    if (Panels._preview) Panels.preview(null);
  }
  // La scène choisit le groupe, les données du groupe peuvent imposer la hauteur.
  // Actualiser ce champ seul, même lorsque le style général est resté identique.
  syncHeight(root = this.element) {
    const input = root.querySelector('[data-k="slotH"]');
    if (!input || input === this._editing) return;
    const group = heightGroup();
    const base = readScene().style.look.slotH;
    const value = group ? group.look.slotH : base;
    const owner = group?.id ?? "";
    if (input.value !== String(value)) input.value = String(value);
    const output = input.nextElementSibling;
    if (output.textContent !== `${value}%`) output.textContent = `${value}%`;
    if (input.dataset.owner === owner && !group) return;
    const hint = root.querySelector(".pm-height-source");
    if (input.dataset.owner !== owner) {
      input.dataset.owner = owner;
      hint.hidden = !group;
      if (group) input.setAttribute("aria-describedby", "pm-height-source");
      else input.removeAttribute("aria-describedby");
    }
    if (!group) return;
    const label = `Groupe · ${group.name}`;
    const action = `Utiliser la hauteur générale (${base} %)`;
    const button = hint.querySelector("button");
    if (hint.firstElementChild.textContent !== label) hint.firstElementChild.textContent = label;
    if (button.textContent !== action) button.textContent = action;
  }
  // Une entrée en scène ou un changement d'orateur ne reconstruit pas le formulaire.
  sync(key) {
    if (!this.rendered) return;
    if (this.tab === "vn" && key !== "general") this.syncHeight();
    if (key === "data") {
      if (this.tab === "panels" && JSON.stringify(readData().cats) !== this._cats) this.render();
      return;
    }
    const general = this.tab === "general";
    if ((key === "general") !== general) return;
    const scope = this.tab, current = general ? null : styleOf(scope);
    if (!general && this._style === JSON.stringify(current)) return;
    this._style = JSON.stringify(current);
    for (const t of this.element.querySelectorAll(".pm-sty [data-k]")) {
      const k = t.dataset.k;
      if (t === this._editing || t.dataset.sc !== scope || k === "slotH") continue;
      const v = general ? game.settings.get(MOD, k) : current[k];
      if (t.type === "checkbox") t.checked = !!v;
      else if (t.value !== String(v)) {
        t.value = String(v);
        if (t.type === "color") updatePalette(t);
      }
      if (t.type === "range") t.nextElementSibling.textContent = printVal(k, v, t.dataset.unit);
    }
    for (const t of this.element.querySelectorAll(".pm-sty [data-p]")) {
      if (current) t.setAttribute("aria-pressed", String(current[t.dataset.p] === t.dataset.v));
    }
  }
  async _renderHTML() {
    if (!game.user.isGM) return "";
    const scope = this.tab;
    const tabs = [["general", "Général", "fa-sliders"], ["vn", DISPLAYS.vn, "fa-person"], ["panels", DISPLAYS.panels, "fa-table-cells-large"]];
    this._style = scope === "general" ? null : JSON.stringify(styleOf(scope));
    this._cats = scope === "panels" ? JSON.stringify(readData().cats) : "";
    const sections = scope === "general" ? GENERAL : scope === "panels" ? PAN_SECTIONS : SECTIONS;
    return `<div class="pm-sty" data-scope="${scope}">
      <nav class="pm-stabs" aria-label="Paramètres de la régie">
        ${tabs.map(([k, label, ic]) => `<button type="button" data-a="tab" data-tab="${k}" aria-pressed="${scope === k}">${fa(ic)} ${esc(label)}</button>`).join("")}
      </nav>
      <div class="pm-options">
        ${sections.map(([title, ic, color, fields]) => `<section style="--sc:${color}"><h4>${fa(ic)} ${esc(title)}</h4>${fields.map(f => fieldHTML(scope, f)).join("")}</section>`).join("")}
        ${scope === "panels" ? categoriesHTML() : ""}
        ${scope === "general" ? "" : `<button type="button" data-a="reset">${fa("fa-rotate-left")} Réinitialiser « ${esc(DISPLAYS[scope])} »</button>`}
      </div>
    </div>`;
  }
  _replaceHTML(markup, content) {
    const prev = content.querySelector(".pm-sty");
    const top = prev?.dataset.scope === this.tab ? prev.querySelector(".pm-options").scrollTop : 0;
    content.innerHTML = markup;
    const root = content.querySelector(".pm-sty");
    if (!root) return;
    root.querySelector(".pm-options").scrollTop = top;
    root.addEventListener("input", ev => this.input(ev.target));
    root.addEventListener("change", ev => this.change(ev.target));
    root.addEventListener("click", ev => this.click(ev.target.closest("[data-a]")));
    if (this.tab !== "vn") return;
    this.syncHeight(root);
    root.addEventListener("contextmenu", ev => {
      const b = ev.target.closest("[data-a=swatch], .pm-custom input[type=color]");
      if (!b) return;
      ev.preventDefault();
      ev.stopPropagation();
      const palette = b.closest(".pm-palette");
      toggleShades(palette, b.dataset.color || b.value);
      (b.isConnected ? b : palette.querySelector("[data-a=shades]")).focus({ preventScroll: true });
    });
    root.addEventListener("keydown", ev => {
      if (ev.key !== "Escape") return;
      const palette = ev.target.closest(".pm-palette");
      if (!palette?.querySelector(".pm-shades:not([hidden])")) return;
      ev.preventDefault();
      ev.stopPropagation();
      toggleShades(palette);
      palette.querySelector("[data-a=shades]").focus({ preventScroll: true });
    });
  }
  input(t) {
    const { k, sc, unit } = t.dataset;
    if (!k || !game.user.isGM) return;
    this._editing = t;
    const v = castVal(t);
    if (t.type === "color") updatePalette(t);
    if (t.type === "range") t.nextElementSibling.textContent = printVal(k, v, unit);
    if (sc !== "general" && ["range", "color", "text"].includes(t.type)) {
      cancelAnimationFrame(this._previewFrame);
      this._previewFrame = requestAnimationFrame(() => {
        if (this._editing === t && t.isConnected) engine(sc).preview({ [k]: v });
      });
    }
  }
  async saveGeneral(k, v) {
    if (!game.user.isGM || !Object.hasOwn(GM_SETTINGS, k) || game.settings.get(MOD, k) === v) return;
    try { await game.settings.set(MOD, k, v); }
    catch (error) {
      console.error(MOD, error);
      ui.notifications.error("Impossible d’enregistrer ce réglage.");
      this.sync("general");
    }
  }
  change(t) {
    if (!game.user.isGM) return;
    const { k, sc, ck } = t.dataset;
    if (ck) {
      const id = t.closest("[data-cat]").dataset.cat;
      // Un changement de nom ou de couleur conserve le focus du champ suivant.
      return updateData(d => {
        const cat = d.cats.find(c => c.id === id);
        if (!cat) return false;
        cat[ck] = t.value.trim();
        this._cats = JSON.stringify(d.cats);
      });
    }
    if (!k) return;
    cancelAnimationFrame(this._previewFrame);
    this._editing = null;
    const v = castVal(t);
    if (sc === "general") return this.saveGeneral(k, v);
    if (t.type === "color") updatePalette(t);
    const target = engine(sc);
    const preview = target._preview;
    target._preview = null;
    if (sc === "vn" && k === "slotH") {
      const group = heightGroup();
      const owner = group?.id ?? "";
      if (t.dataset.owner !== owner) {
        // Le groupe a changé en plein glissement. Ne jamais modifier son successeur.
        if (preview) target.refresh();
        this.syncHeight();
        return ui.notifications.info("Le groupe affiché a changé. La hauteur du nouveau groupe a été conservée.");
      }
      if (owner) {
        if (Number(group.look.slotH) !== v) return saveGroupHeight(owner, v);
        if (preview) target.refresh();
        return this.syncHeight();
      }
    }
    if (styleOf(sc)[k] === v) {
      if (preview) target.refresh();
      return;
    }
    return updateScene(s => { styleOf(sc, s)[k] = v; });
  }
  async click(b) {
    if (!b || !game.user.isGM) return;
    const { a, p, v, tab } = b.dataset;
    const scope = this.tab;
    if (a === "inherit-height" && scope === "vn") {
      const id = this.element.querySelector('[data-k="slotH"]').dataset.owner;
      if (!id || id !== heightGroup()?.id) return this.syncHeight();
      this.clearPreview();
      return saveGroupHeight(id, null);
    }
    if (a === "shades") return toggleShades(b.closest(".pm-palette"));
    if (a === "swatch") {
      const palette = b.closest(".pm-palette");
      const input = palette.querySelector("input");
      input.value = b.dataset.color;
      const row = palette.querySelector(".pm-shades");
      if (!row.hidden && !row.contains(b) && row.dataset.base !== input.value) toggleShades(palette, input.value);
      return this.change(input);
    }
    if (a === "tab" && scope !== tab) {
      this.clearPreview();
      this.tab = tab;
      return this.render();
    }
    if (a === "place" && styleOf(scope)[p] !== v) return updateScene(s => { styleOf(scope, s)[p] = v; });
    if (a === "sound") return new (FP())({
      type: GM_SETTINGS.sound.filePicker, current: game.settings.get(MOD, "sound"),
      callback: path => this.saveGeneral("sound", path)
    }).render(true);
    if (a === "catadd") return updateData(d => { d.cats.push({ id: uid(), name: "", color: "#5ef0ff", font: "", icon: "fa-tag" }); });
    if (a === "catdel") {
      const id = b.closest("[data-cat]").dataset.cat;
      return updateData(d => {
        d.cats = d.cats.filter(x => x.id !== id);
        for (const n of Object.values(d.npcs || {})) if (n.cat === id) n.cat = "";
      });
    }
    if (a === "reset" && scope !== "general") {
      const ok = await DialogV2.confirm({ window: { title: "Paramètres par défaut" }, classes: ["pm-dialog"],
        content: `<p>Réinitialiser la disposition et le style de « ${esc(DISPLAYS[scope])} » ?</p>`, rejectClose: false }).catch(() => false);
      if (!ok) return;
      this.clearPreview();
      return updateScene(s => {
        if (scope === "panels") s.pan.style = { ...PAN_DEFAULT, display: s.pan.style.display };
        else s.style.look = { ...LOOK_DEFAULT };
      });
    }
  }
}


// Enregistrer uniquement les champs du dialogue. Le recadrage et les éventuels
// réglages d’extensions ont leur propre cycle d’édition.
function applyCustom(target, changes, keys) {
  const { look, ...other } = changes;
  Object.assign(target, other);
  for (const key of keys) delete target.look[key];
  Object.assign(target.look, look);
}

/* ── Personnaliser un groupe : nom, couleur, Groupe MJ, rattachement, et ses propres réglages d'affichage (vide = comme les Paramètres) ── */
const G_KEYS = [["slotH", "Hauteur des personnages (% écran)", 15, 95, 1], ["gap", "Écart (px)", -200, 160, 2], ["count", "Emplacements fixes : nombre", 0, 12, 1], ["slotW", "Largeur des cases (px)", 100, 700, 10]];
const G_COLORS = [["frColor", "Couleur du cadre"], ["accent", "Couleur de l'orateur"]];
const frameSelect = (name, cur, def) => `<select name="${name}"><option value="">Comme les Paramètres (${esc(choices("frame")[def] || def)})</option>${Object.entries(choices("frame")).map(([a, b]) => `<option value="${a}"${a === cur ? " selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
export async function editGroup(gid) {
  const d = getData(); const g = d.groups.find(x => x.id === gid); if (!g) return; const L = { ...LOOK_DEFAULT, ...(getScene().style.look || {}) }; const o = g.look || {};
  const worlds = [...new Set(d.groups.map(x => x.world).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr")); const banned = new Set([gid, ...descendants(d, gid).map(x => x.g.id)]); const GG = [...gmGroupList()];
  if (g.gmg && !GG.some(x => x.id === g.gmg)) GG.push({ id: g.gmg, name: "Groupe MJ indisponible (conservé)" });
  const content = `<div class="pm-form pm-edit2">
    <label><b>Nom</b><input type="text" name="name" value="${esc(g.name)}"></label>
    <div class="row"><label><b>Couleur</b><input type="color" name="color" value="${esc(g.color || "#9fb0d4")}"></label><label class="cb"><input type="checkbox" name="nocolor"${g.color ? "" : " checked"}> sans couleur</label></div>
    ${g.parent ? "" : `<label><b>Réservé à un Groupe MJ</b><select name="gmg"><option value="">Tous les joueurs</option>${GG.map(x => `<option value="${esc(x.id)}"${g.gmg === x.id ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>`}
    ${g.parent ? "" : `<label><b>Monde</b><input type="text" name="world" value="${esc(g.world)}" list="pm-worlds" placeholder="aucun"><datalist id="pm-worlds">${worlds.map(w => `<option value="${esc(w)}"></option>`).join("")}</datalist></label>`}
    <label><b>Rattaché à</b><select name="parent"><option value="">— groupe principal —</option>${d.groups.filter(x => !banned.has(x.id)).map(x => `<option value="${esc(x.id)}"${g.parent === x.id ? " selected" : ""}>${esc(pathOf(d, x.id).join(" › "))}</option>`).join("")}</select></label>
    ${g.parent ? "" : `<label><b>Placement du panneau</b><select name="zone"><option value="">Comme les Paramètres (${esc(PAN_CHOICES.position[getScene().pan.style.position])})</option>${Object.entries(PAN_CHOICES.position).map(([a, b]) => `<option value="${a}"${g.zone === a ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>`}
    <h5>Personnages en bas : réglages de ce groupe <small>(vide = comme les Paramètres)</small></h5>
    <div class="grid">${G_KEYS.map(([k, n, mn, mx, st]) => `<label><b>${esc(n)}</b><input type="number" name="l.${k}" min="${mn}" max="${mx}" step="${st}" value="${esc(o[k])}" placeholder="${esc(L[k])}"></label>`).join("")}
      ${G_COLORS.map(([k, n]) => `<label><b>${esc(n)}</b><span class="row"><input type="color" name="l.${k}" value="${esc(o[k] || L[k])}"><label class="cb"><input type="checkbox" name="x.${k}"${o[k] ? "" : " checked"}> comme les Paramètres</label></span></label>`).join("")}
      <label><b>Cadre</b>${frameSelect("l.frame", o.frame || "", L.frame)}</label></div></div>`;
  const r = await DialogV2.prompt({ window: { title: `Personnaliser — ${g.name}`, icon: "fa-solid fa-sliders" }, classes: ["pm-dialog"], position: { width: 520 }, content, rejectClose: false,
    ok: { label: "Enregistrer", icon: "fa-solid fa-check", callback: (ev, btn) => { const f = btn.form.elements; const look = {};
      for (const [k] of G_KEYS) { const v = f[`l.${k}`].value; if (v !== "") look[k] = Number(v); }
      for (const [k] of G_COLORS) if (!f[`x.${k}`].checked) look[k] = f[`l.${k}`].value; if (f["l.frame"].value) look.frame = f["l.frame"].value;
      return { name: f.name.value.trim() || g.name, color: f.nocolor.checked ? "" : f.color.value, gmg: f.gmg ? f.gmg.value : g.gmg, parent: f.parent.value, world: f.world && !f.parent.value ? f.world.value.trim() : "", look, zone: f.zone ? f.zone.value : (g.zone || "") }; } } }).catch(() => null);
  if (!r) return;
  await updateData(dd => {
    const x = dd.groups.find(y => y.id === gid);
    if (!x) return false;
    applyCustom(x, r, [...G_KEYS, ...G_COLORS, ["frame"]].map(([key]) => key));
    if (x.parent) x.gmg = "";
  });
  if (r.world && r.world !== g.world && !byWorld()) await setByWorld(true);
}

/* ── Personnaliser un portrait : nom affiché, image, sprite, emplacement fixe, taille, décalages, couleur du nom, cadre ── */
export async function editPortrait(id) {
  const d = getData(); const a = game.actors.get(id); const n = { ...ensureNpc(d, id) }; const o = n.look || {}; const L = { ...LOOK_DEFAULT, ...(getScene().style.look || {}) };
  const img = n.vnImg || n.img || a?.img || "";
  const content = `<div class="pm-form pm-edit2 pm-editp"><div class="pv${o.crop ? " crop" : ""}"${o.crop ? ` style="aspect-ratio:${Number(o.crop.ar) || L.boxAR || 85} / 100"` : ""}><img src="${esc(img)}" alt=""${o.crop ? ` style="object-position:${Number(o.crop.x) || 0}% ${Number(o.crop.y) || 0}%;transform-origin:${Number(o.crop.x) || 0}% ${Number(o.crop.y) || 0}%;transform:scale(${(Number(o.crop.z) || 100) / 100})"` : ""}></div><div>
    <label><b>Nom affiché</b><input type="text" name="alias" value="${esc(n.alias)}" placeholder="${esc(a?.name || "")}"></label>
    <label><b>Sprite (en pied, fond transparent)</b><span class="row"><input type="text" name="vnImg" value="${esc(n.vnImg || "")}" placeholder="vide = l'image du portrait"><button type="button" data-pick="vnImg">${fa("fa-folder-open")}</button></span></label>
    <label><b>Image du portrait</b><span class="row"><input type="text" name="img" value="${esc(n.img || "")}" placeholder="vide = l'image de l'acteur"><button type="button" data-pick="img">${fa("fa-folder-open")}</button></span></label>
    <div class="grid">${portraitSliders(o)}</div>
    <div class="grid">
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
      return { alias: f.alias.value.trim(), vnImg: f.vnImg.value.trim(), img: f.img.value.trim(), revealed: f.revealed.checked, hidePortrait: f.hidePortrait.checked, look, cat: f.cat ? f.cat.value : (n.cat || "") }; } },
    render: (ev, dlg) => { const el = dlg.element; bindPortraitPreview(el, id); const pv = el.querySelector(".pv img");
      el.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => { const inp = el.querySelector(`[name="${b.dataset.pick}"]`); new (FP())({ type: "image", current: inp.value, callback: p => { inp.value = p; if (b.dataset.pick === "vnImg" || !el.querySelector('[name="vnImg"]').value) pv.src = p; } }).render(true); })); } }).catch(() => null);
  if (!r) { Stage.refresh(); return; }
  await updateData(dd => {
    applyCustom(ensureNpc(dd, id), r, ["slot", "scale", "x", "y", "nmColor", "frame", "frColor", "noName"]);
  });
}
