/* Portrait - Manhwa 4.5 — importer / exporter les groupes de PNJ.
   · Depuis les dossiers d'acteurs de ce monde : un dossier = un groupe, ses sous-dossiers = ses sous-groupes.
   · D'un monde Foundry à l'autre, par un fichier : les acteurs sont retrouvés par leur identifiant, sinon par leur nom ; ceux qui manquent peuvent être créés (nom et image).
   Rien n'est jamais effacé : un groupe du même nom (même monde, même rattachement) reçoit seulement ce qui lui manque. */
import { getData, readData, updateData, descendants, ensureNpc, gmGroupList, uid, esc } from "./main.js";
import { openMenu } from "./menu.js";
import { Manager, setByWorld, byWorld, worldsOf } from "./manager.js";

const TYPE = "pnj-manhwa-groups"; const fa = i => `<i class="fa-solid ${i}"></i>`; const low = s => String(s || "").trim().toLowerCase();
const Dlg = () => foundry.applications.api.DialogV2;
const worldField = (v, list) => `<label><b>Monde de ces groupes</b><input type="text" name="world" value="${esc(v)}" list="pm-iw" placeholder="aucun"><datalist id="pm-iw">${list.map(w => `<option value="${esc(w)}"></option>`).join("")}</datalist></label>`;
const treeRows = rows => `<div class="pm-tree">${rows.map(r => `<label class="cb" style="--d:${r.depth}"><input type="checkbox" name="g" value="${esc(r.id)}" data-up="${esc(r.up || "")}"${r.on ? " checked" : ""}><span>${esc(r.name)}</span><small>${esc(r.info)}</small></label>`).join("")}</div>`;
/* cocher un groupe coche (ou décoche) aussi ses sous-groupes */
const bindTree = el => el.addEventListener("change", e => { const t = e.target; if (t.name !== "g") return; const go = id => { for (const c of el.querySelectorAll(`[name="g"][data-up="${CSS.escape(id)}"]`)) { c.checked = t.checked; go(c.value); } }; go(t.value); });
const picked = btn => [...btn.form.querySelectorAll('[name="g"]:checked')].map(x => x.value);

export function importMenu(ev) {
  return openMenu(ev, [
    { icon: "fa-folder-tree", label: "Depuis les dossiers d'acteurs…", fn: importFolders },
    { icon: "fa-file-import", label: "Depuis un autre monde (fichier)…", fn: importFile },
    { sep: true },
    { icon: "fa-file-export", label: "Exporter les groupes de ce monde…", fn: () => exportGroups() }
  ], "Importer");
}

/** ajoute des groupes décrits par src = [{ key, up, name, members, extra }] (parents avant enfants) sans rien effacer ; rend le nombre de groupes créés et complétés */
async function merge(src, world, npcs = {}, cats = []) {
  const r = { made: 0, filled: 0, first: "" };
  await updateData(d => { const at = new Map();
    for (const c of cats) if (!d.cats.some(x => x.id === c.id)) d.cats.push(c);
    for (const s of src) { const parent = at.get(s.up) || "";
      let g = d.groups.find(x => low(x.name) === low(s.name) && (x.parent || "") === parent && (parent || low(x.world) === low(world)));
      if (!g) { g = { color: "", gmg: "", zone: "", font: "", show: "", look: {}, ...(s.extra || {}), id: uid(), name: s.name, parent, world: parent ? "" : world, members: [] }; d.groups.push(g); r.made++; } else r.filled++;
      at.set(s.key, g.id); if (s.members.length) r.first ||= g.id;
      for (const id of s.members) { if (!g.members.includes(id)) g.members.push(id); if (!d.npcs[id] && npcs[id]) d.npcs[id] = npcs[id]; ensureNpc(d, id); } } });
  if (world && !byWorld()) await setByWorld(true);
  if (Manager.instance && r.first) { Manager.instance.groupId = r.first; Manager.instance.q = ""; Manager.instance.render(); }
  return r;
}
const say = (r, more = "") => ui.notifications.info(`Portrait : ${r.made} groupe(s) créé(s), ${r.filled} complété(s)${more}.`);

