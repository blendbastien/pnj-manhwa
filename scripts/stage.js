/* Portrait - Manhwa 4.1 — la scène à l'écran (joueurs et MJ), façon visual novel.
   Une rangée en bas de l'écran : par défaut les personnages se serrent (chacun prend la largeur de son image), ou emplacements fixes.
   Chaque personnage : son image (sprite détouré conseillé) dans un cadre facultatif (arrondi, carré, science-fiction, médiéval, verre, manhwa), son reflet au sol, son nom.
   Mode « noms seulement » : il ne reste qu'une rangée de noms, le MJ déplie / replie chaque personnage en cliquant sur son nom.
   MJ : glisser un personnage (ou son nom) pour changer sa place, le lever bien haut pour le retirer ; déposer un acteur sur la bande du bas pour l'ajouter ;
   clic droit sur un personnage : même menu que dans la régie ; roue crantée : Paramètres. */
import { MOD, FONT_CSS, updateData, readData, readScene, updateScene, sceneGroup, prune, npcView, ensureNpc, rootOf, visibleFor, lookOf, showOf, uid } from "./main.js";
import { isPaused, portraitMenu, removeEverywhere, toggleSpeaker } from "./manager.js";
import { StyleApp } from "./style.js";
import { cropPortrait } from "./crop.js";
import { meta, sized, OVER } from "./sharp.js";

let lastSpeakers = null;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const RM_DY = 140;   /* lever un personnage de plus de 140 px : il est retiré de l'écran */

