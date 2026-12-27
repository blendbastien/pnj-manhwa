/* Portrait - Manhwa — les panneaux du mode « Devant ».
   #pm-panels = calque plein écran ; .pm-dock = pile de panneaux à une position (haut, bas, gauche, droite, centre) ; .pm-panel.float = panneau détaché (position en % de l'écran).
   Un panneau = un groupe PRINCIPAL et ses sous-groupes (pages) : molette sur le panneau (ou clic puis flèches haut / bas) pour faire défiler les sous-groupes.
   Sous-groupes : « libre » (chaque joueur choisit sa page) ou « imposé » (la page du MJ s'affiche chez tous).
   Quels groupes ? Ceux dont l'affichage est « Devant » ou « Les deux » (showOf : choix du groupe, de ses parents ou de la régie).
   MJ : disposition PARTAGÉE (scene.pan.panels / scene.pan.merged). Joueur : PERSONNELLE, rangée dans son compte (drapeau « panels » de l'utilisateur), jamais dans le navigateur.
   Réglages communs : scene.pan.style (fenêtre Paramètres, onglet Devant). Clic droit sur le titre d'un panneau = son menu. */
import { meta, sized, OVER } from "./sharp.js";
import { MOD, FONT_CSS, PAN_DEFAULT, DISPLAYS, getData, getScene, readData, readScene, updateScene, npcView, esc, prune, rootOf, descendants, pathOf, visibleFor, showOf } from "./main.js";
import { Stage } from "./stage.js";
import { openMenu } from "./menu.js";
import { portraitMenu, toggleSpeaker, displayMenu } from "./manager.js";
import { StyleApp, editGroup } from "./style.js";

const ALL = "__all";
const clampSize = v => Math.max(28, Math.min(400, Math.round(v)));
const num = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const col = c => /^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? c : "";

