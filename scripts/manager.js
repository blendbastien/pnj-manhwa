/* Une seule application MJ. Les menus de la régie et ceux de la scène partagent leurs actions. */
import { MOD, DISPLAYS, DISPLAY_ICONS, showOf, readData, readScene, updateData, setScene, updateScene, sceneGroup, prune, npcView, ensureNpc, uid, esc, descendants } from "./main.js";
import { openMenu, closeMenu } from "./menu.js";
import { StyleApp, editPortrait, editGroup } from "./style.js";
import { Regie } from "./regie.js";
import { Stage } from "./stage.js";
import { importMenu, exportGroups } from "./transfer.js";
import { cropPortrait } from "./crop.js";

const AppV2 = foundry.applications.api.ApplicationV2;
const DialogV2 = foundry.applications.api.DialogV2;

const tree = (d, id) => [id, ...descendants(d, id).map(x => x.g.id)];
const shownIn = (s, gid, id) => !!sceneGroup(s, gid)?.shown.includes(id);

/* ── actions partagées (fenêtre, scène) ── */
export function isPaused() {
  const scene = readScene();
  return !scene.active && (Manager.instance?.regie.hold || scene.groups.some(g => g.shown.length));
}

export async function toggleShown(gid, id, activate = !isPaused()) {
  const members = readData().groups.find(g => g.id === gid)?.members;
  if (!members?.includes(id)) return;
  await updateScene(s => {
    const sg = sceneGroup(s, gid, true);
    if (sg.shown.includes(id)) sg.shown = sg.shown.filter(x => x !== id);
    else {
      const shown = new Set([...sg.shown, id]);
      sg.shown = members.filter(m => shown.has(m));
      if (activate) s.active = true;
    }
    prune(s);
  });
}
export async function removeEverywhere(id) { await updateScene(s => { for (const g of s.groups) g.shown = g.shown.filter(x => x !== id); prune(s); }); }
export async function toggleSpeaker(id) { await updateScene(s => { s.speakers = s.speakers.includes(id) ? s.speakers.filter(x => x !== id) : [...s.speakers, id]; }); }
export async function showGroup(gid, on = null, activate = !isPaused()) {
  const d = readData(); const ids = tree(d, gid); const s0 = readScene();
  const all = on === null && ids.every(id => { const g = d.groups.find(x => x.id === id); return !g?.members.length || g.members.every(m => shownIn(s0, id, m)); }) && ids.some(id => sceneGroup(s0, id)?.shown.length);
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
export const shutWorlds = () => { try { const l = game.settings.get(MOD, "worldShut"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
export async function toggleWorld(world) {
  const closed = shutWorlds();
  await game.settings.set(MOD, "worldShut", closed.includes(world) ? closed.filter(w => w !== world) : [...closed, world]);
  Manager.instance?.render();
}
export function worldMenu(ev, world) {
  openMenu(ev, [
    { icon: "fa-pen", label: "Renommer le monde…", fn: async () => {
      const name = await askText("Renommer le monde", "Nom", world, worldsOf(readData()));
      if (!name || name === world) return;
      await updateData(d => { for (const g of d.groups) if (!g.parent && (g.world || "") === world) g.world = name; });
      const closed = shutWorlds();
      if (closed.includes(world)) {
        await game.settings.set(MOD, "worldShut", [...new Set(closed.map(w => w === world ? name : w))]);
        Manager.instance?.render();
      }
    } },
    { icon: "fa-file-export", label: "Exporter ce monde…", fn: () => exportGroups(world) }
  ], world || "Sans monde");
}

async function createGroup(parent = null) {
  const name = await askText(parent ? `Sous-groupe de « ${parent.name} »` : "Nouveau groupe", "Nom");
  if (!name) return;
  const id = uid();
  await updateData(d => {
    if (parent && !d.groups.some(g => g.id === parent.id)) return false;
    d.groups.push({ id, name, color: parent?.color || "", parent: parent?.id || "", gmg: "", zone: "", font: "", members: [], look: {}, show: "", world: "" });
    if (Manager.instance) { Manager.instance.groupId = id; Manager.instance.q = ""; }
  });
}

/** Le groupe sélectionné fournit un contexte seulement si le portrait lui appartient. */
export function portraitMenu(ev, id, gid = null) {
  if (!game.user.isGM) return;
  const d = readData(), s = readScene(), v = npcView(id, d, s);
  const g = gid && d.groups.find(x => x.id === gid && x.members.includes(id));
  const on = g && shownIn(s, gid, id);
  const several = on && s.groups.some(x => x.id !== gid && x.shown.includes(id));
  const folded = v.shown && Stage.look(s, d).fold && s.groups.some(x => x.shown.includes(id) && showOf(d, s, x.id) !== "panels");
  openMenu(ev, [
    g && !on ? { icon: "fa-tv", label: v.shown ? `Afficher via ${g.name}` : "Faire entrer", fn: () => toggleShown(gid, id) } : null,
    several ? { icon: "fa-eye-slash", label: `Masquer pour « ${g.name} »`, fn: () => toggleShown(gid, id) } : null,
    v.shown ? { icon: "fa-xmark", label: "Retirer de la scène", fn: () => removeEverywhere(id) } : null,
    folded ? { icon: s.up.includes(id) ? "fa-chevron-down" : "fa-chevron-up", label: s.up.includes(id) ? "Replier" : "Déplier", fn: () => Stage.toggleUp(id) } : null,
    { icon: v.speaker ? "fa-microphone-slash" : "fa-microphone", label: v.speaker ? "Ne parle plus" : "Orateur", fn: () => toggleSpeaker(id), cls: "spk", off: !v.shown },
    { icon: v.revealed ? "fa-user-secret" : "fa-signature", label: v.revealed ? "Cacher le nom (???)" : "Révéler le nom", fn: () => updateData(dd => { const n = ensureNpc(dd, id); n.revealed = !n.revealed; }) },
    { icon: "fa-image", label: "Montrer l'image", cls: "mirror", fn: () => game.modules.get(MOD).api?.quickShow?.(v.actor) },
    { sep: true },
    { icon: "fa-crop-simple", label: "Recadrer…", fn: () => cropPortrait(id), off: !v.exists },
    { icon: "fa-sliders", label: "Personnaliser le portrait…", fn: () => editPortrait(id) },
    { icon: "fa-id-card", label: "Ouvrir la fiche", fn: () => v.actor?.sheet?.render(true), off: !v.actor },
    g ? { sep: true } : null,
    g ? { icon: "fa-user-minus", label: `Retirer du groupe « ${g.name} »`, cls: "danger", fn: () => removeMember(gid, id) } : null
  ], v.realName);
}
/** 4.6 : mode d'un groupe (ou d'un sous-groupe) : en bas (VN), devant, les deux, ou comme ce dont il dépend */
export const setDisplay = v => updateScene(s => { if (s.pan.style.display === v) return false; s.pan.style.display = v; });
const setShow = (gid, v) => updateData(d => { const x = d.groups.find(y => y.id === gid); if (!x || (x.show || "") === v) return false; x.show = v; });
function displayItems(d, s, gid) { const g = d.groups.find(x => x.id === gid); const cur = g.show in DISPLAYS ? g.show : ""; const up = g.parent ? DISPLAYS[showOf(d, s, g.parent)] : DISPLAYS[s.pan.style.display];
  return [...Object.entries(DISPLAYS).map(([k, n]) => ({ icon: DISPLAY_ICONS[k], label: n, cls: `mode${cur === k ? " cur" : ""}`, hint: cur === k ? "choisi" : "", fn: () => setShow(gid, k) })),
    { icon: "fa-link", label: g.parent ? "Hériter du parent" : "Hériter du mode général", cls: `mode${cur === "" ? " cur" : ""}`, hint: up, fn: () => setShow(gid, "") }]; }
export function displayMenu(ev, gid) { const d = readData(); const g = d.groups.find(x => x.id === gid); if (g) openMenu(ev, displayItems(d, readScene(), gid), `Mode — ${g.name}`); }
/** menu clic droit d'un groupe (fenêtre) */
export function groupMenu(ev, gid) {
  const d = readData(), g = d.groups.find(x => x.id === gid);
  if (!g || !game.user.isGM) return;
  const s = readScene(), any = tree(d, gid).some(id => sceneGroup(s, id)?.shown.length);
  const mode = DISPLAYS[showOf(d, s, gid)];
  openMenu(ev, [
    { icon: "fa-eye", label: "Faire entrer le groupe", cls: "go", fn: () => showGroup(gid, true) },
    { icon: "fa-eye-slash", label: "Masquer le groupe", fn: () => showGroup(gid, false), off: !any },
    { icon: "fa-signature", label: "Révéler tous les noms", fn: () => updateData(dd => {
      const x = dd.groups.find(y => y.id === gid);
      if (!x) return false;
      for (const m of x.members) ensureNpc(dd, m).revealed = true;
    }) },
    { sep: true },
    { icon: "fa-layer-group", label: "Affichage du groupe…", hint: g.show ? mode : `Hérité · ${mode}`, fn: () => displayMenu(ev, gid) },
    { icon: "fa-sliders", label: "Personnaliser le groupe…", fn: () => editGroup(gid) },
    { icon: "fa-star", label: d.fav === gid ? "Oublier ce choix par défaut" : "Choisir par défaut", cls: "fav", fn: () => updateData(dd => { dd.fav = dd.fav === gid ? "" : gid; }) },
    { icon: "fa-user-plus", label: "Ajouter des portraits…", fn: () => pickActors(gid) },
    { icon: "fa-folder-plus", label: "Ajouter un sous-groupe…", fn: () => createGroup(g) },
    { sep: true },
    { icon: "fa-trash", label: "Supprimer le groupe", cls: "danger", fn: async () => { const kids = descendants(d, gid).length; if (!await confirm("Supprimer le groupe", `<p>Supprimer <b>${esc(g.name)}</b>${kids ? ` et ses ${kids} sous-groupe(s)` : ""} ? Les acteurs ne sont pas supprimés.</p>`)) return;
      const ids = tree(d, gid); await updateData(dd => { dd.groups = dd.groups.filter(x => !ids.includes(x.id)); if (ids.includes(dd.fav)) dd.fav = ""; }); await updateScene(ss => { ss.groups = ss.groups.filter(x => !ids.includes(x.id)); prune(ss); }); } }
  ], g.name);
}
export async function addActors(gid, ids) {
  await updateData(d => {
    const group = d.groups.find(g => g.id === gid);
    if (!group) return false;
    const known = new Set(group.members);
    const added = [...new Set(ids)].filter(id => !known.has(id) && game.actors.get(id));
    if (!added.length) return false;
    group.members.push(...added);
    for (const id of added) ensureNpc(d, id);
  });
}
export async function pickActors(gid) {
  const d = readData(); const g = d.groups.find(x => x.id === gid); if (!g) return; const members = new Set(g.members); const list = game.actors.filter(a => !members.has(a.id)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const r = await DialogV2.prompt({ window: { title: `Ajouter à « ${g.name} »`, icon: "fa-solid fa-user-plus" }, classes: ["pm-dialog"], position: { width: 520 },
    content: `<div class="pm-form pm-pick"><input type="text" name="q" placeholder="Rechercher"><div class="pm-picks">${list.map(a => `<label data-n="${esc(a.name.toLowerCase())}"><input type="checkbox" name="a" value="${a.id}"><img loading="lazy" decoding="async" src="${esc(a.img)}" alt=""><span>${esc(a.name)}</span></label>`).join("")}</div></div>`,
    ok: { label: "Ajouter", icon: "fa-solid fa-check", callback: (ev, btn) => [...btn.form.querySelectorAll('[name="a"]:checked')].map(x => x.value) }, rejectClose: false,
    render: (ev, dlg) => { const el = dlg.element; const q = el.querySelector('[name="q"]'); q?.addEventListener("input", () => { const t = q.value.toLowerCase(); el.querySelectorAll(".pm-picks label").forEach(l => { l.style.display = l.dataset.n.includes(t) ? "" : "none"; }); }); } }).catch(() => null);
  if (r?.length) await addActors(gid, r);
}

export class Manager extends AppV2 {
  static instance = null;
  static DEFAULT_OPTIONS = { id: "pm-manager", classes: ["pm-manager"], window: { title: "Portrait - Manhwa", icon: "fa-solid fa-people-group", resizable: true, minimizable: true }, position: { width: 1080, height: 640 } };

  static open() {
    if (!game.user.isGM) return ui.notifications.warn("Réservé au MJ.");
    Manager.instance ??= new Manager();
    return Manager.instance.render(true);
  }

  constructor(...a) {
    super(...a);
    this.groupId = null;
    this.q = "";
    this.regie = new Regie(this, (a, b, ev) => this.#act(a, b, ev));
  }

  _onClose() {
    this.regie.detach();
    closeMenu();
    Manager.instance = null;
  }

  changed(key) {
    if (!this.rendered) return;
    if (key === "scene") this.regie.sync();
    else this.render();
  }

  async _renderHTML() {
    const data = readData();
    if (!data.groups.some(g => g.id === this.groupId)) {
      this.groupId = data.groups.find(g => g.id === data.fav)?.id ?? data.groups.find(g => !g.parent)?.id ?? null;
      this.q = "";
    }
    return this.regie.html(data, readScene());
  }

  _replaceHTML(result, content) {
    this.regie.detach();
    content.innerHTML = result;
    this.regie.mount(content.querySelector(".pm-regie"));
  }

  #act(action, button, ev) {
    switch (action) {
      case "live": return setScene({ active: !readScene().active });
      case "nospk": return setScene({ speakers: [] });
      case "clear": return updateScene(s => { s.groups = []; prune(s); });
      case "style": return StyleApp.open();
      case "mode": return setDisplay(button.dataset.m);
      case "gon": return showGroup(this.groupId, true);
      case "goff": return showGroup(this.groupId, false);
      case "byworld": return setByWorld(!byWorld());
      case "import": return importMenu(ev);
      case "montrer": return game.modules.get(MOD).api?.montrer?.();
      case "add": return this.groupId && pickActors(this.groupId);
      case "gadd": return createGroup();
    }
  }
}
