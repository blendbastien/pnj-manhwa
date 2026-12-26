/* Portrait - Manhwa 4.0 — « Montrer l'image » (ancien module Exposition - Manhwa, fondu ici).
 * Le MJ montre une image, un PNJ, un objet ou un handout (image et/ou texte) à tous les joueurs ou à certains,
 * avec effet d'entrée / de sortie, durée (ou illimitée), son. Le joueur peut agrandir ou fermer à tout moment.
 * Lancement : clic droit « Montrer l'image » (Acteurs, Objets, Journal), bouton sur les fiches, fenêtre Montrer l'image (glisser-déposer),
 * API game.modules.get("pnj-manhwa").api (show, hide, quickShow, montrer). Réglages rangés sous des clés « x… » du module. */
const ID = "pnj-manhwa";
const xk = k => `x${k[0].toUpperCase()}${k.slice(1)}`;
const SOCK = `module.${ID}`;
const { ApplicationV2, DialogV2 } = foundry.applications.api;
const FP = () => foundry.applications.apps.FilePicker.implementation;
const TE = () => foundry.applications.ux.TextEditor.implementation;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => foundry.utils.randomID(10);
const G = k => { try { return game.settings.get(ID, xk(k)); } catch (e) { return null; } };
const S = (k, v) => game.settings.set(ID, xk(k), v);
const clone = v => foundry.utils.deepClone(v);

/* ── effets, sons, préréglages ── */
export const FX = {
  fade: ["Fondu", "fa-circle-half-stroke", "#8ec5ff"], zoom: ["Zoom", "fa-magnifying-glass-plus", "#5ee0ff"], slide: ["Glissement", "fa-arrows-up-down", "#3ddc84"],
  curtain: ["Rideau", "fa-panorama", "#ff8af0"], flash: ["Éclat", "fa-sun", "#ffd23d"], unfold: ["Page qui se déplie", "fa-scroll", "#ffa14d"], none: ["Aucun", "fa-ban", "#8a93a8"]
};
const KF = {
  fade: [{ opacity: 0 }, { opacity: 1 }],
  zoom: [{ opacity: 0, transform: "scale(.55)" }, { opacity: 1, transform: "scale(1)" }],
  slide: [{ opacity: 0, transform: "translateY(70px)" }, { opacity: 1, transform: "translateY(0)" }],
  curtain: [{ clipPath: "inset(0 50% 0 50%)", opacity: .4 }, { clipPath: "inset(0 0% 0 0%)", opacity: 1 }],
  flash: [{ opacity: 0, filter: "brightness(4) blur(8px)", transform: "scale(1.06)" }, { opacity: 1, filter: "brightness(1) blur(0)", transform: "scale(1)" }],
  unfold: [{ opacity: 0, transform: "perspective(1400px) rotateX(-88deg)", transformOrigin: "50% 0%" }, { opacity: 1, transform: "perspective(1400px) rotateX(0deg)", transformOrigin: "50% 0%" }],
  none: [{ opacity: 1 }, { opacity: 1 }]
};
/* 1.2 : les sons de base ne sont plus dans le module. Ce sont des sons Envato Elements (licence au nom du projet « Exposition - Manhwa »),
 * rangés dans la bibliothèque de l'univers (réglage « sfxDir », un fichier <clé>.ogg par son). L'adresse de la bibliothèque est notée
 * par le MJ (réglage « libBase ») pour que les joueurs lisent les mêmes fichiers. */
