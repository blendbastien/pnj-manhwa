/* Portrait - Manhwa 4.0 — menu clic droit en verre (fenêtre, scène).
   openMenu(ev, items, title) ; item = { icon, label, fn, cls, hint, off } ou { sep: true }. */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let CUR = null;
export function closeMenu() { if (!CUR) return; const m = CUR; CUR = null; document.removeEventListener("pointerdown", m._away, true); document.removeEventListener("keydown", m._key, true); window.removeEventListener("blur", m._blur); m.remove(); }
export function openMenu(ev, items, title = "") {
  ev?.preventDefault?.(); ev?.stopPropagation?.(); closeMenu();
  const m = document.createElement("div"); m.id = "pm-menu"; m.className = "pm-glass";
  const list = items.filter(Boolean);
  m.innerHTML = `${title ? `<header>${esc(title)}</header>` : ""}${list.map((it, i) => it.sep ? `<hr>` : `<a data-i="${i}" class="${it.cls || ""}${it.off ? " off" : ""}"><i class="fa-solid ${esc(it.icon || "fa-circle")}"></i><span>${esc(it.label)}</span>${it.hint ? `<small>${esc(it.hint)}</small>` : ""}</a>`).join("")}`;
  document.body.appendChild(m);
  const x = ev?.clientX ?? innerWidth / 2, y = ev?.clientY ?? innerHeight / 2; const r = m.getBoundingClientRect();
  m.style.left = `${Math.max(6, Math.min(innerWidth - r.width - 6, x + 2))}px`; m.style.top = `${Math.max(6, Math.min(innerHeight - r.height - 6, y + 2))}px`;
  m.addEventListener("click", e => { const a = e.target.closest("a[data-i]"); if (!a) return; e.preventDefault(); const it = list[Number(a.dataset.i)]; if (!it || it.off) return; closeMenu(); try { it.fn?.(); } catch (err) { console.error("pnj-manhwa", err); } });
  m.addEventListener("contextmenu", e => e.preventDefault());
  m._away = e => { if (!m.contains(e.target)) closeMenu(); }; m._key = e => { if (e.key === "Escape") { e.stopPropagation(); closeMenu(); } }; m._blur = () => closeMenu();
  setTimeout(() => { if (CUR !== m) return; document.addEventListener("pointerdown", m._away, true); document.addEventListener("keydown", m._key, true); window.addEventListener("blur", m._blur); });
  CUR = m; return m;
}
