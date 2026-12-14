/* ================== Devis instantané : logique du flux ================== */
const CONFIG = {
  calendlyUrl: "https://calendly.com/hydroproprete/reservation",
  color: "2B4D7F",
  phone: "06 02 16 92 36", email: "hydroproprete@gmail.com"
};
const SERVICES = [
  {id:"canape2", name:"Canapé 2 ou 3 places", price:100, kind:"count"},
  {id:"canape4", name:"Canapé 4-5 places ou d'angle", price:140, kind:"count"},
  {id:"fauteuil", name:"Fauteuil", price:50, kind:"count"},
  {id:"matelas1", name:"Matelas 1 place", price:60, kind:"count"},
  {id:"matelas2", name:"Matelas 2 places", price:90, kind:"count"},
  {id:"tapis", name:"Tapis", label:"50 à 120 € selon la taille", kind:"count"},
  {id:"vitres", name:"Vitres", label:"Dès 100 €, soit 50 € après crédit d'impôt", kind:"windows"},
  {id:"menage", name:"Ménage et entretien", label:"35 € de l'heure", kind:"toggle"},
  {id:"logement", name:"Départ locataire, remise en état", label:"Sur devis", kind:"toggle"},
  {id:"autre", name:"Autre demande", label:"Sur devis", kind:"toggle"},
  {id:"copro", name:"Entretien de copropriété", label:"Sur devis", kind:"toggle", group:"autres"},
  {id:"bureaux", name:"Nettoyage de bureaux", label:"Sur devis", kind:"toggle", group:"autres"},
  {id:"terrasse", name:"Nettoyage de terrasse", label:"Sur devis", kind:"toggle", group:"autres"},
  {id:"chantier", name:"Fin de chantier", label:"Sur devis", kind:"toggle", group:"autres"},
  {id:"remiseetat2", name:"Remise en état de logement", label:"Sur devis", kind:"toggle", group:"autres"},
  {id:"debarras", name:"Débarras", label:"Sur devis", kind:"toggle", group:"autres"},
  {id:"extreme", name:"Nettoyage extrême", label:"Sur devis", kind:"toggle", group:"autres"}
];
/* ============================================================ */

const $ = (id) => document.getElementById(id);
const qty = {};
let bubbleDismissed = false;
let signed = null;
/* prestations hors services à la personne : pas de crédit d'impôt ni d'avance immédiate */
const NO_SAP = new Set(["terrasse", "copro", "bureaux", "debarras"]);
/* éligibles seulement si c'est la résidence du client (pas un logement loué, vendu ou d'une succession) */
const MAYBE_SAP = new Set(["chantier", "remiseetat2", "logement", "extreme"]);
const sapChosen = () => chosen().some(s => !NO_SAP.has(s.id) && !MAYBE_SAP.has(s.id));
const maybeSapChosen = () => chosen().some(s => MAYBE_SAP.has(s.id));   // devis signé en ligne (n°, date), null tant que non signé
/* mêmes types et mêmes prix que la page /vitres : on compte des fenêtres, pas des pans.
   Minimum 100 € (50 € après crédit d'impôt). */
