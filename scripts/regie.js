/* Régie MJ. Le filtre, la vue et le choix du spectateur restent locaux.
   Les actions de jeu passent par les mêmes fonctions que la vue Groupes. */
import { readData, readScene, updateData, descendants, pathOf, sceneGroup, npcView, showOf, esc } from "./main.js";
import { toggleShown, removeEverywhere, toggleSpeaker, showGroup, groupMenu, portraitMenu,
  byWorld, worldsOf, addActors } from "./manager.js";
import { thumbs, releaseThumbs } from "./sharp.js";
import { previewHTML, picture } from "./regie-preview.js";

const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
const modes = { vn: "En bas", panels: "Devant", both: "Les deux" };
const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

function groupOptions(d, current) {
  const roots = d.groups.filter(g => !g.parent);
  const option = g => `<option value="${esc(g.id)}"${g.id === current ? " selected" : ""}>${esc(pathOf(d, g.id).join(" › "))}</option>`;
  const branch = r => option(r) + descendants(d, r.id).map(x => option(x.g)).join("");
  if (!byWorld()) return roots.map(branch).join("");
  return [...worldsOf(d), ""].map(w => {
    const group = roots.filter(r => (r.world || "") === w).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
    return group.length ? `<optgroup label="${esc(w || "Sans monde")}">${group.map(branch).join("")}</optgroup>` : "";
  }).join("");
}

function marks(v) {
  const tag = (label, glyph) => `<i class="fa-solid fa-${glyph}" role="img" aria-label="${label}"></i>`;
  return (v.revealed ? "" : tag("Nom masqué", "eye-slash")) + (v.hidePortrait ? tag("Silhouette", "user-secret") : "");
}

function stageCard(v) {
  const name = esc(v.realName);
  return `<article class="pm-t rg-card" data-id="${esc(v.id)}">
    ${picture(v.sprite, v.look.crop)}
    <div class="rg-name"><span>${name}</span>${marks(v)}</div>
    <button type="button" data-a="speak" aria-label="Parole de ${name}">${icon("microphone")}</button>
    <button type="button" data-a="exit" aria-label="Retirer ${name} de la scène">${icon("xmark")}</button>
  </article>`;
}

function reserveCard(v) {
  return `<div class="pm-t rg-member" data-id="${esc(v.id)}" draggable="true">
    <button type="button" data-a="enter" aria-label="Faire entrer ${esc(v.realName)}"${v.exists ? "" : " disabled"}>
      ${picture(v.sprite, v.look.crop)}<span>${esc(v.realName)}</span>${marks(v)}${icon("plus")}
    </button>
  </div>`;
}

/* Réutiliser les nœuds en place, y compris les images et le focus des boutons.
   Une prise de parole seule ne doit pas recharger toute la galerie. */
function reconcile(row, views, template, size) {
  const old = new Map(Array.from(row.children, node => [node.dataset.id, node]));
  const wanted = new Set(views.map(v => v.id));
  for (const [id, node] of old) if (!wanted.has(id)) { releaseThumbs(node); node.remove(); }
  let next = row.firstElementChild;
  for (const v of views) {
    let node = old.get(v.id);
    if (!node) {
      const t = document.createElement("template");
      t.innerHTML = template(v);
      node = t.content.firstElementChild;
      thumbs(node, size);
    }
    if (node !== next) row.insertBefore(node, next);
    next = node.nextElementSibling;
  }
}

export class Regie {
  constructor(manager, action) {
    this.manager = manager;
    this.action = action;
    this.preview = false;
    this.audience = "";
    this.hold = false;
  }

