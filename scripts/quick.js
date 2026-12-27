/* Contrôles de placement du dialogue Portrait. Pas de deuxième fenêtre
   et aucune écriture dans le monde tant que le MJ ne valide pas. */
import { Stage } from "./stage.js";
import { esc, readScene, readData } from "./main.js";

const CONTROLS = [
  ["scale", "Taille (%)", 30, 250, 100],
  ["slot", "Emplacement (0 = libre)", 0, 12, 0],
  ["x", "Décalage horizontal (px)", -400, 400, 0],
  ["y", "Décalage vertical (px)", -300, 300, 0]
];

export function portraitSliders(look) {
  return CONTROLS.map(([key, label, min, max, fallback]) => {
    const initial = esc(look[key] ?? fallback);
    // Les décalages au clavier peuvent dépasser la course des curseurs.
    const limits = key === "x" || key === "y" ? "" : ` min="${min}" max="${max}"`;
    return `<div class="pm-adjust"><label><b>${label}</b>
      <span class="row"><input type="range" data-adjust="${key}" aria-label="${label}" min="${min}" max="${max}" value="${initial}">
      <input type="number" aria-label="${label}" name="${key}"${limits} value="${initial}"></span></label></div>`;
  }).join("") + `<button type="button" class="pm-reset-look" data-reset-look>Réinitialiser la position, le cadre et la visibilité du nom</button>`;
}

export function bindPortraitPreview(el, id) {
  const input = k => el.querySelector(`[name="${k}"]`);
  const slider = k => el.querySelector(`[data-adjust="${k}"]`);
  if (!slider("scale")) return;
  const group = Stage.views(readScene(), readData()).find(row => row.v.id === id)?.gl;
  const look = Stage.look();

  function preview() {
    const n = document.querySelector(`#pm-stage .pm-slot:not(.leave)[data-id="${CSS.escape(id)}"]`);
    if (!n) return;
    const value = k => Number(input(k).value);
    n.style.setProperty("--os", String((value("scale") || 100) / 100));
    n.style.setProperty("--ox", `${value("x")}px`);
    n.style.setProperty("--oy", `${value("y")}px`);
    n.dataset.slot = value("slot") > 0 ? String(value("slot")) : "";
    n.dataset.fr = input("frame").value || group?.frame || look.frame || "none";
    n.style.setProperty("--frc", input("xfr").checked ? group?.frColor || look.frColor : input("frColor").value);
    n.style.setProperty("--nc", input("xnm").checked ? look.nmColor : input("nmColor").value);
    n.classList.toggle("noname", input("noName").checked && !look.fold);
    Stage.queueLayout();
  }

  el.addEventListener("input", ev => {
    const t = ev.target, key = t.dataset.adjust || t.name;
    if (t.dataset.adjust) input(key).value = t.value;
    else if (CONTROLS.some(([k]) => k === key)) slider(key).value = t.value;
    else if (key === "frColor" || key === "nmColor") input(key === "frColor" ? "xfr" : "xnm").checked = false;
    else if (!["frame", "xfr", "xnm", "noName"].includes(key)) return;
    preview();
  });
  el.querySelector("[data-reset-look]").addEventListener("click", () => {
    for (const [k, , , , fallback] of CONTROLS) slider(k).value = input(k).value = String(fallback);
    input("frame").value = "";
    input("xfr").checked = true;
    input("noName").checked = false;
    preview();
  });
}