const WIN = [
  {id:"f2", icon:'<rect x="7" y="5" width="26" height="24" rx="1.5"/><line x1="20" y1="5" x2="20" y2="29"/><line x1="16" y1="16" x2="16" y2="19"/><line x1="24" y1="16" x2="24" y2="19"/><line x1="4" y1="34" x2="36" y2="34"/>', name:"Fenêtre 2 battants", sub:"Deux vantaux qui s'ouvrent vers l'intérieur", price:10, label:["fenêtre 2 battants","fenêtres 2 battants"]},
  {id:"f1", icon:'<rect x="11" y="5" width="18" height="24" rx="1.5"/><line x1="25" y1="16" x2="25" y2="19"/><line x1="4" y1="34" x2="36" y2="34"/>', name:"Fenêtre 1 battant", sub:"Un seul vantail", price:7, label:["fenêtre 1 battant","fenêtres 1 battant"]},
  {id:"coul", icon:'<rect x="5" y="7" width="30" height="22" rx="1.5"/><line x1="20" y1="7" x2="20" y2="29"/><path d="M15 18H9m0 0l3-3m-3 3l3 3"/><line x1="4" y1="34" x2="36" y2="34"/>', name:"Fenêtre coulissante", sub:"Les vitres glissent l'une derrière l'autre", price:10, label:["fenêtre coulissante","fenêtres coulissantes"]},
  {id:"pf", icon:'<rect x="10" y="3" width="20" height="31" rx="1.5"/><line x1="20" y1="3" x2="20" y2="34"/><line x1="17" y1="18" x2="17" y2="21"/><line x1="23" y1="18" x2="23" y2="21"/><line x1="4" y1="34" x2="36" y2="34"/>', name:"Porte-fenêtre", sub:"Descend jusqu'au sol, s'ouvre comme une porte", price:14, label:["porte-fenêtre","portes-fenêtres"]},
  {id:"baie", icon:'<rect x="3" y="5" width="34" height="29" rx="1.5"/><line x1="20" y1="5" x2="20" y2="34"/><path d="M25 19h6m0 0l-3-3m3 3l-3 3"/><line x1="1" y1="34" x2="39" y2="34"/>', name:"Baie vitrée", sub:"Grande vitre jusqu'au sol, souvent coulissante", price:16, label:["baie vitrée","baies vitrées"]},
  {id:"velux", icon:'<path d="M4 31L36 9"/><path d="M13 22.5l12-8.3 3.5 5-12 8.3z"/><line x1="4" y1="34" x2="36" y2="34"/>', name:"Fenêtre de toit", sub:"Accessible à l'escabeau", price:10, label:["fenêtre de toit","fenêtres de toit"]},
  {id:"petite", icon:'<rect x="12" y="6" width="16" height="22" rx="1.5"/><path d="M15 10l4-3"/><path d="M15 15l8-6"/><line x1="4" y1="34" x2="36" y2="34"/>', name:"Petite vitre", sub:"Imposte, porte vitrée, paroi de douche", price:5, label:["petite vitre","petites vitres"]}
];
const win = Object.fromEntries(WIN.map(w => [w.id, 0]));
const WIN_MIN = 100;
const winRaw = (o) => WIN.reduce((a,w) => a + w.price*o[w.id], 0);
const winPrice = (o) => { const t = winRaw(o); return t > 0 ? Math.max(WIN_MIN, t) : 0; };
const winTotal = () => winPrice(win);
const winText = () => WIN.filter(w => win[w.id]).map(w => win[w.id] + " " + w.label[win[w.id]>1?1:0]).join(", ");
const eur = (n) => (Math.round(n*100)/100).toLocaleString("fr-FR",{minimumFractionDigits:n%1?2:0,maximumFractionDigits:2}) + " €";
const chosen = () => SERVICES.filter(s => (qty[s.id]||0) > 0);

function track(name, params){ if (typeof trackEvent === 'function') trackEvent(name, params || {}); }

function estimate(){
  const units = [];
  chosen().forEach(x => { if (x.price) for (let i=0;i<qty[x.id];i++) units.push(x.price); });
  units.sort((a,b)=>b-a);
  const total = units.reduce((a,p)=>a+p,0), disc = units.length > 1 ? units[1]/2 : 0;
  const w = qty.vitres ? winTotal() : 0;
  return {total, disc, w, net: total-disc+w, quote: chosen().some(x => !x.price && x.id !== "vitres"), count: units.length + (w > 0 ? 1 : 0)};
}

