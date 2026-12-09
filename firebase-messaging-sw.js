/* firebase-messaging-sw.js — reçoit les rappels « fiche de temps » quand la fiche est fermée.
 * Doit rester à la racine du site (à côté des fiches compagnons). */
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyASl9qnu-poSZqp_9eUoDK0YbbjVYAnnz0",
  authDomain: "oj-chantier.firebaseapp.com",
  projectId: "oj-chantier",
  storageBucket: "oj-chantier.firebasestorage.app",
  messagingSenderId: "212267939056",
  appId: "1:212267939056:web:bf470ad83a6185671bfe35"
});

// Les messages envoyés par le PC contiennent déjà le titre, le texte et le lien :
// Firebase affiche la notification et ouvre la fiche quand on touche dessus.
firebase.messaging();

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
