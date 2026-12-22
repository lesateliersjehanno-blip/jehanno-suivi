/* ═══════════════════════════════════════════════════════════════════════
   fiche-saisie.js — chargé par notif.js dans toutes les fiches compagnons
   1. Bleu marine d'origine ; panneau « Modifier » de Mon mois en beige
   2. Matin / après-midi coupés en 2 (cases Journée / Matinée / Après-midi entière)
      → enregistré dans le même champ : « GIBOIRE / ZORNIC » (moitié des heures chacun)
   3. Mon mois : le panneau « Modifier » reste visible à l'écran
   Les fiches n'ont pas besoin d'être modifiées : tout passe par ce fichier.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__ojFicheSaisie) return;
  window.__ojFicheSaisie = true;

  var SEP = ' / ';

  // ── 1. Couleurs : gris foncé + police blanche, panneau « Modifier » en beige ──
  var css = document.createElement('style');
  css.textContent =
    // fond gris foncé (choix 26), police blanche ; chantiers : matin jaune pâle, après-midi terracotta (gras)
    ':root{--bg:#41464d;--surf:#50555b;--surf2:#5e6268;--surf3:#6b6f74;--text:#ffffff;--muted:#d0d1d2;--muted2:#e6e7e8;' +
    '--border:rgba(255,255,255,0.14);--border2:rgba(255,255,255,0.26);--matin:#fff1a8;--apm:#f0956f}' +
    'nav h1,.date-num,.tab.active,.info-title,.sem-day-lbl,.month-lbl,.hi-date,.login-logo,.today-badge,' +
    '[style*="color:var(--accent)"]:not(.oj-feuille *):not(.oj-info *){color:#ffffff!important}' +
    '.tab.active{border-bottom-color:#ffffff}' +
    '.tm,.ta{font-weight:700}' +
    '.row-we td,.row-ferie td{background:#33373c;color:#aaacaf}' +
    '.row-we .badge-wk,.row-ferie .badge-wk{background:#5e6268;color:#aaacaf}' +
    '.sem-sel option,.sel option,.sel-inline option{background:#41464d}' +
    // le panneau beige a ses propres couleurs (texte foncé)
    '.oj-feuille{--surf:#fbf6ea;--surf2:#efe4cc;--surf3:#e6d7b8;--text:#2b2a26;--muted:#7a6f5e;--muted2:#5f5646;' +
    '--border:rgba(0,0,0,0.10);--border2:rgba(0,0,0,0.20);--matin:#2d6cdf;--apm:#c0531f;--panier:#1e9e63;color:#2b2a26}' +
    '.oj-feuille .sel option,.oj-feuille .sel-inline option{background:#fbf6ea;color:#2b2a26}' +
    // cases à cocher
    '.qcase{display:inline-flex;align-items:center;gap:8px;background:var(--surf2);border:1.5px solid var(--border2);' +
    'border-radius:20px;padding:5px 12px 5px 8px;font-size:11px;color:var(--text);margin-bottom:8px;cursor:pointer;user-select:none;' +
    'align-self:flex-start;width:auto}' +
    '.qcase .box{flex-shrink:0;width:16px;height:16px;border-radius:4px;border:2px solid var(--muted2);display:flex;' +
    'align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#000}' +
    '.qcase[aria-checked="true"]{border-color:var(--accent)}' +
    '.qcase[aria-checked="true"] .box{background:var(--accent);border-color:var(--accent)}' +
    '.qcase[aria-checked="true"] .box::after{content:"✓"}' +
    '.qcase.petit{padding:4px 10px 4px 7px;font-size:10.5px;margin:2px 0 6px}' +
    '.quart{font-size:11px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:var(--matin);margin:0 0 6px}' +
    '.oj-partie.a .quart{color:var(--apm)}' +
    '.oj-partie.actif{border:2px solid var(--matin);border-radius:10px;padding:8px 10px;margin:6px 0 8px;background:rgba(45,108,223,.07)}' +
    '.oj-partie.a.actif{border-color:var(--apm);background:rgba(208,96,44,.07)}' +
    // Mon mois : panneau « Modifier » fixe à l'écran
    '.oj-fond{position:fixed;inset:0;background:rgba(10,12,20,.6);z-index:2990}' +
    '.oj-feuille{position:fixed;left:50%;transform:translateX(-50%);width:min(540px,calc(100vw - 16px));top:8px;max-height:calc(100vh - 16px);overflow:auto;z-index:3000;' +
    'background:#f3e9d2;border:3px solid #c98400;border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.5);padding:14px 14px 12px}' +
    '.oj-feuille .edit-inline{background:transparent!important;border:none!important;padding:0!important}' +
    '.oj-feuille .edit-inline > div:first-child{font-size:22px!important;font-weight:800!important;line-height:1.2;' +
    'padding-right:44px;margin-bottom:6px!important;color:#b06f00!important}' +
    '.oj-ferme{position:absolute;top:8px;right:10px;width:32px;height:32px;border-radius:50%;border:none;background:#4a3426;' +
    'color:#fff;font-size:16px;cursor:pointer}.oj-ferme{background:#1c2033!important}' +
    '.toast{z-index:5000!important}' +
    // fenêtre « nouvelle information »
    '.oj-info{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100vw - 28px));max-height:82vh;overflow:auto;z-index:3100;' +
    'background:#fbf5e8;color:#2b2a26;border:3px solid #f0a500;border-radius:18px;box-shadow:0 14px 50px rgba(0,0,0,.55);padding:18px 18px 16px}' +
    '.oj-info .tete{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#b06f00;font-weight:800}' +
    '.oj-info .tete .pt{width:10px;height:10px;border-radius:50%;background:#e04b4b;box-shadow:0 0 0 4px rgba(224,75,75,.2)}' +
    '.oj-info h3{font-size:20px;margin:10px 0 2px;color:#2b2a26;line-height:1.25}' +
    '.oj-info .dt{font-size:11px;color:#7a6f5e;margin-bottom:12px}' +
    '.oj-info .msg{font-size:14px;line-height:1.55;background:#fff;border:1px solid #eadfc8;border-radius:12px;padding:12px 14px;white-space:normal}' +
    '.oj-info .pdf{display:inline-block;margin-top:10px;background:#efe4cc;border:1px solid #d8c8a8;border-radius:10px;padding:8px 12px;color:#2b2a26;font-size:12px;text-decoration:none;cursor:pointer}' +
    '.oj-info .plus{font-size:11px;color:#7a6f5e;margin-top:10px}' +
    '.oj-info .bts{display:flex;gap:8px;margin-top:16px}' +
    '.oj-info .bts button{flex:1;border-radius:12px;padding:12px;font-size:14px;font-weight:800;cursor:pointer;border:none}' +
    '.oj-info .ok{background:#f0a500;color:#000}.oj-info .tout{background:#efe4cc!important;color:#5f5646;border:1px solid #d8c8a8!important;font-weight:600!important}' +
    '.oj-feuille .oj-periode{font-size:19px!important;font-weight:800!important;letter-spacing:1px;margin:12px 0 6px!important;' +
    'color:var(--matin)!important}.oj-feuille .oj-periode.a{color:var(--apm)!important}' +
    // boutons Enregistrer / Annuler en haut du panneau, toujours visibles
    '.oj-boutons{position:sticky;top:-14px;z-index:5;background:#f3e9d2;margin:-4px -14px 10px;padding:10px 14px;' +
    'border-bottom:1.5px solid rgba(0,0,0,.12)}' +
    '.period-card.journee{background:rgba(240,165,0,0.07);border:1px solid rgba(240,165,0,.25);' +
    'border-left:4px solid var(--accent);padding:10px 14px}' +
    '.period-card.journee .qcase{margin-bottom:0}' +
    '.oj-cache{display:none!important}' +
    // bouton Valider en haut, observations repliables
    '#submitBtn.oj-haut{margin:0 0 12px}' +
    '.oj-obs{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--surf);' +
    'border:1px solid var(--border2);border-radius:var(--rs,8px);padding:8px 12px;margin:10px 0 6px}' +
    '.oj-obs span.t{font-size:12px;color:var(--muted2)}.oj-obs .qcase{margin:0;padding:6px 10px}';
  document.head.appendChild(css);

  // ── Outils ────────────────────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function parties(v) { return String(v || '').split('/').map(function (x) { return x.trim(); }).filter(Boolean); }
  function chantiers() { try { return (typeof CHANTIERS !== 'undefined' && CHANTIERS) ? CHANTIERS : []; } catch (e) { return []; } }
  function message(t) { try { toast(t, 'err'); } catch (e) { alert(t); } }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

  // Case à cocher
  function caseACocher(texte, coche, auChangement, petit) {
    var c = document.createElement('div');
    c.className = 'qcase' + (petit ? ' petit' : '');
    c.setAttribute('role', 'checkbox');
    c.setAttribute('tabindex', '0');
    c.setAttribute('aria-checked', coche ? 'true' : 'false');
    c.innerHTML = '<span class="box" aria-hidden="true"></span><span>' + esc(texte) + '</span>';
    function basculer() {
      var v = c.getAttribute('aria-checked') !== 'true';
      c.setAttribute('aria-checked', v ? 'true' : 'false');
      auChangement(v);
    }
    c.addEventListener('click', basculer);
    c.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); basculer(); } });
    c.coche = function () { return c.getAttribute('aria-checked') === 'true'; };
    c.regler = function (v) { c.setAttribute('aria-checked', v ? 'true' : 'false'); auChangement(v); };
    return c;
  }

  // Sélecteur de chantier (2e partie) : recherche + liste + créer + puce
  function selecteur(idRecherche, petit) {
    var w = document.createElement('div');
    var pad = petit ? 'font-size:11px;padding:7px 10px' : '';
    w.innerHTML =
      '<input class="search-box" id="' + idRecherche + '" placeholder="Rechercher ou taper un chantier..." style="' + pad + '">' +
      '<div class="sel-wrap"><select class="sel" style="' + pad + '"></select></div>' +
      '<button type="button" class="use-btn" style="display:none"></button>' +
      '<div class="chip" style="display:none"><span></span><span class="clr">✕</span></div>';
    var rech = w.querySelector('input'), sel = w.querySelector('select'), cree = w.querySelector('.use-btn'),
      puce = w.querySelector('.chip'), txt = puce.querySelector('span'), valeur = '';
    function remplir(q) {
      sel.innerHTML = '<option value="">— Sélectionner —</option>';
      chantiers().filter(function (c) { return !q || c.toLowerCase().indexOf(q.toLowerCase()) >= 0; })
        .forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; sel.appendChild(o); });
    }
    function regler(v) {
      valeur = v || '';
      if (valeur) {
        txt.textContent = valeur + (chantiers().indexOf(valeur) >= 0 ? '' : ' ✎');
        puce.style.display = 'flex'; sel.parentElement.style.display = 'none'; cree.style.display = 'none'; rech.value = '';
      } else {
        puce.style.display = 'none'; sel.parentElement.style.display = ''; rech.value = ''; cree.style.display = 'none'; remplir('');
      }
    }
    rech.addEventListener('input', function () {
      var q = rech.value.trim();
      remplir(q);
      if (q && !chantiers().some(function (c) { return c.toLowerCase() === q.toLowerCase(); })) {
        cree.textContent = '+ Créer chantier : "' + q + '"'; cree.style.display = 'block';
      } else cree.style.display = 'none';
    });
    sel.addEventListener('change', function () { if (sel.value) regler(sel.value); });
    sel.addEventListener('focus', function () { if (!sel.value) remplir(rech.value.trim()); });
    puce.addEventListener('click', function () { regler(''); });
    cree.addEventListener('click', function () {
      var v = rech.value.trim(); if (!v) return;
      var fin = function (choix) {
        regler(choix);
        if (chantiers().indexOf(choix) < 0 && typeof addChantierFirebase === 'function') addChantierFirebase(choix);
      };
      if (window.OJ_confirmerChantier) window.OJ_confirmerChantier(v, fin); else fin(v.toUpperCase());
    });
    remplir('');
    return { el: w, get: function () { return valeur; }, set: regler };
  }

  // Ajoute à une période (matin ou après-midi) : case « … entière » + 2e partie
  // elements : les nœuds existants de la période (recherche, liste, bouton, puce)
  function decouper(conteneur, avant, elements, nomPeriode, idRecherche2, petit) {
    var lbl1 = document.createElement('div'); lbl1.className = 'quart oj-cache';
    lbl1.textContent = '1ʳᵉ partie ' + nomPeriode;
    var lbl2 = document.createElement('div'); lbl2.className = 'quart';
    lbl2.textContent = '2ᵉ partie ' + nomPeriode;
    var sel2 = selecteur(idRecherche2, petit);
    var code = nomPeriode === 'du matin' ? 'm' : 'a';
    // chaque partie dans son cadre (visible seulement quand la période est coupée)
    var cadre1 = document.createElement('div'); cadre1.className = 'oj-partie ' + code;
    var cadre2 = document.createElement('div'); cadre2.className = 'oj-partie actif oj-cache ' + code;
    elements[0].parentNode.insertBefore(cadre1, elements[0]);
    cadre1.appendChild(lbl1);
    elements.forEach(function (n) { cadre1.appendChild(n); });
    cadre1.parentNode.insertBefore(cadre2, cadre1.nextSibling);
    cadre2.appendChild(lbl2); cadre2.appendChild(sel2.el);
    var cas = caseACocher((nomPeriode === 'du matin' ? 'Matinée' : 'Après-midi') + ' entière', true, function (entiere) {
      lbl1.classList.toggle('oj-cache', entiere);
      cadre1.classList.toggle('actif', !entiere);
      cadre2.classList.toggle('oj-cache', entiere);
      sel2.set('');                                   // liste à jour des chantiers
    }, petit);
    conteneur.insertBefore(cas, avant === elements[0] ? cadre1 : avant);
    return { cas: cas, sel2: sel2, cadre1: cadre1 };
  }

  // Assemble la valeur d'une période ; null = erreur déjà signalée
  function assembler(p1, periode, nomLong) {
    if (periode.cas.coche()) return p1;
    var p2 = periode.sel2.get();
    if (!p1 && !p2) return '';
    if (!p1 || !p2) { message('Choisis les 2 parties ' + nomLong); return null; }
    return p1 === p2 ? p1 : p1 + SEP + p2;
  }

  // ── 2a. Onglet SAISIE ─────────────────────────────────────────────────
  var S = null;
  function preparerSaisie() {
    var page = $('page-saisie'), cm = page && page.querySelector('.period-card.matin'),
      ca = page && page.querySelector('.period-card.apm');
    if (!cm || !ca || !$('smatin') || S) return;
    S = {};
    var lblM = cm.querySelector('.period-lbl'), txtM = lblM.textContent;
    S.matin = decouper(cm, lblM.nextSibling, [$('smatin'), $('selMatin').parentElement, $('useMatin'), $('chipMatin')], 'du matin', 'smatin2');
    S.apm = decouper(ca, ca.querySelector('.period-lbl').nextSibling, [$('sapm'), $('selApm').parentElement, $('useApm'), $('chipApm')], "de l'après-midi", 'sapm2');
    var carte = document.createElement('div'); carte.className = 'period-card journee';
    S.journee = caseACocher('Journée entière', false, function (v) {
      ca.classList.toggle('oj-cache', v);
      S.matin.cas.classList.toggle('oj-cache', v);
      if (v) S.matin.cas.regler(true);
      lblM.textContent = v ? '☀️ Journée' : txtM;
    });
    carte.appendChild(S.journee);
    cm.parentNode.insertBefore(carte, cm);

    // Bouton « Valider la saisie » en haut de la page
    var btn = $('submitBtn');
    if (btn) { btn.classList.add('oj-haut'); carte.parentNode.insertBefore(btn, carte); }

    // Observations : une case à droite, la zone de texte apparaît en dessous
    var obs = $('obs'), titre = obs && obs.previousElementSibling;
    if (obs) {
      if (titre && titre.classList.contains('slabel')) titre.classList.add('oj-cache');
      obs.classList.add('oj-cache');
      var ligne = document.createElement('div'); ligne.className = 'oj-obs';
      ligne.innerHTML = '<span class="t">📝 Observations</span>';
      S.obs = caseACocher('Ajouter', false, function (v) {
        obs.classList.toggle('oj-cache', !v);
        if (v) setTimeout(function () { obs.focus(); }, 50);
      }, true);
      ligne.appendChild(S.obs);
      obs.parentNode.insertBefore(ligne, obs);
    }
  }
  function remettreSaisie() {
    if (!S) return;
    S.journee.regler(false); S.matin.cas.regler(true); S.apm.cas.regler(true);
    if (S.obs) S.obs.regler(false);
  }

  var origSubmit = window.doSubmit;
  if (typeof origSubmit === 'function') {
    window.doSubmit = async function () {
      if (!S) return origSubmit.apply(this, arguments);
      var m = assembler(selMatin, S.matin, 'du matin'); if (m === null) return;
      var a = S.journee.coche() ? m : assembler(selApm, S.apm, "de l'après-midi"); if (a === null) return;
      if (!m && !a) { message('Choisis au moins un chantier'); return; }
      selMatin = m; selApm = a;
      var r = await origSubmit.apply(this, arguments);
      remettreSaisie();
      return r;
    };
  }

  // ── 2b. MON MOIS : ligne de modification ──────────────────────────────
  var E = null;
  function valeurEdit(p) {
    var puce = $('em_chip_' + p), sel = $('em_' + p);
    if (puce && puce.style.display !== 'none') return $('em_chip_' + p + '_txt').textContent.replace(' ✎', '').trim();
    return sel ? sel.value : '';
  }
  function reglerEdit(p, v) {                           // remplit la 1re partie (puce)
    var puce = $('em_chip_' + p), sel = $('em_' + p);
    if (!puce || !sel) return;
    if (v) {
      var dans = chantiers().indexOf(v) >= 0;
      sel.value = dans ? v : '';
      $('em_chip_' + p + '_txt').textContent = v + (dans ? '' : ' ✎');
      puce.style.display = 'flex'; sel.parentElement.style.display = 'none';
    } else if (typeof clearEditSel === 'function') clearEditSel(p);
  }
  function remplirEdit(m, a) {                         // affiche une saisie existante (coupée ou non)
    if (!E) return;
    var pm = parties(m), pa = parties(a);
    E.journee.regler(false);
    [['matin', pm, E.matin], ['apm', pa, E.apm]].forEach(function (x) {
      if (x[1].length >= 2) { x[2].cas.regler(false); reglerEdit(x[0], x[1][0]); x[2].sel2.set(x[1][1]); }
      else { x[2].cas.regler(true); }
    });
    // « Journée entière » reste décochée par défaut (le compagnon la coche s'il le veut)
  }
  function preparerEdit() {
    E = null;
    var ligne = document.querySelector('.edit-row'), sM = $('em_s_matin'), sA = $('em_s_apm');
    if (!ligne || !sM || !sA) return null;
    var lblM = sM.previousElementSibling, lblA = sA.previousElementSibling, boite = sM.parentNode;
    var blocA = [lblA, sA, $('em_apm').parentElement, $('em_use_apm'), $('em_chip_apm')];
    lblM.classList.add('oj-periode', 'm'); lblA.classList.add('oj-periode', 'a');
    E = {};
    E.matin = decouper(boite, sM, [sM, $('em_matin').parentElement, $('em_use_matin'), $('em_chip_matin')], 'du matin', 'em_s_matin2', true);
    E.apm = decouper(boite, sA, [sA, $('em_apm').parentElement, $('em_use_apm'), $('em_chip_apm')], "de l'après-midi", 'em_s_apm2', true);
    var txtM = lblM.textContent;
    E.journee = caseACocher('Journée entière', false, function (v) {
      blocA.concat([E.apm.cas]).forEach(function (n) { if (n) n.classList.toggle('oj-cache', v); });
      if (v) { E.apm.cas.regler(true); E.apm.cas.classList.add('oj-cache'); }
      E.matin.cas.classList.toggle('oj-cache', v);
      if (v) E.matin.cas.regler(true);
      lblM.textContent = v ? '☀️ Journée' : txtM;
    }, true);
    boite.insertBefore(E.journee, lblM);
    return ligne;
  }

  var origOpen = window.openEditRow;
  if (typeof origOpen === 'function') {
    window.openEditRow = function (iso, d, tr) {
      var r = origOpen.apply(this, arguments);
      var ligne = preparerEdit();
      if (ligne) {
        var s = (typeof userSaisies !== 'undefined' && userSaisies[iso]) || {};
        remplirEdit(s.matin || '', s.apm || '');
        if (parties(s.matin).length >= 2) reglerEdit('matin', parties(s.matin)[0]);
        if (parties(s.apm).length >= 2) reglerEdit('apm', parties(s.apm)[0]);
        ouvrirFeuille(ligne);                           // panneau fixe à l'écran
      }
      return r;
    };
  }

  // Le panneau « Modifier » sort du tableau et s'affiche fixe, par-dessus l'écran
  function fermerFeuille() {
    var f = document.querySelector('.oj-feuille'), b = document.querySelector('.oj-fond');
    if (f) f.remove(); if (b) b.remove();
    document.body.style.overflow = '';
  }
  function ouvrirFeuille(ligne) {
    fermerFeuille();
    var contenu = ligne.querySelector('.edit-inline'); if (!contenu) return;
    var fond = document.createElement('div'); fond.className = 'oj-fond';
    var f = document.createElement('div'); f.className = 'oj-feuille';
    f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true');
    var x = document.createElement('button'); x.type = 'button'; x.className = 'oj-ferme'; x.textContent = '✕';
    x.setAttribute('aria-label', 'Fermer');
    f.appendChild(x); f.appendChild(contenu);
    // boutons Enregistrer / Annuler : remontés juste sous le titre
    var enr = contenu.querySelector('.save-inline'), rang = enr && enr.parentElement;
    if (rang && rang !== contenu) {
      rang.classList.add('oj-boutons');
      contenu.insertBefore(rang, contenu.children[1] || null);
    }
    ligne.style.display = 'none';
    document.body.appendChild(fond); document.body.appendChild(f);
    document.body.style.overflow = 'hidden';
    var annuler = function () { if (typeof cancelEdit === 'function') cancelEdit(); else fermerFeuille(); };
    x.onclick = annuler; fond.onclick = annuler;
  }
  var origCancel = window.cancelEdit;
  if (typeof origCancel === 'function') {
    window.cancelEdit = function () { fermerFeuille(); return origCancel.apply(this, arguments); };
  }

  var origRepeat = window.repeatPrevious;
  if (typeof origRepeat === 'function') {
    window.repeatPrevious = function (iso) {
      var r = origRepeat.apply(this, arguments);
      if (E) {
        var m = valeurEdit('matin'), a = valeurEdit('apm');
        remplirEdit(m, a);
        if (parties(m).length >= 2) reglerEdit('matin', parties(m)[0]);
        if (parties(a).length >= 2) reglerEdit('apm', parties(a)[0]);
      }
      return r;
    };
  }

  var origSave = window.saveEditRow;
  if (typeof origSave === 'function') {
    window.saveEditRow = async function (iso) {
      if (E) {
        var m = assembler(valeurEdit('matin'), E.matin, 'du matin'); if (m === null) return;
        var a = E.journee.coche() ? m : assembler(valeurEdit('apm'), E.apm, "de l'après-midi"); if (a === null) return;
        // la fonction d'origine lit les puces : on y met le résultat assemblé
        [['matin', m], ['apm', a]].forEach(function (x) {
          var puce = $('em_chip_' + x[0]), sel = $('em_' + x[0]);
          if (x[1]) { $('em_chip_' + x[0] + '_txt').textContent = x[1]; puce.style.display = 'flex'; }
          else { puce.style.display = 'none'; sel.value = ''; }
        });
      }
      var r = await origSave.apply(this, arguments);
      fermerFeuille();
      return r;
    };
  }

  // ── 4. Nouvelle information : fenêtre beige clair à l'ouverture ───────
  var infoDecidee = false;
  function fenetreInfo(liste, dejaVu) {
    var nouv = liste.filter(function (i) { return (i.ts || 0) > dejaVu; });
    if (!nouv.length) return;
    var info = nouv[0];                               // la plus récente
    var fond = document.createElement('div'); fond.className = 'oj-fond';
    var f = document.createElement('div'); f.className = 'oj-info';
    f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true');
    var idx = sortedInfos.indexOf(info);
    f.innerHTML =
      '<div class="tete"><span class="pt"></span>Nouvelle information</div>' +
      '<h3>' + esc(info.titre || 'Information') + '</h3>' +
      '<div class="dt">' + esc(info.date || '') + '</div>' +
      '<div class="msg">' + esc(info.message || '').replace(/\n/g, '<br>') + '</div>' +
      (info.pdfData ? '<button type="button" class="pdf">📄 ' + esc(info.pdfName || 'Document PDF') + '</button>'
        : info.pdfUrl ? '<a class="pdf" target="_blank" rel="noopener" href="' + esc(info.pdfUrl) + '">📄 ' + esc(info.pdfName || 'Document PDF') + '</a>' : '') +
      (nouv.length > 1 ? '<div class="plus">+ ' + (nouv.length - 1) + ' autre(s) nouvelle(s) information(s)</div>' : '') +
      '<div class="bts"><button type="button" class="ok">✓ J\'ai lu</button>' +
      '<button type="button" class="tout">Voir les infos</button></div>';
    document.body.appendChild(fond); document.body.appendChild(f);
    function fermer(voir) {
      f.remove(); fond.remove();
      var maxTs = Math.max.apply(null, liste.map(function (i) { return i.ts || 0; }));
      if (typeof setLastInfoSeen === 'function') setLastInfoSeen(maxTs);
      if (typeof updateInfoBadge === 'function') updateInfoBadge();
      if (voir && typeof showTab === 'function' && $('infoTabBtn')) showTab('info', $('infoTabBtn'));
    }
    f.querySelector('.ok').onclick = function () { fermer(false); };
    f.querySelector('.tout').onclick = function () { fermer(true); };
    var pdf = f.querySelector('button.pdf');
    if (pdf && typeof openPdfFromBase64 === 'function') pdf.onclick = function () { openPdfFromBase64(idx); };
    setTimeout(function () { f.querySelector('.ok').focus(); }, 50);
  }
  var origInfos = window.renderInformations;
  if (typeof origInfos === 'function') {
    window.renderInformations = function () {
      var r = origInfos.apply(this, arguments);
      try {
        if (!infoDecidee && typeof sortedInfos !== 'undefined' && typeof INFOS !== 'undefined' && INFOS.length) {
          infoDecidee = true;                         // une seule fois par ouverture
          var dejaVu = typeof getLastInfoSeen === 'function' ? getLastInfoSeen() : 0;
          var infoOuvert = !$('page-info') || !$('page-info').classList.contains('hidden');
          if (!infoOuvert) fenetreInfo(sortedInfos, dejaVu);
        }
      } catch (e) { /* jamais bloquant */ }
      return r;
    };
  }

  // ── Démarrage ─────────────────────────────────────────────────────────
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', preparerSaisie);
  else preparerSaisie();
})();