function renderSvcs(){
  const box = $("svcs"); box.textContent = "";
  let dividerDone = false;
  SERVICES.forEach(s => {
    if (s.group === "autres" && !dividerDone){
      const div = document.createElement("div"); div.className = "qd-svc-divider"; div.textContent = "Autres prestations";
      box.append(div); dividerDone = true;
    }
    const q = qty[s.id]||0;
    const card = document.createElement("div"); card.className = "qd-svc" + (q ? " qd-on" : "");
    const t = document.createElement("div"); t.className = "qd-t";
    const n = document.createElement("div"); n.className = "qd-n"; n.textContent = s.name;
    const p = document.createElement("div"); p.className = "qd-p"; p.textContent = s.price ? eur(s.price) : s.label;
    t.append(n,p); card.append(t);
    if (s.kind === "windows"){
      if (q) p.textContent = winText() + " · " + eur(winTotal());
      const b = document.createElement("button"); b.type = "button"; b.className = "qd-tog";
      b.setAttribute("aria-label", (q ? "Modifier " : "Choisir ") + "les vitres"); b.textContent = q ? "Modifier" : "Choisir";
      b.onclick = openWin; card.append(b);
    } else if (s.kind === "toggle"){
      const b = document.createElement("button"); b.type = "button"; b.className = "qd-tog";
      b.setAttribute("aria-pressed", q ? "true" : "false"); b.textContent = q ? "Ajouté" : "Ajouter";
      b.setAttribute("aria-label", (q ? "Retirer " : "Ajouter ") + s.name);
      b.onclick = () => {
        const turningOn = !q;
        qty[s.id] = q ? 0 : 1;
        if (turningOn) track('quote_widget_select', { service_name: s.name, price: 0 });
        changed();
      };
      card.append(b);
    } else {
      const w = document.createElement("div"); w.className = "qd-qty";
      const mi = document.createElement("button"); mi.type = "button"; mi.textContent = "−"; mi.disabled = !q; mi.setAttribute("aria-label","Retirer un : "+s.name);
      const o = document.createElement("output"); o.textContent = q;
      const pl = document.createElement("button"); pl.type = "button"; pl.textContent = "+"; pl.disabled = q >= 9; pl.setAttribute("aria-label","Ajouter un : "+s.name);
      mi.onclick = () => { qty[s.id] = Math.max(0,q-1); changed(); };
      pl.onclick = () => {
        const wasZero = !q;
        qty[s.id] = Math.min(9,q+1);
        if (wasZero) track('quote_widget_select', { service_name: s.name, price: s.price || 0 });
        changed();
      };
      w.append(mi,o,pl); card.append(w);
    }
    box.append(card);
  });
}

function renderEstimate(){
  const e = estimate(), box = $("estimate"); box.textContent = "";
  if (!chosen().length){ box.hidden = true; return; }
  box.hidden = false;
  const add = (html) => { const d = document.createElement("div"); d.innerHTML = html; box.append(d); };
  if (e.count){
    if (e.disc) add("Remise de 50 % sur le 2e article : <b>− "+eur(e.disc)+"</b>");
    if (e.w) add("Vitres : <b>"+eur(e.w)+"</b> (intérieur et extérieur, déplacement inclus)");
    add("Estimation : <b>"+eur(e.net)+"</b>"+(e.quote ? " + prestations sur devis" : "")+" · déplacement inclus à Pau");
    add("Après crédit d'impôt de 50 % (domicile personnel) : <b>"+eur(e.net/2)+"</b>"+(e.quote ? " + prestations sur devis" : ""));
  } else {
    add("Les prestations choisies se chiffrent sur devis : je vous réponds avec un tarif précis après votre rendez-vous ou sur photos.");
  }
}