/* ── 1. dossiers d'acteurs ── */
async function importFolders() {
  const all = game.folders.filter(f => f.type === "Actor"); if (!all.length) return ui.notifications.warn("Portrait : il n'y a aucun dossier d'acteurs dans ce monde.");
  const kids = p => all.filter(f => (f.folder?.id || "") === p).sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true })); const rows = [];
  const walk = (p, depth) => { for (const f of kids(p)) { rows.push({ id: f.id, up: p, name: f.name, depth, info: `${f.contents.length}` }); walk(f.id, depth + 1); } }; walk("", 0);
  const res = await Dlg().prompt({ window: { title: "Importer des dossiers d'acteurs", icon: "fa-solid fa-folder-tree" }, classes: ["pm-dialog"], position: { width: 520 }, rejectClose: false,
    content: `<div class="pm-form pm-io"><p>Chaque dossier coché devient un groupe, ses sous-dossiers cochés ses sous-groupes.</p>${treeRows(rows)}${worldField("", worldsOf(readData()))}</div>`,
    ok: { label: "Importer", icon: "fa-solid fa-check", callback: (ev, btn) => ({ ids: picked(btn), world: btn.form.elements.world.value.trim() }) }, render: (ev, dlg) => bindTree(dlg.element ?? dlg) }).catch(() => null);
  if (!res?.ids.length) return; const on = new Set(res.ids); const byId = new Map(all.map(f => [f.id, f]));
  const src = rows.filter(r => on.has(r.id)).map(r => { let up = r.up; while (up && !on.has(up)) up = byId.get(up)?.folder?.id || ""; return { key: r.id, up, name: r.name, members: byId.get(r.id).contents.map(a => a.id) }; });
  say(await merge(src, res.world));
}

/* ── 2. export ── */
export async function exportGroups(only = null) {
  const d = getData(); const rows = []; const here = game.world?.title || "Monde";
  for (const r of d.groups.filter(g => !g.parent && (only === null || (g.world || "") === only)).sort((a, b) => (a.world || "").localeCompare(b.world || "", "fr")))
    for (const { g, depth } of [{ g: r, depth: 0 }, ...descendants(d, r.id)]) rows.push({ id: g.id, up: g.parent, name: g.name, depth, on: true, info: `${g.members.length}${!g.parent && g.world ? ` · ${g.world}` : ""}` });
  if (!rows.length) return ui.notifications.warn("Portrait : aucun groupe à exporter.");
  const ids = await Dlg().prompt({ window: { title: "Exporter des groupes", icon: "fa-solid fa-file-export" }, classes: ["pm-dialog"], position: { width: 520 }, rejectClose: false,
    content: `<div class="pm-form pm-io"><p>Le fichier se charge ensuite dans un autre monde : Importer › Depuis un autre monde.</p>${treeRows(rows)}</div>`,
    ok: { label: "Exporter", icon: "fa-solid fa-check", callback: (ev, btn) => picked(btn) }, render: (ev, dlg) => bindTree(dlg.element ?? dlg) }).catch(() => null);
  if (!ids?.length) return; const groups = d.groups.filter(g => ids.includes(g.id)); const used = new Set(groups.flatMap(g => g.members));
  const out = { type: TYPE, v: 1, world: only || here, groups, npcs: Object.fromEntries(Object.entries(d.npcs).filter(([id]) => used.has(id))), cats: d.cats,
    actors: [...used].map(id => game.actors.get(id)).filter(Boolean).map(a => ({ id: a.id, name: a.name, img: a.img, type: a.type })) };
  const slug = out.world.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "monde";
  foundry.utils.saveDataToFile(JSON.stringify(out), "application/json", `portrait-groupes-${slug}.json`);
}

/* ── 3. fichier d'un autre monde ── */
const finder = () => { const names = new Map(); for (const a of game.actors) { const k = low(a.name); names.set(k, names.has(k) ? null : a.id); }   /* deux acteurs du même nom : on ne devine pas */
  return a => (game.actors.get(a.id) && low(game.actors.get(a.id).name) === low(a.name)) ? a.id : names.get(low(a.name)) || null; };
