/* Portrait - Manhwa 4.5 — images nettes et légères.
   Un navigateur qui réduit d'un coup une grande image (2000 px affichés sur 300) crénelle les traits fins : c'est l'effet « pixelisé » de l'orateur.
   Ici chaque image est réduite UNE fois, proprement, à la taille où elle s'affiche (hors du fil principal), puis gardée en mémoire :
   plus nette, et bien moins lourde à animer. Un cran au-dessus de la taille affichée (OVER) : à la taille exacte, le moindre décalage
   d'une fraction de pixel la rendait floue (4.5.0) ; à 2 × ou plus le navigateur repasse par une image intermédiaire, floue aussi. En cas de souci (image animée, SVG, serveur qui refuse) on garde l'image d'origine. */
export const OVER = 1.6;
const META = new Map(), SIZED = new Map(), READY = new Map(); const MAX = 400;
let busy = 0; const wait = [];
const slot = async fn => { if (busy >= 3) await new Promise(r => wait.push(r)); busy++; try { return await fn(); } finally { busy--; wait.shift()?.(); } };
const grab = async src => { const ok = r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.blob(); }; try { return await fetch(src).then(ok); } catch (e) { return fetch(src, { cache: "reload" }).then(ok); } };
/* une image animée réduite deviendrait fixe : on la reconnaît à ses premiers octets */
async function animated(blob, src) {
  if (/gif/i.test(blob.type) || /\.gif(\?|$)/i.test(src)) return true; const b = new Uint8Array(await blob.slice(0, 4096).arrayBuffer()); const s = String.fromCharCode(...b.slice(0, 4096));
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return s.slice(12, 16) === "VP8X" && !!(b[20] & 2); if (s.slice(1, 4) === "PNG") return s.includes("acTL"); return s.slice(4, 12) === "ftypavis"; }
const ctxOf = (w, h) => { const c = new OffscreenCanvas(w, h); return [c, c.getContext("2d", { willReadFrequently: h <= 120 })]; };

/** { w, h, anim, bounds } d'une image ; bounds = marges vides autour du dessin, en fraction (voir Stage.applyBounds). null si l'image ne peut pas être lue. */
export function meta(src) {
  if (!src) return Promise.resolve(null); let p = META.get(src); if (p) return p;
  p = slot(async () => { const blob = await grab(src); if (/svg/i.test(blob.type)) return null; const anim = await animated(blob, src); const bmp = await createImageBitmap(blob); const w = bmp.width, h = bmp.height;
    const H = 120, W = Math.max(1, Math.round(H * w / (h || 1))); const [, x] = ctxOf(W, H); x.drawImage(bmp, 0, 0, W, H); bmp.close(); const d = x.getImageData(0, 0, W, H).data; let l = W, t = H, r = -1, b = -1;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (d[(yy * W + xx) * 4 + 3] > 24) { if (xx < l) l = xx; if (xx > r) r = xx; if (yy < t) t = yy; if (yy > b) b = yy; }
    const m = 0.012; return { w, h, anim, bounds: r < 0 ? null : { l: Math.max(0, l / W - m), t: Math.max(0, t / H - m), r: Math.max(0, 1 - (r + 1) / W - m), b: Math.max(0, 1 - (b + 1) / H) } }; }).catch(() => null);
  META.set(src, p); return p;
}
/** adresse d'une copie réduite à « px » pixels de haut (pixels réels de l'écran), prête à afficher ; null = garder l'image d'origine */
export function sized(src, px) {
  const h = Math.max(32, Math.round(px)); const key = `${h}|${src}`; let p = SIZED.get(key); if (p) return p;
  p = (async () => { const m = await meta(src); if (!m || m.anim || m.h <= h * 1.03) return null;
    return slot(async () => { const w = Math.max(1, Math.round(m.w * h / m.h)); const bmp = await createImageBitmap(await grab(src), { resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
      const [c, x] = ctxOf(w, h); x.drawImage(bmp, 0, 0); bmp.close(); const url = URL.createObjectURL(await c.convertToBlob({ type: "image/webp", quality: .95 })); const im = new Image(); im.src = url; await im.decode(); return url; }); })().catch(() => null);
  SIZED.set(key, p); p.then(u => { READY.set(key, u); trim(); }); return p;
}
export const ready = (src, px) => READY.get(`${Math.max(32, Math.round(px))}|${src}`);
function trim() { if (READY.size <= MAX) return; for (const [k, u] of READY) { if (READY.size <= MAX * .8) break; if (u && document.querySelector(`img[src="${u}"]`)) continue; if (u) URL.revokeObjectURL(u); READY.delete(k); SIZED.delete(k); } }

/* vignettes d'une fenêtre : <img data-th="adresse"> ; réduites seulement quand elles deviennent visibles */
let IO = null;
export function thumbs(root, css = 300) {
  const px = css * (window.devicePixelRatio || 1); const put = im => { const src = im.dataset.th; sized(src, px).then(u => { if (im.dataset.th === src) im.src = u || src; }); };
  IO ||= new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { IO.unobserve(e.target); e.target._put?.(); } }, { rootMargin: "300px" });
  for (const im of root.querySelectorAll("img[data-th]")) { if (im.getAttribute("src")) continue; const r = ready(im.dataset.th, px); if (r !== undefined) { im.src = r || im.dataset.th; continue; } im._put = () => put(im); IO.observe(im); }
}

/** Ne pas conserver les vignettes hors écran quand la régie change de groupe. */
export function releaseThumbs(root) {
  if (!IO || !root) return;
  for (const im of root.querySelectorAll("img[data-th]")) IO.unobserve(im);
}