function summaryRows(){
  const rows = [];
  rows.push(["Prestations", chosen().map(s => s.id==="vitres" ? "Vitres (" + winText() + ")" : (s.kind==="count" ? qty[s.id]+" × " : "") + s.name).join(", ") || "Aucune pour l'instant"]);
  const e = estimate();
  if (chosen().length && e.count) rows.push(["Estimation", eur(e.net) + (e.quote ? " + devis" : "") + " (" + eur(e.net/2) + " après crédit d'impôt)"]);
  rows.push(["Avance immédiate", (sapChosen() || !chosen().length) ? "Incluse" : maybeSapChosen() ? "Selon votre logement, confirmée sur le devis" : "Non applicable à ces prestations"]);
  if (signed) rows.push(["Devis", signed.text]);
  return rows;
}
function fillDl(dl, rows){
  dl.textContent = "";
  rows.forEach(([k,v]) => { const a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = k; b.textContent = v; dl.append(a,b); });
}
function renderRecap(){
  fillDl($("recap"), summaryRows());
  /* étape 3 : "Signer mon devis" quand tout est chiffré, sinon réservation directe */
  const sign = signable();
  $("h-send").textContent = sign ? "Votre devis" : "Votre créneau";
  $("send-hint").textContent = sign
    ? "Un clic sur le bouton affiche votre devis : vous le signez en ligne, puis vous choisissez votre jour et votre heure dans mon agenda. Rien à payer maintenant."
    : "Un clic sur le bouton ouvre mon agenda : vous choisissez le jour et l'heure, et le rendez-vous est confirmé immédiatement, sans attendre ma réponse.";
  $("send").textContent = sign ? "Voir et signer mon devis" : "Choisir mon créneau";
  /* bloc "avance immédiate incluse" seulement si une prestation y donne droit */
  $("credit-info").hidden = chosen().length > 0 && !sapChosen();
}
function renderBubble(){
  const b = $("bubble"), info = $("bubble-info"), e = estimate(), show = chosen().length > 0 && !$("steps").hidden && !bubbleDismissed;
  b.hidden = !show; document.body.classList.toggle("has-bubble", show);
  if (!show) return;
  info.textContent = "";
  const col = (cls, label, value, sub) => {
    const d = document.createElement("div"); d.className = cls;
    const a = document.createElement("small"); a.textContent = label;
    const v = document.createElement("strong"); v.textContent = value;
    d.append(a, v);
    if (sub){ const c = document.createElement("small"); c.textContent = sub; d.append(c); }
    return d;
  };
  if (e.count){
    const plus = e.quote ? " + devis" : "";
    info.append(col("qd-l", "Total estimé", eur(e.net) + plus, e.disc ? "remise 2e article incluse" : "déplacement inclus à Pau"),
             col("qd-r", "Avec l'avance immédiate", eur(e.net/2) + plus, "vous payez la moitié"));
  } else {
    info.append(col("qd-l", "Total estimé", "Sur devis", "tarif précis après votre demande"),
             sapChosen() ? col("qd-r", "Avance immédiate", "50 %", "vous payez la moitié") : maybeSapChosen() ? col("qd-r", "Crédit d'impôt", "Selon le cas", "confirmé sur le devis") : col("qd-r", "Devis gratuit", "24 h", "réponse sous 24 h"));
  }
}
function changed(){ bubbleDismissed = false; renderSvcs(); renderEstimate(); renderRecap(); renderBubble(); $("e-svc").textContent = ""; }

function validate(){
  let ok = true, first = null;
  ["f-firstname","f-lastname","f-phone","f-email","f-addr"].forEach(i => $(i).removeAttribute("aria-invalid"));
  ["e-svc","e-firstname","e-lastname","e-phone","e-email","e-addr","e-send"].forEach(i => $(i).textContent = "");
  const bad = (err, msg, el) => { ok = false; $(err).textContent = msg; if (el) el.setAttribute("aria-invalid","true"); if (!first) first = el || $(err); };
  if (!chosen().length) bad("e-svc","Ajoutez au moins une prestation.");
  if ($("f-firstname").value.trim().length < 2) bad("e-firstname","Indiquez votre prénom.",$("f-firstname"));
  if ($("f-lastname").value.trim().length < 2) bad("e-lastname","Indiquez votre nom.",$("f-lastname"));
  if (($("f-phone").value.match(/\d/g)||[]).length < 9) bad("e-phone","Numéro de téléphone incomplet.",$("f-phone"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("f-email").value.trim())) bad("e-email","Adresse email invalide.",$("f-email"));
  if ($("f-addr").value.trim().length < 8) bad("e-addr","Indiquez l'adresse complète (rue, code postal, ville).",$("f-addr"));
  if (first && first.scrollIntoView) first.scrollIntoView({behavior:"smooth",block:"center"});
  return ok;
}