async function importFile() {
  const text = await new Promise(res => { const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json"; i.addEventListener("change", async () => res(i.files[0] ? await i.files[0].text() : null)); i.addEventListener("cancel", () => res(null)); i.click(); });
  if (text) return importText(text);
}
export async function importText(text) {
  let f = null; try { f = JSON.parse(text); } catch (e) { f = null; }
  if (f?.type !== TYPE || !Array.isArray(f.groups)) return ui.notifications.warn("Portrait : ce fichier ne vient pas de « Exporter les groupes ».");
  const find = finder(); const map = new Map((f.actors || []).map(a => [a.id, find(a)])); const rows = []; const D = { groups: f.groups };
  const ids = new Set(f.groups.map(g => g.id)); for (const g of f.groups) if (g.parent && !ids.has(g.parent)) g.parent = "";
  for (const r of f.groups.filter(g => !g.parent)) for (const { g, depth } of [{ g: r, depth: 0 }, ...descendants(D, r.id)]) rows.push({ id: g.id, up: g.parent, name: g.name, depth, on: true, info: `${g.members.filter(m => map.get(m)).length}/${g.members.length} ici` });
  const miss = (f.actors || []).filter(a => !map.get(a.id)).length; const worlds = [...new Set(f.groups.map(g => g.world).filter(Boolean))];
  const res = await Dlg().prompt({ window: { title: `Importer — ${f.world || "autre monde"}`, icon: "fa-solid fa-file-import" }, classes: ["pm-dialog"], position: { width: 520 }, rejectClose: false,
    content: `<div class="pm-form pm-io"><p>« ici » : acteurs retrouvés dans ce monde.</p>${treeRows(rows)}${worldField(worlds.length > 1 ? "" : worlds[0] || f.world || "", [...new Set([...worldsOf(readData()), ...worlds, f.world].filter(Boolean))])}
      ${worlds.length > 1 ? `<p>Laisse le monde vide pour garder celui de chaque groupe (${esc(worlds.join(", "))}).</p>` : ""}
      ${miss ? `<label class="cb"><input type="checkbox" name="make"> Créer les ${miss} acteurs qui manquent (nom et image seulement)</label>` : ""}</div>`,
    ok: { label: "Importer", icon: "fa-solid fa-check", callback: (ev, btn) => ({ ids: picked(btn), world: btn.form.elements.world.value.trim(), make: !!btn.form.elements.make?.checked }) }, render: (ev, dlg) => bindTree(dlg.element ?? dlg) }).catch(() => null);
  if (!res?.ids.length) return; const on = new Set(res.ids); const groups = rows.map(r => f.groups.find(g => g.id === r.id)).filter(g => on.has(g.id)); const used = new Set(groups.flatMap(g => g.members));
  if (res.make) { const need = (f.actors || []).filter(a => used.has(a.id) && !map.get(a.id)); const cls = getDocumentClass("Actor"); const types = (game.documentTypes?.Actor || []).filter(t => t !== "base"); const typeOf = t => types.includes(t) ? t : types[0];
    if (need.length) { const name = res.world || f.world || "Import"; const folder = game.folders.find(x => x.type === "Actor" && !x.folder && x.name === name) || await getDocumentClass("Folder").create({ name, type: "Actor" });
      const made = await cls.createDocuments(need.map(a => ({ name: a.name, type: typeOf(a.type), img: a.img, folder: folder.id }))); made.forEach((a, i) => map.set(need[i].id, a.id)); } }
  const okGm = new Set(gmGroupList().map(x => x.id)); let lost = 0; const npcs = {}; for (const [id, n] of Object.entries(f.npcs || {})) if (map.get(id)) npcs[map.get(id)] = n;
  const byW = new Map(); for (const g of groups) { let up = g.parent; while (up && !on.has(up)) up = f.groups.find(x => x.id === up)?.parent || ""; let r = g; while (r.parent) { const p = f.groups.find(x => x.id === r.parent); if (!p) break; r = p; }
    const { id, name, members, parent, world, ...extra } = g; if (extra.gmg && !okGm.has(extra.gmg)) { extra.gmg = ""; lost++; } const w = res.world || r.world || f.world || "";
    if (!byW.has(w)) byW.set(w, []); byW.get(w).push({ key: id, up, name, extra, members: members.map(m => map.get(m)).filter(Boolean) }); }
  const sum = { made: 0, filled: 0 }; for (const [w, src] of byW) { const r = await merge(src, w, npcs, f.cats || []); sum.made += r.made; sum.filled += r.filled; }
  const left = [...used].filter(m => !map.get(m)).length; say(sum, left ? `, ${left} acteur(s) introuvable(s) ici` : "");
  if (lost) ui.notifications.warn(`Portrait : ${lost} groupe(s) étaient réservés à un Groupe MJ qui n'existe pas dans ce monde. Ils sont maintenant visibles de tous les joueurs : règle-le dans « Personnaliser ».`);
}
