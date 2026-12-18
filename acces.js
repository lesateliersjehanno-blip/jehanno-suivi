/* acces.js — Appareils autorisés (Suivi Temps JEHANNO)
 *
 * Même principe que le planning des RDV : chaque appareil (navigateur) reçoit une
 * identité anonyme Firebase ; l'administrateur l'autorise une fois.
 *
 *   suivi_demandes/<uid> : demande en attente  { nom, dev, at, bureau?, cles? }
 *   suivi_acces/<uid>    : appareil autorisé   { nom, dev, at, admin?, bureau?, cles? }
 *     admin  : voit tout et valide les autres
 *     bureau : voit Suivi Temps, absences et bilan
 *     cles   : fiches accessibles ({ NOM_PRENOM: true })
 *
 * Utilisé par index.html, absences.html, bilan.html (ACCES.bureau)
 * et par les fiches compagnons, via notif.js (ACCES.fiche).
 * Les règles Firebase se préparent / s'activent depuis le lanceur (« Accès appareils »).
 */
(function () {
  'use strict';

  var AUTH_JS = 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js';
  var DEM = 'suivi_demandes', ACC = 'suivi_acces', CLE_NOM = 'oj_acces_nom';
  var uid = null, moi = null, erreurAuth = '';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function cle(nom) { return String(nom).replace(/[^a-zA-Z0-9]/g, '_'); }
  function lireLocal(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function ecrireLocal(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function base() { return firebase.database(); }

  function appareil() {
    var u = navigator.userAgent;
    var os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iPad'
      : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'PC Windows' : /Mac/.test(u) ? 'Mac' : 'Appareil';
    var nav = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox|FxiOS/.test(u) ? 'Firefox'
      : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : '';
    var app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    return os + (nav ? ' · ' + nav : '') + (app ? ' · icône' : '');
  }

  function delai(p, ms) {
    return Promise.race([p, new Promise(function (_, non) {
      setTimeout(function () { non(new Error('delai')); }, ms);
    })]);
  }
  function chargerScript(src) {
    return new Promise(function (ok, non) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = function () { non(new Error('script')); };
      document.head.appendChild(s);
    });
  }

  // Identité de l'appareil. Ne rejette jamais : uid reste null si ce n'est pas possible.
  var promesse = null;
  function identifier() {
    if (promesse) return promesse;
    promesse = delai((async function () {
      if (!firebase.auth) await chargerScript(AUTH_JS);
      var auth = firebase.auth();
      var u = await new Promise(function (ok) {
        var fin = auth.onAuthStateChanged(function (x) { fin(); ok(x); });
      });
      if (!u) u = (await auth.signInAnonymously()).user;
      uid = u.uid;
      await u.getIdToken();
    })(), 8000).catch(function (e) { erreurAuth = (e && (e.code || e.message)) || 'erreur'; });
    return promesse;
  }

  async function lireMoi() {
    if (!uid) return null;
    try { moi = (await delai(base().ref(ACC + '/' + uid).once('value'), 6000)).val(); }
    catch (e) { moi = null; }
    return moi;
  }
  // true = base fermée pour cet appareil
  async function refuse(chemin) {
    try { await delai(base().ref(chemin).limitToFirst(1).once('value'), 6000); return false; }
    catch (e) { return /permission/i.test((e && (e.code || e.message)) || ''); }
  }
  function estAutorise(clef) {
    return !!(moi && (moi.admin || moi.bureau || (clef && moi.cles && moi.cles[clef])));
  }

  // ── Écran de demande ───────────────────────────────────────
  var CSS = '#accVoile{position:fixed;inset:0;z-index:5000;background:rgba(43,42,38,.55);display:flex;align-items:center;justify-content:center;padding:18px;font-family:"DM Mono",monospace}' +
    '#accVoile.dur{background:#f2e9d8}' +
    '#accVoile .b,#accPan .b{background:#fffdf8;color:#2b2a26;border:1.5px solid rgba(0,0,0,.12);border-top:4px solid #b5790a;border-radius:14px;padding:20px;width:100%;max-width:400px;font-size:13px;line-height:1.5;color-scheme:light}' +
    '#accVoile h2,#accPan h2{font-family:Syne,sans-serif;font-size:18px;margin:0 0 8px;color:#b5790a}' +
    '#accVoile input{width:100%;box-sizing:border-box;background:#f2e9d8;border:1.5px solid rgba(0,0,0,.16);border-radius:8px;padding:11px;font:16px "DM Mono",monospace;color:#2b2a26;margin:12px 0 0}' +
    '#accVoile button,#accPan button{font-family:inherit;font-size:12px;border-radius:8px;padding:9px 12px;border:none;cursor:pointer;background:#b5790a;color:#fff}' +
    '#accVoile .bt{display:flex;gap:8px;margin-top:14px}#accVoile .bt .go{flex:1}' +
    '#accVoile button.sec,#accPan button.sec{background:transparent;color:#6f6654;border:1.5px solid rgba(0,0,0,.18)}' +
    '#accVoile .pe{font-size:11px;color:#6f6654;margin-top:10px}' +
    '#accPan{position:fixed;inset:0;z-index:4000;background:rgba(43,42,38,.55);overflow:auto;padding:18px 12px;font-family:"DM Mono",monospace}' +
    '#accPan .b{max-width:560px;margin:0 auto}' +
    '#accPan .tete{display:flex;justify-content:space-between;align-items:center;gap:8px}' +
    '#accPan h3{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6f6654;margin:20px 0 8px}' +
    '#accPan .l{border:1.5px solid rgba(0,0,0,.1);border-left:4px solid #1e8e5a;border-radius:10px;padding:10px 12px;margin-bottom:8px}' +
    '#accPan .l.bur{border-left-color:#7b4fc9}#accPan .l.adm{border-left-color:#b5790a}' +
    '#accPan .l small{display:block;color:#6f6654;font-size:11px}#accPan .l .al{color:#c0392b}' +
    '#accPan .l .bt{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}' +
    '#accPan button.ok{background:#1e8e5a}#accPan button.vio{background:#7b4fc9}#accPan button.non{background:transparent;color:#c0392b;border:1.5px solid #c0392b}' +
    '#accPan .vide{color:#6f6654;font-size:12px}' +
    '.acc-pt{display:inline-block;min-width:18px;border-radius:9px;background:#c0392b;color:#fff;font-size:10px;line-height:18px;text-align:center;padding:0 4px}';
  function style() {
    if ($('accCss')) return;
    var s = document.createElement('style'); s.id = 'accCss'; s.textContent = CSS; document.head.appendChild(s);
  }
  function fermerVoile() { var v = $('accVoile'); if (v) v.remove(); }

  /* o : { dur, envoye, demanderNom, envoyer(nom) } */
  function voile(o) {
    style(); fermerVoile();
    var v = document.createElement('div');
    v.id = 'accVoile'; if (o.dur) v.className = 'dur';
    var titre = !uid ? 'Connexion impossible' : o.envoye ? 'Demande envoyée' : o.dur ? 'Accès protégé' : 'Autoriser cet appareil';
    var texte = !uid ? 'Cet appareil n\'a pas pu s\'identifier. Vérifie ta connexion internet puis recharge la page.'
      : o.envoye ? 'Olivier doit autoriser cet appareil. La page s\'ouvrira toute seule dès que ce sera fait.'
      : o.dur ? 'Indique ton nom et demande l\'accès : Olivier le validera.'
      : 'Bientôt, seuls les appareils autorisés pourront ouvrir cette page. Indique ton nom pour qu\'Olivier autorise cet appareil.';
    v.innerHTML = '<div class="b" role="dialog" aria-modal="true" aria-labelledby="accT"><h2 id="accT">🔐 ' + titre + '</h2><div>' + texte + '</div>' +
      (uid && o.demanderNom && !o.envoye ? '<input id="accNom" aria-label="Ton nom" placeholder="Ton prénom et ton nom" maxlength="60">' : '') +
      '<div class="bt">' + (!uid ? '<button type="button" class="go" id="accRe">Recharger</button>'
        : !o.envoye ? '<button type="button" class="go" id="accGo">Demander l\'accès</button>' : '') +
      (o.dur ? '' : '<button type="button" class="sec" id="accPlus">Plus tard</button>') + '</div>' +
      '<div class="pe" id="accErr">' + esc(appareil()) + (!uid && erreurAuth ? ' · ' + esc(erreurAuth) : '') + '</div></div>';
    document.body.appendChild(v);
    if ($('accRe')) $('accRe').onclick = function () { location.reload(); };
    if ($('accPlus')) $('accPlus').onclick = function () {
      try { sessionStorage.setItem('oj_acces_plus_tard', '1'); } catch (e) {} fermerVoile();
    };
    if ($('accNom')) { $('accNom').value = lireLocal(CLE_NOM); $('accNom').onkeydown = function (e) { if (e.key === 'Enter') $('accGo').click(); }; }
    if ($('accGo')) $('accGo').onclick = async function () {
      var n = $('accNom') ? $('accNom').value.trim() : '';
      if ($('accNom') && n.length < 2) { $('accErr').textContent = 'Indique ton nom.'; $('accNom').focus(); return; }
      this.disabled = true;
      try { await o.envoyer(n); if (o.dur) voile(Object.assign({}, o, { envoye: true })); else fermerVoile(); }
      catch (e) { this.disabled = false; $('accErr').textContent = 'Envoi impossible : ' + (e.code || e.message); }
    };
  }

  // Attend l'autorisation, puis recharge la page
  function attendreAutorisation(clef) {
    if (!uid) return;
    base().ref(ACC + '/' + uid).on('value', function (s) {
      moi = s.val();
      if (estAutorise(clef)) location.reload();
    }, function () {});
  }

  // ── Pages du bureau : index, absences, bilan ───────────────
  /* Renvoie true si la page peut se charger, false si l'appareil est bloqué. */
  async function bureau() {
    await identifier();
    await lireMoi();
    if (moi && (moi.admin || moi.bureau)) { ecrireLocal('oj_admin', '1'); return true; }
    var ferme = await refuse('compagnons');
    var dem = null;
    if (uid) { try { dem = (await delai(base().ref(DEM + '/' + uid).once('value'), 6000)).val(); } catch (e) {} }
    var envoyer = async function (nom) {
      ecrireLocal(CLE_NOM, nom);
      await delai(base().ref(DEM + '/' + uid).update({ nom: nom, dev: appareil(), at: Date.now(), bureau: true }), 8000);
    };
    var deja = !!(dem && dem.bureau);
    if (ferme) {
      voile({ dur: true, envoye: deja, demanderNom: true, envoyer: envoyer });
      attendreAutorisation('');
      return false;
    }
    var plusTard = false;
    try { plusTard = !!sessionStorage.getItem('oj_acces_plus_tard'); } catch (e) {}
    if (uid && !deja && !plusTard) voile({ demanderNom: true, envoyer: envoyer });
    return true;
  }

  // ── Fiche d'un compagnon ───────────────────────────────────
  async function fiche(nom) {
    var k = cle(nom);
    await identifier();
    await lireMoi();
    if (estAutorise(k)) return true;
    var envoyer = async function () {
      var d = { nom: nom, dev: appareil(), at: Date.now() };
      d['cles/' + k] = true;
      await delai(base().ref(DEM + '/' + uid).update(d), 8000);
    };
    var envoye = false;
    // Demande envoyée toute seule (pas depuis les appareils du bureau, qui regardent toutes les fiches)
    if (uid && lireLocal('oj_admin') !== '1') { try { await envoyer(); envoye = true; } catch (e) {} }
    if (!(await refuse('saisies/' + k))) return true;
    voile({ dur: true, envoye: envoye, envoyer: envoyer });
    attendreAutorisation(k);
    return false;
  }

  // ── Panneau administrateur (index.html) ────────────────────
  var A = {}, D = {}, boutonAdmin = null;
  function quand(t) {
    if (!t) return '';
    var d = new Date(t);
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2);
  }
  function attente() {
    return Object.keys(D).filter(function (u) {
      var d = D[u] || {}, a = A[u];
      if (!a) return true;
      if (a.admin || a.bureau) return false;
      return !!d.bureau || Object.keys(d.cles || {}).some(function (k) { return !(a.cles || {})[k]; });
    }).sort(function (x, y) { return (D[y].at || 0) - (D[x].at || 0); });
  }
  function nomsFiches(cles) {
    return Object.keys(cles || {}).map(function (k) { return k.replace(/_/g, ' '); }).join(', ');
  }
  function dejaAutorise(k, sauf) {
    return Object.keys(A).filter(function (u) { return u !== sauf && A[u] && A[u].cles && A[u].cles[k]; }).length;
  }
  // Demandes sans ambiguïté (un seul appareil par compagnon) : validables d'un coup
  function simples() {
    var att = attente().filter(function (u) { return !D[u].bureau; }), nb = {};
    att.forEach(function (u) { Object.keys(D[u].cles || {}).forEach(function (k) { nb[k] = (nb[k] || 0) + 1; }); });
    return att.filter(function (u) {
      var ks = Object.keys(D[u].cles || {});
      return ks.length === 1 && nb[ks[0]] === 1 && !dejaAutorise(ks[0], u);
    });
  }
  async function autoriser(u, role) {
    var d = D[u] || {}, a = A[u] || {};
    var n = { nom: a.nom || d.nom || '?', dev: d.dev || a.dev || '', at: Date.now() };
    var cles = Object.assign({}, a.cles || {}, d.cles || {});
    if (Object.keys(cles).length) n.cles = cles;
    if (role === 'admin' || a.admin) n.admin = true;
    if (role === 'admin' || role === 'bureau' || a.bureau) n.bureau = true;
    var m = {}; m[ACC + '/' + u] = n; m[DEM + '/' + u] = null;
    await base().ref().update(m);
  }
  function dessiner() {
    var att = attente();
    if (boutonAdmin) boutonAdmin.innerHTML = '🔐 Accès' + (att.length ? ' <span class="acc-pt">' + att.length + '</span>' : '');
    var c = $('accCorps'); if (!c) return;
    var fiches = simples();
    var h = '<h3>Demandes en attente : ' + att.length + '</h3>';
    if (!att.length) h += '<div class="vide">Aucune demande.</div>';
    if (fiches.length > 1) h += '<button type="button" class="ok" data-tous="1" style="margin-bottom:10px">Autoriser les ' + fiches.length + ' compagnons</button>';
    h += att.map(function (u) {
      var d = D[u], ks = Object.keys(d.cles || {});
      var double = ks.filter(function (k) { return dejaAutorise(k, u); }).length;
      return '<div class="l ' + (d.bureau ? 'bur' : '') + '"><b>' + esc(d.nom || '?') + '</b><small>' + esc(d.dev) + ' · ' + quand(d.at) + '</small>' +
        (d.bureau ? '<small class="al">Demande à voir TOUT le Suivi Temps</small>' : '<small>Fiche : ' + esc(nomsFiches(d.cles)) + '</small>') +
        (A[u] ? '<small class="al">⚠ Cet appareil est déjà celui de ' + esc(A[u].nom) + '</small>' : '') +
        (double ? '<small class="al">⚠ A déjà un appareil autorisé : vérifie que c\'est bien lui</small>' : '') +
        '<div class="bt">' + (d.bureau
          ? '<button type="button" class="vio" data-u="' + esc(u) + '" data-r="bureau">Autoriser (voit tout)</button><button type="button" data-u="' + esc(u) + '" data-r="admin">⭐ Administrateur</button>' +
            (ks.length ? '<button type="button" class="ok" data-u="' + esc(u) + '" data-r="fiche">Seulement sa fiche</button>' : '')
          : '<button type="button" class="ok" data-u="' + esc(u) + '" data-r="fiche">Autoriser sa fiche</button>') +
        '<button type="button" class="non" data-refus="' + esc(u) + '">Refuser</button></div></div>';
    }).join('');
    var ids = Object.keys(A).sort(function (x, y) {
      var r = function (a) { return a.admin ? 0 : a.bureau ? 1 : 2; };
      return r(A[x]) - r(A[y]) || String(A[x].nom).localeCompare(String(A[y].nom), 'fr');
    });
    h += '<h3>Appareils autorisés : ' + ids.length + '</h3>' + ids.map(function (u) {
      var a = A[u];
      return '<div class="l ' + (a.admin ? 'adm' : a.bureau ? 'bur' : '') + '"><b>' + (a.admin ? '⭐ ' : '') + esc(a.nom || '?') + (u === uid ? ' (cet appareil)' : '') + '</b><small>' +
        esc(a.dev) + ' · ' + quand(a.at) + ' · ' + (a.admin ? 'administrateur' : a.bureau ? 'voit tout' : 'sa fiche : ' + esc(nomsFiches(a.cles))) + '</small>' +
        (u === uid ? '' : '<div class="bt"><button type="button" class="non" data-retirer="' + esc(u) + '">Retirer</button></div>') + '</div>';
    }).join('');
    if (typeof COMPAGNONS !== 'undefined') {
      var manque = COMPAGNONS.filter(function (x) { return !dejaAutorise(cle(x.name)); }).map(function (x) { return x.name; }).sort();
      h += '<h3>Compagnons sans appareil autorisé : ' + manque.length + '</h3><div class="vide">' +
        (manque.length ? esc(manque.join(' · ')) : '✓ Tous les compagnons ont un appareil autorisé.') + '</div>';
    }
    c.innerHTML = h;
  }
  async function clicPanneau(e) {
    var b = e.target.closest('button'); if (!b) return;
    var d = b.dataset;
    if (d.fermer) { $('accPan').remove(); return; }
    if ((d.retirer || d.refus || d.r === 'admin' || d.tous) && !d.sur) {
      d.sur = '1'; b.dataset.txt = b.textContent; b.textContent = 'Confirmer ?';
      setTimeout(function () { if (b.isConnected) { delete b.dataset.sur; b.textContent = b.dataset.txt; } }, 4000);
      return;
    }
    b.disabled = true;
    try {
      if (d.u) await autoriser(d.u, d.r);
      else if (d.tous) { var l = simples(); for (var i = 0; i < l.length; i++) await autoriser(l[i], 'fiche'); }
      else if (d.refus) await base().ref(DEM + '/' + d.refus).remove();
      else if (d.retirer) await base().ref(ACC + '/' + d.retirer).remove();
    } catch (err) { b.disabled = false; alert('Impossible : ' + (err.code || err.message)); }
  }
  function ouvrirPanneau() {
    style();
    if ($('accPan')) $('accPan').remove();
    var p = document.createElement('div'); p.id = 'accPan';
    p.innerHTML = '<div class="b" role="dialog" aria-modal="true" aria-label="Appareils autorisés"><div class="tete"><h2>🔐 Appareils autorisés</h2><button type="button" class="sec" data-fermer="1">Fermer</button></div><div id="accCorps"></div></div>';
    p.addEventListener('click', function (e) { if (e.target === p) p.remove(); else clicPanneau(e); });
    document.body.appendChild(p);
    dessiner();
  }
  function panneauAdmin(zone) {
    if (!moi || !moi.admin || !zone) return;
    style();
    boutonAdmin = document.createElement('button');
    boutonAdmin.type = 'button'; boutonAdmin.className = 'abs-btn acc-btn';
    boutonAdmin.onclick = ouvrirPanneau;
    zone.appendChild(boutonAdmin);
    base().ref(ACC).on('value', function (s) { A = s.val() || {}; dessiner(); }, function () {});
    base().ref(DEM).on('value', function (s) { D = s.val() || {}; dessiner(); }, function () {});
    dessiner();
  }

  window.ACCES = { bureau: bureau, fiche: fiche, panneauAdmin: panneauAdmin };
})();