function fullName(){ return ($("f-firstname").value.trim() + " " + $("f-lastname").value.trim()).trim(); }
/* texte transmis à Calendly (question personnalisée n°5 : "Détail du devis") */
function recapText(){
  const L = [];
  summaryRows().forEach(([k,v]) => L.push(k + " : " + v));
  L.push("Téléphone : " + $("f-phone").value.trim(), "Adresse : " + $("f-addr").value.trim());
  const m = $("f-msg").value.trim(); if (m) L.push("Précisions : " + m);
  return L.join("\n");
}
/* Questions personnalisées Calendly (ordre réel du formulaire, vérifié en direct) :
   a1 = Votre Adresse, a2 = Numéro de téléphone, a3 = Quel est le problème rencontré, a4 = Détail du devis.
   (La question "Quel type de nettoyage" a été supprimée côté Calendly, ce qui a décalé les suivantes d'un cran.) */
function calendlyAnswers(){
  const answers = { a1: $("f-addr").value.trim(), a2: $("f-phone").value.trim(), a4: recapText() };
  const m = $("f-msg").value.trim(); if (m) answers.a3 = m;
  return answers;
}
function calendlyLink(){
  const u = new URL(CONFIG.calendlyUrl);
  u.searchParams.set("name", fullName());
  u.searchParams.set("email", $("f-email").value.trim());
  Object.entries(calendlyAnswers()).forEach(([k,v]) => u.searchParams.set(k, v));
  u.searchParams.set("hide_gdpr_banner","1"); u.searchParams.set("primary_color", CONFIG.color);
  return u.toString();
}

function loadCalendly(cb){
  if (window.Calendly) return cb(true);
  const s = document.createElement("script"); s.src = "https://assets.calendly.com/assets/external/widget.js"; s.async = true;
  s.onload = () => cb(!!window.Calendly); s.onerror = () => cb(false); document.head.append(s);
}
function showFallback(){
  const el = $("cal"); el.textContent = ""; el.style.minHeight = "0";
  const fb = $("cal-fallback"); fb.hidden = false; fb.textContent = "";
  const p = document.createElement("span"); p.textContent = "Le calendrier ne s'affiche pas ici. ";
  const a = document.createElement("a"); a.className = "qd-btn2"; a.href = calendlyLink(); a.target = "_blank"; a.rel = "noopener"; a.textContent = "Ouvrir mon agenda pour réserver";
  fb.append(p,document.createElement("br"),a);
  const num = document.createElement("p"); num.className = "qd-hint"; num.textContent = "Besoin d'aide ? " + CONFIG.phone + " · " + CONFIG.email;
  fb.append(num);
}
/* devis signé en ligne quand tout est chiffré (pas de prestation "sur devis") ; sinon réservation directe */
const signable = () => { const e = estimate(); return e.count > 0 && !e.quote && !!window.HPDevis; };
const contactRows = () => [["Nom",fullName()],["Téléphone",$("f-phone").value.trim()],["Email",$("f-email").value.trim()],["Adresse",$("f-addr").value.trim()]];
function quoteData(){
  const e = estimate(), lines = [];
  chosen().forEach(s => {
    if (s.id === "vitres") lines.push({ label: "Nettoyage de vitres, intérieur et extérieur (prix forfaitaire)", detail: winText(), amount: winTotal() });
    else if (s.price) lines.push({ label: s.name, detail: qty[s.id] > 1 ? qty[s.id] + " × " + eur(s.price) : null, amount: s.price*qty[s.id] });
  });
  if (e.disc) lines.push({ label: "Remise de 50 % sur le 2e article", amount: -e.disc });
  lines.push({ label: "Déplacement à Pau et alentours", amount: null });
  return {
    lines, total: e.net,
    client: { name: fullName(), address: $("f-addr").value.trim(), email: $("f-email").value.trim(), phone: $("f-phone").value.trim() },
    notes: ["Prix établi d'après les éléments que vous avez déclarés. S'ils diffèrent sur place, un nouveau prix vous est proposé avant de commencer, et vous restez libre de le refuser."]
  };
}
function openCalendar(){
  $("steps").hidden = true; $("calstep").hidden = false; $("booked").hidden = true; $("credit-note").hidden = !sapChosen(); renderBubble();
  fillDl($("recap2"), summaryRows().concat(contactRows()));
  const toSign = signable() && !signed;
  $("devis-wrap").hidden = !toSign; $("h-cal").textContent = toSign ? "Signez votre devis, puis choisissez votre créneau" : "Choisissez votre jour et votre heure";
  if (toSign){
    $("cal").textContent = ""; $("cal").hidden = true; $("cal-fallback").hidden = true;
    window.HPDevis.mount($("devis"), quoteData(), { source: "Devis instantané HydroPropreté", onSigned: (info) => {
      signed = info; track('quote_signed', { value: estimate().net });
      fillDl($("recap2"), summaryRows().concat(contactRows()));
      $("h-cal").textContent = "Choisissez votre jour et votre heure"; loadCal();
    }});
    $("calstep").scrollIntoView({behavior:"smooth",block:"start"});
    return;
  }
  loadCal();
  $("calstep").scrollIntoView({behavior:"smooth",block:"start"});
}
function loadCal(){
  const el = $("cal"); el.hidden = false; el.textContent = ""; el.style.height = "720px"; el.style.minHeight = "0"; $("cal-fallback").hidden = true;
  const timer = setTimeout(() => { if (!el.querySelector("iframe")) showFallback(); }, 8000);
  loadCalendly(ok => {
    if (!ok){ clearTimeout(timer); showFallback(); return; }
    try {
      window.Calendly.initInlineWidget({
        url: CONFIG.calendlyUrl + (CONFIG.calendlyUrl.includes("?") ? "&" : "?") + "hide_gdpr_banner=1&hide_event_type_details=1&primary_color=" + CONFIG.color,
        parentElement: el,
        prefill: {
          name: fullName(), firstName: $("f-firstname").value.trim(), lastName: $("f-lastname").value.trim(),
          email: $("f-email").value.trim(), customAnswers: calendlyAnswers()
        }
      });
    } catch(e){ showFallback(); }
  });
  if (signed) el.scrollIntoView({behavior:"smooth",block:"start"});
}