export class Stage {
  static _preview = null;   /* réglages en cours (fenêtre Paramètres), pas encore enregistrés */
  static el() {
    let el = document.getElementById("pm-stage");
    if (!el) { el = document.createElement("div"); el.id = "pm-stage"; document.body.appendChild(el);
      el.addEventListener("click", Stage.onClick); el.addEventListener("contextmenu", Stage.onMenu); el.addEventListener("pointerdown", Stage.onDown);
      window.addEventListener("resize", foundry.utils.debounce(() => Stage.layout(), 120));
      Stage.bindDrop(el); Stage.watchUI(); }
    return el;
  }
  /** 4.2 : l'interface bouge (barre latérale repliée ou dépliée, chat, liste des joueurs, barre de macros) : la scène se replace toute seule,
      tout de suite puis une fois l'animation de Foundry terminée */
  static watchUI() {
    if (Stage._ro) return; const soon = foundry.utils.debounce(() => Stage.layout(), 60);
    const kick = () => { soon(); clearTimeout(Stage._kickT); Stage._kickT = setTimeout(() => Stage.layout(), 450); };
    try { Stage._ro = new ResizeObserver(kick); for (const id of ["ui-right", "sidebar", "sidebar-content", "chat-notifications", "ui-left", "players", "hotbar"]) { const e = document.getElementById(id); if (e) Stage._ro.observe(e); } } catch (e) { Stage._ro = true; }
    for (const h of ["collapseSidebar", "changeSidebarTab", "renderSidebar", "renderPlayers"]) Hooks.on(h, kick);
  }
  /** 4.2 : la partie vraiment dessinée d'une image (un sprite détouré a souvent du vide autour) : marges en fraction de l'image.
      Sert au cadre (il serre le personnage, pas le fichier) et au reflet (il part des pieds, pas du bas du fichier). */
  static bounds(src) { return meta(src).then(m => m?.bounds || null); }
  /** 4.5 : une fois les personnages placés, chacun reçoit une copie de son image réduite pour sa taille à l'écran (voir sharp.js) */
  static sharpen() { clearTimeout(Stage._shT); Stage._shT = setTimeout(() => { const dpr = window.devicePixelRatio || 1;
    for (const n of document.querySelectorAll("#pm-stage .pm-row > .pm-slot:not(.leave):not(.out):not(.dn)")) { const src = n._src, nat = n._nat; if (!src || !nat) continue;
      const ih = parseFloat(n.style.getPropertyValue("--ih")) || 0, iw = parseFloat(n.style.getPropertyValue("--iw")) || 0, os = parseFloat(n.style.getPropertyValue("--os")) || 1; if (!ih || !iw) continue;
      const box = n.classList.contains("box"); const k = box ? Math.max(iw / nat[0], ih / nat[1]) * (parseFloat(n.style.getPropertyValue("--cz")) || 1) : Math.min(iw / nat[0], ih / nat[1]);
      const px = Math.round(nat[1] * k * os * dpr * OVER); if (n._px === px && n._pxSrc === src) continue; n._px = px; n._pxSrc = src;
      sized(src, px).then(u => { if (n._src !== src || n._px !== px) return; const want = u || src; for (const im of n.querySelectorAll(".pm-pic img")) if (im.getAttribute("src") !== want) im.setAttribute("src", want); }); } }, 160); }
  static applyBounds(n, b) { if (b !== undefined) n._bbRaw = b || null; b = n.classList.contains("box") ? null : n._bbRaw; n._bb = b || null; const pc = v => `${((v || 0) * 100).toFixed(2)}%`;
    for (const k of ["l", "t", "r", "b"]) n.style.setProperty(`--b${k}`, pc(b?.[k])); n.classList.toggle("bb", !!b && (b.l > .005 || b.t > .005 || b.r > .005 || b.b > .005)); }
  /** 4.3 : image « en case » — soit tout le monde (mode « Rempli » : cases identiques), soit ce personnage seulement (recadré).
      c = { x, y, z, ar } ou null. Dans une case, l'image remplit, se place en x / y, se zoome en z ; les marges du sprite ne comptent plus. */
  static applyCrop(n, c, L = Stage.look()) {
    const cover = L.spriteFit === "cover"; const boxed = cover || !!c; n.classList.toggle("box", boxed); n.classList.toggle("crop", !!c);
    if (!boxed) { delete n.dataset.ar; for (const k of ["--cx", "--cy", "--cz"]) n.style.removeProperty(k); }
    else { const o = { x: 50, y: 20, z: 100, ...(c || {}) }; n.style.setProperty("--cx", `${num(o.x, 50)}%`); n.style.setProperty("--cy", `${num(o.y, 20)}%`); n.style.setProperty("--cz", String(Math.max(.3, num(o.z, 100) / 100)));
      n.dataset.ar = String(Math.max(.4, Math.min(1.6, (cover ? num(L.boxAR, 85) : (num(o.ar) || num(L.boxAR, 85))) / 100))); }
    Stage.applyBounds(n);
  }
  /** personnages à l'écran pour ce poste (groupes réservés à un Groupe MJ : seulement ses joueurs), dans l'ordre choisi par le MJ */
  static views(scene, data) {
    const out = [], seen = new Set(); if (!scene.active) return out;
    for (const sg of scene.groups) { if (!sg.shown?.length) continue; const g = data.groups.find(x => x.id === sg.id); if (!g || !visibleFor(data, g)) continue; const root = rootOf(data, g.id) || g;
      if (showOf(data, scene, g.id) === "panels") continue;   /* 4.4 : ce groupe ne s'affiche qu'en panneau */
      const gl = { ...(root.look || {}), ...(g.look || {}) };
      for (const id of sg.shown) { if (seen.has(id)) continue; seen.add(id); const v = npcView(id, data, scene); if (!v.exists) continue; out.push({ v, color: g.color || root.color || "", gl }); } }
    const ord = scene.order || []; const rank = (id, i) => { const k = ord.indexOf(id); return k < 0 ? 1e6 + i : k; };
    return out.map((x, i) => [x, rank(x.v.id, i)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }
  static look(scene = readScene(), data = readData()) { return { ...lookOf(scene, data), ...(Stage._preview || {}) }; }
  static preview(patch) { Stage._preview = patch ? { ...(Stage._preview || {}), ...patch } : null; Stage.refresh(); }
  static tabH(L) { const k = num(game.settings.get(MOD, "playerScale"), 1) || 1; return L.fold ? Math.round(num(L.nmSize, 19) * k * 2.1) : 0; }

  static refresh() {
    const el = Stage.el(); const scene = readScene(), data = readData(); const L = Stage.look(scene, data); const views = Stage.views(scene, data); const isGM = game.user.isGM;
    const k = num(game.settings.get(MOD, "playerScale"), 1) || 1; const fold = !!L.fold;
    el.className = `on${isGM ? " gm" : ""}${L.mirror ? " mirror" : ""}${L.nmPlate ? " plate" : ""} nm-${fold ? "tab" : L.nmPos} fit-${L.spriteFit}${L.nmOthers || fold ? "" : " nm-spk-only"}${fold ? " fold" : ""}`;
    const v = { h: `${(num(L.slotH, 64) * k).toFixed(2)}vh`, y: `${Math.max(0, num(L.y))}px`, side: `${num(L.side, 72)}px`, r: `${num(L.radius, 14)}px`,
      frw: `${num(L.frW, 2)}px`, frc: L.frColor || "#bfe6ff", frop: num(L.frOp, 85) / 100, frglow: num(L.frGlow, 30) / 100, frbg: num(L.frBg, 0) / 100,
      mop: num(L.mirrorOp, 22) / 100, mh: `${L.mirror && !fold ? num(L.mirrorH, 9) : 0}%`, sy: `${num(L.spriteY)}px`, tab: `${Stage.tabH(L)}px`,
      sink: `${num(L.sink, 9)}%`, op: num(L.op, 45) / 100, iop: num(L.idleOp, 100) / 100, dim: (1 - num(L.dim, 30) / 100).toFixed(2), sc: num(L.sc, 96) / 100, glow: num(L.glow, 45) / 100, acc: L.accent, dur: `${num(L.dur, 450)}ms`,
      nf: FONT_CSS[L.nmFont] || FONT_CSS.sans, ns: `${Math.round(num(L.nmSize, 19) * k)}px`, nc: L.nmColor, nop: num(L.nmOp, 100) / 100, nx: `${num(L.nmX)}px`, ny: `${num(L.nmY)}px` };
    el.style.cssText = Object.entries(v).map(([a, b]) => `--pm-${a}:${b}`).join(";");
    let row = el.querySelector(":scope > .pm-row"); if (!row) { row = document.createElement("div"); row.className = "pm-row"; el.appendChild(row); }
    if (isGM && !el.querySelector(":scope > .pm-drop")) { const dz = document.createElement("div"); dz.className = "pm-drop"; dz.innerHTML = `<i class="fa-solid fa-user-plus"></i><span>Déposer ici pour afficher à l'écran</span>`; el.appendChild(dz); }
    let tools = el.querySelector(":scope > .pm-tools");
    if (isGM && !tools) { tools = document.createElement("a"); tools.className = "pm-tools"; tools.innerHTML = `<i class="fa-solid fa-gear"></i>`; el.appendChild(tools); }
    const anySpk = views.some(x => x.v.speaker); const up = new Set(scene.up || []);
    const have = new Map([...row.children].map(n => [n.dataset.id, n]));
    views.forEach(({ v: p, color, gl }, i) => {
      let n = have.get(p.id);
      // Retour pendant le fondu de sortie : conserver l'image et annuler sa suppression.
      if (n?.classList.contains("leave")) {
        clearTimeout(n._leave);
        n.classList.remove("leave");
        n.inert = false;
      }
      if (!n) { n = document.createElement("div"); n.className = "pm-slot enter"; n.dataset.id = p.id;
        n.innerHTML = `<div class="pm-fig"><span class="pm-pic"><img class="pm-spr" draggable="false" alt=""></span><span class="pm-pic pm-rpic"><img class="pm-ref" draggable="false" alt=""></span><i class="pm-frm"></i>${isGM ? `<a class="pm-crop"><i class="fa-solid fa-crop-simple"></i></a>` : ""}</div><div class="pm-nm"><i class="pm-chev fa-solid fa-chevron-up"></i><span></span></div>`;
        n.querySelector(".pm-spr").addEventListener("load", e => { const im = e.currentTarget; if (im.getAttribute("src") !== n._src) return; const w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) return; n._nat = [w, h]; Stage.queueLayout(); }); setTimeout(() => n.classList.remove("enter"), 40); }
      have.delete(p.id);
      const src = String(p.sprite || p.img || "").replace(/'/g, "%27");
      if (n._src !== src) { n._src = src; n._nat = null; n._px = 0; for (const im of n.querySelectorAll(".pm-pic img")) im.setAttribute("src", src); }
      if (n._bbSrc !== src) { n._bbSrc = src; Stage.applyBounds(n, null); Stage.bounds(src).then(b => { if (n._bbSrc !== src || !b) return; Stage.applyBounds(n, b); if (!n.classList.contains("box")) Stage.queueLayout(); }); }
      const nm = n.querySelector(".pm-nm span"); if (nm.textContent !== p.name) nm.textContent = p.name; n.dataset.nm = p.name;
      const o = p.look || {};
      n.classList.toggle("spk", !anySpk || p.speaker); n.classList.toggle("idle", !anySpk); n.classList.toggle("off", anySpk && !p.speaker); n.classList.toggle("talk", !!p.speaker);
      n.classList.toggle("masked", !!p.hidePortrait); n.classList.toggle("unknown", !p.revealed); n.classList.toggle("sprite", !!p.hasSprite); n.classList.toggle("noname", !!o.noName && !fold);
      n.classList.toggle("dn", fold && !up.has(p.id));
      n.dataset.slot = num(o.slot) > 0 ? String(num(o.slot)) : "";
      n.dataset.fr = o.frame || gl.frame || L.frame || "none";
      Stage.applyCrop(n, o.crop && typeof o.crop === "object" ? o.crop : null, L);
      n.style.setProperty("--gc", color || "var(--pm-acc)");
      n.style.setProperty("--ox", `${num(o.x)}px`); n.style.setProperty("--oy", `${num(o.y)}px`); n.style.setProperty("--os", String(num(o.scale, 100) / 100));
      if (o.nmColor) n.style.setProperty("--nc", o.nmColor); else n.style.removeProperty("--nc");
      const fc = o.frColor || gl.frColor; if (fc) n.style.setProperty("--frc", fc); else n.style.removeProperty("--frc");
      if (row.children[i] !== n) row.insertBefore(n, row.children[i] || null);
    });
    // Changement de mode ou d'audience : un portrait toujours en scène
    // ne doit pas rester visible en bas pendant l'apparition de son panneau.
    const retained = have.size && scene.active ? new Set(scene.groups.flatMap(g => g.shown)) : null;
    for (const [id, n] of have) {
      if (retained?.has(id) || n.classList.contains("dn")) { clearTimeout(n._leave); n.remove(); continue; }
      if (n.classList.contains("leave")) continue;
      n.inert = true;
      n.classList.add("leave");
      n.classList.remove("spk", "off", "talk");
      n._leave = setTimeout(() => { n.remove(); Stage.queueLayout(); }, num(L.dur, 450) + 80);
    }
    el.classList.toggle("has", views.length > 0);
    Stage.hotbar(views.length > 0);
    if (!views.length && !isGM) { clearTimeout(Stage._off); Stage._off = setTimeout(() => { if (!el.querySelector(".pm-slot:not(.leave)")) el.classList.remove("on"); }, num(L.dur, 450) + 120); }
    Stage.layout(L);
    const sig = scene.speakers.join(","); if (scene.active && lastSpeakers !== null && sig !== lastSpeakers && scene.speakers.length) Stage.ding(); lastSpeakers = sig;
  }
  /** limite à droite (px depuis le bord droit) : rien sous le chat ni sous la barre latérale */
  static rightLimit() {
    const W = innerWidth; let left = W; const ur = document.getElementById("ui-right")?.getBoundingClientRect(); if (ur?.width && ur.left > W / 2) left = Math.min(left, ur.left);
    const sb = document.getElementById("sidebar")?.getBoundingClientRect(); if (sb?.width && sb.left > W / 2) left = Math.min(left, sb.left);
    if (left >= W) left = W - 48; return Math.round(W - left + 10);
  }
  /** Plusieurs images et recadrages peuvent arriver ensemble. Un seul recalcul
      par trame pour ces retours asynchrones. Les commandes MJ restent immédiates. */
  static queueLayout() {
    if (Stage._layoutFrame != null) return;
    Stage._layoutFrame = requestAnimationFrame(() => {
      Stage._layoutFrame = null;
      Stage.layout();
    });
  }
  /** place les personnages : serrés (par défaut) ou emplacements fixes. Ceux qui n'ont pas la place vont dans la colonne de droite (petits carrés). */
  static layout(L = null) {
    const el = document.getElementById("pm-stage"); const row = el?.querySelector(".pm-row"); if (!row) return; L ||= Stage.look();
    const gap = L.layout === "slots" ? Math.max(0, num(L.gap, 16)) : num(L.gap, 16);
    const kids = [...row.querySelectorAll(":scope > .pm-slot:not(.leave)")];
    el.querySelector(":scope > .pm-overflow")?.remove();
    const tab = Stage.tabH(L);
    /* noms seulement : la rangée de noms se pose au-dessus de la barre de macros pour rester cliquable */
    const base = Stage.rightLimit(); el.style.setProperty("--pm-rlim", `${base}px`); el.style.setProperty("--pm-right", `${base}px`);
    /* 4.3 : toute barre de l'interface posée en bas sous la rangée (macros, outils de la fiche…) soulève la rangée ENTIÈRE, personnages compris :
       avant, seuls les noms gênés montaient, à des hauteurs différentes, par-dessus le bas des portraits */
    let lift = 0; if (L.fold) { const H = innerHeight; const r0 = row.getBoundingClientRect(); for (let x = r0.left + 12; x < r0.right - 8; x += 48) { const b = Stage.blockerAt(x, H - 6); if (b && b.top > H * 0.5) lift = Math.max(lift, H - b.top + 4); } }
    el.style.setProperty("--pm-lift", `${Math.round(lift)}px`);
    if (!row.clientWidth) return;
    let res = L.layout === "slots" ? Stage.fitSlots(L, row, kids, gap, tab) : Stage.fitCompact(L, row, kids, gap, tab);
    if (res.out.length) { el.style.setProperty("--pm-right", `${base + Stage.COLW + 12}px`); res = L.layout === "slots" ? Stage.fitSlots(L, row, kids, gap, tab) : Stage.fitCompact(L, row, kids, gap, tab); }
    const out = new Set(res.out);
    for (const kk of kids) { kk.classList.toggle("out", out.has(kk)); kk.classList.remove("over"); }
    for (const v of res.vis) { const kk = v.n; const os = parseFloat(kk.style.getPropertyValue("--os")) || 1;
      kk.style.left = `${v.left.toFixed(1)}px`; kk.style.width = `${v.width.toFixed(1)}px`;
      kk.style.setProperty("--ih", `${v.ih.toFixed(1)}px`); kk.style.setProperty("--iw", `${v.iw.toFixed(1)}px`); kk.style.setProperty("--nt", `${Math.max(0, res.figH - v.ih * os * (1 - (kk._bb?.t || 0))).toFixed(1)}px`); }
    /* place pour chaque nom = jusqu'à mi-chemin de ses voisins : un nom trop long est raccourci (…) au lieu d'empiéter */
    const avail = row.clientWidth; const cs = res.vis.map(v => v.left + v.width / 2);
    res.vis.forEach((v, i) => { const lb = i ? (cs[i - 1] + cs[i]) / 2 : 0; const rb = i < cs.length - 1 ? (cs[i] + cs[i + 1]) / 2 : avail; v.n.style.setProperty("--nw", `${(L.fold ? Math.max(40, v.width) : Math.max(40, 2 * Math.min(cs[i] - lb, rb - cs[i]) - 8)).toFixed(0)}px`); });
    Stage._vis = res.vis.map(v => v.n.dataset.id);
    Stage.renderCol(el, res.out, L); Stage.sharpen();
    Stage.placeTools(el, row, res.vis.map(v => v.n));
    Stage.clampNames(); clearTimeout(Stage._clampT); Stage._clampT = setTimeout(() => Stage.clampNames(), num(L.dur, 450) + 80);
  }
  static COLW = 64;
  /** la barre de macros de Foundry disparaît au profit de Portrait (réglage « Barre de macros de Foundry ») */
  static hotbar(any) {
    const get = (k, d) => { try { return game.settings.get(MOD, k) ?? d; } catch (e) { return d; } };
    const mode = get("hideHotbar", "auto") || "auto"; 
    const hide = mode === "always" || (mode === "auto" && any);
    /* 4.2 : la liste des joueurs (en bas à gauche) passait sur les personnages placés à gauche : même règle que la barre de macros */
    const pm = get("hidePlayers", "auto") || "auto"; const hideP = pm === "always" || (pm === "auto" && any);
    const B = document.body.classList; if (B.contains("pm-nohotbar") === hide && B.contains("pm-noplayers") === hideP) return;
    B.toggle("pm-nohotbar", hide); B.toggle("pm-noplayers", hideP); setTimeout(() => { Stage.layout(); }, 30);
  }
  /** ordre de priorité pour avoir une place : les orateurs d'abord, puis l'ordre choisi */
  static priority(kids) { return [...kids.filter(k => k.classList.contains("talk")), ...kids.filter(k => !k.classList.contains("talk"))]; }
  static ratio(kk) { if (kk.dataset.ar) return Number(kk.dataset.ar) || 0.85; return kk._nat ? kk._nat[0] / kk._nat[1] : 0.55; }
  /* serrés : chacun prend la largeur de son image à la hauteur choisie ; trop large : tous rapetissent ensemble (jusqu'à 55 %) ;
     au-delà, les derniers vont dans la colonne. Mode noms seulement : un personnage replié ne prend que la largeur de son nom. */
  static fitCompact(L, row, kids, gap, tab = 0) {
    const avail = row.clientWidth; const H0 = row.clientHeight; const mh = L.mirror && !L.fold ? H0 * num(L.mirrorH, 9) / 100 : 0; const figH = Math.max(10, H0 - mh - tab); const minIh = figH * 0.55;
    /* 4.3 : un nom très long ne prend plus toute la place : au-delà de 12 fois la taille des lettres il est raccourci (…) */
    const cap = Math.round(num(L.nmSize, 19) * (num(game.settings.get(MOD, "playerScale"), 1) || 1) * 12);
    const info = new Map(kids.map(kk => { const dn = kk.classList.contains("dn"); const sp = kk.querySelector(".pm-nm span"), ch = kk.querySelector(".pm-chev"); const tw = L.fold ? Math.min(cap, Math.ceil((sp?.scrollWidth || 80) + (ch?.offsetWidth ? ch.offsetWidth + 8 : 0) + 14)) : 0; return [kk, { dn, tw, r: dn ? 0 : Stage.ratio(kk) }]; }));
    const minW = kk => { const o = info.get(kk); return o.dn ? o.tw : Math.max(o.r * minIh, o.tw); };
    const keep = new Set(); let used = 0;
    for (const kk of Stage.priority(kids)) { const w = minW(kk); const add = (keep.size ? gap : 0) + w; if (keep.size && used + add > avail) break; keep.add(kk); used += add; }
    const vis = kids.filter(kk => keep.has(kk)); const out = kids.filter(kk => !keep.has(kk)); const n = vis.length; if (!n) return { vis: [], out, figH };
    const fixed = vis.reduce((t, kk) => t + (info.get(kk).dn ? info.get(kk).tw : 0), 0); const sumR = vis.reduce((t, kk) => t + info.get(kk).r, 0);
    const room = avail - gap * (n - 1) - fixed; let ih = figH; if (sumR && sumR * ih > room) ih = Math.max(minIh, room / sumR);
    const w = vis.map(kk => { const o = info.get(kk); return o.dn ? o.tw : Math.min(avail, Math.max(o.r * ih, o.tw)); });
    const total = w.reduce((t, x) => t + x, 0) + gap * (n - 1);
    let x = L.align === "left" ? 0 : L.align === "right" ? avail - total : (avail - total) / 2; x = Math.max(0, Math.min(x, avail - total)) || 0;
    const res = vis.map((kk, i) => { const o = info.get(kk); const v = { n: kk, left: x, width: w[i], ih, iw: o.dn ? w[i] : Math.min(w[i], o.r * ih) }; x += w[i] + gap; return v; });
    return { vis: res, out, figH };
  }
  /* emplacements fixes : nombre = largeur disponible / (largeur + écart), ou nombre fixé ; un personnage peut avoir son emplacement fixe ;
     même hauteur pour tous (la plus grande qui laisse chacun dans 1,35 × la largeur de son emplacement) ; ceux sans emplacement vont dans la colonne */
  static fitSlots(L, row, kids, gap, tab = 0) {
    const k = num(game.settings.get(MOD, "playerScale"), 1) || 1; const avail = row.clientWidth; let w = Math.max(60, num(L.slotW, 300) * k);
    const N = num(L.count) > 0 ? Math.max(1, Math.round(num(L.count))) : Math.max(1, Math.floor((avail + gap) / (w + gap)));
    if (w * N + gap * (N - 1) > avail) w = Math.max(40, (avail - gap * (N - 1)) / N);
    const idx = new Map(); const used = new Set();
    for (const kk of kids) { const sl = Number(kk.dataset.slot) || 0; if (sl > 0 && sl <= N && !used.has(sl - 1)) { idx.set(kk, sl - 1); used.add(sl - 1); } }
    const anyFixed = used.size > 0; let free = 0;
    for (const kk of Stage.priority(kids)) { if (idx.has(kk)) continue; while (free < N && used.has(free)) free++; if (free >= N) break; idx.set(kk, free); used.add(free); }
    if (!anyFixed) { const ordered = kids.filter(kk => idx.has(kk)); ordered.forEach((kk, i) => idx.set(kk, i)); }
    const vis = kids.filter(kk => idx.has(kk)); const out = kids.filter(kk => !idx.has(kk));
    const cols = anyFixed ? N : vis.length; const total = cols * w + gap * Math.max(0, cols - 1);
    const x0 = Math.max(0, L.align === "left" ? 0 : L.align === "right" ? avail - total : (avail - total) / 2);
    const H = row.clientHeight; const mh = L.mirror && !L.fold ? H * num(L.mirrorH, 9) / 100 : 0; const figH = H - mh - tab;
    /* image entière : même hauteur pour tous ; en case (Rempli ou recadré) : la case tient dans l'emplacement en gardant sa forme */
    let common = figH; for (const kk of vis) if (!kk.dataset.ar) common = Math.min(common, (w * 1.35) / Stage.ratio(kk));
    const res = vis.map(kk => { const ar = Number(kk.dataset.ar) || 0; const ih = Math.min(ar ? figH : common, w / (ar || Stage.ratio(kk))); return { n: kk, left: x0 + idx.get(kk) * (w + gap), width: w, ih, iw: Math.min(w, ih * (ar || Stage.ratio(kk))) }; });
    return { vis: res, out, figH };
  }
  /** colonne de droite : un petit carré par personnage qui n'a pas de place dans la rangée (clic : le faire entrer, glisser : choisir sa place) */
  static renderCol(el, out, L) {
    let col = el.querySelector(":scope > .pm-col");
    if (!out.length) { col?.remove(); return; }
    if (!col) { col = document.createElement("div"); col.className = "pm-col"; el.appendChild(col);
      /* molette : fait défiler la colonne (et ne zoome pas la carte) */
      col.addEventListener("wheel", e => { if (col.scrollHeight <= col.clientHeight) return; e.preventDefault(); e.stopPropagation(); col.scrollTop += e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY; }, { passive: false }); }
    const isGM = game.user.isGM; const have = new Map([...col.children].map(c => [c.dataset.id, c])); const ids = out.map(kk => kk.dataset.id);
    out.forEach((kk, i) => { const id = kk.dataset.id; let q = have.get(id);
      if (!q) { q = document.createElement("a"); q.className = "pm-sq"; q.dataset.id = id; q.innerHTML = `<img draggable="false" alt=""><i class="fa-solid fa-microphone"></i>`; }
      have.delete(id); const src = kk._src || ""; const im = q.querySelector("img"); if (im.dataset.o !== src) { im.dataset.o = src; im.removeAttribute("src"); sized(src, 72 * (window.devicePixelRatio || 1)).then(u => { if (im.dataset.o === src) im.src = u || src; }); }
      q.style.setProperty("--gc", kk.style.getPropertyValue("--gc") || "var(--pm-acc)"); q.classList.toggle("talk", kk.classList.contains("talk")); q.classList.toggle("masked", kk.classList.contains("masked"));
      if (col.children[i] !== q) col.insertBefore(q, col.children[i] || null); });
    for (const q of have.values()) q.remove();
    col.dataset.n = String(ids.length);
  }
  /** ce qui, dans l'interface, recouvre ce point de l'écran (la barre entière, pas seulement le bouton touché) ; null si rien */
  static blockerAt(x, y) { const skip = new Set(["HTML", "BODY"]);
    for (const e of document.elementsFromPoint(x, y)) { if (skip.has(e.tagName) || e.id === "board" || e.id === "interface" || e.closest("#pm-stage, #pm-menu")) continue;
      if (e.closest(".window-app") || e.closest(".application")?.querySelector(":scope > .window-header")) continue;   /* fenêtres : elles se déplacent, on ne bouge rien pour elles */
      let b = e; while (b.parentElement && !["interface", "ui-bottom", "ui-left", "ui-right", "ui-middle", "ui-top"].includes(b.parentElement.id) && b.parentElement !== document.body && b.parentElement.getBoundingClientRect().height <= 140) b = b.parentElement;
      return b.getBoundingClientRect(); } return null; }
  /** règle des noms : jamais caché par l'interface (barre de macros, joueurs, dés…), jamais sous le bas de l'écran,
      jamais sous le chat à droite. On regarde ce qui se trouve vraiment au-dessus du nom à l'écran et on le remonte juste au-dessus. */
  static clampNames() {
    const el = document.getElementById("pm-stage"); const row = el?.querySelector(".pm-row"); if (!row) return;
    const rr = row.getBoundingClientRect(); const H = innerHeight; const blocker = Stage.blockerAt;
    const lifts = [];
    for (const nm of row.querySelectorAll(":scope > .pm-slot:not(.leave):not(.out) > .pm-nm")) {
      nm.style.setProperty("--nfx", "0px"); nm.style.setProperty("--nfy", "0px"); const r = nm.getBoundingClientRect(); if (!r.width || getComputedStyle(nm).opacity === "0") continue;
      let dx = 0; if (r.right > rr.right) dx = rr.right - r.right; if (r.left + dx < rr.left) dx = rr.left - r.left;
      let dy = 0; if (r.bottom > H - 4) dy = H - 4 - r.bottom;
      for (let k = 0; k < 4; k++) { const top = r.top + dy, bot = r.bottom + dy, L = r.left + dx, R = r.right + dx; let hit = null;
        for (const x of [L + 3, (L + R) / 2, R - 3]) for (const y of [bot - 2, (top + bot) / 2, top + 2]) { const b = blocker(x, y); if (b && (!hit || b.top < hit.top)) hit = b; }
        if (!hit) break; dy += hit.top - 4 - bot; if (r.top + dy < 0) { dy = -r.top; break; } }
      if (dx) nm.style.setProperty("--nfx", `${Math.round(dx)}px`); if (dy) nm.style.setProperty("--nfy", `${Math.round(dy)}px`); lifts.push([nm, dy]);
    }
    /* 4.3 : en « noms seulement » la rangée de noms reste droite : si un seul nom doit monter (une barre de l'interface dessous), tous montent autant */
    if (el.classList.contains("fold") && lifts.length) { const m = Math.min(...lifts.map(x => x[1])); for (const [nm] of lifts) nm.style.setProperty("--nfy", `${Math.round(m)}px`); }
  }
  /** roue crantée (MJ) : juste après le dernier personnage, en bas, sans dépasser la rangée */
  static placeTools(el, row, kids) {
    const t = el.querySelector(":scope > .pm-tools"); if (!t) return; if (!kids.length) { t.style.display = "none"; return; } t.style.display = "";
    const rr = row.getBoundingClientRect(); let right = 0; for (const kk of kids) right = Math.max(right, (parseFloat(kk.style.left) || 0) + (parseFloat(kk.style.width) || 0));
    t.style.left = `${Math.min(rr.left + right + 8, rr.right - 34).toFixed(0)}px`;
  }
  static ding() {
    const src = game.settings.get(MOD, "sound"); if (!src) return; const volume = game.settings.get(MOD, "soundVolume") ?? 0.25;
    try { foundry.audio.AudioHelper.play({ src, volume, autoplay: true, loop: false }, false); } catch (e) { console.warn(MOD, e); }
  }

  /* ───────── MJ : clic, glisser, déposer, clic droit ───────── */
  static async onClick(ev) {
    if (!game.user.isGM) return;
    if (ev.target.closest(".pm-tools")) { ev.preventDefault(); return StyleApp.open("vn"); }
    if (Stage._noClick) return; const n = ev.target.closest(".pm-slot"); if (!n) return; const id = n.dataset.id; const L = Stage.look();
    if (ev.target.closest(".pm-crop")) { ev.preventDefault(); return cropPortrait(id); }
    if (L.fold && (ev.target.closest(".pm-nm") || n.classList.contains("dn"))) return Stage.toggleUp(id);
    if (!game.settings.get(MOD, "gmClickSpeaker")) return;
    return toggleSpeaker(id);
  }
  static toggleUp(id, on = null) { return updateScene(s => { const has = s.up.includes(id); const want = on === null ? !has : !!on; if (want === has) return false; s.up = want ? [...s.up, id] : s.up.filter(x => x !== id); }); }
  static onMenu(ev) {
    if (!game.user.isGM) return;
    if (ev.target.closest(".pm-tools")) { ev.preventDefault(); return StyleApp.open("vn"); }
    const n = ev.target.closest(".pm-slot, .pm-sq"); if (!n) return; return portraitMenu(ev, n.dataset.id);
  }
  /** ordre actuel à l'écran (ce que voit le MJ) */
  static order() { return [...document.querySelectorAll("#pm-stage .pm-row > .pm-slot:not(.leave)")].map(n => n.dataset.id); }
  /* glisser un personnage (image ou nom) : à gauche / à droite = changer de place ; vers le haut = retirer de l'écran */
  static onDown(ev) {
    if (!game.user.isGM || ev.button !== 0) return; const sq = ev.target.closest(".pm-sq"); if (sq) return Stage.onSquareDown(ev, sq);
    const n = ev.target.closest(".pm-slot"); if (!n || ev.target.closest(".pm-tools, .pm-crop")) return;
    const x0 = ev.clientX, y0 = ev.clientY; let drag = false;
    const move = e => { const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!drag && Math.hypot(dx, dy) < 7) return; if (!drag) { drag = true; n.classList.add("drag"); document.body.classList.add("pm-dragging"); }
      n.style.setProperty("--dx", `${dx}px`); n.style.setProperty("--dy", `${Math.min(0, dy)}px`); n.classList.toggle("rm", dy < -RM_DY); };
    const up = async e => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      if (!drag) return; document.body.classList.remove("pm-dragging"); Stage._noClick = true; setTimeout(() => { Stage._noClick = false; }, 60);
      const dx = e.clientX - x0, dy = e.clientY - y0; const id = n.dataset.id; const remove = dy < -RM_DY;
      const cx = (parseFloat(n.style.left) || 0) + (parseFloat(n.style.width) || 0) / 2 + dx;
      n.classList.remove("drag", "rm"); n.style.removeProperty("--dx"); n.style.removeProperty("--dy");
      if (remove) return removeEverywhere(id);
      const others = [...document.querySelectorAll("#pm-stage .pm-row > .pm-slot:not(.leave)")].filter(o => o !== n);
      const ids = others.map(o => o.dataset.id); const visO = others.filter(o => !o.classList.contains("out"));
      const before = visO.find(o => (parseFloat(o.style.left) || 0) + (parseFloat(o.style.width) || 0) / 2 > cx);
      const lastVis = visO[visO.length - 1]; const at = before ? ids.indexOf(before.dataset.id) : (lastVis ? ids.indexOf(lastVis.dataset.id) + 1 : ids.length); ids.splice(at, 0, id);
      if (ids.join() === Stage.order().join()) return Stage.layout();
      await updateScene(s => { s.order = ids; }); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  /* carré de la colonne : clic = le faire entrer dans la rangée (à la place du dernier) ; glisser sur la rangée = l'y poser à cet endroit */
  static onSquareDown(ev, sq) {
    ev.preventDefault(); const id = sq.dataset.id; const x0 = ev.clientX, y0 = ev.clientY; let ghost = null;
    const move = e => { if (!ghost && Math.hypot(e.clientX - x0, e.clientY - y0) < 7) return;
      if (!ghost) { ghost = sq.cloneNode(true); ghost.classList.add("pm-ghost"); document.body.appendChild(ghost); document.body.classList.add("pm-dragging"); }
      ghost.style.left = `${e.clientX - 28}px`; ghost.style.top = `${e.clientY - 28}px`; };
    const up = async e => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const full = Stage.order().filter(x => x !== id); const vis = (Stage._vis || []).filter(x => x !== id);
      /* 4.2 : en « noms seulement », un personnage qu'on fait entrer depuis la colonne arrive déplié (réglage « foldOpen ») */
      const L = Stage.look(); const open = s => { if (L.fold && L.foldOpen !== false && !(s.up || []).includes(id)) s.up = [...(s.up || []), id]; };
      /* clic : il prend la place du dernier personnage visible QUI NE PARLE PAS (un orateur garde toujours sa place, donc passer devant lui ne servait à rien) */
      if (!ghost) { const talks = v => document.querySelector(`#pm-stage .pm-slot[data-id="${CSS.escape(v)}"]`)?.classList.contains("talk"); const last = [...vis].reverse().find(v => !talks(v)) || vis[vis.length - 1];
        const at = last ? full.indexOf(last) : full.length; full.splice(Math.max(0, at), 0, id); return updateScene(s => { s.order = full; open(s); }); }
      ghost.remove(); document.body.classList.remove("pm-dragging");
      const rr = document.querySelector("#pm-stage .pm-row")?.getBoundingClientRect(); if (!rr || e.clientX < rr.left || e.clientX > rr.right || e.clientY < rr.top - 40) return;
      const x = e.clientX - rr.left; const before = vis.find(v => { const kk = document.querySelector(`#pm-stage .pm-slot[data-id="${CSS.escape(v)}"]`); return kk && (parseFloat(kk.style.left) || 0) + (parseFloat(kk.style.width) || 0) / 2 > x; });
      let at = before ? full.indexOf(before) : (vis.length ? full.indexOf(vis[vis.length - 1]) : full.length);
      if (!before && vis.length) at = Math.max(0, at);   /* au-delà du dernier : prend la dernière place visible */
      full.splice(at, 0, id); await updateScene(s => { s.order = full; open(s); }); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  /* déposer : acteur (ou dossier d'acteurs) depuis la barre latérale, ou portrait depuis la fenêtre — sur la bande du bas */
  static bindDrop(el) {
    if (!game.user.isGM) return;
    document.addEventListener("dragstart", e => { if (e.target?.closest?.("#actors, .directory-item, .pm-t, [data-document-id], [data-entry-id]")) el.classList.add("dropok"); }, true);
    const off = () => { el.classList.remove("dropok", "dropin"); }; document.addEventListener("dragend", off, true); document.addEventListener("drop", () => setTimeout(off, 30), true);
    el.addEventListener("dragover", e => { if (!e.target.closest(".pm-drop")) return; e.preventDefault(); el.classList.add("dropin"); });
    el.addEventListener("dragleave", e => { if (e.target.closest(".pm-drop")) el.classList.remove("dropin"); });
    el.addEventListener("drop", async e => { if (!e.target.closest(".pm-drop")) return; e.preventDefault(); e.stopPropagation(); off();
      let data; try { data = JSON.parse(e.dataTransfer.getData("text/plain")); } catch (err) { return; }
      const rr = el.querySelector(".pm-row").getBoundingClientRect(); const x = e.clientX - rr.left;
      const all = [...el.querySelectorAll(".pm-row > .pm-slot:not(.leave)")]; const vis = all.filter(o => !o.classList.contains("out"));
      const before = vis.find(o => (parseFloat(o.style.left) || 0) + (parseFloat(o.style.width) || 0) / 2 > x); const lastVis = vis[vis.length - 1];
      const at = before ? all.indexOf(before) : (lastVis ? all.indexOf(lastVis) + 1 : all.length);
      if (data?.type === "Actor") { const a = await fromUuid(data.uuid); if (a) return Stage.add([a.id], at); }
      if (data?.type === "Folder" && data.documentName === "Actor") { const f = await fromUuid(data.uuid); if (f) return Stage.add(f.contents.map(a => a.id), at); }
      if (data?.pmMember) return Stage.add([data.pmMember], at, data.from);
      ui.notifications.info("Portrait : dépose ici un acteur ou un dossier d'acteurs.");
    });
  }
  /** afficher des acteurs à l'écran à une place donnée : dans un groupe qui les contient déjà (le Groupe actuel d'abord), sinon ajoutés au Groupe actuel */
  static async add(ids, at = null, prefer = "") {
    ids = ids.filter(id => game.actors.get(id)); if (!ids.length) return;
    const where = {}; let made = "";
    await updateData(d => { let target = d.groups.find(g => g.id === (prefer || d.fav)) || d.groups.find(g => g.id === d.fav) || d.groups.find(g => !g.parent);
      if (!target) { target = { id: uid(), name: "Sur scène", color: "", parent: "", gmg: "", zone: "", font: "", members: [], look: {} }; d.groups.push(target); made = target.name; }
      for (const id of ids) { ensureNpc(d, id); const g = (target.members.includes(id) && target) || d.groups.find(x => x.members.includes(id)); if (g) { where[id] = g.id; continue; } target.members.push(id); where[id] = target.id; } });
    if (made) ui.notifications.info(`Portrait : groupe « ${made} » créé pour les personnages déposés.`);
    const paused = isPaused();
    const cur = paused ? [...new Set([...readScene().order, ...readScene().groups.flatMap(g => g.shown)])] : Stage.order();
    await updateScene(s => { for (const id of ids) { const sg = sceneGroup(s, where[id], true); if (!sg.shown.includes(id)) sg.shown.push(id); }
      const base = cur.filter(id => !ids.includes(id)); const pos = paused || at === null ? base.length : Math.max(0, Math.min(base.length, at)); base.splice(pos, 0, ...ids); s.order = base; if (!paused) s.active = true; prune(s); });
  }
}
