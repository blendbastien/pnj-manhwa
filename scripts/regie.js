/* Régie MJ. Un arbre de groupes et une scène commune, sans changement
   de gestionnaire. Recherche, sélection et aperçu restent locaux. */
import { readData, readScene, updateData, pathOf, npcView, showOf, esc, DISPLAYS, DISPLAY_ICONS } from "./main.js";
import { toggleShown, removeEverywhere, toggleSpeaker, groupMenu, portraitMenu, removeMember,
  byWorld, shutWorlds, toggleWorld, worldMenu, addActors } from "./manager.js";
import { thumbs, releaseThumbs } from "./sharp.js";
import { previewHTML, picture } from "./regie-preview.js";

const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;
const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const french = new Intl.Collator("fr", { numeric: true });

/* Index de l'arbre construit une fois par rendu. Les changements de micro
   et de groupe n'ont pas besoin de reparcourir toutes les branches. */
function indexGroups(groups) {
  const children = new Map(), byId = new Map(), worlds = new Map();
  for (const g of groups) byId.set(g.id, g);
  // Un ancien glisser-déposer pouvait créer un cycle. Le rendre navigable
  // sans changer les liens enregistrés ni les droits de diffusion.
  const visited = new Set(), detached = new Set();
  for (const group of groups) {
    if (visited.has(group.id)) continue;
    const path = new Set();
    for (let g = group; g; g = byId.get(g.parent)) {
      if (path.has(g.id)) detached.add(g.id);
      if (visited.has(g.id)) break;
      path.add(g.id);
      visited.add(g.id);
    }
  }
  for (const g of groups) {
    const parent = detached.has(g.id) ? "" : g.parent || "";
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(g);
    if (!parent) {
      const w = g.world || "";
      if (!worlds.has(w)) worlds.set(w, []);
      worlds.get(w).push(g);
    }
  }
  return { children, byId, worlds };
}

function groupTree(index, favorite, selected, sorted) {
  const { children, worlds } = index;
  const branch = (g, depth = 0) => {
    const color = /^#[0-9a-f]{6}$/i.test(g.color) ? g.color : "#849ebc";
    const active = selected === g.id;
    return `<button type="button" class="pm-g${depth ? " child" : ""}${active ? " sel" : ""}" data-g="${esc(g.id)}" data-a="select"
        title="${esc(g.name)}" aria-pressed="${active}" style="--gc:${color};--depth:${Math.min(depth, 5)}" draggable="true">
        <i class="rg-dot"></i><span>${esc(g.name)}</span>${favorite === g.id ? icon("star") : ""}<small>${g.members.length}</small>
      </button>${(children.get(g.id) || []).map(c => branch(c, depth + 1)).join("")}`;
  };
  if (!worlds.size) return '<p class="rg-empty">Aucun groupe</p>';
  if (!sorted) return children.get("").map(g => branch(g)).join("");
  const shut = new Set(shutWorlds());
  return [...worlds.keys()].sort((a, b) => !a ? 1 : !b ? -1 : french.compare(a, b)).map(w => {
    const roots = worlds.get(w), open = !shut.has(w);
    const names = roots.sort((a, b) => french.compare(a.name, b.name));
    return `<button type="button" class="pm-w" data-a="world" data-w="${esc(w)}" aria-expanded="${open}">
      ${icon(open ? "chevron-down" : "chevron-right")}<span>${esc(w || "Sans monde")}</span><small>${roots.length}</small>
      </button>${open ? names.map(r => branch(r)).join("") : ""}`;
  }).join("");
}

function marks(v) {
  const tag = (label, glyph) => `<i class="fa-solid fa-${glyph}" role="img" aria-label="${label}"></i>`;
  return (v.revealed ? "" : tag("Nom masqué", "eye-slash")) + (v.hidePortrait ? tag("Silhouette", "user-secret") : "");
}