export const SOUNDS = { page: "Page qui tourne", parchemin: "Parchemin", apparition: "Apparition douce", revelation: "Révélation dorée", cloche: "Cloche", souffle: "Souffle" };
const encPath = p => String(p).split("/").filter(Boolean).map(x => encodeURIComponent(x).replace(/'/g, "%27")).join("/");
const baseSrc = k => { const dir = String(G("sfxDir") || "").trim().replace(/^\/+|\/+$/g, ""); if (!dir) return ""; const b = String(G("libBase") || ""); return b ? `${b}${encPath(dir)}/${k}.ogg` : `${encPath(dir)}/${k}.ogg`; };
const soundSrc = k => { if (!k) return ""; if (SOUNDS[k]) return baseSrc(k); const c = (G("sounds") || []).find(s => s.key === k); return c?.src || ""; };
const allSounds = () => { const N = G("sndNames") || {}; return [...Object.entries(SOUNDS).map(([key, name]) => ({ key, name: N[key] || name, base: true })), ...(G("sounds") || [])]; };   /* 4.2 : les sons de base se renomment aussi */
const DEF_PRESETS = [
  { id: "p-revel", name: "Révélation", fxIn: "fade", fxOut: "fade", dur: 1200, secs: 7, sound: "revelation", vol: 0.4 },
  { id: "p-doc", name: "Document", fxIn: "unfold", fxOut: "fade", dur: 750, secs: 7, sound: "page", vol: 0.4 },
  { id: "p-lettre", name: "Lettre", fxIn: "slide", fxOut: "slide", dur: 650, secs: 7, sound: "parchemin", vol: 0.4 },
  { id: "p-appar", name: "Apparition", fxIn: "zoom", fxOut: "fade", dur: 600, secs: 12, sound: "apparition", vol: 0.35 },
  { id: "p-annonce", name: "Annonce", fxIn: "curtain", fxOut: "curtain", dur: 800, secs: 8, sound: "cloche", vol: 0.35 }
];
const presets = () => { const l = G("presets"); return Array.isArray(l) && l.length ? l : clone(DEF_PRESETS); };
const DEF = { fxIn: "fade", fxOut: "fade", dur: 900, secs: 7, sound: "", vol: 0.4 };   /* 4.0.1 : 7 secondes par défaut */
/* 4.2 : tout ce qui fait une présentation se règle à chaque fois ET dans chaque préréglage : effets, vitesse, durée, son, mais aussi
   taille de l'image, fond assombri, flou, couleur d'accent, barre de temps (dim / blur vides = réglage général du module). */
const PF = ["fxIn", "fxOut", "dur", "secs", "sound", "vol", "dim", "blur", "size", "accent", "bar"];
const LOOK0 = { dim: null, blur: null, size: 100, accent: "", bar: true };
const pick = p => Object.fromEntries(PF.filter(k => p?.[k] !== undefined).map(k => [k, p[k]]));
const SECS = [[0, "Illimitée"], [5, "5 s"], [7, "7 s"], [10, "10 s"], [20, "20 s"], [30, "30 s"], [60, "1 min"]];
const dimOf = o => (o?.dim !== null && o?.dim !== undefined && o?.dim !== "" && Number.isFinite(Number(o.dim))) ? Number(o.dim) : Number(G("dim") ?? 70);
const blurOf = o => typeof o?.blur === "boolean" ? o.blur : G("blur") !== false;
const sizeOf = o => Math.max(40, Math.min(130, Number(o?.size) || 100));

Hooks.once("init", () => {
  const R = (k, o) => game.settings.register(ID, xk(k), o);
  const W = (k, d, type = Object) => R(k, { scope: "world", config: false, type, default: d, onChange: () => MontrerApp.refresh() });
  R("sfxDir", { name: "Montrer l'image : dossier des sons de base", hint: "Dossier de la bibliothèque où sont rangés les sons de base (page.ogg, parchemin.ogg, apparition.ogg, revelation.ogg, cloche.ogg, souffle.ogg).", scope: "world", config: true, type: String, default: "RE:WRITE/Musique/SFX/Exposition", onChange: () => MontrerApp.refresh() });
  R("libBase", { scope: "world", config: false, type: String, default: "" });
  W("presets", []); W("history", []); W("sounds", []); W("sndNames", {}); W("last", {}); R("mig", { scope: "world", config: false, type: Boolean, default: false }); R("secs7", { scope: "world", config: false, type: Boolean, default: false });
  R("quick", { scope: "world", config: false, type: String, default: "p-revel" });
  R("dim", { name: "Montrer l'image : fond assombri", hint: "Assombrissement de la scène derrière l'image (0 = aucun).", scope: "world", config: true, type: Number, range: { min: 0, max: 95, step: 5 }, default: 70 });
  R("blur", { name: "Montrer l'image : flou derrière", scope: "world", config: true, type: Boolean, default: true });
  R("self", { name: "MJ : voir de mon côté ce que je montre", hint: "Décochable à chaque fois dans la fenêtre.", scope: "user", config: true, type: Boolean, default: true });
  R("vol", { name: "Montrer l'image : volume (pour moi)", hint: "Multiplie le volume choisi par le MJ, pour toi seulement.", scope: "user", config: true, type: Number, range: { min: 0, max: 100, step: 5 }, default: 100 });
  game.keybindings.register(ID, "montrer", { name: "Ouvrir la fenêtre Montrer l'image (MJ)", editable: [], restricted: true, onDown: () => { MontrerApp.open(); return true; } });
});

/* ── source d'une exposition à partir d'un document ou d'une image ── */
const SB = "sidebar-manhwa";
function handoutParts(entry) {
  const ps = entry?.pages?.contents?.slice().sort((a, b) => a.sort - b.sort) || [];
  const role = p => p.getFlag?.(SB, "role");
  const isGm = p => role(p) === "gm" || /^notes du mj$/i.test(p.name || "");
  const imgP = ps.find(p => p.type === "image" && role(p) === "img") || ps.find(p => p.type === "image" && p.src);
  const txtP = ps.find(p => p.type === "text" && role(p) === "desc") || ps.find(p => p.type === "text" && !isGm(p) && p.text?.content);
  return { img: imgP?.src || entry?.getFlag?.(SB, "img") || "", text: txtP?.text?.content || "" };
}
export async function sourceOf(doc) {
  if (!doc) return null;
  if (typeof doc === "string") { if (doc.includes(".") && !doc.startsWith("Actor.") && !doc.startsWith("Item.") && !doc.startsWith("JournalEntry")) return { kind: "image", uuid: "", img: doc, title: "", caption: "", text: "" }; doc = await fromUuid(doc).catch(() => null); if (!doc) return null; }
  const dn = doc.documentName;
  if (dn === "Actor") { const m = actorMeta(doc); return { kind: "actor", uuid: doc.uuid, img: doc.img, title: doc.name, caption: "", text: "", sub: "", accent: m.accent };   /* 4.0.1 : juste le nom, plus d'origine ni de rang */ }
  if (dn === "Item") return { kind: "item", uuid: doc.uuid, img: doc.img, title: doc.name, caption: "", text: "" };
  if (dn === "JournalEntry") { const h = handoutParts(doc); return { kind: "handout", uuid: doc.uuid, img: h.img, title: doc.name, caption: "", text: h.text }; }
  if (dn === "JournalEntryPage") { const isImg = doc.type === "image"; return { kind: "handout", uuid: doc.uuid, img: isImg ? doc.src : "", title: doc.parent?.name || doc.name, caption: isImg ? (doc.image?.caption || "") : "", text: !isImg && doc.type === "text" ? (doc.text?.content || "") : "" }; }
  if (dn === "Tile") return { kind: "image", uuid: "", img: doc.texture?.src || "", title: "", caption: "", text: "" };
  if (doc.img) return { kind: "image", uuid: doc.uuid || "", img: doc.img, title: doc.name || "", caption: "", text: "" };
  return null;
}
/* groupes MJ de la Fiche (par son API) : joueurs d'un groupe = ses joueurs + les joueurs de ses personnages */
const GG = () => globalThis.MANHWA?.gmGroups;
const gmGroupList = () => { try { return GG()?.list?.() || []; } catch (e) { return []; } };
const usersOfGroup = gid => { try { return game.users.filter(u => !u.isGM && (GG()?.ofUser?.(u) || []).some(g => g.id === gid)).map(u => u.id); } catch (e) { return []; } };
const selfDefault = () => G("self") !== false;
/* personnage : origine et rang (par l'API de la Fiche), couleur d'accent de l'origine sinon du rang */
function actorMeta(a) { const M = globalThis.MANHWA; const out = { sub: "", accent: "" }; try {
  const o = a?.system?.origin ? M?.places?.info?.(a.system.origin) : null; const cfg = M?.config?.(); const rk = (cfg?.ranks || []).find(r => r.key === a?.system?.rank);
  out.sub = [o?.name, rk ? `Rang ${rk.name}` : ""].filter(Boolean).join(" · "); out.accent = o?.color || rk?.color || ""; } catch (e) { console.debug(ID, e); } return out; }
const modeOf = src => src?.img && src?.text ? "both" : src?.text ? "text" : "image";

/* ── envoi (MJ) ── */
const ACTIVE = new Map();   /* id → { title, img, at, secs, to } (côté MJ) */
export async function show(src, opts = {}) {
  if (!game.user.isGM) return ui.notifications.warn("Seul le MJ peut montrer une image.");
  if (!src) return null; const pr = opts.preset ? presets().find(p => p.id === opts.preset) : null;
  const o = { ...DEF, self: selfDefault(), ...(pr || {}), ...opts };
  const groups = Array.isArray(o.groups) ? o.groups.filter(Boolean) : [];
  if (groups.length) { const set = new Set(Array.isArray(o.to) ? o.to : []); for (const g of groups) for (const u of usersOfGroup(g)) set.add(u); o.to = [...set];
    if (!o.to.length) return ui.notifications.warn("Aucun joueur dans ce(s) groupe(s) MJ."); }
  const mode = o.mode || modeOf(src);
  let text = (mode === "image" ? "" : src.text) || "";
  if (text) { try { text = await TE().enrichHTML(text, { secrets: false, relativeTo: src.uuid ? await fromUuid(src.uuid).catch(() => null) : null }); } catch (e) { console.warn(ID, e); } }
  const img = mode === "text" ? "" : (src.img || "");
  if (!img && !text) return ui.notifications.warn("Rien à montrer : pas d'image ni de texte.");
  const e = { id: uid(), kind: src.kind, uuid: src.uuid || "", img, title: o.title ?? src.title ?? "", caption: o.caption ?? src.caption ?? "", text, mode,
    fxIn: o.fxIn, fxOut: o.fxOut, dur: Math.max(0, Number(o.dur) || 0), secs: Math.max(0, Number.isFinite(Number(o.secs)) ? Number(o.secs) : 7), sound: o.sound || "", vol: Number.isFinite(Number(o.vol)) ? Number(o.vol) : 0.4,
    to: Array.isArray(o.to) ? o.to.filter(Boolean) : [], groups, from: game.user.id, at: Date.now(), sub: src.sub || "", accent: o.accent || src.accent || "",
    dim: dimOf(o), blur: blurOf(o), size: sizeOf(o), bar: o.bar !== false };
  game.socket.emit(SOCK, { op: "xshow", e });
  if (o.self) display(e);
  ACTIVE.set(e.id, { title: e.title || src.title || "Image", img: e.img, at: e.at, secs: e.secs, to: e.to, groups });
  if (e.secs) setTimeout(() => { ACTIVE.delete(e.id); MontrerApp.refresh(); }, e.secs * 1000 + e.dur + 400);
  const h = clone(G("history") || []); h.unshift({ ...e, src: { kind: src.kind, uuid: src.uuid || "", img: src.img || "", title: src.title || "", caption: src.caption || "", text: src.text || "" } }); await S("history", h.slice(0, 30));
  await S("last", { ...pick(o), fxIn: e.fxIn, fxOut: e.fxOut, dur: e.dur, secs: e.secs, sound: e.sound, vol: e.vol });
  const n = e.to.length ? e.to.length : game.users.filter(u => !u.isGM && u.active).length;
  ui.notifications.info(`Montré${e.title ? ` : « ${e.title} »` : ""} — ${e.to.length ? `${n} joueur${n > 1 ? "s" : ""}` : "tous les joueurs"}${o.self ? " (et toi)" : ""}.`);
  MontrerApp.refresh(); return e.id;
}
export function hide(id = null) { if (!game.user.isGM) return; game.socket.emit(SOCK, { op: "xhide", id }); close(id); if (id) ACTIVE.delete(id); else ACTIVE.clear(); MontrerApp.refresh(); }
export async function quickShow(doc) { const src = await sourceOf(doc); if (!src) return; if (!src.img && src.text) return show(src, { preset: G("quick") || "p-revel", mode: "text" }); return show(src, { preset: G("quick") || "p-revel", mode: "image" }); }

/* ── affichage (tous les clients) ── */
let CUR = null;   /* { e, el, timer, anim } */
const kf = (k, out = false) => { const f = KF[k] || KF.fade; return out ? [...f].reverse() : f; };
function playSound(e) { const src = soundSrc(e.sound); if (!src) return; const raw = G("vol"); const k = (raw == null ? 100 : Number(raw)) / 100; let gi = 1; try { gi = Number(game.settings.get("core", "globalInterfaceVolume") ?? 1); } catch (err) { gi = 1; } const v = Math.max(0, Math.min(1, (e.vol ?? 0.22) * k * gi)); if (v <= 0) return;
  try { foundry.audio.AudioHelper.play({ src, volume: v, autoplay: true, loop: false }, false); } catch (err) { console.warn(ID, err); } }
export function display(e) {
  if (CUR) { const old = CUR; CUR = null; old.el.remove(); clearTimeout(old.timer); }
  const dim = dimOf(e) / 100; const blur = blurOf(e); const bar = e.secs && e.bar !== false;
  const hero = e.kind === "actor" && e.img && e.mode !== "text";
  const el = document.createElement("div"); el.className = `ex-layer ex-m-${e.mode}${e.img ? "" : " noimg"}${e.text ? "" : " notext"}${hero ? " ex-hero" : ""}`; el.dataset.id = e.id;
  if (e.accent) el.style.setProperty("--ex-acc", e.accent); el.style.setProperty("--ex-d", `${Math.max(300, e.dur || 900)}ms`);
  el.style.setProperty("--ex-dim", dim); if (!blur) el.classList.add("noblur"); el.style.setProperty("--ex-k", String(sizeOf(e) / 100));
  if (hero) el.innerHTML = `<div class="ex-back" data-x="close"></div><div class="ex-glow"></div>
    <div class="ex-card ex-hcard" role="dialog" aria-label="${esc(e.title || "Personnage")}">
      <div class="ex-tools"><a data-x="big"><i class="fa-solid fa-expand"></i></a><a data-x="close"><i class="fa-solid fa-xmark"></i></a></div>
      <figure class="ex-fig ex-hfig"><img src="${esc(e.img)}" alt="" draggable="false"></figure>
      <div class="ex-hinfo">${e.sub ? `<small class="ex-hk">${esc(e.sub)}</small>` : ""}<h2 class="ex-hname">${esc(e.title || "")}</h2><i class="ex-hline"></i>${e.caption ? `<p class="ex-hsub">${esc(e.caption)}</p>` : ""}</div>
      ${bar ? `<div class="ex-bar"><i style="animation-duration:${e.secs}s"></i></div>` : ""}
    </div>`;
  else el.innerHTML = `<div class="ex-back" data-x="close"></div>
    <div class="ex-card" role="dialog" aria-label="${esc(e.title || "Image")}">
      <div class="ex-tools"><a data-x="big"><i class="fa-solid fa-expand"></i></a><a data-x="close"><i class="fa-solid fa-xmark"></i></a></div>
      ${e.img ? `<figure class="ex-fig"><img src="${esc(e.img)}" alt="" draggable="false"></figure>` : ""}
      ${e.text ? `<div class="ex-text">${e.title && !e.img ? `<h2>${esc(e.title)}</h2>` : ""}<div class="ex-body">${e.text}</div></div>` : ""}
      ${e.title && (e.img) || e.caption ? `<div class="ex-cap">${e.title && e.img ? `<b>${esc(e.title)}</b>` : ""}${e.caption ? `<small>${esc(e.caption)}</small>` : ""}</div>` : ""}
      ${bar ? `<div class="ex-bar"><i style="animation-duration:${e.secs}s"></i></div>` : ""}
    </div>`;
  document.body.appendChild(el);
  const card = el.querySelector(".ex-card"), back = el.querySelector(".ex-back");
  const d = Math.max(1, e.fxIn === "none" ? 1 : e.dur || 700);
  back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.min(500, d), easing: "ease-out", fill: "both" });
  card.animate(kf(e.fxIn), { duration: d, easing: e.fxIn === "flash" ? "cubic-bezier(.2,.9,.3,1)" : "cubic-bezier(.22,.8,.3,1)", fill: "both" });
  if (e.fxIn === "flash") { const f = document.createElement("div"); f.className = "ex-flash"; el.appendChild(f); f.animate([{ opacity: .9 }, { opacity: 0 }], { duration: d * 0.8, easing: "ease-out", fill: "both" }).finished.then(() => f.remove()); }
  playSound(e);
  el.addEventListener("click", ev => { const a = ev.target.closest("[data-x]"); if (!a) { if (ev.target.closest(".ex-fig")) el.classList.toggle("big"); return; } if (a.dataset.x === "close") close(e.id, true); else if (a.dataset.x === "big") el.classList.toggle("big"); });
  CUR = { e, el, timer: e.secs ? setTimeout(() => close(e.id), e.secs * 1000 + d) : null };
}
export function close(id = null, mine = false) {
  if (!CUR || (id && CUR.e.id !== id)) return; const { e, el, timer } = CUR; CUR = null; clearTimeout(timer);
  const d = Math.max(1, e.fxOut === "none" ? 1 : Math.min(900, e.dur || 600));
  el.classList.add("out");
  el.querySelector(".ex-card")?.animate(kf(e.fxOut, true), { duration: d, easing: "ease-in", fill: "both" });
  el.querySelector(".ex-back")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: d, easing: "ease-in", fill: "both" }).finished.then(() => el.remove()).catch(() => el.remove());
  setTimeout(() => el.remove(), d + 300);
}
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && CUR) { ev.stopPropagation(); ev.preventDefault(); close(CUR.e.id, true); } }, true);

