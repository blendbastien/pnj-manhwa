/* Portrait - Manhwa 4.3 — recadrer un personnage à l'écran, comme le recadrage de la fiche :
   on glisse l'image dans son cadre, la molette (ou le curseur) zoome, on choisit la forme du cadre.
   Pendant les réglages le personnage change en direct sur la scène (sur ce poste) ; rien n'est enregistré avant « Enregistrer ».
   Donnée : npcs[id].look.crop = { x, y, z, ar } — x, y en % (point de l'image gardé au même endroit du cadre), z = zoom en % (100 = l'image remplit le cadre),
   ar = largeur du cadre en % de sa hauteur. Sans crop : l'image entière (ou la case commune en mode « Rempli »). */
import { getData, updateData, npcView, ensureNpc, esc } from "./main.js";
import { Stage } from "./stage.js";

const { DialogV2 } = foundry.applications.api;
export const ZMIN = 30, ZMAX = 400;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = v => Math.round(v * 10) / 10;
const SHAPES = [[100, "Carré"], [80, "Portrait"], [62, "Haut"], [125, "Large"]];

/** forme proposée la première fois : celle des autres personnages à l'écran (pour que les cadres se ressemblent), sinon « portrait » */
function guessAr(id) {
  const rs = [...document.querySelectorAll("#pm-stage .pm-row > .pm-slot:not(.leave):not(.dn)")].filter(n => n.dataset.id !== id).map(n => Stage.ratio(n)).filter(r => r > .55 && r < 1.4);
  if (!rs.length) return 80; return clamp(Math.round(rs.reduce((t, r) => t + r, 0) / rs.length * 20) * 5, 50, 140);
}

export async function cropPortrait(id) {
  if (!game.user.isGM) return; const d = getData(); const v = npcView(id, d); if (!v.exists) return;
  const L = Stage.look(); const cover = L.spriteFit === "cover"; const cur = ensureNpc(d, id).look?.crop || null;
  const c = { x: 50, y: 20, z: 100, ar: cover ? (Number(L.boxAR) || 85) : guessAr(id), ...(cur || {}) }; if (cover) c.ar = Number(L.boxAR) || 85;
  const size = () => { const H = 330, W = Math.round(H * c.ar / 100); const k = W > 460 ? 460 / W : 1; return [Math.round(W * k), Math.round(H * k)]; };
  const content = `<div class="pm-crop">
    <div class="box"><img src="${esc(v.sprite)}" draggable="false" alt=""></div>
    <p class="hint">Glisse l'image pour la cadrer, molette pour zoomer.</p>
    <label class="f"><span>Zoom</span><input type="range" name="z" min="${ZMIN}" max="${ZMAX}" step="1" value="${c.z}"><output>${Math.round(c.z)} %</output></label>
    ${cover ? `<p class="hint">Toutes les cases ont la même forme (Paramètres › Personnages › « Rempli : forme des cases »).</p>`
      : `<label class="f"><span>Forme du cadre</span><input type="range" name="ar" min="40" max="160" step="1" value="${c.ar}"><output>${Math.round(c.ar)} %</output></label>
    <div class="shapes">${SHAPES.map(([a, n]) => `<a data-ar="${a}"><i style="aspect-ratio:${a} / 100"></i>${n}</a>`).join("")}</div>`}
    <div class="acts"><a data-c="center"><i class="fa-solid fa-rotate-left"></i> Recentrer</a>${cur ? `<a data-c="none" class="danger"><i class="fa-solid fa-expand"></i> ${cover ? "Cadrage d'origine" : "Image entière (sans cadrage)"}</a>` : ""}</div></div>`;
  const node = () => document.querySelector(`#pm-stage .pm-slot[data-id="${CSS.escape(id)}"]`);
  const live = () => { const n = node(); if (!n) return; Stage.applyCrop(n, c, L); Stage.layout(); };
  let remove = false;
  const res = await DialogV2.wait({ window: { title: `Recadrer — ${v.realName}`, icon: "fa-solid fa-crop-simple" }, classes: ["pm-dialog", "pm-crop-dlg"], position: { width: 520 }, content, rejectClose: false,
    buttons: [{ action: "ok", label: "Enregistrer", icon: "fa-solid fa-check", default: true, callback: () => "ok" }, { action: "cancel", label: "Annuler", icon: "fa-solid fa-xmark", callback: () => null }],
    render: (ev, dlg) => { const el = dlg.element ?? dlg; const box = el.querySelector(".pm-crop .box"), img = box.querySelector("img"), z = el.querySelector('[name="z"]'), ar = el.querySelector('[name="ar"]');
      const apply = (toStage = true) => { c.x = clamp(c.x, 0, 100); c.y = clamp(c.y, 0, 100); c.z = clamp(c.z, ZMIN, ZMAX); c.ar = clamp(c.ar, 40, 160); remove = false;
        const [W, H] = size(); box.style.width = `${W}px`; box.style.height = `${H}px`;
        img.style.objectPosition = `${c.x}% ${c.y}%`; img.style.transform = `scale(${c.z / 100})`; img.style.transformOrigin = `${c.x}% ${c.y}%`;
        z.value = c.z; z.nextElementSibling.textContent = `${Math.round(c.z)} %`; if (ar) { ar.value = c.ar; ar.nextElementSibling.textContent = `${Math.round(c.ar)} %`; }
        el.querySelectorAll("[data-ar]").forEach(a => a.classList.toggle("on", Number(a.dataset.ar) === Math.round(c.ar))); el.querySelector('[data-c="none"]')?.classList.remove("on");
        if (toStage) live(); };
      apply(false); if (cur) live();
      z.addEventListener("input", () => { c.z = Number(z.value); apply(); });
      ar?.addEventListener("input", () => { c.ar = Number(ar.value); apply(); });
      box.addEventListener("wheel", e => { e.preventDefault(); c.z = c.z - Math.sign(e.deltaY) * (c.z <= 100 ? 5 : 10); apply(); }, { passive: false });
      let drag = null;
      box.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y }; box.setPointerCapture(e.pointerId); });
      box.addEventListener("pointermove", e => { if (!drag) return; const rr = box.getBoundingClientRect(); const kk = 100 / Math.max(c.z / 100, 1); c.x = drag.cx - (e.clientX - drag.x) / rr.width * kk; c.y = drag.cy - (e.clientY - drag.y) / rr.height * kk; apply(); });
      const end = () => { drag = null; }; box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
      el.addEventListener("click", e => { const a = e.target.closest("[data-ar], [data-c]"); if (!a) return; e.preventDefault();
        if (a.dataset.ar) { c.ar = Number(a.dataset.ar); return apply(); }
        if (a.dataset.c === "center") { Object.assign(c, { x: 50, y: 20, z: 100 }); return apply(); }
        if (a.dataset.c === "none") { remove = true; a.classList.add("on"); const n = node(); if (n) { Stage.applyCrop(n, null, L); Stage.layout(); } } }); } }).catch(() => null);
  if (res !== "ok") return Stage.refresh();   /* annulé : la scène reprend ce qui est enregistré */
  await updateData(dd => { const lk = ensureNpc(dd, id).look; if (remove) delete lk.crop; else { lk.crop = { x: r1(c.x), y: r1(c.y), z: Math.round(c.z) }; if (!cover) lk.crop.ar = Math.round(c.ar); else if (cur?.ar) lk.crop.ar = cur.ar; } });
}