let tmp = null;
const dlg = $("win-dlg");
function renderWin(){
  const box = $("win-rows"); box.textContent = "";
  WIN.forEach(w => {
    const q = tmp[w.id], row = document.createElement("div"); row.className = "qd-wrow" + (q ? " qd-on" : "");
    /* mini dessin du type de fenêtre (mêmes dessins que la page /vitres) */
    const ico = document.createElement("span"); ico.className = "qd-wico";
    ico.innerHTML = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + w.icon + "</svg>";
    const t = document.createElement("div"); t.className = "qd-wtxt"; const n = document.createElement("div"); n.style.fontWeight = "700"; n.textContent = w.name;
    const sub = document.createElement("div"); sub.className = "qd-wsub"; sub.textContent = w.sub; t.append(n,sub);
    const wq = document.createElement("div"); wq.className = "qd-qty";
    const mi = document.createElement("button"); mi.type = "button"; mi.textContent = "−"; mi.disabled = !q; mi.setAttribute("aria-label","Retirer : "+w.name);
    const o = document.createElement("output"); o.textContent = q;
    const pl = document.createElement("button"); pl.type = "button"; pl.textContent = "+"; pl.disabled = q >= 40; pl.setAttribute("aria-label","Ajouter : "+w.name);
    mi.onclick = () => { tmp[w.id] = Math.max(0,q-1); renderWin(); };
    pl.onclick = () => { tmp[w.id] = Math.min(40,q+1); renderWin(); };
    wq.append(mi,o,pl); row.append(ico,t,wq); box.append(row);
  });
  /* pas de prix dans la fenêtre de choix : le prix apparaît après "Valider" */
  const nb = WIN.reduce((a,w) => a + tmp[w.id], 0);
  $("win-total").textContent = nb ? nb + (nb > 1 ? " vitres" : " vitre") : "Aucune";
  $("win-note").textContent = "Intérieur et extérieur, déplacement inclus à Pau. Votre prix s'affiche dès que vous validez.";
  $("win-ok").disabled = !WIN.some(w => tmp[w.id] > 0);
}
function openWin(){
  tmp = Object.assign({}, win); renderWin();
  $("win-remove").hidden = !qty.vitres;
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open","");
}
function closeWin(){ if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); }
/* écran "Calcul de votre prix…" en plein écran après "Valider" (comme sur la page /vitres) */
function calcScreen(n){
  if (!document.getElementById("qd-calc-style")){
    const st = document.createElement("style"); st.id = "qd-calc-style";
    st.textContent = ".qd-calc{position:fixed;inset:0;z-index:100000;background:#F5F7FA;color:#0F172A;overflow:hidden;padding:max(24px,env(safe-area-inset-top,0px)) 24px max(24px,env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;font-family:inherit}"
      + ".qd-calc .qc-logo{display:flex;align-items:center;gap:10px;font-weight:700;font-size:1.1rem;margin-bottom:8px}.qd-calc .qc-logo span{width:38px;height:38px;border-radius:10px;background:#2B4D7F;display:grid;place-items:center}.qd-calc .qc-logo svg{width:20px;height:24px;display:block}"
      + ".qd-calc h2{margin:0;font-size:clamp(1.6rem,7vw,2.1rem);font-weight:700;letter-spacing:-.02em;color:#0F172A}"
      + ".qd-calc .qc-pct{margin:0;font-size:clamp(3rem,15vw,4rem);font-weight:700;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums}"
      + ".qd-calc .qc-bar{width:100%;max-width:380px;height:14px;border-radius:999px;background:#DFE5EE;overflow:hidden}"
      + ".qd-calc .qc-bar span{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,#3D6194 0%,#6E9BDB 50%,#3D6194 100%);background-size:200% 100%;animation:qcshine 1.4s linear infinite}"
      + "@keyframes qcshine{from{background-position:200% 0}to{background-position:0 0}}"
      + ".qd-calc .qc-msg{margin:0;color:#5B6B83;font-size:.95rem;min-height:1.5em}"
      + ".qd-calc ul{list-style:none;margin:10px 0 0;padding:0;display:flex;flex-direction:column;gap:10px;text-align:left;width:100%;max-width:380px}"
      + ".qd-calc li{display:flex;align-items:center;gap:12px;font-weight:600;font-size:1rem;color:#5B6B83;opacity:.45;transition:opacity .3s,color .3s}"
      + ".qd-calc li i{flex:none;width:24px;height:24px;border-radius:50%;border:2px solid #DFE5EE;display:grid;place-items:center;font-style:normal;font-size:.8rem;color:transparent;transition:background .3s,border-color .3s,color .3s}"
      + ".qd-calc li.on{opacity:1;color:#0F172A}.qd-calc li.on i{background:#15803D;border-color:#15803D;color:#fff}"
      + "@media (prefers-reduced-motion:reduce){.qd-calc .qc-bar span{animation:none}}";
    document.head.append(st);
  }
  const steps = [
    [0,  "Analyse de vos vitres…",            n + (n > 1 ? " vitres prises en compte" : " vitre prise en compte")],
    [30, "Intérieur et extérieur…",            "Intérieur et extérieur inclus"],
    [58, "Application du crédit d'impôt…",     "Crédit d'impôt de 50 % appliqué"],
    [82, "Préparation de votre prix…",         "Votre prix est prêt"]
  ];
  const box = document.createElement("div"); box.className = "qd-calc"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite");
  box.innerHTML = '<div class="qc-logo" aria-hidden="true"><span><svg viewBox="0 0 22 26"><path d="M11 1.2C11 1.2 2.5 10.4 2.5 16.3a8.5 8.5 0 0 0 17 0C19.5 10.4 11 1.2 11 1.2z" fill="#fff"/></svg></span>HydroPropreté</div>'
    + '<h2>Calcul de votre prix…</h2><p class="qc-pct">0 %</p><div class="qc-bar"><span></span></div><p class="qc-msg"></p><ul></ul>';
  const fill = box.querySelector(".qc-bar span"), pct = box.querySelector(".qc-pct"), msg = box.querySelector(".qc-msg"), ul = box.querySelector("ul");
  const items = steps.map(([, , done]) => { const li = document.createElement("li"), i = document.createElement("i"); i.textContent = "✓"; li.append(i, document.createTextNode(done)); ul.append(li); return li; });
  document.body.append(box);
  const root = document.documentElement, prev = root.style.overflow; root.style.overflow = "hidden";
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const D = reduce ? 700 : 2300, t0 = performance.now();
  return new Promise(done => {
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / D), p = Math.round(100 * (1 - Math.pow(1 - k, 1.6)));
      fill.style.width = p + "%"; pct.textContent = p + " %";
      let cur = 0; steps.forEach(([at], i) => { if (p >= at) cur = i; items[i].classList.toggle("on", p >= (steps[i+1] ? steps[i+1][0] : 99)); });
      msg.textContent = p >= 100 ? "C'est prêt !" : steps[cur][1];
      if (k < 1) requestAnimationFrame(tick);
      else setTimeout(() => { box.remove(); root.style.overflow = prev; done(); }, reduce ? 100 : 350);
    };
    requestAnimationFrame(tick);
  });
}
let calcBusy = false;
$("win-ok").onclick = async () => {
  if (calcBusy) return; calcBusy = true;
  const n = WIN.reduce((a,w) => a + tmp[w.id], 0);
  Object.assign(win, tmp); qty.vitres = 1; closeWin();
  track('quote_widget_select', { service_name: "Nettoyage de vitres", price: winTotal() });
  await calcScreen(n);
  calcBusy = false;
  changed();
  const card = [...document.querySelectorAll(".qd-svc")].find(c => /Vitres/.test(c.textContent));
  if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
};
$("win-cancel").onclick = closeWin;
$("win-remove").onclick = () => { WIN.forEach(w => win[w.id] = 0); qty.vitres = 0; closeWin(); changed(); };
dlg.addEventListener("click", (ev) => { if (ev.target === dlg) closeWin(); });

