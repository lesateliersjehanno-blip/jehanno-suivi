/* notif.js — Rappels « fiche de temps » par notification (Suivi Temps JEHANNO)
 *
 * Chargé par chaque fiche compagnon, juste avant </body> :
 *   <script src="https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js"></script>
 *   <script src="notif.js"></script>
 *
 * - Ajoute une cloche dans la barre du haut + un bandeau « Activer les rappels ».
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
    '.oj-bandeau{margin:10px 12px 0;background:var(--surf,#252a3d);border:1px solid var(--border2,rgba(255,255,255,.14));' +
    'border-left:4px solid var(--accent,#f0a500);border-radius:var(--rs,8px);padding:12px 14px;font-size:12px;line-height:1.5}' +
    '.oj-bandeau b{color:var(--accent,#f0a500);font-family:"Times New Roman",Times,serif;font-size:14px}' +
    '.oj-bandeau .bt{display:flex;gap:8px;margin-top:10px}' +
    '.oj-bandeau button{font-family:inherit;font-size:12px;border-radius:20px;padding:8px 14px;cursor:pointer;border:none}' +
    '.oj-bandeau .oui{background:var(--accent,#f0a500);color:#000;font-weight:600}' +
    '.oj-bandeau .non{background:transparent;color:var(--muted2,#8890b0);border:1px solid var(--border2,rgba(255,255,255,.14))}' +
    '.oj-msg{position:fixed;left:12px;right:12px;bottom:24px;max-width:476px;margin:0 auto;background:var(--surf3,#343b5a);' +
    'color:var(--text,#eef0f8);border-radius:12px;padding:14px 16px;font-size:12px;line-height:1.55;z-index:1000;' +
    'box-shadow:0 8px 30px rgba(0,0,0,.45)}' +
    '.oj-msg button{margin-top:10px;background:var(--accent,#f0a500);color:#000;border:none;border-radius:20px;' +
    'padding:7px 16px;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer}';
  document.head.appendChild(css);

  var cloche = null, bandeau = null;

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
    if (bandeau) {
      // Rappels obligatoires : le bandeau reste tant qu'ils ne sont pas activés
      bandeau.style.display = on ? 'none' : '';
      var bloque = compatible && Notification.permission === 'denied';
      bandeau.querySelector('.txt').innerHTML = bloque
        ? 'Les notifications sont <b style="font-size:12px">bloquées</b> sur ce téléphone. ' +
          'Elles sont obligatoires : touche « Réactiver » pour voir comment les autoriser.'
        : 'Les rappels sont <b style="font-size:12px">obligatoires</b> : ils te préviennent quand il te manque des jours à remplir.';
      bandeau.querySelector('.oui').textContent = bloque ? 'Réactiver' : 'Activer';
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
    var onglets = document.querySelector('#appScreen .tabs');
    if (onglets && !document.querySelector('.oj-bandeau')) {
      bandeau = document.createElement('div');
      bandeau.className = 'oj-bandeau';
      bandeau.innerHTML =
        '<b>🔔 Rappels fiche de temps</b><br>' +
        '<span class="txt"></span>' +
        '<div class="bt"><button type="button" class="oui">Activer</button></div>';
      bandeau.querySelector('.oui').onclick = function () { activer(); };
      onglets.parentNode.insertBefore(bandeau, onglets.nextSibling);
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
              '3. Recharge la page et touche <b>Activer</b><br><br>' +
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
          'Les rappels sont <b>obligatoires</b>, mais ton navigateur n\'a pas encore donné l\'autorisation.<br><br>' +
          '1. Touche l\'<b>icône à gauche de l\'adresse</b> (cadenas 🔒 ou cloche barrée)<br>' +
          '2. <b>Autorisations › Notifications › Autoriser</b><br>' +
          '3. Recharge la page et touche <b>Activer</b><br><br>' +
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

  // ── Démarrage ──────────────────────────────────────────────
  function demarrer() {
    // Appareil d'Olivier (il ouvre l'index) : ni bandeau, ni cloche, ni inscription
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
})();
