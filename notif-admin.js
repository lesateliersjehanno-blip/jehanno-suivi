/* notif-admin.js — Récap des rappels pour Olivier (chargé par index.html uniquement)
 *
 * Ajoute un bouton « 🔔 Récap » à côté de « Absences » dans l'index.
 * Quand Olivier l'active sur un appareil (PC ou iPhone), cet appareil reçoit,
 * après chaque envoi de rappels, une notification qui récapitule
 * quels compagnons ont été relancés, et une notification à chaque demande
 * d'accès (administrateurs seulement).
 * Les appareils sont rangés dans Firebase : notifAdmin/<id>.
 */
(function () {
  'use strict';

  var CONFIG_PUSH = {
    apiKey: "AIzaSyASl9qnu-poSZqp_9eUoDK0YbbjVYAnnz0",
    authDomain: "oj-chantier-7ed1d.firebaseapp.com",
    databaseURL: "https://oj-chantier-7ed1d-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "oj-chantier-7ed1d",
    messagingSenderId: "212267939056",
    appId: "1:212267939056:web:bf470ad83a6185671bfe35"
  };
  var CLE_OK = 'oj_recap_ok';

  var estIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
               (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var estAppli = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
                 navigator.standalone === true;
  var compatible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  function app() {
    try { return firebase.app('push-admin'); }
    catch (e) { return firebase.initializeApp(CONFIG_PUSH, 'push-admin'); }
  }
  function hacher(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 't' + (h >>> 0).toString(36) + s.length.toString(36);
  }
  function actif() {
    try {
      return compatible && Notification.permission === 'granted' && localStorage.getItem(CLE_OK) === '1';
    } catch (e) { return false; }
  }

  var bouton = null;
  function majBouton() {
    if (!bouton) return;
    var on = actif();
    bouton.textContent = on ? '🔔 Récap ✓' : '🔕 Récap';
    bouton.title = on ? 'Ce téléphone reçoit le récap des rappels'
                      : 'Recevoir sur cet appareil le récap des rappels envoyés';
    bouton.style.background = on ? '#1e8e5a' : '#fffdf8';
    bouton.style.color = on ? '#fffdf8' : '#1e8e5a';
  }

  function enregistrer(demander) {
    var a = app(), db = firebase.database(), vapid, reg, messaging;   // base : appli principale (appareil identifié)
    return db.ref('config/vapidKey').once('value').then(function (s) {
      vapid = s.val();
      if (!vapid) throw new Error('Clé Web Push absente (à saisir dans le lanceur)');
      return demander ? Notification.requestPermission() : Notification.permission;
    }).then(function (perm) {
      if (perm !== 'granted') throw new Error('Notifications refusées');
      return navigator.serviceWorker.register('firebase-messaging-sw.js');
    }).then(function (r) {
      reg = r;
      return navigator.serviceWorker.ready;
    }).then(function () {
      messaging = firebase.messaging(a);
      return messaging.getToken({ vapidKey: vapid, serviceWorkerRegistration: reg });
    }).then(function (jeton) {
      if (!jeton) throw new Error('Pas de jeton');
      return db.ref('notifAdmin/' + hacher(jeton)).set({
        token: jeton,
        uid: (firebase.auth && firebase.auth().currentUser || {}).uid || null,   // pour n'avertir que les administrateurs
        date: new Date().toISOString(),
        appareil: navigator.userAgent.slice(0, 160)
      });
    }).then(function () {
      localStorage.setItem(CLE_OK, '1');
      majBouton();
    });
  }

  function clic() {
    if (actif()) {
      alert('Cet appareil reçoit déjà le récap des rappels et les demandes d\'accès.');
      return;
    }
    if (location.protocol === 'file:') {
      alert("Ouvre l'index en ligne pour activer le récap :\nhttps://lesateliersjehanno-blip.github.io/jehanno-suivi/index.html");
      return;
    }
    if (!compatible || (estIOS && !estAppli)) {
      alert(estIOS
        ? "Sur iPhone : ouvre l'index depuis son icône sur l'écran d'accueil (Safari › Partager › Sur l'écran d'accueil), puis touche « Récap »."
        : 'Ce navigateur ne gère pas les notifications. Utilise Chrome.');
      return;
    }
    enregistrer(true).then(function () {
      alert('✅ Notifications activées : cet appareil recevra le récap des rappels et, si tu es administrateur, les demandes d\'accès.');
    }).catch(function (e) {
      alert('Activation impossible : ' + ((e && e.message) || e));
    });
  }

  function demarrer() {
    var barre = document.querySelector('.outils') || document.querySelector('.filter-bar');
    if (!barre || !window.firebase) return;
    bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'abs-btn';
    bouton.style.borderColor = '#1e8e5a';
    bouton.style.cursor = 'pointer';
    bouton.onclick = clic;
    barre.appendChild(bouton);
    majBouton();
    // Déjà activé : jeton remis à jour discrètement
    if (actif() && !(estIOS && !estAppli)) setTimeout(function () { enregistrer(false).catch(function () {}); }, 6000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
})();