function stageCard(v) {
  const name = esc(v.realName);
  return `<article class="pm-t rg-card" draggable="true" data-id="${esc(v.id)}">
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
    const gid = this.manager.groupId, sorted = byWorld();
    this.index = indexGroups(d.groups);
    const tool = (action, glyph, label) => `<button type="button" data-a="${action}" title="${label}" aria-label="${label}">${icon(glyph)}<span>${label}</span></button>`;
    return `<div class="pm-regie">
      <header class="rg-bar">
        <strong>${icon("clapperboard")}Régie</strong>
        <button type="button" data-a="live"></button>
        <div class="rg-tools">
          ${tool("nospk", "microphone-slash", "Fin de parole")}
          ${tool("preview", "eye", "Vue joueurs")}
          ${tool("montrer", "image", "Montrer l’image")}
          ${tool("style", "gear", "Paramètres")}
        </div>
      </header>
      <div class="rg-layout">
        <aside class="rg-library" aria-label="Groupes">
          <div class="rg-line"><strong>Groupes</strong>
            <button type="button" data-a="byworld" aria-pressed="${sorted}" aria-label="Trier par monde" title="Trier par monde">${icon("earth-europe")}<span>Par monde</span></button>
          </div>
          <nav class="rg-tree">${groupTree(this.index, d.fav, gid, sorted)}</nav>
          <div class="rg-manage">${tool("gadd", "plus", "Groupe")}${tool("import", "file-import", "Importer")}</div>
        </aside>
        <section class="rg-screen">
          <div class="rg-line"><strong class="rg-kicker"></strong>
            <div class="rg-modes" role="group" aria-label="Mode général">
              ${Object.entries(DISPLAYS).map(([m, label]) => `<button type="button" data-a="mode" data-m="${m}" title="Mode général · ${esc(label)}">${icon(DISPLAY_ICONS[m].slice(3))}${esc(label)}</button>`).join("")}
            </div>
          </div>
          <div class="rg-deck"></div>
          <p class="rg-empty">Choisis un portrait dans les coulisses pour le faire entrer.</p>
        </section>
        <section class="rg-back">
          <div class="rg-line">
            <div class="rg-heading"><strong>Coulisses</strong><span class="rg-groupname"></span></div>
            ${gid ? `<button type="button" data-a="options" aria-label="Options du groupe" title="Options du groupe">${icon("ellipsis")}</button>
              <button type="button" data-a="add" aria-label="Ajouter des portraits" title="Ajouter des portraits">${icon("user-plus")}</button>
              <label class="rg-find">${icon("magnifying-glass")}<input type="search" name="q" value="${esc(this.manager.q)}" placeholder="Rechercher" aria-label="Rechercher en coulisses"></label>` : ""}
          </div>
          <div class="rg-list"></div>
          <p class="rg-empty"></p>
        </section>
        <footer class="rg-foot">
          ${gid ? `${tool("gon", "arrow-up", "Faire entrer le groupe")}${tool("goff", "eye-slash", "Masquer le groupe")}` : ""}
          ${tool("clear", "broom", "Vider la scène")}
        </footer>
      </div>
    </div>`;
  }

  detach() {
    if (!this.root) return;
    if (!this.root.querySelector(".rg-audience")) {
      this.scroll = [".rg-deck", ".rg-list", ".rg-tree"].map(sel => this.root.querySelector(sel)?.scrollTop || 0);
      this.lastGroup = this.mountedGroup;
    }
    releaseThumbs(this.root);
    this.root = null;
  }

  mount(root) {
    this.root = root;
    this.sceneKey = null;
    this.mountedGroup = this.manager.groupId;
    root.addEventListener("click", ev => this.click(ev));
    root.addEventListener("change", ev => {
      if (ev.target.name === "audience") { this.audience = ev.target.value; this.sync(); }
    });
    if (this.preview) { thumbs(root); return; }
    root.addEventListener("input", ev => {
      if (ev.target.name !== "q") return;
      this.manager.q = ev.target.value;
      this.filter();
    });
    root.addEventListener("contextmenu", ev => {
      const tile = ev.target.closest(".pm-t");
      if (tile) return portraitMenu(ev, tile.dataset.id, this.manager.groupId);
      const world = ev.target.closest(".pm-w");
      if (world) return worldMenu(ev, world.dataset.w);
      const gid = ev.target.closest(".pm-g")?.dataset.g || (ev.target.closest(".rg-back") && this.manager.groupId);
      if (gid && !ev.target.closest("input")) groupMenu(ev, gid);
    });
    root.addEventListener("dblclick", ev => {
      const card = ev.target.closest(".rg-card");
      if (card && !ev.target.closest("button")) toggleSpeaker(card.dataset.id);
    });
    root.addEventListener("mousedown", ev => {
      if (ev.button === 1 && ev.target.closest(".pm-t")) ev.preventDefault();
    });
    root.addEventListener("auxclick", ev => {
      if (ev.button !== 1) return;
      const id = ev.target.closest(".pm-t")?.dataset.id;
      const group = this.index.byId.get(this.manager.groupId);
      if (!id || !group?.members.includes(id)) return;
      ev.preventDefault();
      removeMember(group.id, id);
    });
    root.addEventListener("dragstart", ev => {
      const tile = ev.target.closest(".pm-t"), group = ev.target.closest(".pm-g");
      if (tile) {
        const id = tile.dataset.id;
        const from = this.index.byId.get(this.manager.groupId)?.members.includes(id)
          ? this.manager.groupId : readScene().groups.find(g => g.shown.includes(id))?.id;
        ev.dataTransfer.setData("text/plain", JSON.stringify({ pmMember: id, from }));
      } else if (group) ev.dataTransfer.setData("text/plain", JSON.stringify({ pmGroup: group.dataset.g }));
    });
    root.addEventListener("dragover", ev => {
      if (ev.target.closest(".rg-back,.pm-w,.pm-g")) ev.preventDefault();
    });
    root.addEventListener("drop", ev => this.drop(ev));
    this.sync();
    if (this.scroll) {
      root.querySelector(".rg-deck").scrollTop = this.scroll[0];
      if (this.lastGroup === this.mountedGroup) root.querySelector(".rg-list").scrollTop = this.scroll[1];
      root.querySelector(".rg-tree").scrollTop = this.scroll[2];
    }
    if (this.lastGroup !== this.mountedGroup) root.querySelector(".pm-g.sel")?.scrollIntoView({ block: "nearest" });
  }

  select(gid) {
    if (gid === this.manager.groupId || !this.index.byId.has(gid)) return;
    this.mountedGroup = this.manager.groupId = gid;
    this.manager.q = this.root.querySelector("[name=q]").value = "";
    this.root.querySelector(".rg-list").scrollTop = 0;
    for (const b of this.root.querySelectorAll(".pm-g")) {
      b.classList.toggle("sel", b.dataset.g === gid);
      b.setAttribute("aria-pressed", String(b.dataset.g === gid));
    }
    this.sceneKey = null;
    this.sync();
  }

  syncTree(current) {
    const { byId } = this.index;
    const active = new Set(), liveWorlds = new Set();
    for (const [gid, members] of current) {
      if (!members.size) continue;
      let g = byId.get(gid);
      while (g && !active.has(g.id)) {
        active.add(g.id);
        if (!g.parent) liveWorlds.add(g.world || "");
        g = byId.get(g.parent);
      }
    }
    for (const b of this.root.querySelectorAll(".pm-g")) {
      const gid = b.dataset.g, count = current.get(gid)?.size || 0;
      const label = (count ? count + "/" : "") + byId.get(gid).members.length;
      const el = b.querySelector("small");
      if (el.textContent !== label) el.textContent = label;
      b.classList.toggle("live", active.has(gid));
    }
    for (const w of this.root.querySelectorAll(".pm-w")) w.classList.toggle("live", liveWorlds.has(w.dataset.w));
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
    const shown = new Set(s.groups.flatMap(g => g.shown));
    const ids = [...shown];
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
    live.title = s.active ? "Mettre en pause" : "Diffuser la scène";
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
    const group = this.index.byId.get(gid);
    if (group) {
      const actual = showOf(d, s, gid), label = r.querySelector(".rg-groupname");
      const title = group.name + (group.show || actual !== mode ? " · " + DISPLAYS[actual] : "");
      if (label.textContent !== title) label.textContent = title;
      label.title = pathOf(d, gid).join(" › ") + " · " + DISPLAYS[actual];

      // Le micro, la pause et le mode n'affectent ni l'arbre ni les coulisses.
      const key = JSON.stringify(s.groups.map(g => [g.id, g.shown]));
      if (key === this.sceneKey) return;
      this.sceneKey = key;
      const current = new Map(s.groups.map(g => [g.id, new Set(g.shown)]));
      this.syncTree(current);
      const branch = [group];
      for (const g of branch) branch.push(...(this.index.children.get(g.id) || []));
      btn("goff").disabled = !branch.some(g => current.get(g.id)?.size);
      btn("gon").disabled = branch.every(g => g.members.every(id => current.get(g.id)?.has(id)));
      const reserve = group.members.filter(id => !shown.has(id)).map(id => npcView(id, d, s));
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
    if (a === "select") return this.select(b.dataset.g);
    if (a === "world") return toggleWorld(b.dataset.w);
    if (a === "options") return groupMenu(ev, gid);
    if (a === "enter") {
      if (!readScene().groups.some(g => g.shown.includes(id))) return toggleShown(gid, id);
      return;
    }
    if (a === "exit") return removeEverywhere(id);
    if (a === "speak") return toggleSpeaker(id);
    if (a === "live") this.hold = readScene().active;
    return this.action(a, b, ev);
  }

  async drop(ev) {
    const world = ev.target.closest(".pm-w"), row = ev.target.closest(".pm-g");
    const gid = row?.dataset.g || this.manager.groupId;
    if (!world && !row && !ev.target.closest(".rg-back")) return;
    ev.preventDefault();
    ev.stopPropagation();
    let data;
    try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
    if (data?.pmGroup && (row || world)) {
      return updateData(d => {
        const source = d.groups.find(g => g.id === data.pmGroup);
        if (!source) return false;
        if (world) {
          source.parent = "";
          source.world = world.dataset.w;
          return;
        }
        const target = d.groups.find(g => g.id === gid);
        if (!target || target === source) return false;
        // Interdire le déplacement d'une branche dans sa propre descendance.
        const seen = new Set([source.id]);
        for (let p = target; p; p = d.groups.find(g => g.id === p.parent)) {
          if (seen.has(p.id)) return false;
          seen.add(p.id);
        }
        source.parent = target.parent;
        source.world = target.parent ? "" : target.world || "";
        d.groups.splice(d.groups.indexOf(source), 1);
        d.groups.splice(d.groups.indexOf(target), 0, source);
      });
    }
    if (!gid || world) return;
    if (data?.type === "Actor" || (data?.type === "Folder" && data.documentName === "Actor")) {
      const doc = await fromUuid(data.uuid);
      if (doc) return addActors(gid, data.type === "Actor" ? [doc.id] : doc.contents.map(a => a.id));
      return;
    }
    if (!data?.pmMember || !game.actors.get(data.pmMember)) return;
    if (data.from !== gid) return addActors(gid, [data.pmMember]);
    const target = ev.target.closest(".rg-member")?.dataset.id;
    if (!target || target === data.pmMember) return;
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
