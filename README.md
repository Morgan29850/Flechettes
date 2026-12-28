# Compteur de fléchettes

Application web pour iPhone : la caméra regarde la cible, repère les fléchettes et tient les scores.
Jeux : 301 / 501 / 701, Cricket, Killer, Tour de l'horloge, Shanghai, Count-Up, de 1 à 5 joueurs.

## Dossiers
- `app/` : le code à modifier. `engine.js` contient les règles, `vision.js` la détection, `app.js` l'écran et la caméra, `index.html` la mise en page.
- `docs/` : la version mise en ligne (GitHub Pages ou Netlify), fabriquée à partir de `app/`. Ne pas la modifier à la main.
- `outils/` : la fabrication de `docs/` et les tests des règles.

## Tournois
`tournoi.js` calcule les formats, calendriers et classements ; `tournoi-ui.js` contient les écrans. `robot.js` est l'adversaire virtuel.
Sans base de données, les téléphones s'échangent le tournoi par message. Pour la synchronisation en direct, créer une
Firebase Realtime Database gratuite, mettre son adresse dans `TOURNOI_BASE` (haut de `tournoi-ui.js`) et ces règles, qui
n'autorisent l'accès qu'avec le code du tournoi :

```json
{"rules": {"t": {"$code": {".read": "$code.matches(/^[A-Z0-9]{6}$/)", ".write": "$code.matches(/^[A-Z0-9]{6}$/)"}}}}
```

## Mettre à jour
1. Modifier `app/`, et le numéro de version dans `app/index.html` et `app/sw.js`.
2. `cd outils && npm install && npm run tester && npm run regrouper`
3. Envoyer sur la branche `main` : le site se met à jour tout seul.

`docs/safari.html` est la même application pour les iPhone dont la caméra ne répond pas depuis l'écran d'accueil.