function portraitHTML(v) {
  const c = v.crop; const src = esc(v.img).replace(/'/g, "%27"); const z = num(c.z, 100);
  return `<img src="${src}" draggable="false" loading="lazy" alt="" style="object-position:${num(c.x, 50)}% ${num(c.y, 25)}%;${z !== 100 ? `transform:scale(${Math.max(.3, z / 100)});transform-origin:${num(c.x, 50)}% ${num(c.y, 25)}%` : ""}">`;
}

export class Panels {
  /* ── disposition personnelle du joueur : dans son compte ── */
  static local() {
    if (!Panels._loc) { let raw = null; try { raw = game.user.getFlag(MOD, "panels"); } catch (e) { raw = null; }
      try { Panels._loc = (typeof raw === "string" ? JSON.parse(raw) : raw) || {}; } catch (e) { Panels._loc = {}; } }
    return foundry.utils.deepClone(Panels._loc);
  }
  static saveLocal(l) { Panels._loc = l; Panels._saving = true; clearTimeout(Panels._locT);
    Panels._locT = setTimeout(() => { Promise.resolve(game.user.setFlag(MOD, "panels", JSON.stringify(l))).catch(e => console.warn(MOD, e)).finally(() => { Panels._saving = false; }); }, 300); }
  static setLocal(gid, patch) { const l = Panels.local(); l[gid] = { ...(l[gid] || {}), ...patch }; for (const k of Object.keys(l[gid])) if (l[gid][k] === undefined || l[gid][k] === null) delete l[gid][k]; if (!Object.keys(l[gid]).length) delete l[gid]; Panels.saveLocal(l); }
  static resetLocal(gid) { const l = Panels.local(); if (gid) delete l[gid]; else for (const k of Object.keys(l)) delete l[k]; Panels.saveLocal(l); Panels.refresh(); }
  static userChanged() { if (Panels._saving) return; Panels._loc = null; Panels.refresh(); }
  static canPersonal() { let on = true; try { on = !!game.settings.get(MOD, "personalLayout"); } catch (e) { on = true; } return !game.user.isGM && on; }
  static canEdit() { return game.user.isGM || Panels.canPersonal(); }
  /* faire défiler les sous-groupes : MJ toujours ; joueur seulement en mode libre */
  static canRoll(scene = getScene()) { return game.user.isGM || (scene.pan.style.subMode || "free") !== "forced"; }
  /* réglages personnels qui s'appliquent : rien pour le MJ ; la page seulement si la disposition personnelle est coupée ; pas de page en mode imposé */
  static myLocal(scene = getScene()) { if (game.user.isGM) return {}; const l = Panels.local(); const pers = Panels.canPersonal(), roll = Panels.canRoll(scene);
    for (const [k, v] of Object.entries(l)) { if (!pers) l[k] = v.sub ? { sub: v.sub } : {}; if (!roll) delete l[k].sub; } return l; }

  static el() {
    let el = document.getElementById("pm-panels");
    if (!el) { el = document.createElement("div"); el.id = "pm-panels"; document.body.appendChild(el);
      el.addEventListener("click", Panels.onClick); el.addEventListener("pointerdown", Panels.onDown); el.addEventListener("contextmenu", Panels.onMenu);
      el.addEventListener("wheel", Panels.onWheel, { passive: false });
      el.addEventListener("dblclick", ev => { const h = ev.target.closest(".pm-ghead"); if (!h || !Panels.canEdit()) return; ev.preventDefault(); Panels.dock(h.closest(".pm-panel").dataset.group); });
      document.addEventListener("pointerdown", ev => { if (Panels._focus && !ev.target.closest?.(`#pm-panels .pm-panel[data-group="${Panels._focus}"]`)) Panels.setFocus(null); }, true);
      document.addEventListener("keydown", ev => { if (!Panels._focus || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "") || document.activeElement?.isContentEditable) return;
        if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { if (Panels.step(Panels._focus, ev.key === "ArrowDown" ? 1 : -1)) { ev.preventDefault(); ev.stopPropagation(); } } else if (ev.key === "Escape") Panels.setFocus(null); }, true);
      const soon = foundry.utils.debounce(() => Panels.fit(), 80); const kick = () => { soon(); clearTimeout(Panels._kickT); Panels._kickT = setTimeout(() => Panels.fit(), 450); };
      window.addEventListener("resize", kick);
      try { const ro = new ResizeObserver(kick); for (const id of ["ui-right", "sidebar", "sidebar-content", "ui-left", "scene-controls"]) { const e = document.getElementById(id); if (e) ro.observe(e); } } catch (e) { console.debug(MOD, e); }
      for (const h of ["collapseSidebar", "changeSidebarTab", "renderSidebar"]) Hooks.on(h, kick); }
    return el;
  }
  static panelOf(scene, id) { return (id === ALL ? scene.pan.merged : scene.pan.panels?.[id]) || {}; }
  static effective(id, scene, local) { const p = Panels.panelOf(scene, id); const l = local[id] || {};
    return { pos: l.pos ?? p.pos ?? null, size: l.size ?? p.size ?? null, compact: l.compact ?? p.compact ?? (scene.pan.style.compact !== false), collapsed: l.collapsed ?? p.collapsed ?? false, sub: l.sub ?? p.sub ?? null,
      personal: !!(l.pos || l.size || l.compact !== undefined || l.collapsed !== undefined || l.sub) }; }
  static isMerged(scene, panels) { const st = scene.pan.style; const m = st.merge || "auto"; if (m === "always") return panels.length > 0; if (m === "never") return false; const n = panels.reduce((t, g) => t + g.views.length, 0); return panels.length > 1 && n > (num(st.mergeAt, 16) || 16); }

  /** panneaux visibles : un par groupe principal, ses pages = lui puis ses sous-groupes (profondeur d'abord), seulement ceux qui ont des portraits à l'écran */
  static build(scene, data, local) {
    if (!scene.active) return [];
    const shown = new Map(scene.groups.map(sg => [sg.id, sg.shown || []]));
    const roots = new Map();
    for (const sg of scene.groups) { if (!sg.shown?.length) continue; const g = data.groups.find(x => x.id === sg.id); if (!g) continue; const r = rootOf(data, g.id) || g; if (!visibleFor(data, r)) continue; if (showOf(data, scene, g.id) === "vn") continue; roots.set(r.id, r); }
    const out = [];
    for (const r of roots.values()) {
      const pages = [{ g: r, depth: 0 }, ...descendants(data, r.id)].filter(({ g }) => showOf(data, scene, g.id) !== "vn").map(({ g, depth }) => ({ id: g.id, name: g.name, color: col(g.color) || col(r.color), depth, path: pathOf(data, g.id), views: (shown.get(g.id) || []).map(id => npcView(id, data, scene)).filter(v => v.exists) })).filter(p => p.views.length);
      if (!pages.length) continue;
      const eff = Panels.effective(r.id, scene, local); let cur = pages.findIndex(p => p.id === eff.sub); if (cur < 0) cur = 0;
      out.push({ id: r.id, name: r.name, color: col(r.color), zone: r.zone || "", font: r.font || "", pages, cur, page: pages[cur], views: pages[cur].views, allViews: pages.flatMap(p => p.views), ...eff });
    }
    return out;
  }

  /** Composition commune à l'écran et à la vue joueurs de la régie.
      La première page visible qui présente un acteur le garde dans le panneau
      fusionné. Les pages sources et les panneaux des autres zones restent intacts. */
  static display(scene, data, local = {}) {
    const groups = Panels.build(scene, data, local);
    const style = scene.pan.style;
    const free = groups.filter(g => !g.zone || g.zone === style.position);
    if (!Panels.isMerged(scene, free)) return groups;
    const seen = new Set(), sections = [], views = [];
    for (const group of free) {
      const unique = [];
      for (const v of group.views) {
        if (seen.has(v.id)) continue;
        seen.add(v.id);
        unique.push(v);
        views.push(v);
      }
      // Même si tous ses portraits sont déjà visibles, garder l'accès à ses autres pages.
      if (unique.length || group.pages.length > 1) sections.push({ ...group, views: unique });
    }
    return [
      { id: ALL, name: style.title || "Scène", sections, views, pages: null, ...Panels.effective(ALL, scene, local) },
      ...groups.filter(g => g.zone && g.zone !== style.position)
    ];
  }

  static refresh() {
    if (Panels._dragging) return;
    if (!game.ready && !game.user) return;
    const saved = readScene(), data = readData(), isGM = game.user.isGM;
    const st = Panels._preview ? { ...saved.pan.style, ...Panels._preview } : saved.pan.style;
    const scene = Panels._preview ? { ...saved, pan: { ...saved.pan, style: st } } : saved;
    const local = Panels.myLocal(scene);
    const groups = Panels.display(scene, data, local);
    if (!groups.length) { const old = document.getElementById("pm-panels"); if (old) { old.classList.remove("on"); old.innerHTML = ""; } return; }
    const el = Panels.el(); const POS = st.position;
    const merged = groups[0].id === ALL;
    let scale = 1; try { scale = num(game.settings.get(MOD, "playerScale"), 1) || 1; } catch (e) { scale = 1; }
    const roll = Panels.canRoll(scene); const edit = Panels.canEdit();
    const anySpk = groups.some(g => g.views.some(v => v.speaker));
    el.className = `on pos-${POS} frame-${st.frame} ratio-${st.ratio} name-${st.names} font-${st.font} nmbg-${st.nmBg} nmw-${st.nmW} nms-${st.nmSize}${st.nmBg !== "auto" || st.nmTc !== PAN_DEFAULT.nmTc ? " nmtc" : ""}${st.theme ? ` theme-${st.theme}` : ""}${st.bg ? " with-bg" : ""}${st.dim && anySpk ? " has-speaker" : ""}${isGM ? " gm" : " player"}${st.groups ? " with-groups" : ""}${merged ? " merged" : ""}${edit ? " editable" : ""}${roll ? " can-roll" : ""}`;
    el.style.cssText = `--pm-nbg:${col(st.nmBgc) || PAN_DEFAULT.nmBgc};--pm-ntc:${col(st.nmTc) || PAN_DEFAULT.nmTc};${st.theme ? "" : `--pm-acc:${col(st.accent) || PAN_DEFAULT.accent};`}--pm-bw:${num(st.border, 2)}px;--pm-radius:${num(st.radius, 10)}px;--pm-gap:${num(st.gap, 6)}px;--pp-gap:${num(st.gap, 6)}px;--pm-base:${Math.round(num(st.size, 96) * scale)}px`;
    const card = v => `<div class="pm-card${v.speaker ? " speaker" : ""}${v.hidePortrait ? " masked" : ""}${v.revealed ? "" : " unknown"}" data-id="${v.id}"${v.cat && col(v.cat.color) ? ` style="--pm-cc:${v.cat.color};${v.cat.font && FONT_CSS[v.cat.font] ? `--pm-nfont:${FONT_CSS[v.cat.font]};` : ""}"` : ""}><div class="pm-frame"><div class="pm-img">${portraitHTML(v)}</div><div class="pm-mask"><i class="fa-solid fa-question"></i></div><div class="pm-name"><span>${esc(v.name)}</span></div></div></div>`;
    /* bas du panneau : le nom des sous-groupes en petit, celui affiché allumé ; au plus 5 noms autour de lui, puis le compteur */
    const subs = g => { if (!(g.pages?.length > 1)) return ""; const N = g.pages.length, W = 2;
      const idx = N <= 2 * W + 1 ? g.pages.map((_, i) => i) : Array.from({ length: 2 * W + 1 }, (_, k) => (g.cur - W + k + N) % N);
      return `<nav class="pm-subs">${idx.map(i => { const p = g.pages[i]; return `<a data-pm="page" data-page="${p.id}" class="pg${i === g.cur ? " on" : ""}${roll ? "" : " ro"}" style="--pm-pc:${p.color || g.color || "var(--pm-acc)"}">${esc(p.depth ? p.name : g.name)}</a>`; }).join("<i class=\"sep\">·</i>")}${N > 2 * W + 1 ? `<em class="pm-pgn">${g.cur + 1}/${N}</em>` : ""}</nav>`; };
    const panel = g => {
      const size = clampSize(num(g.size ?? st.size, 96) * scale);
      const body = g.sections && st.separators && !g.collapsed
        ? g.sections.map(sec => `<div class="pm-sec" data-group="${sec.id}"${sec.color ? ` style="--pm-gc:${sec.color}"` : ""}><div class="pm-sech">${esc(sec.page?.depth ? sec.page.path.join(" › ") : sec.name)}<span>${sec.views.length}</span></div><div class="pm-row">${sec.views.map(card).join("")}</div>${subs(sec)}</div>`).join("")
        : `<div class="pm-row" data-k="${esc(g.page?.id || "")}">${g.views.map(card).join("")}</div>${subs(g)}`;
      const n = g.allViews ? g.allViews.length : g.views.length;
      return `<section class="pm-panel${g.collapsed ? " collapsed" : ""}${g.compact ? " compact" : ""}${g.pos ? " float" : ""}${g.personal ? " personal" : ""}${g.sections ? " all" : ""}${g.color ? " tinted" : ""}${g.pages?.length > 1 ? " has-subs" : ""}${Panels._focus === g.id ? " focus" : ""}" data-group="${g.id}" style="--pm-sz:${size}px;${g.color ? `--pm-gc:${g.color};` : ""}${g.font && FONT_CSS[g.font] ? `--pm-gfont:${FONT_CSS[g.font]};` : ""}${g.pos ? `left:${num(g.pos.x)}%;top:${num(g.pos.y)}%;` : ""}${g.pages?.length > 1 ? `--pm-maxn:${Math.max(...g.pages.map(p => p.views.length))};` : ""}">
        <header class="pm-ghead"><i class="fa-solid fa-grip-lines grip"></i><span class="gn">${esc(g.name)}</span><span class="gc">${n}</span></header>
        <div class="pm-body">${body}</div></section>`;
    };
    const docked = groups.filter(g => !g.pos), floating = groups.filter(g => g.pos);
    const zoneOf = g => (g.id !== ALL && g.zone) || POS; const zones = [...new Set(docked.map(zoneOf))];
    const keep = new Map(); for (const im of el.querySelectorAll(".pm-img img")) { const k = `${im.closest(".pm-card")?.dataset.id}|${im.dataset.o}`; keep.set(k, [...(keep.get(k) || []), im]); }
    el.innerHTML = zones.map(z => `<div class="pm-dock at-${z}">${z === POS && st.title && !merged ? `<div class="pm-title">${esc(st.title)}</div>` : ""}${docked.filter(g => zoneOf(g) === z).map(panel).join("")}</div>`).join("") + floating.map(panel).join("");
    /* 4.5 : les images déjà chargées resservent (plus de clignotement ni de redécodage à chaque prise de parole) */
    for (const im of el.querySelectorAll(".pm-img img")) { const o = im.getAttribute("src"); im.dataset.o = o; const id = im.closest(".pm-card").dataset.id; const k = keep.get(`${id}|${o}`)?.shift(); if (k) { k.style.cssText = im.style.cssText; im.replaceWith(k); } }
    Panels.sharpen();
    /* roulement : dès que la page d'un panneau change (molette, MJ, autre poste), les portraits arrivent en tambour — vers le bas = suivant, vers le haut = précédent */
    const LP = Panels._lastPage ||= new Map();
    for (const g of groups.flatMap(x => x.sections || [x])) { if (!g.pages) continue; const prev = LP.get(g.id); LP.set(g.id, { id: g.page.id, i: g.cur });
      if (!prev || prev.id === g.page.id) continue; const d = Panels._rolled?.id === g.id ? Panels._rolled.d : (g.cur > prev.i ? 1 : -1);
      const row = el.querySelector(`.pm-panel[data-group="${g.id}"] .pm-row, .pm-sec[data-group="${g.id}"] .pm-row`); if (!row) continue;
      row.classList.add(d > 0 ? "roll-down" : "roll-up"); row.querySelectorAll(".pm-card").forEach((c, i) => c.style.setProperty("--ri", i)); }
    Panels._rolled = null;
    Panels._fitOn = st.fit !== false; Panels.fit();
  }
  static sharpen() { clearTimeout(Panels._shT); Panels._shT = setTimeout(async () => { const dpr = window.devicePixelRatio || 1;
    for (const im of document.querySelectorAll("#pm-panels .pm-img img")) { const src = im.dataset.o; if (!src) continue; const r = im.getBoundingClientRect(); if (!r.width || !r.height) continue; const m = await meta(src); if (!m || im.dataset.o !== src) continue;
      sized(src, m.h * Math.max(r.width / m.w, r.height / m.h) * dpr * OVER).then(u => { const want = u || src; if (im.dataset.o === src && im.getAttribute("src") !== want) im.setAttribute("src", want); }); } }, 220); }
  /** aperçu local d'un réglage (fenêtre Paramètres) : rien n'est enregistré */
  static preview(patch) { Panels._preview = patch ? { ...(Panels._preview || {}), ...patch } : null; Panels.refresh(); }

  /* ── place libre : rien sous la barre latérale (elle se replie : les panneaux suivent), rien sur les outils de gauche ── */
  static limits() { const W = window.innerWidth; let r = 48; try { r = Stage.rightLimit(); } catch (e) { r = 48; }
    const sc = document.getElementById("scene-controls")?.getBoundingClientRect(); const l = sc?.width && sc.right < W / 2 ? Math.round(sc.right + 10) : 70;
    return { W, H: window.innerHeight, l: Math.max(0, Math.min(l, W * .3)), r: Math.max(0, Math.min(r, W * .6)) }; }
  /* ajustement automatique : réduit la pile (facteur commun) jusqu'à ce qu'elle tienne dans la zone libre ; compacte en dessous de 70 % */
  static fit() { const el = document.getElementById("pm-panels"); if (!el || !el.classList.contains("on")) return; const B = Panels.limits();
    el.style.setProperty("--pp-l", `${B.l}px`); el.style.setProperty("--pp-r", `${B.r}px`);
    const docks = [...el.querySelectorAll(".pm-dock")]; const isSide = d => d.classList.contains("at-left") || d.classList.contains("at-right");
    el.querySelectorAll(".pm-panel.float").forEach(p => Panels.fitFloat(p, B)); docks.forEach(d => Panels.fitDock(d, B));
    /* une pile centrée (haut, bas, centre) ne passe jamais sur une pile de côté : elle se réduit pour tenir entre les deux */
    const sides = docks.filter(isSide).map(d => d.getBoundingClientRect());
    if (sides.length) for (const c of docks.filter(d => !isSide(d))) { const rc = c.getBoundingClientRect(); let m = 0;
      for (const rs of sides) if (rc.top < rs.bottom && rc.bottom > rs.top && rc.left < rs.right + 8 && rc.right > rs.left - 8) m = Math.max(m, rs.width + 14);
      if (m) { c._ppM = m; Panels.fitDock(c, B, m); } else c._ppM = 0; }
    /* la pile du centre ne passe pas non plus sur celle du haut ni sur celle du bas : elle se réduit pour tenir entre les deux */
    const mid = docks.find(d => d.classList.contains("at-middle"));
    if (mid) { const rm = mid.getBoundingClientRect(); const cy = B.H / 2; let half = Infinity;
      for (const d of docks) { if (d === mid || isSide(d)) continue; const r = d.getBoundingClientRect(); if (r.left >= rm.right || r.right <= rm.left) continue;
        half = Math.min(half, d.classList.contains("at-top") ? cy - r.bottom - 10 : r.top - 10 - cy); }
      if (Number.isFinite(half) && rm.height > 2 * half) Panels.fitDock(mid, B, mid._ppM || 0, Math.max(120, 2 * half)); }
    Panels.clampFloats(el, B); }
  /* panneau détaché : il se réduit aussi pour tenir dans l'écran */
  static fitFloat(p, B) { const availW = Math.max(240, B.W - B.r - 40), availH = Math.max(160, B.H - 110);
    p.style.setProperty("--pm-availw", `${availW}px`); p.style.setProperty("--pm-fit", "1"); Panels.reserve(p); if (!Panels._fitOn) return; let fit = 1;
    for (let i = 0; i < 10; i++) { Panels.reserve(p); const r = p.getBoundingClientRect(); const k = Math.min(availW / r.width, availH / r.height); if (k >= 0.995) break;
      fit = Math.max(0.25, fit * Math.max(0.55, k * 0.98)); p.style.setProperty("--pm-fit", fit.toFixed(3)); if (fit <= 0.25) break; } }
  /* un panneau à sous-groupes garde la taille de son plus grand sous-groupe (largeur ET hauteur) : les cadres ne bougent pas d'une page à l'autre */
  static reserve(root) { const list = root.matches?.(".pm-panel.has-subs") ? [root] : [...root.querySelectorAll(".pm-panel.has-subs")];
    list.forEach(p => { const row = p.querySelector(".pm-row"); const c = row?.querySelector(".pm-card"); if (!row || !c) return; row.style.minHeight = "";
      /* largeurs lues au dixième de pixel (les arrondis de offsetWidth faisaient compter une rangée de trop) */
      const maxn = Number(getComputedStyle(p).getPropertyValue("--pm-maxn")) || 1; const rs = getComputedStyle(row); const gap = parseFloat(rs.columnGap) || 0; const cw = (parseFloat(getComputedStyle(c).width) || c.offsetWidth) + gap, ch = c.offsetHeight;
      const per = Math.max(1, Math.floor(((parseFloat(rs.width) || row.clientWidth) + gap + 0.5) / cw)); const rows = Math.ceil(maxn / per); row.style.minHeight = `${rows * ch + (rows - 1) * (parseFloat(getComputedStyle(row).rowGap) || 0)}px`; }); }
  /* un panneau détaché ne sort jamais de l'écran (sinon impossible de le rattraper) */
  static clampFloats(el, B) { const maxR = B.W - B.r - 6;
    el.querySelectorAll(".pm-panel.float").forEach(p => { const r = p.getBoundingClientRect(); if (r.right > maxR) p.style.left = `${Math.max(4, maxR - r.width)}px`; if (r.left < 0) p.style.left = "4px"; if (r.bottom > B.H - 4) p.style.top = `${Math.max(4, B.H - r.height - 4)}px`; if (r.top < 0) p.style.top = "4px"; }); }
  /** ce que l'interface pose en haut de l'écran (horloge, navigation des scènes, carte actuelle…) : on sonde toute la largeur libre et on garde le bloc ENTIER touché
      (le bord décoratif d'un bloc ne répond pas au sondage, son centre oui) ; les fenêtres ne comptent pas, elles se déplacent */
  static topBlocks(B) { const out = []; const seen = new Set(); const bars = ["interface", "ui-top", "ui-left", "ui-right", "ui-middle", "ui-bottom"];
    for (let x = B.l + 6; x < B.W - B.r - 4; x += 30) for (const y of [10, 28, 46, 70, 96]) {
      for (const e of document.elementsFromPoint(x, y)) { if (e.tagName === "HTML" || e.tagName === "BODY" || e.id === "board" || e.id === "interface" || e.closest("#pm-panels, #pm-stage, #pm-menu, #pause")) continue;
        if (e.closest(".window-app") || e.closest(".application")?.querySelector(":scope > .window-header")) break;
        let b = e; while (b.parentElement && !bars.includes(b.parentElement.id) && b.parentElement !== document.body && b.parentElement.getBoundingClientRect().height <= 140) b = b.parentElement;
        if (!seen.has(b)) { seen.add(b); const br = b.getBoundingClientRect(); if (br.top < 120 && br.height <= 160 && br.width < B.W * .8) out.push(br); } break; } }
    return out; }
  /** bas de ce qui se trouve en haut, à l'aplomb de la pile (0 si rien) */
  static blockTop(dock, B) { const r = dock.getBoundingClientRect(); let t = 0; B.tops ||= Panels.topBlocks(B);
    for (const br of B.tops) if (br.left < r.right + 8 && br.right > r.left - 8) t = Math.max(t, br.bottom); return t; }
  static fitDock(dock, B, margin = 0, maxH = 0) {
    const pos = [...dock.classList].find(c => c.startsWith("at-"))?.slice(3) || "top"; const side = pos === "left" || pos === "right"; const free = B.W - B.l - B.r;
    const availW = side ? Math.max(200, free * 0.32) : Math.max(240, free - 30 - 2 * margin), availH0 = Math.min(maxH || Infinity, Math.max(160, B.H - (pos === "bottom" ? 96 : 20) - (side ? 40 : 70)));
    dock.style.setProperty("--pm-availw", `${availW}px`); dock.style.setProperty("--pm-fit", "1"); dock.classList.remove("auto-compact"); Panels.reserve(dock);
    /* en haut : sous ce que l'interface y pose déjà (horloge, navigation des scènes…) */
    let availH = availH0; if (pos === "top") { dock.style.setProperty("--pp-t", "14px"); const t = Panels.blockTop(dock, B); const top = t ? Math.round(t + 8) : 14; dock.style.setProperty("--pp-t", `${top}px`); availH = Math.max(160, availH0 - (top - 14)); }
    if (!Panels._fitOn) return;
    let fit = 1;
    for (let i = 0; i < 10; i++) {
      Panels.reserve(dock); const r = dock.getBoundingClientRect(); const k = Math.min(availW / r.width, availH / r.height);
      if (k >= 0.995) break;
      fit = Math.max(0.25, fit * Math.max(0.55, k * 0.98)); dock.style.setProperty("--pm-fit", fit.toFixed(3));
      dock.classList.toggle("auto-compact", fit < 0.7);
      if (fit <= 0.25) break;
    }
  }

  /* propriété d'un panneau : MJ → scène partagée, joueur → disposition personnelle (la page des sous-groupes aussi, en mode libre) */
  static async setPanel(gid, patch) {
    if (game.user.isGM) await updateScene(s => { if (gid === ALL) { s.pan.merged = { ...(s.pan.merged || {}), ...patch }; return; } s.pan.panels ||= {}; s.pan.panels[gid] = { ...(s.pan.panels[gid] || {}), ...patch }; });
    else if (Panels.canPersonal() || (Object.keys(patch).length === 1 && "sub" in patch && Panels.canRoll())) { Panels.setLocal(gid, patch); Panels.refresh(); }
  }
  static panelState(gid) { const s = getScene(); return { scene: s, ...Panels.effective(gid, s, Panels.myLocal(s)) }; }
  /** remettre un panneau détaché à sa place */
  static dock(gid) { if (game.user.isGM) return Panels.setPanel(gid, { pos: null }); Panels.setLocal(gid, { pos: undefined }); Panels.refresh(); }
  /* sous-groupes */
  static setFocus(id) { if (Panels._focus === id) return; Panels._focus = id; document.querySelectorAll("#pm-panels .pm-panel").forEach(p => p.classList.toggle("focus", p.dataset.group === id)); }
  static pagesOf(gid) { const s = readScene(); return Panels.build(s, readData(), Panels.myLocal(s)).find(x => x.id === gid) || null; }
  static step(gid, d) { if (!Panels.canRoll()) return false; const g = Panels.pagesOf(gid); if (!g || g.pages.length < 2) return false; const i = (g.cur + d + g.pages.length) % g.pages.length; Panels._rolled = { id: gid, d }; Panels.setPanel(gid, { sub: g.pages[i].id }); return true; }
  /* molette : il suffit de survoler le panneau ; on cumule le défilement (pavés tactiles) et on attend la fin du roulement avant le suivant */
  static onWheel(ev) {
    const p = ev.target.closest(".pm-sec, .pm-panel.has-subs"); if (!p || !Panels.canRoll()) return; const gid = p.dataset.group;
    if (p.classList.contains("pm-sec") && !p.querySelector(".pm-subs")) return;
    ev.preventDefault(); ev.stopPropagation(); const now = Date.now();
    if (now - (Panels._wheelLast || 0) > 400) Panels._wheelAcc = 0; Panels._wheelLast = now;
    if (now < (Panels._wheelLock || 0)) return;
    Panels._wheelAcc = (Panels._wheelAcc || 0) + (ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaY);
    if (Math.abs(Panels._wheelAcc) < 60) return;
    const d = Panels._wheelAcc > 0 ? 1 : -1; Panels._wheelAcc = 0; Panels._wheelLock = now + 550; Panels.step(gid, d);
  }
  static async onClick(ev) {
    if ((Date.now() - (Panels._dragEnd || 0)) < 350) return;
    const panelEl = ev.target.closest(".pm-panel");
    if (panelEl?.querySelector(".pm-subs")) { const first = Panels._focus !== panelEl.dataset.group; Panels.setFocus(panelEl.dataset.group); if (first && !ev.target.closest("[data-pm]")) return; }   /* 1er clic = choisir le panneau (pas d'orateur) */
    const btn = ev.target.closest("[data-pm]");
    if (btn) { ev.preventDefault(); ev.stopPropagation(); if (btn.dataset.pm !== "page" || !Panels.canRoll()) return; const box = btn.closest(".pm-sec") || btn.closest(".pm-panel");
      const g = Panels.pagesOf(box.dataset.group); if (g) { const i = g.pages.findIndex(p => p.id === btn.dataset.page); if (i >= 0 && i !== g.cur) Panels._rolled = { id: g.id, d: i > g.cur ? 1 : -1 }; }
      return Panels.setPanel(box.dataset.group, { sub: btn.dataset.page }); }
    if (ev.target.closest(".pm-ghead")) return;
    let click = true; try { click = !!game.settings.get(MOD, "gmClickSpeaker"); } catch (e) { click = true; }
    if (!game.user.isGM || !click) return;
    const card = ev.target.closest(".pm-card"); if (!card) return;
    await toggleSpeaker(card.dataset.id);
  }
  /* clic droit : sur un portrait = son menu (MJ) ; sur le titre d'un panneau = le menu du panneau (MJ, ou joueur qui peut arranger son écran) */
  static onMenu(ev) {
    const card = ev.target.closest(".pm-card"); if (card) { if (!game.user.isGM) return; ev.preventDefault(); return portraitMenu(ev, card.dataset.id); }
    const panelEl = ev.target.closest(".pm-panel"); if (!panelEl || !ev.target.closest(".pm-ghead, .pm-sech, .pm-subs")) return; if (!Panels.canEdit()) return;
    ev.preventDefault(); const gid = panelEl.dataset.group; const isGM = game.user.isGM; const e = Panels.panelState(gid); const st = e.scene.pan.style; const size = clampSize(e.size ?? st.size);
    const d = getData(); const g = gid === ALL ? null : d.groups.find(x => x.id === gid);
    openMenu(ev, [
      { icon: e.collapsed ? "fa-up-right-and-down-left-from-center" : "fa-down-left-and-up-right-to-center", label: e.collapsed ? "Déplier" : "Replier en pastilles", fn: () => Panels.setPanel(gid, { collapsed: !e.collapsed }) },
      { icon: "fa-compress", label: e.compact ? "Affichage normal" : "Affichage compact", fn: () => Panels.setPanel(gid, { compact: !e.compact }) },
      { icon: "fa-magnifying-glass-plus", label: "Plus grand", hint: `${size} px`, fn: () => Panels.setPanel(gid, { size: clampSize(size + 12) }) },
      { icon: "fa-magnifying-glass-minus", label: "Plus petit", fn: () => Panels.setPanel(gid, { size: clampSize(size - 12) }) },
      e.size ? { icon: "fa-rotate-left", label: "Taille des Paramètres", fn: () => isGM ? Panels.setPanel(gid, { size: null }) : (Panels.setLocal(gid, { size: undefined }), Panels.refresh()) } : null,
      e.pos ? { icon: "fa-thumbtack", label: "Remettre en place", fn: () => Panels.dock(gid) } : null,
      !isGM && e.personal ? { icon: "fa-user-gear", label: "Revenir à la disposition du MJ", fn: () => Panels.resetLocal(gid) } : null,
      isGM ? { sep: true } : null,
      isGM && g ? { icon: "fa-layer-group", label: "Affichage du groupe…", hint: DISPLAYS[showOf(d, e.scene, gid)], fn: () => displayMenu(ev, gid) } : null,
      isGM && g ? { icon: "fa-sliders", label: "Personnaliser le groupe…", fn: () => editGroup(gid) } : null,
      isGM ? { icon: "fa-gear", label: "Paramètres des panneaux…", fn: () => StyleApp.open("panels") } : null,
      isGM ? { icon: "fa-eye-slash", label: gid === ALL ? "Tout retirer de l'écran" : "Retirer ce groupe de l'écran", cls: "danger", fn: () => Panels.close(gid) } : null
    ], gid === ALL ? (st.title || "Scène") : (g?.name || ""));
  }
  static async close(gid) { if (!game.user.isGM) return; const d = getData(); const s0 = getScene();
    const ids = gid === ALL ? new Set(s0.groups.filter(x => showOf(d, s0, x.id) !== "vn").map(x => x.id)) : new Set([gid, ...descendants(d, gid).map(x => x.g.id)].filter(x => showOf(d, s0, x) !== "vn"));
    await updateScene(s => { s.groups = s.groups.filter(x => !ids.has(x.id)); prune(s); }); }
  /* glisser l'en-tête = déplacer (le panneau devient détaché) */
  static onDown(ev) {
    if (ev.button !== 0 || !Panels.canEdit()) return;
    const head = ev.target.closest(".pm-ghead"); if (!head) return;
    const panel = head.closest(".pm-panel"); const stage = Panels.el(); const r0 = panel.getBoundingClientRect(); const gid = panel.dataset.group;
    const start = { x: ev.clientX, y: ev.clientY, left: r0.left, top: r0.top }; let moved = false;
    ev.preventDefault();
    const move = e => {
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      if (!moved) { moved = true; Panels._dragging = true; panel.classList.add("dragging", "float"); const fit = panel.closest(".pm-dock")?.style.getPropertyValue("--pm-fit"); if (fit) panel.style.setProperty("--pm-fit", fit); panel.style.width = r0.width + "px"; stage.appendChild(panel); }
      const x = Math.max(0, Math.min(window.innerWidth - r0.width, start.left + dx)), y = Math.max(0, Math.min(window.innerHeight - 40, start.top + dy)); panel.style.left = x + "px"; panel.style.top = y + "px";
    };
    const up = async () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      if (!moved) return;
      Panels._dragEnd = Date.now(); Panels._dragging = false;
      const r = panel.getBoundingClientRect(); await Panels.setPanel(gid, { pos: { x: +(r.left / window.innerWidth * 100).toFixed(2), y: +(r.top / window.innerHeight * 100).toFixed(2) } });
      Panels.refresh();
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
}