Hooks.once("ready", () => {
  /* adresse de la bibliothèque Forge du MJ, pour que tout le monde lise les sons de base au même endroit */
  if (game.user.isGM && game.users.activeGM?.id === game.user.id && globalThis.ForgeVTT?.usingTheForge && globalThis.ForgeAPI?.getUserId) Promise.resolve(ForgeAPI.getUserId()).then(async uid => { const b = uid ? `${ForgeVTT.ASSETS_LIBRARY_URL_PREFIX}${uid}/` : ""; if (b && G("libBase") !== b) await S("libBase", b); }).catch(err => console.warn(ID, err));
  game.socket.on(SOCK, msg => {
    if (msg?.op === "xshow") { const e = msg.e; if (!e) return; if (game.user.isGM) return; if (e.to?.length && !e.to.includes(game.user.id)) return; display(e); }
    else if (msg?.op === "xhide") { if (game.user.isGM) return; close(msg.id || null); }
  });
  /* 4.0.1 : durée par défaut 7 s au lieu d'illimitée — les préréglages « illimités » passent à 7 s, une fois (après la reprise d'Exposition) */
  const secs7 = async () => { if (G("secs7")) return; const P = G("presets"); if (Array.isArray(P) && P.length) await S("presets", P.map(p => ({ ...p, secs: Number(p.secs) ? p.secs : 7 }))); const L = G("last"); if (L && !Number(L.secs)) await S("last", { ...L, secs: 7 }); await S("secs7", true); };
  /* 4.0 : reprise des préréglages, de l'historique et des sons d'Exposition - Manhwa (par son API, une seule fois) */
  if (game.user.isGM && game.users.activeGM?.id === game.user.id && !G("mig")) Promise.resolve().then(async () => {
    const ex = game.modules.get("exposition-manhwa"); const dump = ex?.active ? await ex.api?.exportData?.() : null; if (ex?.active && !dump) return;   /* Exposition trop ancienne : on attendra sa mise à jour */
    if (dump) { for (const k of ["presets", "history", "sounds", "last"]) if (dump[k] && (Array.isArray(dump[k]) ? dump[k].length : Object.keys(dump[k]).length)) await S(k, dump[k]);
      for (const k of ["quick", "dim", "blur", "sfxDir"]) if (dump[k] !== undefined && dump[k] !== null && dump[k] !== "") await S(k, dump[k]);
      ui.notifications.info("Portrait - Manhwa : préréglages, historique et sons d'Exposition repris. Tu peux désactiver le module Exposition."); }
    await S("mig", true); await secs7(); }).catch(err => console.warn(ID, err));
  else if (game.user.isGM && game.users.activeGM?.id === game.user.id) secs7().catch(err => console.warn(ID, err));
  const mod = game.modules.get(ID); if (mod) { mod.api ||= {}; Object.assign(mod.api, { show, hide, quickShow, sourceOf, montrer: (doc) => MontrerApp.open(doc), FX, SOUNDS }); }
});

