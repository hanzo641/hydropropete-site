/* ================== Devis signé en ligne ==================
   Utilisé par /vitres et /devis-instantane : affiche un devis conforme
   (mentions obligatoires des services à la personne), le client le signe
   (case "bon pour accord" + nom tapé), Thomas en reçoit une copie par email
   (Web3Forms) et le client télécharge son devis signé en PDF.
   Usage : HPDevis.mount(conteneur, devis, { source, onSigned(info) }) */
(function(){
"use strict";
const PRO = {
  brand: "HydroPropreté", owner: "Thomas Supervielle EI",
  address: "1 boulevard Tourasse, 64000 Pau", siret: "891 297 756 00035",
  sap: "SAP891297756", phone: "06 02 16 92 36", email: "hydroproprete@gmail.com"
};
const WEB3FORMS_KEY = "835c4ca0-cec9-4e22-9880-a8d42cb90dba";
const VALID_DAYS = 30;
const JSPDF = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";

const clean = (s) => String(s).replace(/[\u202f\u00a0]/g, " ").replace(/\u2212/g, "-");
const eur = (n) => clean((Math.round(n*100)/100).toLocaleString("fr-FR", {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2})) + " €";
const day = (d) => d.toLocaleDateString("fr-FR", {day: "numeric", month: "long", year: "numeric"});
const hour = (d) => d.toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"});
const pad = (n) => String(n).padStart(2, "0");
const duration = (m) => { const h = Math.floor(m/60), r = m % 60; return h ? h + " h" + (r ? " " + pad(r) : "") : r + " min"; };
function newNumber(d){
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ"; let r = "";
  for (let i = 0; i < 2; i++) r += abc[Math.floor(Math.random()*abc.length)];
  return "D-" + d.getFullYear() + pad(d.getMonth()+1) + pad(d.getDate()) + "-" + pad(d.getHours()) + pad(d.getMinutes()) + r;
}

function el(tag, cls, text){ const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

let styled = false;
function injectStyle(){
  if (styled) return; styled = true;
  const s = document.createElement("style");
  s.textContent = `
.dv{background:#fff;color:#0F172A;border:1px solid #D5DCE6;border-radius:16px;padding:18px 16px;display:flex;flex-direction:column;gap:14px;font-size:.9rem;line-height:1.45;box-shadow:0 2px 10px rgba(15,23,42,.06)}
.dv *{box-sizing:border-box}
.dv [hidden]{display:none!important}
.dv-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid #0F172A;padding-bottom:10px}
.dv-head b{font-size:1.3rem;letter-spacing:.04em}
.dv-meta{text-align:right;font-size:.8rem;color:#475569}
.dv-parties{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.dv-party{font-size:.8rem;color:#334155}
.dv-party b{display:block;color:#0F172A;font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px;color:#64748B}
.dv-party span{display:block}
.dv-lines{width:100%;border-collapse:collapse;font-size:.86rem}
.dv-lines th{text-align:left;font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:#64748B;border-bottom:1px solid #D5DCE6;padding:6px 0}
.dv-lines th:last-child,.dv-lines td:last-child{text-align:right;white-space:nowrap;padding-left:10px}
.dv-lines td{padding:8px 0;border-bottom:1px solid #EEF2F7;vertical-align:top}
.dv-lines small{display:block;color:#64748B;font-size:.78rem}
.dv-tot{display:flex;flex-direction:column;gap:4px;font-size:.88rem}
.dv-tot div{display:flex;justify-content:space-between;gap:10px}
.dv-tot span:last-child{white-space:nowrap}
.dv-tot .big{font-size:1.05rem;font-weight:700;border-top:2px solid #0F172A;padding-top:6px}
.dv-tot .net{font-weight:700;color:#15803D}
.dv-cond{margin:0;padding-left:18px;font-size:.76rem;color:#475569;display:flex;flex-direction:column;gap:3px;list-style:disc}
.dv-cond li{display:list-item;list-style:disc}
.dv-sign{border-top:1px dashed #94A3B8;padding-top:12px;display:flex;flex-direction:column;gap:10px}
.dv-sign label{display:flex;gap:10px;align-items:flex-start;font-weight:600;cursor:pointer;font-size:.88rem}
.dv-sign input[type=checkbox]{width:22px;height:22px;margin:0;flex:none;accent-color:#2B4D7F}
.dv-sign .dv-fl{display:flex;flex-direction:column;gap:4px;font-size:.82rem;font-weight:700}
.dv-sign input[type=text]{font:inherit;font-size:1rem;color:#0F172A;background:#F5F7FA;border:1.5px solid #D5DCE6;border-radius:10px;padding:11px;width:100%}
.dv-sign input[aria-invalid=true]{border-color:#B3261E}
.dv-err{color:#B3261E;font-size:.8rem}
.dv-err:empty{display:none}
.dv-btn{font:inherit;font-weight:700;font-size:1rem;cursor:pointer;border:0;border-radius:999px;background:linear-gradient(135deg,#3D6194 0%,#5988CA 100%);color:#fff;padding:14px 20px}
.dv-btn:disabled{opacity:.6;cursor:default}
.dv-btn2{font:inherit;font-weight:700;cursor:pointer;border:1.5px solid #2B4D7F;background:#fff;color:#2B4D7F;border-radius:999px;padding:12px 18px}
.dv-ok{background:#E8F5EC;border:1.5px solid #15803D;color:#14532D;border-radius:12px;padding:12px;font-weight:600;font-size:.88rem}
.dv-hint{color:#64748B;font-size:.76rem}
/* plein écran, centré, sans défilement pendant la signature */
.dv-load{position:fixed;inset:0;z-index:100000;background:#F5F7FA;color:#0F172A;overflow:hidden;padding:max(24px,env(safe-area-inset-top,0px)) 24px max(24px,env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;text-align:center;font-family:inherit}
.dv-load h2{margin:0;font-size:clamp(1.5rem,6.5vw,2rem);font-weight:700;letter-spacing:-.02em;color:#0F172A}
.dv-logo{display:flex;align-items:center;gap:10px;font-weight:700;font-size:1.1rem;color:#0F172A;margin-bottom:6px}
.dv-logo span{width:38px;height:38px;border-radius:10px;background:#2B4D7F;display:grid;place-items:center;flex:none}
.dv-logo svg{width:20px;height:24px;display:block}
.dv-load .dv-num{margin:-8px 0 6px;font-size:.85rem;color:#64748B}
.dv-load .dv-sig{width:min(260px,70vw);height:auto;color:#2B4D7F;border-bottom:1.5px solid #CBD5E1}
.dv-load .dv-sig path{stroke-dasharray:1;stroke-dashoffset:1;animation:dvdraw 1.5s ease-in-out forwards}
.dv-signame{font-family:"Segoe Script","Brush Script MT","Snell Roundhand",cursive;font-style:italic;font-size:1.5rem;color:#2B4D7F;margin-top:-4px}
.dv-bar{width:100%;max-width:340px;height:12px;border-radius:999px;background:#E2E8F0;overflow:hidden}
.dv-bar span{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#3D6194 0%,#6E9BDB 50%,#3D6194 100%);background-size:200% 100%;animation:dvshine 1.4s linear infinite}
.dv-msg{font-size:1rem;color:#475569;min-height:1.5em}
.dv-ok{animation:dvpop .45s ease-out}
@keyframes dvdraw{to{stroke-dashoffset:0}}
@keyframes dvshine{from{background-position:200% 0}to{background-position:0 0}}
@keyframes dvpop{0%{transform:scale(.92);opacity:0}60%{transform:scale(1.03);opacity:1}100%{transform:scale(1);opacity:1}}
@media (prefers-reduced-motion:reduce){ .dv-sig path,.dv-bar span,.dv-ok{animation:none} .dv-sig path{stroke-dashoffset:0} }
@media (max-width:420px){ .dv-parties{grid-template-columns:1fr} .dv-meta{text-align:left} }`;
  document.head.append(s);
}

/* ---- contenu du devis, commun à l'écran, à l'email et au PDF ---- */
function conditions(q, meta){
  return [
    "Prestation de services à la personne réalisée au domicile du client. Déclaration n° " + PRO.sap + ".",
    "Ouvre droit au crédit d'impôt de 50 % (art. 199 sexdecies du CGI), versé en avance immédiate : vous ne réglez que la moitié.",
    "Paiement après l'intervention, sur la facture envoyée par Abby (plateforme de facturation d'HydroPropreté), avec l'avance immédiate de l'Urssaf.",
    "Déplacement inclus à Pau et alentours. TVA non applicable, art. 293 B du CGI.",
  ].concat(q.notes || [], [
    "Devis gratuit, valable jusqu'au " + day(meta.validUntil) + ".",
  ]);
}
function asText(q, meta, sig){
  const L = [];
  L.push("DEVIS N° " + meta.number + " du " + day(meta.date));
  L.push("");
  L.push("Prestataire : " + PRO.brand + ", " + PRO.owner + ", " + PRO.address + ". SIRET " + PRO.siret + ". Tél. " + PRO.phone + ", " + PRO.email + ".");
  L.push("Client : " + q.client.name + ", " + q.client.address + ". Tél. " + q.client.phone + ", " + q.client.email + ".");
  L.push("");
  q.lines.forEach(l => L.push("- " + l.label + (l.detail ? " (" + l.detail + ")" : "") + " : " + (l.amount == null ? "inclus" : eur(l.amount))));
  if (q.duration) L.push("Durée estimée de l'intervention : " + duration(q.duration));
  L.push("");
  L.push("Total TTC : " + eur(q.total));
  L.push("Crédit d'impôt 50 % (avance immédiate) : - " + eur(q.total/2));
  L.push("Reste à votre charge : " + eur(q.total/2));
  L.push("");
  conditions(q, meta).forEach(c => L.push("* " + c));
  if (sig){ L.push(""); L.push("BON POUR ACCORD : signé électroniquement par « " + sig.typed + " » le " + day(sig.at) + " à " + hour(sig.at) + " (case « bon pour accord » cochée)."); }
  return L.join("\n");
}

function render(box, q, meta){
  const d = el("article", "dv"); d.setAttribute("aria-label", "Devis n° " + meta.number);
  const head = el("div", "dv-head");
  head.append(el("b", null, "DEVIS"));
  const m = el("div", "dv-meta");
  m.append(el("div", null, "N° " + meta.number), el("div", null, "Date : " + day(meta.date)), el("div", null, "Valable jusqu'au " + day(meta.validUntil)));
  head.append(m); d.append(head);

  const parties = el("div", "dv-parties");
  const p1 = el("div", "dv-party"); p1.append(el("b", null, "Prestataire"), el("span", null, PRO.brand), el("span", null, PRO.owner), el("span", null, PRO.address), el("span", null, "SIRET " + PRO.siret), el("span", null, "Déclaration SAP n° " + PRO.sap), el("span", null, PRO.phone + " · " + PRO.email));
  const p2 = el("div", "dv-party"); p2.append(el("b", null, "Client"), el("span", null, q.client.name), el("span", null, q.client.address), el("span", null, q.client.phone), el("span", null, q.client.email));
  parties.append(p1, p2); d.append(parties);

  const t = el("table", "dv-lines"), th = el("tr");
  th.append(el("th", null, "Prestation"), el("th", null, "Prix TTC")); t.append(th);
  q.lines.forEach(l => {
    const tr = el("tr"), a = el("td"); a.append(document.createTextNode(l.label));
    if (l.detail) a.append(el("small", null, l.detail));
    tr.append(a, el("td", null, l.amount == null ? "inclus" : eur(l.amount))); t.append(tr);
  });
  if (q.duration){ const tr = el("tr"), a = el("td"); a.append(document.createTextNode("Durée estimée de l'intervention")); tr.append(a, el("td", null, duration(q.duration))); t.append(tr); }
  d.append(t);

  const tot = el("div", "dv-tot");
  const row = (cls, a, b) => { const r = el("div", cls); r.append(el("span", null, a), el("span", null, b)); tot.append(r); };
  row("big", "Total TTC", eur(q.total));
  row("", "Crédit d'impôt 50 % (avance immédiate)", "− " + eur(q.total/2));
  row("net", "Reste à votre charge", eur(q.total/2));
  d.append(tot);

  const ul = el("ul", "dv-cond"); conditions(q, meta).forEach(c => ul.append(el("li", null, c))); d.append(ul);
  box.append(d);
  return d;
}

/* ---- PDF (chargé seulement au clic) ---- */
let pdfLib = null;
function loadPdf(){
  if (window.jspdf) return Promise.resolve(window.jspdf);
  if (pdfLib) return pdfLib;
  pdfLib = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = JSPDF; s.async = true; s.onload = () => window.jspdf ? ok(window.jspdf) : ko(); s.onerror = () => { pdfLib = null; ko(); }; document.head.append(s); });
  return pdfLib;
}
async function downloadPdf(q, meta, sig){
  const { jsPDF } = await loadPdf();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const L = 18, R = 192, W = R - L; let y = 20;
  const need = (h) => { if (y + h > 282){ doc.addPage(); y = 20; } };
  const text = (s, o) => {
    o = o || {}; doc.setFont("helvetica", o.bold ? "bold" : "normal"); doc.setFontSize(o.size || 10); doc.setTextColor(o.color || "#0F172A");
    const lines = doc.splitTextToSize(clean(s), o.w || W), lh = (o.size || 10) * 0.45;
    need(lines.length * lh); doc.text(lines, o.x || L, y, o.align ? { align: o.align } : undefined); y += lines.length * lh + (o.after == null ? 1.5 : o.after);
  };
  doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("DEVIS", L, y);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text("N° " + meta.number, R, y - 5, { align: "right" }); doc.text("Date : " + day(meta.date), R, y, { align: "right" }); doc.text(clean("Valable jusqu'au " + day(meta.validUntil)), R, y + 5, { align: "right" });
  y += 9; doc.setDrawColor("#0F172A"); doc.setLineWidth(0.6); doc.line(L, y, R, y); y += 8;

  const top = y;
  text("PRESTATAIRE", { bold: true, size: 8, color: "#64748B", w: 80 });
  [PRO.brand, PRO.owner, PRO.address, "SIRET " + PRO.siret, "Déclaration SAP n° " + PRO.sap, PRO.phone, PRO.email].forEach(s => text(s, { w: 80, after: 0.5 }));
  const yLeft = y; y = top;
  text("CLIENT", { bold: true, size: 8, color: "#64748B", x: 110, w: 82 });
  [q.client.name, q.client.address, q.client.phone, q.client.email].forEach(s => text(s, { x: 110, w: 82, after: 0.5 }));
  y = Math.max(y, yLeft) + 6;

  doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor("#64748B"); doc.text("PRESTATION", L, y); doc.text("PRIX TTC", R, y, { align: "right" });
  y += 2; doc.setLineWidth(0.2); doc.setDrawColor("#CBD5E1"); doc.line(L, y, R, y); y += 5;
  const line = (label, detail, amount) => {
    const yy = y; text(label, { w: 140, after: 0.5 });
    if (detail) text(detail, { w: 140, size: 9, color: "#475569", after: 0.5 });
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor("#0F172A"); doc.text(clean(amount), R, yy, { align: "right" });
    y += 1.5; doc.setDrawColor("#E2E8F0"); doc.line(L, y, R, y); y += 5;
  };
  q.lines.forEach(l => line(l.label, l.detail, l.amount == null ? "inclus" : eur(l.amount)));
  if (q.duration) line("Durée estimée de l'intervention", null, duration(q.duration));

  y += 2; need(24);
  const tot = (a, b, o) => { o = o || {}; doc.setFont("helvetica", o.bold ? "bold" : "normal"); doc.setFontSize(o.size || 10); doc.setTextColor(o.color || "#0F172A"); doc.text(clean(a), 110, y); doc.text(clean(b), R, y, { align: "right" }); y += (o.size || 10) * 0.5 + 1; };
  doc.setLineWidth(0.6); doc.setDrawColor("#0F172A"); doc.line(110, y - 4, R, y - 4);
  tot("Total TTC", eur(q.total), { bold: true, size: 12 });
  tot("Crédit d'impôt 50 % (avance immédiate)", "- " + eur(q.total/2));
  tot("Reste à votre charge", eur(q.total/2), { bold: true, color: "#15803D" });
  y += 6;

  conditions(q, meta).forEach(c => text("• " + c, { size: 8.5, color: "#475569", after: 1 }));
  y += 6; need(30);
  doc.setDrawColor("#94A3B8"); doc.setLineDashPattern([1.5, 1.5], 0); doc.line(L, y, R, y); doc.setLineDashPattern([], 0); y += 7;
  text("BON POUR ACCORD", { bold: true, size: 10 });
  if (sig) text("Signé électroniquement par « " + sig.typed + " » le " + day(sig.at) + " à " + hour(sig.at) + ", case « bon pour accord » cochée.", { size: 9.5 });
  doc.save("Devis-HydroProprete-" + meta.number + ".pdf");
}

/* ---- envoi de la signature à Thomas ---- */
async function sendSigned(q, meta, sig, source){
  const body = {
    access_key: WEB3FORMS_KEY,
    subject: "DEVIS SIGNÉ n° " + meta.number + " : " + q.client.name + " · " + eur(q.total),
    from_name: source || "Devis en ligne HydroPropreté",
    name: q.client.name, email: q.client.email, phone: q.client.phone,
    message: asText(q, meta, sig) + "\n\nNavigateur : " + navigator.userAgent
  };
  for (let attempt = 0; attempt < 2; attempt++){
    try {
      const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 10000);
      const r = await fetch("https://api.web3forms.com/submit", { method: "POST", headers: {"Content-Type": "application/json", Accept: "application/json"}, body: JSON.stringify(body), signal: ctrl.signal });
      clearTimeout(t);
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) return true;
    } catch(e){}
  }
  return false;
}

