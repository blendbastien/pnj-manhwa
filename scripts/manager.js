/* Régie par défaut. La vue Groupes conserve les commandes classiques. */
import { MOD, DISPLAYS, DISPLAY_ICONS, showOf, getData, readData, readScene, updateData, getScene, setScene, updateScene, sceneGroup, prune, npcView, ensureNpc, uid, esc, descendants, rootOf, pathOf, gmGroupList } from "./main.js";
import { openMenu } from "./menu.js";
import { StyleApp, editPortrait, editGroup } from "./style.js";
import { Regie } from "./regie.js";
import { thumbs } from "./sharp.js";
import { importMenu, exportGroups } from "./transfer.js";
import { cropPortrait } from "./crop.js";

const AppV2 = foundry.applications.api.ApplicationV2;
const DialogV2 = foundry.applications.api.DialogV2;
const fa = i => `<i class="fa-solid ${i}"></i>`;
const tree = (d, id) => [id, ...descendants(d, id).map(x => x.g.id)];
const shownIn = (s, gid, id) => !!sceneGroup(s, gid)?.shown.includes(id);

/* ── actions partagées (fenêtre, scène) ── */
export async function toggleShown(gid, id, activate = true) { await updateScene(s => { const sg = sceneGroup(s, gid, true); if (sg.shown.includes(id)) sg.shown = sg.shown.filter(x => x !== id); else { sg.shown.push(id); const g = getData().groups.find(x => x.id === gid); if (g) sg.shown.sort((a, b) => g.members.indexOf(a) - g.members.indexOf(b)); if (activate) s.active = true; } prune(s); }); }
export async function removeEverywhere(id) { await updateScene(s => { for (const g of s.groups) g.shown = g.shown.filter(x => x !== id); prune(s); }); }
export async function toggleSpeaker(id) { await updateScene(s => { s.speakers = s.speakers.includes(id) ? s.speakers.filter(x => x !== id) : [...s.speakers, id]; }); }
export async function showGroup(gid, on = null, activate = true) {
  const d = getData(); const ids = tree(d, gid); const s0 = getScene();
  const all = ids.every(id => { const g = d.groups.find(x => x.id === id); return !g?.members.length || g.members.every(m => shownIn(s0, id, m)); }) && ids.some(id => sceneGroup(s0, id)?.shown.length);
  const wantOn = on === null ? !(all && s0.active) : on;
  await updateScene(s => { if (!wantOn) { s.groups = s.groups.filter(x => !ids.includes(x.id)); prune(s); return; }
    for (const id of ids) { const g = d.groups.find(x => x.id === id); if (!g?.members.length) continue; sceneGroup(s, id, true).shown = [...g.members]; } if (activate) s.active = true; });
}
export async function askText(title, label, value = "", list = []) {
  return DialogV2.prompt({ window: { title }, classes: ["pm-dialog"], content: `<div class="pm-form"><label><b>${esc(label)}</b><input type="text" name="v" value="${esc(value)}" autofocus${list.length ? ` list="pm-ask"` : ""}></label>${list.length ? `<datalist id="pm-ask">${list.map(x => `<option value="${esc(x)}"></option>`).join("")}</datalist>` : ""}</div>`, ok: { label: "Valider", icon: "fa-solid fa-check", callback: (ev, btn) => btn.form.elements.v.value.trim() }, rejectClose: false }).catch(() => null);
}
const confirm = (title, html) => DialogV2.confirm({ window: { title }, classes: ["pm-dialog"], content: html, rejectClose: false }).catch(() => false);

/** retirer un acteur d'un groupe (et de l'écran s'il y était par ce groupe) ; l'acteur lui-même n'est pas supprimé */
export async function removeMember(gid, id) { const g = readData().groups.find(x => x.id === gid); if (!g) return; const name = npcView(id).realName;
  await Promise.all([updateScene(s => { const sg = sceneGroup(s, gid); if (!sg?.shown.includes(id)) return false; sg.shown = sg.shown.filter(m => m !== id); prune(s); }), updateData(d => { const x = d.groups.find(y => y.id === gid); if (!x) return false; x.members = x.members.filter(m => m !== id); })]);
  ui.notifications.info(`${name} retiré de « ${g.name} ».`); }