/* ── clic droit dans les listes : une seule entrée, « Montrer l'image » (habillage miroir, styles/montrer.css) ── */
const docFromLi = (li, coll) => { const el = li instanceof HTMLElement ? li : li?.[0]; const id = el?.closest?.("[data-entry-id], [data-document-id]")?.dataset; return coll.get(id?.entryId || id?.documentId); };
const MIRROR_ICON = '<i class="fa-solid fa-image pm-ctx-mirror"></i>';
for (const [hook, coll] of [["getActorContextOptions", () => game.actors], ["getItemContextOptions", () => game.items], ["getJournalEntryContextOptions", () => game.journal]]) {
  Hooks.on(hook, (app, opts) => {
    if (opts.some(o => o.pmMontrer)) return;
    opts.push({ pmMontrer: true, name: "Montrer l'image", icon: MIRROR_ICON, condition: () => game.user.isGM, callback: li => quickShow(docFromLi(li, coll())) });
  });
}
/* bouton « Montrer l'image » dans l'en-tête des fiches (acteurs, objets, journaux) : ouvre la fenêtre avec ce document */
Hooks.on("getHeaderControlsDocumentSheetV2", (app, controls) => {
  if (!game.user.isGM) return; const doc = app.document; if (!["Actor", "Item", "JournalEntry", "JournalEntryPage"].includes(doc?.documentName)) return;
  if (controls.some(c => c.action === "pmMontrer")) return;
  app.options.actions ??= {}; app.options.actions.pmMontrer ??= () => MontrerApp.open(app.document);
  controls.push({ action: "pmMontrer", icon: "fa-solid fa-image", label: "Montrer l'image aux joueurs", visible: true, onClick: () => MontrerApp.open(app.document) });
});
/* bouton dans la barre de gauche (Jetons) */
Hooks.on("getSceneControlButtons", controls => {
  try { if (!game.user.isGM) return; const t = controls.tokens ?? controls.token; if (!t?.tools) return;
    t.tools.exmExpose = { name: "exmExpose", title: "Montrer l'image", icon: "fa-solid fa-image", order: 99, button: true, visible: true, onChange: () => MontrerApp.open() }; } catch (e) { console.debug(ID, e); }
});