function mount(box, q, opts){
  opts = opts || {}; injectStyle();
  const now = new Date();
  const meta = { number: newNumber(now), date: now, validUntil: new Date(now.getTime() + VALID_DAYS*864e5) };
  box.textContent = "";
  render(box, q, meta);
  const doc = box.querySelector(".dv");

  const sign = el("div", "dv-sign");
  const lab = el("label"); const cb = document.createElement("input"); cb.type = "checkbox";
  lab.append(cb, el("span", null, "J'accepte ce devis (bon pour accord)"));
  const fl = el("label", "dv-fl"); fl.append(document.createTextNode("Votre prénom et nom, en guise de signature"));
  const name = document.createElement("input"); name.type = "text"; name.autocomplete = "name"; name.placeholder = "Prénom Nom"; fl.append(name);
  const err = el("p", "dv-err"); err.setAttribute("role", "alert");
  const btn = el("button", "dv-btn", "Signer mon devis"); btn.type = "button";
  sign.append(lab, fl, err, btn, el("p", "dv-hint", "Rien à payer maintenant. La signature vaut accord sur le devis ci-dessus ; vous en recevez une copie en PDF."));
  doc.append(sign);

  let busy = false;
  btn.addEventListener("click", async () => {
    if (busy) return;
    err.textContent = ""; name.removeAttribute("aria-invalid");
    if (!cb.checked){ err.textContent = "Cochez la case « J'accepte ce devis »."; return; }
    if (name.value.trim().length < 3){ err.textContent = "Tapez votre prénom et votre nom pour signer."; name.setAttribute("aria-invalid", "true"); name.focus(); return; }
    busy = true; btn.disabled = true;
    const sig = { typed: name.value.trim(), at: new Date() };
    const loader = signingLoader(meta.number, sig.typed);
    const [ok] = await Promise.all([sendSigned(q, meta, sig, opts.source), loader.done]);
    busy = false; loader.remove();
    if (!ok){ btn.disabled = false; err.textContent = "La signature n'a pas pu être transmise. Vérifiez votre connexion et réessayez."; return; }
    sign.textContent = "";
    sign.scrollIntoView({ block: "center" });
    sign.append(el("p", "dv-ok", "✓ Devis signé par " + sig.typed + " le " + day(sig.at) + " à " + hour(sig.at) + "."));
    const dl = el("button", "dv-btn2", "Télécharger mon devis signé (PDF)"); dl.type = "button";
    const dlErr = el("p", "dv-err");
    dl.addEventListener("click", () => { dlErr.textContent = ""; downloadPdf(q, meta, sig).catch(() => { dlErr.textContent = "Le PDF n'a pas pu être créé. Une copie de votre devis est jointe à votre confirmation de rendez-vous."; }); });
    sign.append(dl, dlErr);
    loadPdf().catch(() => {});
    const info = { number: meta.number, signedBy: sig.typed, at: sig.at, text: "Devis n° " + meta.number + " signé en ligne le " + day(sig.at) + " à " + hour(sig.at) };
    /* laisse le temps de voir "Devis signé" avant d'ouvrir l'agenda */
    if (opts.onSigned) setTimeout(() => opts.onSigned(info), 700);
  });
  return meta;
}