/* ── mondes : une étiquette libre posée sur un groupe principal, ses sous-groupes suivent ── */
export const worldsOf = d => [...new Set(d.groups.filter(g => !g.parent && g.world).map(g => g.world))].sort((a, b) => a.localeCompare(b, "fr"));
export const byWorld = () => { try { return !!game.settings.get(MOD, "byWorld"); } catch (e) { return false; } };
export async function setByWorld(v) { await game.settings.set(MOD, "byWorld", !!v); Manager.instance?.render(); }
const shutWorlds = () => { try { const l = game.settings.get(MOD, "worldShut"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
async function askWorld(gid) { const d = getData(); const r = rootOf(d, gid); if (!r) return; const w = await askText(`Monde de « ${r.name} »`, "Monde (vide = aucun)", r.world, worldsOf(d)); if (w === null || w === undefined) return;
  await updateData(dd => { const x = dd.groups.find(y => y.id === r.id); if (!x) return false; x.world = w; }); if (w && !byWorld()) await setByWorld(true); }

/** menu clic droit d'un portrait (fenêtre, scène) */
export function portraitMenu(ev, id, gid = null, activate = true) {
  const d = getData(), s = getScene(); const v = npcView(id, d, s); const g = gid ? d.groups.find(x => x.id === gid) : null;
  const on = gid ? shownIn(s, gid, id) : v.shown;
  openMenu(ev, [
    gid ? { icon: on ? "fa-eye-slash" : "fa-tv", label: on ? "Retirer de l'écran" : "Afficher à l'écran", fn: () => toggleShown(gid, id, activate) } : (v.shown ? { icon: "fa-eye-slash", label: "Retirer de l'écran", fn: () => removeEverywhere(id) } : null),
    { icon: v.speaker ? "fa-microphone-slash" : "fa-microphone", label: v.speaker ? "Ne parle plus" : "Orateur", fn: () => toggleSpeaker(id), cls: "spk", off: !v.shown },
    { icon: v.revealed ? "fa-user-secret" : "fa-signature", label: v.revealed ? "Cacher le nom (???)" : "Révéler le nom", fn: () => updateData(dd => { const n = ensureNpc(dd, id); n.revealed = !n.revealed; }) },
    { icon: "fa-image", label: "Montrer l'image", cls: "mirror", fn: () => game.modules.get(MOD).api?.quickShow?.(v.actor) },
    { sep: true },
    { icon: "fa-crop-simple", label: "Recadrer…", fn: () => cropPortrait(id), off: !v.shown },
    { icon: "fa-sliders", label: "Personnaliser…", fn: () => editPortrait(id) },
    { icon: "fa-id-card", label: "Ouvrir la fiche", fn: () => v.actor?.sheet?.render(true), off: !v.actor },
    g ? { sep: true } : null,
    g ? { icon: "fa-user-minus", label: `Retirer de « ${g.name} »`, cls: "danger", fn: () => removeMember(gid, id) } : null
  ], v.realName);
}
/** 4.6 : mode d'un groupe (ou d'un sous-groupe) : en bas (VN), devant, les deux, ou comme ce dont il dépend */
export const setDisplay = v => updateScene(s => { if (s.pan.style.display === v) return false; s.pan.style.display = v; });
const setShow = (gid, v) => updateData(d => { const x = d.groups.find(y => y.id === gid); if (!x || (x.show || "") === v) return false; x.show = v; });
function displayItems(d, s, gid) { const g = d.groups.find(x => x.id === gid); const cur = g.show in DISPLAYS ? g.show : ""; const up = g.parent ? DISPLAYS[showOf(d, s, g.parent)] : DISPLAYS[s.pan.style.display];
  return [...Object.entries(DISPLAYS).map(([k, n]) => ({ icon: DISPLAY_ICONS[k], label: n, cls: `mode${cur === k ? " cur" : ""}`, hint: cur === k ? "choisi" : "", fn: () => setShow(gid, k) })),
    { icon: "fa-link", label: g.parent ? "Comme le groupe principal" : "Comme le mode général", cls: `mode${cur === "" ? " cur" : ""}`, hint: up, fn: () => setShow(gid, "") }]; }
export function displayMenu(ev, gid) { const d = getData(); const g = d.groups.find(x => x.id === gid); if (g) openMenu(ev, displayItems(d, getScene(), gid), `Mode — ${g.name}`); }
/** menu clic droit d'un groupe (fenêtre) */
export function groupMenu(ev, gid, activate = true) {
  const d = getData(); const g = d.groups.find(x => x.id === gid); if (!g) return; const s = getScene();
  const any = tree(d, gid).some(id => sceneGroup(s, id)?.shown.length);
  openMenu(ev, [
    { icon: "fa-eye", label: "Tout activer", cls: "go", fn: () => showGroup(gid, true, activate) },
    { icon: "fa-xmark", label: "Tout supprimer de l'écran", cls: "danger", fn: () => showGroup(gid, false), off: !any },
    { icon: "fa-star", label: d.fav === gid ? "Ne plus être le Groupe actuel" : "Groupe actuel", cls: "fav", fn: () => updateData(dd => { dd.fav = dd.fav === gid ? "" : gid; }) },
    { icon: "fa-signature", label: "Révéler tous les noms", fn: () => updateData(dd => { const x = dd.groups.find(y => y.id === gid); for (const m of x.members) ensureNpc(dd, m).revealed = true; }) },
    { sep: true },
    ...displayItems(d, s, gid),
    { sep: true },
    { icon: "fa-sliders", label: "Personnaliser…", fn: () => editGroup(gid) },
    { icon: "fa-earth-europe", label: "Monde…", hint: rootOf(d, gid)?.world || "", fn: () => askWorld(gid) },
    { icon: "fa-user-plus", label: "Ajouter des portraits…", fn: () => pickActors(gid) },
    { icon: "fa-folder-plus", label: "Ajouter un sous-groupe", fn: async () => { const name = await askText(`Sous-groupe de « ${g.name} »`, "Nom"); if (!name) return; const id = uid(); await updateData(dd => { dd.groups.push({ id, name, color: g.color, parent: gid, gmg: "", zone: "", font: "", members: [], look: {} }); }); if (Manager.instance) { Manager.instance.groupId = id; Manager.instance.render(); } } },
    { sep: true },
    { icon: "fa-trash", label: "Supprimer le groupe", cls: "danger", fn: async () => { const kids = descendants(d, gid).length; if (!await confirm("Supprimer le groupe", `<p>Supprimer <b>${esc(g.name)}</b>${kids ? ` et ses ${kids} sous-groupe(s)` : ""} ? Les acteurs ne sont pas supprimés.</p>`)) return;
      const ids = tree(d, gid); await updateData(dd => { dd.groups = dd.groups.filter(x => !ids.includes(x.id)); if (ids.includes(dd.fav)) dd.fav = ""; }); await updateScene(ss => { ss.groups = ss.groups.filter(x => !ids.includes(x.id)); prune(ss); }); } }
  ], g.name);
}
export async function addActors(gid, ids) { await updateData(d => { const g = d.groups.find(x => x.id === gid); if (!g) return false; for (const id of ids) { if (!g.members.includes(id)) g.members.push(id); ensureNpc(d, id); } }); }
export async function pickActors(gid) {
  const d = getData(); const g = d.groups.find(x => x.id === gid); if (!g) return; const list = game.actors.filter(a => !g.members.includes(a.id)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const r = await DialogV2.prompt({ window: { title: `Ajouter à « ${g.name} »`, icon: "fa-solid fa-user-plus" }, classes: ["pm-dialog"], position: { width: 520 },
    content: `<div class="pm-form pm-pick"><input type="text" name="q" placeholder="Rechercher"><div class="pm-picks">${list.map(a => `<label data-n="${esc(a.name.toLowerCase())}"><input type="checkbox" name="a" value="${a.id}"><img src="${esc(a.img)}"><span>${esc(a.name)}</span></label>`).join("")}</div></div>`,
    ok: { label: "Ajouter", icon: "fa-solid fa-check", callback: (ev, btn) => [...btn.form.querySelectorAll('[name="a"]:checked')].map(x => x.value) }, rejectClose: false,
    render: (ev, dlg) => { const el = dlg.element; const q = el.querySelector('[name="q"]'); q?.addEventListener("input", () => { const t = q.value.toLowerCase(); el.querySelectorAll(".pm-picks label").forEach(l => { l.style.display = l.dataset.n.includes(t) ? "" : "none"; }); }); } }).catch(() => null);
  if (r?.length) await addActors(gid, r);
}

const badges = (on, spk) => `${on ? `<i class="fa-solid fa-eye see"></i>` : ""}${spk ? `<i class="fa-solid fa-microphone"></i>` : ""}`;
const liveHTML = (s, total) => `${fa(s.active ? "fa-eye" : "fa-eye-slash")}${s.active ? "Scène visible" : "Scène masquée"}<small>${total}</small>`;
const countOf = (g, st) => `${st.own ? `${st.own}/` : ""}${g.members.length}`;

export class Manager extends AppV2 {
  static instance = null;
  static DEFAULT_OPTIONS = { id: "pm-manager", classes: ["pm-manager"], window: { title: "Portrait - Manhwa", icon: "fa-solid fa-people-group", resizable: true, minimizable: true }, position: { width: 1080, height: 640 } };
  static open() { if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ."); Manager.instance ??= new Manager(); Manager.instance.render(true); }
  constructor(...a) { super(...a); this.groupId = null; this.q = "";
    this.classic = false;
    this.regie = new Regie(this, (a, b, ev) => this.#act(a, b, ev));
  }
  _onClose() { clearTimeout(this._qt); this.regie.detach(); Manager.instance = null; }

  /** le contenu a changé : la scène seule ne fait que rallumer ce qu'il faut, les données redessinent la fenêtre */
  changed(k) { if (!this.rendered) return; if (k === "scene") this.live(); else this.render(); }
  static state(d, s, id) { const own = sceneGroup(s, id)?.shown.length || 0; const sub = descendants(d, id).reduce((t, x) => t + (sceneGroup(s, x.g.id)?.shown.length || 0), 0); return { own, sub }; }
  live() {
    if (!this.classic) return this.regie.sync();
    const c = this.element?.querySelector(".pm-m"); if (!c) return; const d = readData(), s = readScene(); const total = new Set(s.groups.flatMap(x => x.shown)).size;
    const lv = c.querySelector('[data-a="live"]'); if (lv) { lv.classList.toggle("on", s.active); lv.innerHTML = liveHTML(s, total); }
    for (const b of c.querySelectorAll('[data-a="mode"]')) b.classList.toggle("on", b.dataset.m === s.pan.style.display);
    c.querySelector('[data-a="nospk"]').disabled = !s.speakers.length; c.querySelector('[data-a="clear"]').disabled = !total;
    for (const li of c.querySelectorAll(".pm-g[data-g]")) { const g = d.groups.find(x => x.id === li.dataset.g); if (!g) continue; const st = Manager.state(d, s, g.id); li.classList.toggle("live", st.own > 0); li.classList.toggle("sublive", !st.own && st.sub > 0); li.querySelector("small").textContent = countOf(g, st); }
    const off = c.querySelector('[data-a="goff"]'); if (off) { const st = Manager.state(d, s, this.groupId); off.disabled = !(st.own + st.sub); }
    const sg = sceneGroup(s, this.groupId); for (const t of c.querySelectorAll(".pm-t[data-id]")) { const on = !!sg?.shown.includes(t.dataset.id), spk = s.speakers.includes(t.dataset.id); t.classList.toggle("on", on); t.classList.toggle("spk", spk); t.querySelector(".pm-bdg").innerHTML = badges(on, spk); }
  }
  async _renderHTML() {
    const d = readData(), s = readScene(); const roots = d.groups.filter(g => !g.parent);
    if (!d.groups.some(g => g.id === this.groupId)) this.groupId = d.fav && d.groups.some(g => g.id === d.fav) ? d.fav : roots[0]?.id || null;
    if (!this.classic) return this.regie.html(d, s);
    const g = d.groups.find(x => x.id === this.groupId) || null; const total = new Set(s.groups.flatMap(x => x.shown)).size;
    const li = (x, depth) => { const st = Manager.state(d, s, x.id); const sel = x.id === this.groupId;
      return `<li class="pm-g${sel ? " sel" : ""}${st.own ? " live" : st.sub ? " sublive" : ""}" data-g="${x.id}" style="--gc:${esc(x.color || "#9fb0d4")};--d:${depth}" draggable="true"><i class="dot"></i><span>${esc(x.name)}</span>${d.fav === x.id ? `<i class="fa-solid fa-star fav"></i>` : ""}<small>${countOf(x, st)}</small></li>
        ${sel ? `<li class="pm-gact"><button data-a="gon" class="go">${fa("fa-check")}Tout activer</button><button data-a="goff" class="no"${st.own + st.sub ? "" : " disabled"}>${fa("fa-xmark")}Tout supprimer</button></li>` : ""}`; };
    const branch = r => li(r, 0) + descendants(d, r.id).map(({ g: x, depth }) => li(x, depth)).join("");
    const sorted = byWorld(); let groups = "";
    if (!sorted) groups = roots.map(branch).join("");
    else { const shut = shutWorlds(); for (const w of [...worldsOf(d), ""]) { const L = roots.filter(r => (r.world || "") === w).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true })); if (!L.length) continue; const closed = shut.includes(w);
      const any = L.some(r => { const st = Manager.state(d, s, r.id); return st.own + st.sub > 0; });
      groups += `<li class="pm-w${closed ? " shut" : ""}${any ? " live" : ""}" data-w="${esc(w)}">${fa("fa-chevron-down")}<span>${esc(w || "Sans monde")}</span><small>${L.length}</small></li>${closed ? "" : L.map(branch).join("")}`; } }
    let tiles = "";
    if (g) { const q = this.q.trim().toLowerCase(); const vs = g.members.map(id => npcView(id, d, s)).filter(v => !q || v.realName.toLowerCase().includes(q));
      tiles = vs.map(v => { const on = shownIn(s, g.id, v.id); const c = v.look.crop && typeof v.look.crop === "object" ? v.look.crop : null; const n = (k, def) => Number.isFinite(Number(c?.[k])) ? Number(c[k]) : def;
        return `<div class="pm-t${on ? " on" : ""}${v.speaker ? " spk" : ""}${v.exists ? "" : " missing"}" data-id="${v.id}" draggable="true"><div class="th"><img data-th="${esc(v.sprite)}" alt="" style="--x:${n("x", 50)}%;--y:${n("y", 12)}%;--z:${n("z", 100) / 100}"></div>
          <b>${esc(v.realName)}</b><span class="pm-bdg">${badges(on, v.speaker)}</span></div>`; }).join(""); }
    return `<div class="pm-m pm-glass-app">
      <header class="pm-top">
        <button data-a="classic" class="on">${fa("fa-clapperboard")}Régie</button>
        <button data-a="live" class="${s.active ? "on" : ""}">${liveHTML(s, total)}</button>
        <button data-a="nospk"${s.speakers.length ? "" : " disabled"}>${fa("fa-microphone-slash")}Aucun orateur</button>
        <button data-a="clear"${total ? "" : " disabled"}>${fa("fa-broom")}Tout retirer</button>
        <span class="grow"></span>
        <span class="pm-mode">${Object.entries(DISPLAYS).map(([k, n]) => `<button data-a="mode" data-m="${k}" class="${s.pan.style.display === k ? "on" : ""}">${fa(DISPLAY_ICONS[k])}${esc(n)}</button>`).join("")}</span>
        <button data-a="montrer" class="mirror">${fa("fa-image")}Montrer l'image</button>
        <button data-a="style">${fa("fa-gear")}Paramètres</button>
      </header>
      <div class="pm-cols">
        <aside><button data-a="byworld" class="sort${sorted ? " on" : ""}">${fa("fa-earth-europe")}Trier par monde</button><ul class="pm-gl">${groups || `<li class="none">Aucun groupe</li>`}</ul>
          <div class="pm-gfoot"><button data-a="gadd">${fa("fa-plus")}Groupe</button><button data-a="import">${fa("fa-file-import")}Importer</button></div></aside>
        <section class="pm-main" data-drop="1">
          ${g ? `<div class="pm-gh" style="--gc:${esc(g.color || "#9fb0d4")}"><b>${esc(pathOf(d, g.id).join(" › "))}</b><input type="search" name="q" value="${esc(this.q)}" placeholder="Rechercher"><button data-a="add">${fa("fa-user-plus")}</button></div>
          <div class="pm-ts">${tiles || `<p class="pm-empty">Glisse ici des acteurs (ou un dossier d'acteurs) depuis la barre latérale.</p>`}</div>` : `<p class="pm-empty">Crée un groupe à gauche, ou importe tes dossiers d'acteurs.</p>`}
        </section></div></div>`;
  }
  _replaceHTML(result, content) {
    this.regie.detach();
    if (!this.classic) {
      content.innerHTML = result;
      this.regie.mount(content.querySelector(".pm-regie"));
      return;
    }
    const pos = [".pm-ts", ".pm-gl"].map(q => [q, content.querySelector(q)?.scrollTop || 0]); const same = this._shownG === this.groupId; this._shownG = this.groupId;
    content.innerHTML = result; for (const [q, y] of pos) { const t = content.querySelector(q); if (t && (q === ".pm-gl" || same)) t.scrollTop = y; } thumbs(content); this.#bind(content.querySelector(".pm-m"));
    if (this._focusQ) { const q = content.querySelector('[name="q"]'); q?.focus(); q?.setSelectionRange(q.value.length, q.value.length); this._focusQ = false; } }

  #bind(root) {
    if (root.dataset.pmb) return; root.dataset.pmb = "1";
    let clickT = null;
    root.addEventListener("click", async ev => {
      const b = ev.target.closest("[data-a]"); if (b) { ev.preventDefault(); return this.#act(b.dataset.a, b, ev); }
      const gl = ev.target.closest(".pm-g[data-g]"); if (gl) { this.groupId = gl.dataset.g; return this.render(); }
      const w = ev.target.closest(".pm-w"); if (w) { const k = w.dataset.w, L = shutWorlds(); await game.settings.set(MOD, "worldShut", L.includes(k) ? L.filter(x => x !== k) : [...L, k]); return this.render(); }
      /* 4.5 : afficher est immédiat ; retirer attend un court instant, au cas où ce serait un double-clic (orateur) */
      const t = ev.target.closest(".pm-t[data-id]"); if (t) { if (ev.detail > 1) return; clearTimeout(clickT); const id = t.dataset.id, gid = this.groupId; if (!shownIn(readScene(), gid, id)) return toggleShown(gid, id); clickT = setTimeout(() => toggleShown(gid, id), 220); }
    });
    root.addEventListener("dblclick", ev => { const t = ev.target.closest(".pm-t[data-id]"); if (!t) return; clearTimeout(clickT); toggleSpeaker(t.dataset.id); });
    /* clic molette : retirer du groupe (mousedown : pas de défilement automatique du navigateur) */
    root.addEventListener("mousedown", ev => { if (ev.button === 1 && ev.target.closest(".pm-t[data-id]")) ev.preventDefault(); });
    root.addEventListener("auxclick", ev => { if (ev.button !== 1) return; const t = ev.target.closest(".pm-t[data-id]"); if (!t) return; ev.preventDefault(); ev.stopPropagation(); clearTimeout(clickT); removeMember(this.groupId, t.dataset.id); });
    root.addEventListener("contextmenu", ev => {
      const w = ev.target.closest(".pm-w"); if (w) { const k = w.dataset.w; return openMenu(ev, [{ icon: "fa-pen", label: "Renommer…", fn: async () => { const n = await askText("Renommer le monde", "Nom", k, worldsOf(readData())); if (n && n !== k) await updateData(d => { for (const g of d.groups) if (!g.parent && (g.world || "") === k) g.world = n; }); } }, { icon: "fa-file-export", label: "Exporter ce monde…", fn: () => exportGroups(k) }], k || "Sans monde"); }
      const t = ev.target.closest(".pm-t[data-id]"); if (t) return portraitMenu(ev, t.dataset.id, this.groupId);
      const gl = ev.target.closest(".pm-g[data-g]"); if (gl) return groupMenu(ev, gl.dataset.g);
    });
    root.addEventListener("input", ev => { if (ev.target.name !== "q") return; clearTimeout(this._qt); this._qt = setTimeout(() => { this.q = ev.target.value; this._focusQ = true; this.render(); }, 220); });
    /* glisser : acteurs (ou dossier) → groupe ; portrait → autre portrait (ordre) ou autre groupe (copie) */
    root.addEventListener("dragstart", ev => { const t = ev.target.closest?.(".pm-t[data-id]"); if (t) return ev.dataTransfer.setData("text/plain", JSON.stringify({ pmMember: t.dataset.id, from: this.groupId }));
      const gl = ev.target.closest?.(".pm-g[data-g]"); if (gl) ev.dataTransfer.setData("text/plain", JSON.stringify({ pmGroup: gl.dataset.g })); });
    root.addEventListener("dragover", ev => { if (ev.target.closest(".pm-main, .pm-g, .pm-w")) ev.preventDefault(); });
    root.addEventListener("drop", async ev => {
      let data; try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch (e) { return; } ev.preventDefault();
      const wd = ev.target.closest(".pm-w"); if (wd) { if (!data?.pmGroup) return; return updateData(dd => { const r = dd.groups.find(x => x.id === data.pmGroup); if (!r) return false; r.parent = ""; r.world = wd.dataset.w; }); }
      const gl = ev.target.closest(".pm-g[data-g]"); const tile = ev.target.closest(".pm-t[data-id]"); const target = gl?.dataset.g || this.groupId; if (!target) return;
      if (data?.type === "Actor") { const a = await fromUuid(data.uuid); if (a) await addActors(target, [a.id]); return; }
      if (data?.type === "Folder" && data.documentName === "Actor") { const f = await fromUuid(data.uuid); if (f) await addActors(target, f.contents.map(a => a.id)); return; }
      if (data?.pmMember && gl && gl.dataset.g !== data.from) return addActors(gl.dataset.g, [data.pmMember]);
      if (data?.pmMember && tile && tile.dataset.id !== data.pmMember) return updateData(dd => { const g = dd.groups.find(x => x.id === this.groupId); if (!g) return false; const a = g.members.indexOf(data.pmMember), b = g.members.indexOf(tile.dataset.id); if (a < 0 || b < 0) return false; g.members.splice(a, 1); g.members.splice(b, 0, data.pmMember); });
      if (data?.pmGroup && gl && data.pmGroup !== gl.dataset.g) return updateData(dd => { const a = dd.groups.findIndex(x => x.id === data.pmGroup), b = dd.groups.findIndex(x => x.id === gl.dataset.g); if (a < 0 || b < 0) return false; const [x] = dd.groups.splice(a, 1); const tg = dd.groups.find(y => y.id === gl.dataset.g); x.parent = tg.parent; x.world = tg.parent ? "" : (tg.world || ""); dd.groups.splice(dd.groups.indexOf(tg), 0, x); });
    });
  }
  async #act(a, b, ev) {
    const s = getScene(), d = getData();
    switch (a) {
      case "classic":
        clearTimeout(this._qt);
        this._focusQ = false;
        this.classic = !this.classic;
        return this.render();
      case "live": return setScene({ active: !s.active });
      case "nospk": return setScene({ speakers: [] });
      case "clear": return updateScene(ss => { ss.groups = []; ss.speakers = []; prune(ss); });
      case "style": return StyleApp.open();
      case "mode": return setDisplay(b.dataset.m);
      case "gon": return showGroup(this.groupId, true);
      case "goff": return showGroup(this.groupId, false);
      case "byworld": return setByWorld(!byWorld());
      case "import": return importMenu(ev);
      case "montrer": return game.modules.get(MOD).api?.montrer?.();
      case "add": return this.groupId ? pickActors(this.groupId) : null;
      case "gadd": { const name = await askText("Nouveau groupe", "Nom"); if (!name) return; const id = uid(); await updateData(dd => { dd.groups.push({ id, name, color: "", parent: "", gmg: "", zone: "", font: "", members: [], look: {} }); }); this.groupId = id; return this.render(); }
    }
  }
}
