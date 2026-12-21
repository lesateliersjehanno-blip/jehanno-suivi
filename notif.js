/* notif.js — Rappels « fiche de temps » par notification (Suivi Temps JEHANNO)
 *
 * Chargé par chaque fiche compagnon, juste avant </body> :
 *   <script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js"></script>
 *   <script src="notif.js"></script>
 *
 * - Ajoute une cloche dans la barre du haut (point rouge = rappels pas activés).
 *   Pas de bandeau : certains Android ne peuvent pas activer les notifications.
 * - Quand le compagnon accepte, l'adresse de son téléphone (jeton FCM) est rangée
 *   dans Firebase : notifTokens/<NOM_PRENOM>/<id>.
 * - Les envois sont faits depuis le PC d'Olivier (oj-site\rappels_notifications.py).
 * - La clé Web Push (VAPID) est lue dans Firebase : config/vapidKey
 *   (saisie une seule fois depuis le lanceur, tuile « Rappels notifications »).
 */
(function () {
  'use strict';

  var SW_FICHIER = 'firebase-messaging-sw.js';
  var CLE_NOM = 'oj_notif_nom';   // compagnon à qui appartient cet appareil (un seul par appareil)
  var CLE_ADMIN = 'oj_admin';     // '1' = appareil d'Olivier (posé par index.html) : jamais d'inscription

  var estIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
               (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var estAppli = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
                 navigator.standalone === true;
  var compatible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  var messaging = null, enregistrement = null;

  // Configuration du projet Firebase pour les notifications.
  // Identifiant exact du projet : oj-chantier-7ed1d (le nom affiché est « oj-chantier »).
  var CONFIG_PUSH = {
    apiKey: "AIzaSyASl9qnu-poSZqp_9eUoDK0YbbjVYAnnz0",
    authDomain: "oj-chantier-7ed1d.firebaseapp.com",
    projectId: "oj-chantier-7ed1d",
    messagingSenderId: "212267939056",
    appId: "1:212267939056:web:bf470ad83a6185671bfe35"
  };
  function appPush() {
    try { return firebase.app('push'); }
    catch (e) { return firebase.initializeApp(CONFIG_PUSH, 'push'); }
  }

  // ── Utilitaires ────────────────────────────────────────────
  function cle(nom) { return String(nom).replace(/[^a-zA-Z0-9]/g, '_'); }
  function hacher(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 't' + (h >>> 0).toString(36) + s.length.toString(36);
  }
  function utilisateur() {
    try { return (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; }
    catch (e) { return null; }
  }
  function base() {
    try { return (typeof db !== 'undefined' && db) ? db : null; } catch (e) { return null; }
  }
  function attendrePret(delaiMax) {
    return new Promise(function (ok) {
      var debut = Date.now();
      (function test() {
        if (window.firebase && firebase.apps && firebase.apps.length && base() && utilisateur()) return ok(true);
        if (Date.now() - debut > delaiMax) return ok(false);
        setTimeout(test, 300);
      })();
    });
  }
  function proprietaire() {
    try { return localStorage.getItem(CLE_NOM); } catch (e) { return null; }
  }
  function estAdmin() {
    try { return localStorage.getItem(CLE_ADMIN) === '1'; } catch (e) { return false; }
  }
  function actif() {
    var nom = utilisateur();
    return compatible && Notification.permission === 'granted' && !!nom && proprietaire() === nom;
  }

  // ── Interface ──────────────────────────────────────────────
  var css = document.createElement('style');
  css.textContent =
    '.oj-cloche{position:relative;background:var(--surf2,#2e3450);border:1px solid var(--border2,rgba(255,255,255,.14));' +
    'color:var(--text,#eef0f8);border-radius:50%;width:32px;height:32px;font-size:15px;line-height:30px;text-align:center;' +
    'cursor:pointer;padding:0;flex-shrink:0}' +
    '.oj-cloche .pt{position:absolute;top:-2px;right:-2px;width:10px;height:10px;border-radius:50%;' +
    'background:var(--danger,#e05c5c);border:2px solid var(--surf,#252a3d)}' +
    '.oj-cloche.on .pt{background:var(--success,#2dce89)}' +
    '.oj-msg{position:fixed;left:12px;right:12px;bottom:24px;max-width:476px;margin:0 auto;background:var(--surf3,#343b5a);' +
    'color:var(--text,#eef0f8);border-radius:12px;padding:14px 16px;font-size:12px;line-height:1.55;z-index:1000;' +
    'box-shadow:0 8px 30px rgba(0,0,0,.45)}' +
    '.oj-msg button{margin-top:10px;background:var(--accent,#f0a500);color:#000;border:none;border-radius:20px;' +
    'padding:7px 16px;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer}';
  document.head.appendChild(css);

  var cloche = null;

  function message(html) {
    var ancien = document.querySelector('.oj-msg');
    if (ancien) ancien.remove();
    var m = document.createElement('div');
    m.className = 'oj-msg';
    m.innerHTML = html + '<br><button type="button">OK</button>';
    m.querySelector('button').onclick = function () { m.remove(); };
    document.body.appendChild(m);
  }

  function majInterface() {
    var on = actif();
    if (cloche) {
      cloche.classList.toggle('on', on);
      cloche.textContent = on ? '🔔' : '🔕';
      var pt = document.createElement('span'); pt.className = 'pt'; cloche.appendChild(pt);
      cloche.title = on ? 'Rappels activés' : 'Activer les rappels';
    }
  }

  function construireInterface() {
    var nav = document.querySelector('#appScreen nav');
    if (nav && !document.querySelector('.oj-cloche')) {
      var zone = nav.lastElementChild;
      cloche = document.createElement('button');
      cloche.type = 'button';
      cloche.className = 'oj-cloche';
      cloche.onclick = function () {
        if (actif()) {
          message('🔔 <b>Rappels activés</b> sur ce téléphone.<br>Tu recevras une notification quand il te manque des jours à remplir.');
        } else {
          activer();
        }
      };
      if (zone) zone.insertBefore(cloche, zone.firstChild); else nav.appendChild(cloche);
    }
    majInterface();
  }

  // ── Abonnement ─────────────────────────────────────────────
  function lireCleVapid() {
    return base().ref('config/vapidKey').once('value').then(function (s) { return s.val(); });
  }

  function preparerMessaging() {
    if (messaging) return Promise.resolve();
    return navigator.serviceWorker.register(SW_FICHIER).then(function (reg) {
      enregistrement = reg;
      return navigator.serviceWorker.ready;
    }).then(function () {
      messaging = firebase.messaging(appPush());
      // Notification reçue pendant que la fiche est ouverte : on l'affiche quand même
      messaging.onMessage(function (p) {
        var n = (p && p.notification) || {};
        enregistrement.showNotification(n.title || 'Suivi Temps JEHANNO', {
          body: n.body || '', icon: n.icon || 'icone-notif.png', badge: 'badge-notif.png', tag: 'oj-rappel', renotify: true
        });
      });
    });
  }

  function enregistrerJeton(demander) {
    var nom = utilisateur();
    var vapid;
    return lireCleVapid().then(function (v) {
      vapid = v;
      if (!vapid) throw new Error('PAS_DE_CLE');
      return demander ? Notification.requestPermission() : Notification.permission;
    }).then(function (perm) {
      if (perm !== 'granted') throw new Error('REFUS');
      return preparerMessaging();
    }).then(function () {
      return messaging.getToken({ vapidKey: vapid, serviceWorkerRegistration: enregistrement });
    }).then(function (jeton) {
      if (!jeton) throw new Error('PAS_DE_JETON');
      var id = hacher(jeton);
      var ancien = proprietaire();
      // Un appareil = un seul compagnon : on le retire de l'ancien propriétaire
      var retrait = (ancien && ancien !== nom)
        ? base().ref('notifTokens/' + cle(ancien) + '/' + id).remove().catch(function () {})
        : Promise.resolve();
      return retrait.then(function () {
        return base().ref('notifTokens/' + cle(nom) + '/' + id).set({
        token: jeton,
        nom: nom,
        date: new Date().toISOString(),
        appareil: navigator.userAgent.slice(0, 160)
        });
      });
    }).then(function () {
      localStorage.setItem(CLE_NOM, nom);
      majInterface();
    });
  }

  function activer() {
    if (!compatible || (estIOS && !estAppli)) {
      if (estIOS) {
        message('📱 <b>Sur iPhone</b>, les rappels ne marchent que depuis l\'icône sur l\'écran d\'accueil :<br>' +
                '1. Ouvre cette page dans <b>Safari</b><br>' +
                '2. Bouton Partager ⬆️ › <b>Sur l\'écran d\'accueil</b><br>' +
                '3. Ouvre la fiche depuis cette icône et touche 🔕 en haut.<br>' +
                '(iOS 16.4 ou plus récent)');
      } else {
        message('Ce navigateur ne gère pas les notifications.<br>Ouvre ta fiche avec <b>Chrome</b>, <b>Samsung Internet</b> ou <b>Firefox</b>.');
      }
      return;
    }
    if (Notification.permission === 'denied') {
      message('Les notifications sont <b>bloquées</b> pour cette page.<br><br>' +
              '1. Touche l\'<b>icône à gauche de l\'adresse</b> (cadenas 🔒 ou cloche barrée)<br>' +
              '2. <b>Autorisations › Notifications › Autoriser</b><br>' +
              '3. Recharge la page et touche la cloche 🔕 en haut<br><br>' +
              '<small>Si « Notifications » n\'apparaît pas : Paramètres du téléphone › Applications › ' +
              '<b>ton navigateur</b> (Chrome, Samsung Internet, Firefox…) › <b>Notifications</b> › activer.</small>');
      return;
    }
    attendrePret(8000).then(function (pret) {
      if (!pret) { message('Pas de connexion pour le moment. Réessaie dans un instant.'); return; }
      enregistrerJeton(true).then(function () {
        message('✅ <b>Rappels activés.</b><br>Tu seras prévenu quand il te manque des jours à remplir sur ta fiche.');
      }).catch(function (e) {
        var m = (e && e.message) || '';
        if (m === 'REFUS') message(
          'Ton navigateur n\'a pas encore donné l\'autorisation pour les notifications.<br><br>' +
          '1. Touche l\'<b>icône à gauche de l\'adresse</b> (cadenas 🔒 ou cloche barrée)<br>' +
          '2. <b>Autorisations › Notifications › Autoriser</b><br>' +
          '3. Recharge la page et touche la cloche 🔕 en haut<br><br>' +
          '<small>Si « Notifications » n\'apparaît pas : Paramètres du téléphone › Applications › ' +
          '<b>ton navigateur</b> (Chrome, Samsung Internet, Firefox…) › <b>Notifications</b> › activer.</small>');
        else if (m === 'PAS_DE_CLE') message('Les rappels ne sont pas encore prêts. Réessaie plus tard.');
        else message('Activation impossible pour le moment.<br><small>' + String(m).slice(0, 140) + '</small>');
      });
    });
  }

  // ── Appareil autorisé (acces.js) ───────────────────────────
  // La fiche appelle initFirebase() au chargement : on identifie d'abord l'appareil.
  // Sans connexion, la fiche s'ouvre comme avant.
  function brancherAcces() {
    var origine = window.initFirebase;
    if (typeof origine !== 'function') return;
    window.initFirebase = async function () {
      var v = document.createElement('div');   // évite une saisie avant la connexion
      v.style.cssText = 'position:fixed;inset:0;z-index:3000;background:rgba(28,32,51,.55);color:#fff;display:flex;align-items:center;justify-content:center;font:14px "DM Mono",monospace';
      v.textContent = 'Connexion…';
      document.body.appendChild(v);
      var ok = true;
      try {
        if (!window.ACCES) await new Promise(function (oui, non) {
          var s = document.createElement('script');
          s.src = 'acces.js'; s.onload = oui; s.onerror = non;
          document.head.appendChild(s);
          setTimeout(non, 6000);
        });
        firebase.initializeApp(FIREBASE_CONFIG);
        ok = await ACCES.fiche(utilisateur());
      } catch (e) {}
      v.remove();
      if (ok) return origine();
    };
  }
  brancherAcces();

  // ── Nouveau chantier : prévenir s'il en existe un au nom proche ──
  // Même règle que oj-site\chantiers_gestion.py (tuile « Chantiers » du lanceur).
  var LOTS = { ch: 1, mb: 1, mi: 1, ma: 1, ag: 1, men: 1, alu: 1, bois: 1, charpente: 1, agencement: 1 };
  function mots(n) {
    return String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || [];
  }
  function ressemblance(a, b) {       // proche de difflib : 2 x lettres communes / total
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [0]; }
    for (j = 0; j <= n; j++) d[0][j] = 0;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] + 1 : Math.max(d[i - 1][j], d[i][j - 1]);
    return 2 * d[m][n] / (m + n);
  }
  function racine(m) {                // sans pluriel ni lettres doublées : BARRA -> BARA
    if (LOTS[m] || /^\d+$/.test(m)) return m;
    if (m.length > 3 && /[sx]$/.test(m)) m = m.slice(0, -1);
    return m.replace(/(.)\1+/g, '$1');
  }
  function lots(ms) { return ms.filter(function (x) { return LOTS[x]; }).sort().join(' '); }
  function proches(a, b) {
    var ma = mots(a), mb = mots(b), ka = ma.join(''), kb = mb.join('');
    if (!ka || !kb) return false;
    if (ka === kb) return true;
    if ((ka.match(/\d+/g) || []).join() !== (kb.match(/\d+/g) || []).join()) return false;
    if (lots(ma) && lots(mb) && lots(ma) !== lots(mb)) return false;
    ma = ma.map(racine); mb = mb.map(racine);
    var ca = ma.join(''), cb = mb.join('');
    if (ca === cb) return true;                       // BARA = BARRA, ATELIERS = ATELIER
    if (Math.min(ca.length, cb.length) >= 5 && ressemblance(ca, cb) >= 0.8) return true;
    var u = function (l) { return l.filter(function (x, i) { return l.indexOf(x) === i; }); };
    ma = u(ma); mb = u(mb);
    var p = ma.length <= mb.length ? ma : mb, g = ma.length <= mb.length ? mb : ma;
    var dans = p.every(function (x) { return g.indexOf(x) >= 0; });
    return dans && p.length < g.length && p.join('').length >= 4;   // ATELIER dans ATELIER BOIS
  }
  function liste() {
    try { return (typeof CHANTIERS !== 'undefined' && CHANTIERS) ? CHANTIERS : []; } catch (e) { return []; }
  }

  // Chantiers terminés par le bureau (retirés de la liste) : config/chantiersTermines
  var termines = null;
  function lireTermines() {
    if (termines) return Promise.resolve(termines);
    var lu;
    try { lu = base().ref('config/chantiersTermines').once('value'); } catch (e) { return Promise.resolve([]); }
    return Promise.race([
      lu.then(function (s) {
        var v = s.val() || {};
        termines = Object.keys(v).map(function (k) { return v[k] && v[k].nom; }).filter(Boolean);
        return termines;
      }),
      new Promise(function (ok) { setTimeout(function () { ok([]); }, 3000); })
    ]).catch(function () { return []; });
  }

  // Fenêtre : choisir un chantier existant ou créer quand même
  function confirmerNouveau(val, suite) {
    var l = liste();
    if (l.some(function (c) { return c.trim().toLowerCase() === val.toLowerCase(); })) return suite(val);
    lireTermines().then(function (t) { fenetreChantier(val, suite, l, t); });
  }
  function fenetreChantier(val, suite, l, t) {
    var dansListe = {};
    l.forEach(function (c) { dansListe[c.trim().toLowerCase()] = 1; });
    var fin = t.filter(function (c) { return !dansListe[c.trim().toLowerCase()] && (mots(c).join('') === mots(val).join('') || proches(c, val)); }).slice(0, 4);
    var sem = l.filter(function (c) { return proches(c, val); }).slice(0, 6);
    if (!sem.length && !fin.length) return suite(val);
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
    var v = document.createElement('div');
    v.className = 'oj-chq';
    v.innerHTML = '<div class="b" role="dialog" aria-modal="true" aria-labelledby="ojChqT">' +
      '<b id="ojChqT">' + (sem.length ? 'Ce chantier existe peut-être déjà' : 'Ce chantier est terminé') + '</b>' +
      (sem.length ? '<p>Tu as tapé « ' + esc(val) + ' ». Choisis-le dans la liste s\'il y est :</p>' : '<p>Tu as tapé « ' + esc(val) + ' ».</p>') +
      sem.map(function (c) { return '<button type="button" class="ex" data-c="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') +
      (fin.length ? '<p class="fi">✔ Terminé par le bureau : ' + fin.map(esc).join(', ') +
        '.<br>Vérifie avec le bureau avant d\'y mettre des heures.</p>' +
        fin.map(function (c) { return '<button type="button" class="nv" data-c="' + esc(c) + '">Saisir quand même sur « ' + esc(c) + ' »</button>'; }).join('') : '') +
      (fin.some(function (c) { return mots(c).join('') === mots(val).join(''); }) ? '' :
        '<button type="button" class="nv">Non, créer « ' + esc(val) + ' »</button>') +
      '<button type="button" class="an">Annuler</button></div>';
    v.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b && e.target !== v) return;
      v.remove();
      if (!b || b.classList.contains('an')) return;
      suite(b.getAttribute('data-c') || val);
    });
    document.body.appendChild(v);
    (v.querySelector('.ex') || v.querySelector('.an')).focus();
  }
  var cssChq = document.createElement('style');
  cssChq.textContent =
    '.oj-chq{position:fixed;inset:0;z-index:4000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.oj-chq .b{background:var(--surf,#252a3d);color:var(--text,#eef0f8);border:1px solid var(--border2,rgba(255,255,255,.14));' +
    'border-top:4px solid var(--accent,#f0a500);border-radius:12px;padding:16px;width:100%;max-width:420px;font-size:13px;line-height:1.5}' +
    '.oj-chq b{color:var(--accent,#f0a500);font-size:15px}.oj-chq p{margin:8px 0 10px}' +
    '.oj-chq .fi{margin-top:14px;padding:8px 10px;border-radius:8px;background:rgba(108,92,231,.18);border-left:3px solid #6c5ce7}' +
    '.oj-chq button{display:block;width:100%;text-align:left;font:inherit;border-radius:8px;padding:11px 12px;margin-top:8px;cursor:pointer}' +
    '.oj-chq .ex{background:var(--accent,#f0a500);color:#000;border:none;font-weight:600}' +
    '.oj-chq .nv{background:transparent;color:var(--text,#eef0f8);border:1px solid var(--border2,rgba(255,255,255,.3))}' +
    '.oj-chq .an{background:transparent;color:var(--muted2,#8890b0);border:none;text-align:center}';
  document.head.appendChild(cssChq);

  // Les 3 façons de créer un chantier dans la fiche : saisie du jour, modification, semaine
  function intercepter(nomFn, champ) {
    var origine = window[nomFn];
    if (typeof origine !== 'function') return;
    window[nomFn] = function () {
      var args = arguments, el = document.getElementById(champ.apply(null, args));
      var val = el ? el.value.trim() : '';
      if (!val) return origine.apply(this, args);
      var moi = this;
      val = sansAccents(val.replace(/\s+/g, ' '));      // chantiers : majuscules sans accents
      confirmerNouveau(val, function (choix) {
        el.value = choix;
        origine.apply(moi, args);
      });
    };
  }
  function sansAccents(s) {
    return String(s).replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\//g, '-').toUpperCase();
  }
  // Pour fiche-saisie.js (2e partie du matin / de l'après-midi)
  window.OJ_confirmerChantier = function (val, suite) {
    confirmerNouveau(sansAccents(String(val).replace(/\s+/g, ' ').trim()), suite);
  };
  // Ce que tape le compagnon dans les recherches de chantier s'affiche en majuscules
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'INPUT' || !/^(smatin|sapm|em_s_matin|em_s_apm|ss-[ma]-)/.test(el.id || '')) return;
    var v = el.value, h = sansAccents(v);
    if (v === h) return;
    var p = el.selectionStart, apres = sansAccents(v.slice(0, p)).length;
    el.value = h;
    try { el.setSelectionRange(apres, apres); } catch (x) {}
  }, true);

  intercepter('useCustom', function (p) { return p === 'matin' ? 'smatin' : 'sapm'; });
  intercepter('useEditCustom', function (p) { return p === 'matin' ? 'em_s_matin' : 'em_s_apm'; });
  intercepter('semUseCustom', function (iso, p) { return (p === 'matin' ? 'ss-m-' : 'ss-a-') + iso; });

  // ── Démarrage ──────────────────────────────────────────────
  function demarrer() {
    // Appareil d'Olivier (il ouvre l'index) : ni cloche, ni inscription
    if (estAdmin()) return;
    construireInterface();
    attendrePret(15000).then(function (pret) {
      majInterface();
      // Jeton remis à jour discrètement, UNIQUEMENT sur la fiche du propriétaire de l'appareil
      if (pret && actif() && !(estIOS && !estAppli)) enregistrerJeton(false).catch(function () {});
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();

  // Saisie en 2 parties, couleurs, panneau « Modifier » visible : fiche-saisie.js
  // ESSAI : seulement sur ces fiches (vider la liste pour l'activer sur toutes)
  var FICHES_ESSAI = [];   // vide = nouvelle fiche sur TOUTES les fiches compagnons
  var enEssai = FICHES_ESSAI.length === 0 || FICHES_ESSAI.some(function (n) { return location.pathname.indexOf(n) >= 0; });
  if (enEssai && document.getElementById('page-saisie') && !window.__ojFicheSaisie) {
    var fs = document.createElement('script');
    fs.src = 'fiche-saisie.js?v=10';
    document.body.appendChild(fs);
  }
})();