/* petite animation pendant l'envoi de la signature : la signature se dessine, la barre avance */
function signingLoader(number, typed){
  const box = el("div", "dv-load"); box.setAttribute("role", "status");
  box.innerHTML = '<svg class="dv-sig" viewBox="0 0 100 44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M4 34C12 12 22 6 19 28S30 44 38 22 50 6 54 26s10 16 18-4 14-10 16 6 6 10 10 2"/></svg>';
  const nm = el("span", "dv-signame", typed); const bar = el("div", "dv-bar"), fill = el("span"); bar.append(fill);
  const msg = el("p", "dv-msg", "Enregistrement de votre signature…");
  const logo = el("div", "dv-logo"); logo.setAttribute("aria-hidden", "true");
  logo.innerHTML = '<span><svg width="20" height="24" viewBox="0 0 22 26"><path d="M11 1.2C11 1.2 2.5 10.4 2.5 16.3a8.5 8.5 0 0 0 17 0C19.5 10.4 11 1.2 11 1.2z" fill="#fff"/></svg></span>' + PRO.brand;
  box.prepend(logo, el("h2", null, "Signature de votre devis"), el("p", "dv-num", "Devis n° " + number));
  box.append(nm, bar, msg); document.body.append(box);
  const root = document.documentElement, prevOverflow = root.style.overflow; root.style.overflow = "hidden";
  const steps = [[0, "Enregistrement de votre signature…"], [35, "Horodatage de votre devis…"], [65, "Envoi de votre copie à HydroPropreté…"], [90, "Ouverture de l'agenda…"]];
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const D = reduce ? 500 : 2200, t0 = performance.now();
  const done = new Promise(res => {
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / D), pct = Math.round(100 * (1 - Math.pow(1 - k, 1.6)));
      fill.style.width = pct + "%"; let m = steps[0][1]; steps.forEach(([at, txt]) => { if (pct >= at) m = txt; }); msg.textContent = m;
      if (k < 1) requestAnimationFrame(tick); else res();
    };
    requestAnimationFrame(tick);
  });
  return { done, remove: () => { box.remove(); root.style.overflow = prevOverflow; } };
}

window.HPDevis = { mount, eur };
})();