  html(d, s) {
    if (this.preview) return `<div class="pm-regie"><div class="rg-audience">${previewHTML(d, s, this.audience)}</div></div>`;
    const gid = this.manager.groupId;
    return `<div class="pm-regie">
      <header class="rg-bar">
        <strong>Régie</strong>
        <button type="button" data-a="live"></button>
        <div class="rg-tools">
          <button type="button" data-a="nospk" aria-label="Fin de parole">${icon("microphone-slash")}<span>Fin de parole</span></button>
          <button type="button" data-a="preview" aria-label="Vue joueurs">${icon("eye")}<span>Vue joueurs</span></button>
          <button type="button" data-a="classic" aria-label="Groupes et vue classique">${icon("folder-open")}<span>Groupes</span></button>
          <button type="button" data-a="montrer" aria-label="Montrer l’image">${icon("image")}<span>Montrer l’image</span></button>
          <button type="button" data-a="style" aria-label="Paramètres">${icon("gear")}</button>
        </div>
      </header>
      <section class="rg-screen">
        <div class="rg-line"><strong class="rg-kicker"></strong>
          <div class="rg-modes" role="group" aria-label="Mode général">
            ${Object.entries(modes).map(([m, label]) => `<button type="button" data-a="mode" data-m="${m}">${label}</button>`).join("")}
          </div>
        </div>
        <div class="rg-deck"></div>
        <p class="rg-empty">Choisis un portrait dans les coulisses pour le faire entrer.</p>
      </section>
      <section class="rg-back">
        <div class="rg-line">
          <strong>Coulisses</strong>
          ${gid ? `<select name="group" aria-label="Groupe des coulisses">${groupOptions(d, gid)}</select>
            <button type="button" data-a="options" aria-label="Options du groupe">${icon("ellipsis")}</button>
            <button type="button" data-a="add" aria-label="Ajouter des portraits">${icon("user-plus")}</button>
            <span class="rg-override"></span>
            <label class="rg-find">${icon("magnifying-glass")}<input type="search" name="q" value="${esc(this.manager.q)}" placeholder="Rechercher" aria-label="Rechercher en coulisses"></label>`
            : `<button type="button" data-a="gadd">${icon("plus")}Créer un groupe</button><button type="button" data-a="import">Importer</button>`}
        </div>
        <div class="rg-list"></div>
        <p class="rg-empty"></p>
      </section>
      <footer class="rg-foot">
        ${gid ? `<button type="button" data-a="gon">Faire entrer le groupe</button>
          <button type="button" data-a="goff">Masquer le groupe</button>` : ""}
        <button type="button" data-a="clear">Vider la scène</button>
      </footer>
    </div>`;
  }

  detach() {
    if (!this.root) return;
    if (!this.root.querySelector(".rg-audience")) {
      this.scroll = [".rg-deck", ".rg-list"].map(sel => this.root.querySelector(sel)?.scrollTop || 0);
      this.lastGroup = this.mountedGroup;
    }
    releaseThumbs(this.root);
    this.root = null;
  }

  mount(root) {
    this.root = root;
    this.reserveKey = null;
    this.mountedGroup = this.manager.groupId;
    root.addEventListener("click", ev => this.click(ev));
    root.addEventListener("change", ev => {
      if (ev.target.name === "audience") { this.audience = ev.target.value; this.sync(); }
      if (ev.target.name === "group") {
        this.manager.groupId = ev.target.value;
        this.manager.q = "";
        this.manager.render();
      }
    });
    if (this.preview) { thumbs(root); return; }
    root.addEventListener("input", ev => {
      if (ev.target.name !== "q") return;
      this.manager.q = ev.target.value;
      this.filter();
    });
    root.addEventListener("contextmenu", ev => {
      const tile = ev.target.closest(".pm-t");
      const gid = this.manager.groupId;
      if (tile) {
        const id = tile.dataset.id;
        const here = tile.matches(".rg-member") || sceneGroup(readScene(), gid)?.shown.includes(id);
        return portraitMenu(ev, id, here ? gid : null, !this.hold);
      }
      if (gid && ev.target.closest(".rg-back")) return groupMenu(ev, gid, !this.hold);
    });
    root.addEventListener("dragstart", ev => {
      const tile = ev.target.closest(".rg-member");
      if (tile) ev.dataTransfer.setData("text/plain", JSON.stringify({ pmMember: tile.dataset.id, from: this.manager.groupId }));
    });
    root.addEventListener("dragover", ev => { if (ev.target.closest(".rg-back")) ev.preventDefault(); });
    root.addEventListener("drop", ev => this.drop(ev));
    this.sync();
    if (this.scroll) {
      root.querySelector(".rg-deck").scrollTop = this.scroll[0];
      if (this.lastGroup === this.mountedGroup) root.querySelector(".rg-list").scrollTop = this.scroll[1];
    }
  }

