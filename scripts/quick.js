/* Portrait - Manhwa 4.1 — clic droit sur un personnage à l'écran : ses réglages en direct.
   Les curseurs se voient tout de suite à l'écran (sur ce poste) et s'enregistrent au lâcher, pour tout le monde. */
import { MOD, LOOK_CHOICES, getData, updateData, getScene, updateScene, npcView, ensureNpc, esc } from "./main.js";
import { Stage } from "./stage.js";
import { removeEverywhere, toggleSpeaker } from "./manager.js";
import { StyleApp, editPortrait } from "./style.js";
import { cropPortrait } from "./crop.js";

const fa = i => `<i class="fa-solid ${i}"></i>`;
/* [clé, libellé, min, max, pas, unité, par défaut] */
const SLIDERS = [["scale", "Taille", 30, 250, 1, "%", 100], ["x", "Gauche / droite", -400, 400, 2, "px", 0], ["y", "Haut / bas", -300, 300, 2, "px", 0], ["slot", "Emplacement fixe (0 = libre)", 0, 12, 1, "", 0]];
let CUR = null;

export function closeQuick() { if (!CUR) return; const q = CUR; CUR = null; document.removeEventListener("pointerdown", q._away, true); document.removeEventListener("keydown", q._key, true); q.remove(); }

export function quickPanel(ev, id) {
  ev?.preventDefault?.(); closeQuick(); if (!game.user.isGM) return;
  const d = getData(), s = getScene(); const v = npcView(id, d, s); const o = v.look || {}; const L = Stage.look(s, d);
  const node = () => document.querySelector(`#pm-stage .pm-slot[data-id="${CSS.escape(id)}"]`);
  const frames = LOOK_CHOICES.frame || {};
  const q = document.createElement("div"); q.id = "pm-quick"; q.className = "pm-glass";
  q.innerHTML = `<header><b>${esc(v.realName)}</b><a data-q="close">${fa("fa-xmark")}</a></header>
    <div class="acts">
      <a data-q="spk" class="${v.speaker ? "on" : ""}">${fa(v.speaker ? "fa-microphone-slash" : "fa-microphone")}<span>${v.speaker ? "Ne parle plus" : "Orateur"}</span></a>
      ${L.fold ? `<a data-q="up">${fa(s.up.includes(id) ? "fa-chevron-down" : "fa-chevron-up")}<span>${s.up.includes(id) ? "Replier" : "Déplier"}</span></a>` : ""}
      <a data-q="crop">${fa("fa-crop-simple")}<span>Recadrer</span></a>
      <a data-q="remove" class="danger">${fa("fa-xmark")}<span>Retirer</span></a>
    </div>
    ${SLIDERS.map(([k, label, mn, mx, st, u, def]) => { const val = o[k] ?? def; return `<label class="f"><span>${esc(label)}</span><input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${val}"><output>${val}${u}</output></label>`; }).join("")}
    <label class="f"><span>Cadre</span><select data-k="frame"><option value="">Comme les Paramètres</option>${Object.entries(frames).map(([a, b]) => `<option value="${a}"${o.frame === a ? " selected" : ""}>${esc(b)}</option>`).join("")}</select></label>
    <label class="f"><span>Couleur du cadre</span><span class="row"><input type="color" data-k="frColor" value="${esc(o.frColor || L.frColor || "#bfe6ff")}"><label class="cb"><input type="checkbox" data-k="xfr"${o.frColor ? "" : " checked"}>par défaut</label></span></label>
    <label class="f cbx"><input type="checkbox" data-k="noName"${o.noName ? " checked" : ""}><span>Ne pas afficher son nom</span></label>
    <footer><a data-q="reset">${fa("fa-rotate-left")}<span>Par défaut</span></a><a data-q="more">${fa("fa-sliders")}<span>Tout régler…</span></a><a data-q="settings">${fa("fa-gear")}<span>Paramètres</span></a></footer>`;
  document.body.appendChild(q);
  const x = ev?.clientX ?? innerWidth / 2, y = ev?.clientY ?? innerHeight / 2; const r = q.getBoundingClientRect();
  q.style.left = `${Math.max(6, Math.min(innerWidth - r.width - 6, x + 8))}px`; q.style.top = `${Math.max(6, Math.min(innerHeight - r.height - 6, y - r.height / 2))}px`;

  /* aperçu en direct sur ce poste */
  const live = (k, val) => { const n = node(); if (!n) return;
    if (k === "scale") n.style.setProperty("--os", String(Number(val) / 100));
    else if (k === "x") n.style.setProperty("--ox", `${val}px`);
    else if (k === "y") n.style.setProperty("--oy", `${val}px`);
    else if (k === "slot") { n.dataset.slot = Number(val) > 0 ? String(val) : ""; Stage.layout(); }
    else if (k === "frame") n.dataset.fr = val || L.frame || "none";
    else if (k === "frColor") n.style.setProperty("--frc", val);
    if (k === "scale") Stage.layout(); };
  const save = patch => updateData(dd => { const lk = ensureNpc(dd, id).look; for (const [k, val] of Object.entries(patch)) { if (val === null || val === "" || val === undefined) delete lk[k]; else lk[k] = val; } });
  q.addEventListener("input", e => { const t = e.target; const k = t.dataset.k; if (!k) return;
    if (t.type === "range") { const sl = SLIDERS.find(z => z[0] === k); t.nextElementSibling.textContent = `${t.value}${sl?.[5] || ""}`; live(k, t.value); }
    else if (k === "frColor") { live(k, t.value); q.querySelector('[data-k="xfr"]').checked = false; } });
  q.addEventListener("change", async e => { const t = e.target; const k = t.dataset.k; if (!k) return;
    if (t.type === "range") { const sl = SLIDERS.find(z => z[0] === k); const val = Number(t.value); return save({ [k]: val === sl[6] ? null : val }); }
    if (k === "frame") { live(k, t.value); return save({ frame: t.value || null }); }
    if (k === "frColor") return save({ frColor: t.value });
    if (k === "xfr") { if (t.checked) { const n = node(); n?.style.removeProperty("--frc"); return save({ frColor: null }); } return save({ frColor: q.querySelector('[data-k="frColor"]').value }); }
    if (k === "noName") return save({ noName: t.checked || null }); });
  q.addEventListener("click", async e => { const a = e.target.closest("[data-q]"); if (!a) return; e.preventDefault(); const w = a.dataset.q;
    if (w === "close") return closeQuick();
    if (w === "spk") { closeQuick(); return toggleSpeaker(id); }
    if (w === "up") { closeQuick(); return Stage.toggleUp(id); }
    if (w === "remove") { closeQuick(); return removeEverywhere(id); }
    if (w === "crop") { closeQuick(); return cropPortrait(id); }
    if (w === "more") { closeQuick(); return editPortrait(id); }
    if (w === "settings") { closeQuick(); return StyleApp.open(); }
    if (w === "reset") { closeQuick(); return updateData(dd => { const lk = ensureNpc(dd, id).look; for (const k of ["scale", "x", "y", "slot", "frame", "frColor", "noName"]) delete lk[k]; }); } });
  q.addEventListener("contextmenu", e => e.preventDefault());
  q._away = e => { if (!q.contains(e.target)) { closeQuick(); Stage.refresh(); } }; q._key = e => { if (e.key === "Escape") { e.stopPropagation(); closeQuick(); Stage.refresh(); } };
  setTimeout(() => { if (CUR !== q) return; document.addEventListener("pointerdown", q._away, true); document.addEventListener("keydown", q._key, true); });
  CUR = q; return q;
}