/* ── fenêtre Montrer l'image (MJ) ── */
export class MontrerApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = { id: "pm-montrer", classes: ["exm-app"], window: { title: "Montrer l'image", icon: "fa-solid fa-image", resizable: true }, position: { width: 760, height: 720 } };
  static refresh() { const a = foundry.applications.instances.get("pm-montrer"); if (a?.rendered) a.render(); }
  static async open(doc = null) { if (!game.user.isGM) return; let a = foundry.applications.instances.get("pm-montrer"); if (!a) a = new MontrerApp(); if (doc) { a.src = await sourceOf(doc); a.f.mode = modeOf(a.src); a.f.title = a.src?.title || ""; a.f.caption = a.src?.caption || ""; a.tab = "show"; } await a.render({ force: true }); try { a.bringToFront?.(); } catch (e) { /* fenêtre pas encore posée */ } return a; }
  constructor(o) { super(o); this.tab = "show"; this.src = null; const L = G("last") || {}; this.f = { ...DEF, ...LOOK0, ...L, mode: "image", title: "", caption: "", to: [], groups: [], self: selfDefault(), preset: "" }; this.pOpen = new Set(); }
  get t() { return { show: ["Montrer", "fa-eye", "#38c8ff"], live: ["En cours", "fa-tower-broadcast", "#ff5d8f"], hist: ["Historique", "fa-clock-rotate-left", "#ffb23d"], pre: ["Préréglages", "fa-sliders", "#b46bff"], snd: ["Sons", "fa-music", "#3ddc84"] }; }
  async _renderHTML() {
    const tabs = Object.entries(this.t).map(([k, [n, i, c]]) => `<a data-tab="${k}" class="${this.tab === k ? "on" : ""}" style="--tc:${c}"><i class="fa-solid ${i}"></i>${n}${k === "live" && ACTIVE.size ? `<em>${ACTIVE.size}</em>` : ""}</a>`).join("");
    const body = this.tab === "live" ? this.#live() : this.tab === "hist" ? this.#hist() : this.tab === "pre" ? this.#pre() : this.tab === "snd" ? this.#snd() : this.#show();
    return `<div class="exm" style="--tc:${this.t[this.tab]?.[2] || "#38c8ff"}"><nav class="exm-tabs">${tabs}</nav><section class="exm-body">${body}</section></div>`;
  }
  #opt(map, cur) { return Object.entries(map).map(([k, v]) => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(Array.isArray(v) ? v[0] : v)}</option>`).join(""); }
  #show() {
    const s = this.src, f = this.f; const players = game.users.filter(u => !u.isGM); const gg = gmGroupList(); f.groups ||= [];
    const prev = s ? `<div class="exm-src">${s.img ? `<figure class="exm-pv" style="--pv:url('${esc(s.img).replace(/'/g, "%27")}')"><img src="${esc(s.img)}" alt=""></figure>` : `<div class="exm-noimg big"><i class="fa-solid fa-file-lines"></i></div>`}<div><b>${esc(s.title || "Image")}</b><small>${{ actor: "Personnage", item: "Objet", handout: "Handout", image: "Image" }[s.kind] || ""}${s.img ? " · image" : ""}${s.text ? " · texte" : ""}</small><a data-a="clear"><i class="fa-solid fa-xmark"></i> Changer</a></div></div>` : "";
    const modes = s?.img && s?.text ? `<div class="exm-row"><label>Contenu</label><div class="exm-seg">${[["image", "Image"], ["text", "Texte"], ["both", "Image + texte"]].map(([k, n]) => `<a data-mode="${k}" class="${f.mode === k ? "on" : ""}">${n}</a>`).join("")}</div></div>` : "";
    return `<div class="exm-drop${s ? " has" : ""}" data-drop>${prev || `<i class="fa-solid fa-cloud-arrow-down"></i><b>Glisse ici un personnage, un objet, un handout ou une image</b><small>ou</small><div class="exm-btns"><a class="exm-btn" data-a="pickimg"><i class="fa-solid fa-folder-open"></i> Choisir une image</a></div>`}</div>
      ${s ? `<h4 class="exm-h" style="--hc:#38c8ff"><i class="fa-solid fa-image"></i> Contenu</h4>${modes}
      <div class="exm-row"><label>Titre</label><input type="text" data-f="title" value="${esc(f.title)}" placeholder="(aucun)"></div>
      <div class="exm-row"><label>Légende</label><input type="text" data-f="caption" value="${esc(f.caption)}" placeholder="Une courte phrase (facultatif)"></div>` : ""}
      <h4 class="exm-h" style="--hc:#ffd23d"><i class="fa-solid fa-wand-magic-sparkles"></i> Transition</h4>
      <div class="exm-row"><label>Préréglage</label><select data-f="preset"><option value="">—</option>${presets().map(p => `<option value="${p.id}"${f.preset === p.id ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
      ${this.#fields(f)}
      <h4 class="exm-h" style="--hc:#ff8af0"><i class="fa-solid fa-users"></i> Pour qui</h4>
      <div class="exm-to"><a data-to="" class="all${!f.to.length && !f.groups.length ? " on" : ""}"><i class="fa-solid fa-users"></i> Tous les joueurs</a></div>
      ${gg.length ? `<div class="exm-sub"><i class="fa-solid fa-people-group"></i> Groupes MJ</div><div class="exm-to">${gg.map(g => `<a data-grp="${g.id}" class="grp${f.groups.includes(g.id) ? " on" : ""}" style="--uc:${esc(g.color || "#ffc63d")}"><i class="fa-solid ${esc(g.icon || "fa-people-group")}"></i>${esc(g.name)}<small>${usersOfGroup(g.id).length} joueur${usersOfGroup(g.id).length > 1 ? "s" : ""}</small></a>`).join("")}</div>` : ""}
      <div class="exm-sub"><i class="fa-solid fa-user"></i> Joueurs</div><div class="exm-to">${players.map(u => `<a data-to="${u.id}" class="${f.to.includes(u.id) ? "on" : ""}${u.active ? "" : " off"}" style="--uc:${esc(u.color?.css ?? u.color ?? "#8ea0c8")}"><i class="dot"></i>${esc(u.name)}${u.character ? `<small>${esc(u.character.name)}</small>` : ""}</a>`).join("") || `<span class="exm-hint">Aucun joueur.</span>`}</div>
      <label class="exm-self"><input type="checkbox" data-f="self"${f.self ? " checked" : ""}> Je le vois aussi de mon côté</label>
      <footer class="exm-foot"><a class="exm-btn ghost" data-a="savepre"><i class="fa-solid fa-floppy-disk"></i> Garder comme préréglage</a><a class="exm-btn go${s ? "" : " dis"}" data-a="go"><i class="fa-solid fa-eye"></i> Montrer</a></footer>`;
  }
  #live() { const l = [...ACTIVE.entries()];
    return `<div class="exm-list">${l.map(([id, x]) => `<div class="exm-item">${x.img ? `<img src="${esc(x.img)}">` : `<div class="exm-noimg"><i class="fa-solid fa-file-lines"></i></div>`}<div><b>${esc(x.title)}</b><small>${x.groups?.length ? `${x.groups.map(g => esc(gmGroupList().find(y => y.id === g)?.name || "groupe")).join(", ")} · ` : ""}${x.to?.length ? x.to.map(u => esc(game.users.get(u)?.name || "?")).join(", ") : "Tous les joueurs"} · ${x.secs ? `${x.secs} s` : "illimitée"}</small></div><a class="exm-btn" data-a="hide" data-id="${id}"><i class="fa-solid fa-eye-slash"></i> Retirer</a></div>`).join("") || `<p class="exm-hint">Rien n'est montré en ce moment.</p>`}</div>
      <footer class="exm-foot"><a class="exm-btn" data-a="hideall"><i class="fa-solid fa-eye-slash"></i> Tout retirer chez les joueurs</a></footer>`; }
  #hist() { const h = G("history") || [];
    return `<div class="exm-list">${h.map((x, i) => `<div class="exm-item">${x.img ? `<img src="${esc(x.img)}">` : `<div class="exm-noimg"><i class="fa-solid fa-file-lines"></i></div>`}<div><b>${esc(x.title || x.src?.title || "Image")}</b><small>${new Date(x.at).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · ${esc(FX[x.fxIn]?.[0] || "")} · ${x.secs ? `${x.secs} s` : "illimitée"}${x.to?.length ? ` · ${x.to.length} joueur(s)` : ""}</small></div><a class="exm-btn go" data-a="again" data-i="${i}"><i class="fa-solid fa-rotate-right"></i> Revoir</a><a class="exm-ic" data-a="edit" data-i="${i}"><i class="fa-solid fa-pen"></i></a><a class="exm-ic danger" data-a="hdel" data-i="${i}"><i class="fa-solid fa-trash"></i></a></div>`).join("") || `<p class="exm-hint">L'historique est vide.</p>`}</div>`; }
  /* 4.2 : tous les réglages d'une présentation. pid vide = ce qu'on s'apprête à montrer ; sinon le préréglage pid (enregistré aussitôt) */
  #fields(o, pid = "") { const A = pid ? ` data-pid="${pid}"` : ""; const acc = o.accent || "";
    const fxSel = name => `<div class="exm-fx">${Object.entries(FX).map(([k, [n, i, c]]) => `<a data-fx="${name}" data-k="${k}"${A} class="${o[name] === k ? "on" : ""}" style="--fc:${c}"><i class="fa-solid ${i}"></i><span>${esc(n)}</span></a>`).join("")}</div>`;
    return `<div class="exm-row col"><label>Entrée</label>${fxSel("fxIn")}</div>
      <div class="exm-row col"><label>Sortie</label>${fxSel("fxOut")}</div>
      <div class="exm-row"><label>Vitesse de l'effet</label><input type="range" data-f="dur"${A} min="150" max="2500" step="50" value="${o.dur}"><output>${(o.dur / 1000).toFixed(2)} s</output></div>
      <h4 class="exm-h" style="--hc:#3ddc84"><i class="fa-solid fa-hourglass-half"></i> Affichage</h4>
      <div class="exm-row"><label>Durée affichée</label><div class="exm-seg">${SECS.map(([k, n]) => `<a data-secs="${k}"${A} class="${Number(o.secs) === k ? "on" : ""}">${n}</a>`).join("")}</div><input type="number" class="exm-secs" data-f="secs"${A} min="0" step="1" value="${o.secs}"></div>
      <div class="exm-row"><label>Barre de temps</label><label class="exm-chk"><input type="checkbox" data-f="bar"${A}${o.bar !== false ? " checked" : ""}> Montrer le temps qui reste sous l'image</label></div>
      <div class="exm-row"><label>Son</label><select data-f="sound"${A}><option value="">Aucun</option>${allSounds().map(x => `<option value="${esc(x.key)}"${o.sound === x.key ? " selected" : ""}>${esc(x.name)}</option>`).join("")}</select><a class="exm-ic" data-a="listen"${A}><i class="fa-solid fa-play"></i></a><input type="range" data-f="vol"${A} min="0" max="1" step="0.05" value="${o.vol}"><output>${Math.round(Number(o.vol) * 100)} %</output></div>
      <h4 class="exm-h" style="--hc:#8ec5ff"><i class="fa-solid fa-palette"></i> Apparence</h4>
      <div class="exm-row"><label>Taille de l'image</label><input type="range" data-f="size"${A} min="40" max="130" step="5" value="${sizeOf(o)}"><output>${sizeOf(o)} %</output></div>
      <div class="exm-row"><label>Fond assombri</label><input type="range" data-f="dim"${A} min="0" max="95" step="5" value="${dimOf(o)}"><output>${dimOf(o)} %</output></div>
      <div class="exm-row"><label>Flou derrière</label><label class="exm-chk"><input type="checkbox" data-f="blur"${A}${blurOf(o) ? " checked" : ""}> Flouter la scène derrière l'image</label></div>
      <div class="exm-row"><label>Couleur d'accent</label><input type="color" data-f="accent"${A} value="${esc(acc || "#8ec5ff")}"><a class="exm-btn ghost${acc ? "" : " sel"}" data-a="accauto"${A}><i class="fa-solid fa-wand-magic-sparkles"></i> Automatique (couleur du document)</a></div>`; }
  #pre() { const P = presets(); const q = G("quick") || "p-revel"; this.pOpen ||= new Set();
    const sum = o => `${esc(FX[o.fxIn]?.[0] || "")} → ${esc(FX[o.fxOut]?.[0] || "")} · ${(o.dur / 1000).toFixed(2)} s · ${o.secs ? `${o.secs} s` : "illimitée"} · ${esc(allSounds().find(x => x.key === o.sound)?.name || "sans son")} · image ${sizeOf(o)} %`;
    return `<p class="exm-hint">Un préréglage garde tout : effets d'entrée et de sortie, vitesse, durée, son, taille de l'image, fond, couleur. Le crayon ouvre ses réglages ; ce que tu changes est enregistré aussitôt. Celui marqué <i class="fa-solid fa-bolt"></i> sert au clic droit « Montrer l'image ».</p>
      <div class="exm-list">${P.map((p, i) => { const o = { ...DEF, ...LOOK0, ...p }; const open = this.pOpen.has(p.id);
        return `<div class="exm-pre${open ? " open" : ""}"><div class="exm-item pre"><a class="exm-ic${q === p.id ? " on" : ""}" data-a="quick" data-id="${p.id}"><i class="fa-solid fa-bolt"></i></a><div><input type="text" data-pname="${p.id}" value="${esc(p.name)}"><small>${sum(o)}</small></div>
          <a class="exm-btn" data-a="usepre" data-id="${p.id}"><i class="fa-solid fa-check"></i> Utiliser</a><a class="exm-ic${open ? " sel" : ""}" data-a="pedit" data-id="${p.id}"><i class="fa-solid fa-pen"></i></a><a class="exm-ic" data-a="pdup" data-id="${p.id}"><i class="fa-solid fa-copy"></i></a>
          <a class="exm-ic${i ? "" : " dis"}" data-a="pup" data-id="${p.id}"><i class="fa-solid fa-arrow-up"></i></a><a class="exm-ic${i < P.length - 1 ? "" : " dis"}" data-a="pdown" data-id="${p.id}"><i class="fa-solid fa-arrow-down"></i></a><a class="exm-ic danger" data-a="pdel" data-id="${p.id}"><i class="fa-solid fa-trash"></i></a></div>
          ${open ? `<div class="exm-pedit">${this.#fields(o, p.id)}</div>` : ""}</div>`; }).join("")}</div>
      <footer class="exm-foot"><a class="exm-btn ghost" data-a="preset-reset"><i class="fa-solid fa-rotate-left"></i> Préréglages d'origine</a><a class="exm-btn" data-a="pnew"><i class="fa-solid fa-plus"></i> Nouveau préréglage</a></footer>`; }
  #snd() { return `<p class="exm-hint">Sons de base : rangés dans la bibliothèque, dossier « ${esc(G("sfxDir") || "")} » (sons Envato Elements, licence au nom du projet « Exposition - Manhwa »). Ajoute les tiens : ils apparaissent dans la liste « Son ». Chaque nom se change ici ; le dossier remplace le fichier d'un son ajouté.</p><div class="exm-list">${allSounds().map(x => `<div class="exm-item snd pre"><a class="exm-ic" data-a="play" data-k="${esc(x.key)}"><i class="fa-solid fa-play"></i></a><div><input type="text" data-sname="${esc(x.key)}" value="${esc(x.name)}"><small>${x.base ? "de base" : esc(x.src)}</small></div>${x.base ? "" : `<a class="exm-ic" data-a="sfile" data-k="${esc(x.key)}"><i class="fa-solid fa-folder-open"></i></a><a class="exm-ic danger" data-a="sdel" data-k="${esc(x.key)}"><i class="fa-solid fa-trash"></i></a>`}</div>`).join("")}</div>
      <footer class="exm-foot"><a class="exm-btn" data-a="sadd"><i class="fa-solid fa-plus"></i> Ajouter un son</a></footer>`; }
  /** 4.2 : modifie un préréglage (liste entière réécrite ; la fenêtre se redessine par le réglage) */
  async #setPre(pid, patch) { const P = clone(presets()); const p = P.find(x => x.id === pid); if (!p) return; Object.assign(p, patch); await S("presets", P); }

  _replaceHTML(r, c) { const top = c.querySelector(".exm-body")?.scrollTop || 0; c.innerHTML = r; const b = c.querySelector(".exm-body"); if (b) b.scrollTop = top; if (c.dataset.exb) return; c.dataset.exb = "1";
    c.addEventListener("click", ev => this.#click(ev));
    const NUM = new Set(["dur", "vol", "size", "dim"]); const fmt = (k, v) => k === "dur" ? `${(Number(v) / 1000).toFixed(2)} s` : k === "vol" ? `${Math.round(Number(v) * 100)} %` : `${Number(v)} %`;
    c.addEventListener("input", ev => { const t = ev.target; const k = t.dataset.f; if (!k) return;
      if (t.type === "range" && t.nextElementSibling?.tagName === "OUTPUT") t.nextElementSibling.textContent = fmt(k, t.value);
      if (t.dataset.pid) return;   /* préréglage : enregistré au relâchement (change) */
      if (NUM.has(k)) this.f[k] = Number(t.value); else if (k === "title" || k === "caption") this.f[k] = t.value; });
    c.addEventListener("change", async ev => { const t = ev.target; const k = t.dataset.f;
      if (t.dataset.pname) return this.#setPre(t.dataset.pname, { name: t.value.trim() || presets().find(x => x.id === t.dataset.pname)?.name || "Préréglage" });
      if (t.dataset.sname) { const key = t.dataset.sname; const name = t.value.trim();
        if (SOUNDS[key]) { const N = { ...(G("sndNames") || {}) }; if (name && name !== SOUNDS[key]) N[key] = name; else delete N[key]; return S("sndNames", N); }
        const L = clone(G("sounds") || []); const x = L.find(y => y.key === key); if (x && name) { x.name = name; return S("sounds", L); } return this.render(); }
      if (!k) return;
      if (k === "preset") { this.f.preset = t.value; const p = presets().find(x => x.id === t.value); if (p) Object.assign(this.f, LOOK0, pick(p)); return this.render(); }
      if (k === "self") { this.f.self = t.checked; return; }
      const val = NUM.has(k) ? Number(t.value) : (k === "bar" || k === "blur") ? t.checked : k === "secs" ? Math.max(0, Math.round(Number(t.value) || 0)) : t.value;
      if (t.dataset.pid) return this.#setPre(t.dataset.pid, { [k]: val });
      this.f[k] = val; if (k !== "title" && k !== "caption") this.f.preset = ""; if (k === "secs" || k === "accent") return this.render(); });
    c.addEventListener("dragover", ev => { if (ev.target.closest("[data-drop]")) { ev.preventDefault(); ev.target.closest("[data-drop]").classList.add("over"); } });
    c.addEventListener("dragleave", ev => ev.target.closest?.("[data-drop]")?.classList.remove("over"));
    c.addEventListener("drop", async ev => { const z = ev.target.closest("[data-drop]"); if (!z) return; ev.preventDefault(); z.classList.remove("over");
      const d = TE().getDragEventData(ev); let src = null;
      if (d?.uuid) src = await sourceOf(d.uuid); else if (d?.type === "Tile" && d.texture?.src) src = await sourceOf(d.texture.src); else if (d?.src) src = await sourceOf(d.src);
      else { const u = ev.dataTransfer.getData("text/plain"); if (u && /\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i.test(u)) src = await sourceOf(u); }
      if (!src) return ui.notifications.warn("Glisse un personnage, un objet, un handout ou une image.");
      this.src = src; this.f.mode = modeOf(src); this.f.title = src.title || ""; this.f.caption = src.caption || ""; this.tab = "show"; this.render(); }); }

  async #click(ev) {
    const t = ev.target.closest("[data-tab], [data-a], [data-fx], [data-secs], [data-to], [data-grp], [data-mode]"); if (!t) return; ev.preventDefault(); const f = this.f; f.groups ||= [];
    if (t.dataset.tab) { this.tab = t.dataset.tab; return this.render(); }
    const pid = t.dataset.pid || "";
    if (t.dataset.fx) { if (pid) return this.#setPre(pid, { [t.dataset.fx]: t.dataset.k }); f[t.dataset.fx] = t.dataset.k; f.preset = ""; return this.render(); }
    if (t.dataset.secs !== undefined) { if (pid) return this.#setPre(pid, { secs: Number(t.dataset.secs) }); f.secs = Number(t.dataset.secs); f.preset = ""; return this.render(); }
    if (t.dataset.mode) { f.mode = t.dataset.mode; return this.render(); }
    if (t.dataset.to !== undefined) { const u = t.dataset.to; if (!u) { f.to = []; f.groups = []; } else f.to = f.to.includes(u) ? f.to.filter(x => x !== u) : [...f.to, u]; return this.render(); }
    if (t.dataset.grp) { const g = t.dataset.grp; f.groups = f.groups.includes(g) ? f.groups.filter(x => x !== g) : [...f.groups, g]; return this.render(); }
    const a = t.dataset.a; const H = clone(G("history") || []);
    switch (a) {
      case "pickimg": return new (FP())({ type: "image", callback: async p => { this.src = await sourceOf(p); f.mode = "image"; f.title = ""; f.caption = ""; this.render(); } }).render(true);
      case "clear": this.src = null; return this.render();
      case "listen": { const o = pid ? { ...DEF, ...(presets().find(x => x.id === pid) || {}) } : f; const src = soundSrc(o.sound); if (src) foundry.audio.AudioHelper.play({ src, volume: Number(o.vol) || 0.4, autoplay: true, loop: false }, false); return; }
      case "accauto": if (pid) return this.#setPre(pid, { accent: "" }); f.accent = ""; return this.render();
      case "pedit": this.pOpen.has(t.dataset.id) ? this.pOpen.delete(t.dataset.id) : this.pOpen.add(t.dataset.id); return this.render();
      case "pnew": { const P = clone(presets()); const p = { id: `p-${uid()}`, name: "Nouveau préréglage", ...DEF, ...LOOK0 }; P.push(p); this.pOpen.add(p.id); return S("presets", P); }
      case "pdup": { const P = clone(presets()); const i = P.findIndex(x => x.id === t.dataset.id); if (i < 0) return; const p = { ...clone(P[i]), id: `p-${uid()}`, name: `${P[i].name} (copie)` }; P.splice(i + 1, 0, p); this.pOpen.add(p.id); return S("presets", P); }
      case "pup": case "pdown": { const P = clone(presets()); const i = P.findIndex(x => x.id === t.dataset.id); const j = i + (a === "pup" ? -1 : 1); if (i < 0 || j < 0 || j >= P.length) return; [P[i], P[j]] = [P[j], P[i]]; return S("presets", P); }
      case "sfile": return new (FP())({ type: "audio", callback: async p2 => { const L = clone(G("sounds") || []); const x = L.find(y => y.key === t.dataset.k); if (x) { x.src = p2; await S("sounds", L); } } }).render(true);
      case "play": { const src = soundSrc(t.dataset.k); if (src) foundry.audio.AudioHelper.play({ src, volume: 0.4, autoplay: true, loop: false }, false); return; }
      case "go": if (!this.src) return; await show({ ...this.src }, { ...f, preset: "" }); this.tab = "live"; return this.render();
      case "hide": return hide(t.dataset.id);
      case "hideall": return hide(null);
      case "again": { const x = H[Number(t.dataset.i)]; if (!x) return; const src = x.src || { kind: x.kind, uuid: x.uuid, img: x.img, title: x.title, caption: x.caption, text: x.text };
        return show(src, { ...pick(x), mode: x.mode, title: x.title, caption: x.caption, to: x.groups?.length ? [] : x.to, groups: x.groups || [] }); }
      case "edit": { const x = H[Number(t.dataset.i)]; if (!x) return; this.src = x.src || { kind: x.kind, uuid: x.uuid, img: x.img, title: x.title, caption: x.caption, text: x.text };
        Object.assign(f, LOOK0, pick(x), { mode: x.mode, title: x.title, caption: x.caption, to: x.groups?.length ? [] : (x.to || []), groups: x.groups || [], preset: "" }); this.tab = "show"; return this.render(); }
      case "hdel": H.splice(Number(t.dataset.i), 1); return S("history", H);
      case "savepre": { const name = await DialogV2.prompt({ window: { title: "Nouveau préréglage" }, content: `<label>Nom <input type="text" name="n" value="Mon préréglage" autofocus></label>`, ok: { label: "Garder", callback: (e2, btn) => btn.form.elements.n.value.trim() }, rejectClose: false }).catch(() => null); if (!name) return;
        const P = clone(presets()); const p = { id: `p-${uid()}`, name, ...pick(f) }; P.push(p); f.preset = p.id; await S("presets", P); return ui.notifications.info(`Préréglage « ${name} » gardé.`); }
      case "usepre": { const p = presets().find(x => x.id === t.dataset.id); if (!p) return; Object.assign(f, LOOK0, pick(p), { preset: p.id }); this.tab = "show"; return this.render(); }
      case "pdel": { const P = presets(); if (P.length <= 1) return ui.notifications.warn("Garde au moins un préréglage."); const p = P.find(x => x.id === t.dataset.id);
        const ok = await DialogV2.confirm({ window: { title: "Supprimer le préréglage" }, content: `<p>Supprimer « ${esc(p?.name)} » ?</p>`, rejectClose: false }).catch(() => false); if (!ok) return; return S("presets", P.filter(x => x.id !== t.dataset.id)); }
      case "preset-reset": { const ok = await DialogV2.confirm({ window: { title: "Préréglages d'origine" }, content: "<p>Remettre les préréglages d'origine ? Les tiens seront retirés.</p>", rejectClose: false }).catch(() => false); if (ok) return S("presets", clone(DEF_PRESETS)); return; }
      case "quick": await S("quick", t.dataset.id); return this.render();
      case "sadd": return new (FP())({ type: "audio", callback: async p => { const name = decodeURIComponent(p.split("/").pop().replace(/\.[^.]+$/, "")); const L = clone(G("sounds") || []); L.push({ key: `s-${uid()}`, name, src: p }); await S("sounds", L); } }).render(true);
      case "sdel": return S("sounds", (G("sounds") || []).filter(x => x.key !== t.dataset.k));
    }
  }
}
globalThis.PortraitMontrer = { show, hide, quickShow, open: doc => MontrerApp.open(doc) };