  sync() {
    const r = this.root;
    if (!r || this.mountedGroup !== this.manager.groupId) return;
    const d = readData(), s = readScene();
    const audience = r.querySelector(".rg-audience");
    if (audience) {
      const y = audience.scrollTop;
      const focus = audience.querySelector("select") === document.activeElement;
      releaseThumbs(audience);
      audience.innerHTML = previewHTML(d, s, this.audience);
      thumbs(audience);
      if (focus) audience.querySelector("select")?.focus({ preventScroll: true });
      audience.scrollTop = y;
      return;
    }
    const ids = [...new Set(s.groups.flatMap(g => g.shown))];
    const rank = new Map((s.order || []).map((id, i) => [id, i]));
    const views = ids.sort((a,b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity)).map(id => npcView(id, d, s));
    const total = views.length;
    // Première entrée sur une scène vide = diffusion immédiate. En pause, préparer sans rediffuser.
    if (s.active) this.hold = false;
    else if (total) this.hold = true;
    const btn = action => r.querySelector(`[data-a="${action}"]`);
    const live = btn("live");
    live.setAttribute("aria-pressed", String(s.active));
    live.setAttribute("aria-label", s.active ? "Masquer la scène" : "Afficher la scène");
    live.innerHTML = `<i></i>${s.active ? `${total} en scène` : this.hold ? `Pause · ${total}` : "Hors scène"}${icon(s.active ? "pause" : "play")}`;
    btn("nospk").disabled = !s.speakers.length;
    btn("clear").disabled = !total;
    const mode = s.pan.style.display;
    for (const b of r.querySelectorAll("[data-m]")) b.setAttribute("aria-pressed", String(b.dataset.m === mode));
    r.querySelector(".rg-kicker").textContent = this.hold ? "En pause" : "À l’écran";
    const deck = r.querySelector(".rg-deck");
    deck.classList.toggle("dense", total > 5);
    deck.style.setProperty("--rg-count", Math.max(1, total));
    deck.classList.toggle("has-voice", views.some(v => v.speaker));
    reconcile(deck, views, stageCard, 360);
    views.forEach((v, i) => {
      const card = deck.children[i];
      card.classList.toggle("talk", v.speaker);
      card.querySelector("[data-a=speak]").setAttribute("aria-pressed", String(v.speaker));
    });
    deck.nextElementSibling.hidden = !!total;
    const gid = this.manager.groupId;
    const group = d.groups.find(g => g.id === gid);
    if (group) {
      const tree = [group, ...descendants(d, gid).map(x => x.g)];
      const current = new Map(s.groups.map(g => [g.id, new Set(g.shown)]));
      btn("goff").disabled = !tree.some(g => current.get(g.id)?.size);
      btn("gon").disabled = tree.every(g => g.members.every(id => current.get(g.id)?.has(id)));
      const actual = showOf(d, s, gid);
      r.querySelector(".rg-override").textContent = actual === mode ? "" : `Groupe · ${modes[actual]}`;
      // Ne pas parcourir et repeindre la réserve lors d'un simple changement d'orateur.
      const key = JSON.stringify(sceneGroup(s, gid)?.shown || []);
      if (key === this.reserveKey) return;
      this.reserveKey = key;
      const reserve = group.members.filter(id => !current.get(gid)?.has(id)).map(id => npcView(id, d, s));
      reconcile(r.querySelector(".rg-list"), reserve, reserveCard, 88);
    }
    this.filter();
  }

  filter() {
    const list = this.root.querySelector(".rg-list");
    const q = normalize(this.manager.q);
    let count = 0;
    for (const tile of list.children) {
      tile.hidden = !!q && !(tile._search ??= normalize(tile.textContent)).includes(q);
      if (!tile.hidden) count++;
    }
    const empty = list.nextElementSibling;
    empty.hidden = count > 0;
    const group = readData().groups.find(g => g.id === this.manager.groupId);
    if (!count) empty.textContent = !group ? "Crée un groupe ou importe un dossier d’acteurs."
      : !group.members.length ? "Dépose ici des acteurs ou un dossier depuis la barre latérale."
      : !list.children.length ? "Tout le groupe est en scène." : "Aucun portrait ne correspond à la recherche.";
  }

  click(ev) {
    const b = ev.target.closest("button[data-a]");
    if (!b || b.disabled) return;
    ev.preventDefault();
    const a = b.dataset.a;
    const gid = this.manager.groupId;
    const id = b.closest(".pm-t")?.dataset.id;
    if (a === "preview") {
      this.preview = !this.preview;
      return this.manager.render();
    }
    if (this.preview) return;
    if (a === "options") return groupMenu(ev, gid, !this.hold);
    if (a === "enter") {
      if (!sceneGroup(readScene(), gid)?.shown.includes(id)) return toggleShown(gid, id, !this.hold);
      return;
    }
    if (a === "exit") return removeEverywhere(id);
    if (a === "speak") return toggleSpeaker(id);
    if (a === "gon") return showGroup(gid, true, !this.hold);
    if (a === "live") this.hold = readScene().active;
    return this.action(a, b, ev);
  }

  async drop(ev) {
    const gid = this.manager.groupId;
    if (!gid || !ev.target.closest(".rg-back")) return;
    ev.preventDefault();
    let data;
    try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
    if (data?.type === "Actor" || (data?.type === "Folder" && data.documentName === "Actor")) {
      const doc = await fromUuid(data.uuid);
      if (doc) return addActors(gid, data.type === "Actor" ? [doc.id] : doc.contents.map(a => a.id));
      return;
    }
    const target = ev.target.closest(".rg-member")?.dataset.id;
    if (!data?.pmMember || data.from !== gid || !target || target === data.pmMember) return;
    return updateData(d => {
      const members = d.groups.find(g => g.id === gid)?.members;
      if (!members) return false;
      const from = members.indexOf(data.pmMember), to = members.indexOf(target);
      if (from < 0 || to < 0) return false;
      members.splice(from, 1);
      members.splice(to, 0, data.pmMember);
    });
  }
}