window.addEventListener("message", (ev) => {
  if (ev.origin !== "https://calendly.com" || !ev.data || !ev.data.event) return;
  if (ev.data.event === "calendly.page_height") {
    /* Calendly envoie la hauteur avec l'unité ("898px") */
    const h = parseInt(ev.data.payload && ev.data.payload.height, 10);
    if (h > 300){ $("cal").style.minHeight = "0"; $("cal").style.height = (h + 4) + "px"; }
    return;
  }
  if (ev.data.event !== "calendly.event_scheduled") return;
  track('generate_lead', { method: 'calendly' });
  const b = $("booked"); b.hidden = false;
  b.textContent = "Rendez-vous confirmé ! Vous recevez un email de confirmation." + (signed ? " Votre devis signé est bien enregistré." : "") + (sapChosen() ? " Vous allez aussi recevoir un email d'Abby pour votre avance immédiate : pensez à vérifier vos spams." : "");
  b.scrollIntoView({behavior:"smooth",block:"center"});
});

$("bubble-cta").onclick = () => { bubbleDismissed = true; renderBubble(); $("h-info").scrollIntoView({behavior:"smooth",block:"start"}); $("f-firstname").focus({preventScroll:true}); };
$("ph-hint").textContent = CONFIG.phone;
$("edit").onclick = () => { signed = null; $("devis").textContent = ""; $("calstep").hidden = true; $("steps").hidden = false; bubbleDismissed = false; renderBubble(); $("steps").scrollIntoView({behavior:"smooth",block:"start"}); };
$("form").addEventListener("submit", (ev) => { ev.preventDefault(); if (validate()) openCalendar(); });
changed();
