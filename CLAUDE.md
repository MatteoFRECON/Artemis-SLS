# Projet : graphe 3D supply chain Artemis / SLS
- Lire PLAN.md avant toute action. Avancer jalon par jalon (J0 → J7) et s'arrêter après chacun pour validation.
- Site statique dans docs/ : HTML + vanilla JS, pas de framework, pas de build, pas de npm.
- Versions CDN figées : 3d-force-graph@1.80.3, three@0.187.0, three-spritetext@1.10.0 (jsDelivr).
- Données : ne jamais modifier les CSV de nasa-contracts/ ; seul scripts/build_data.py produit docs/data/artemis.json.
- Montants = « sommes engagées » (Obligations NPDV), en $ ; affichage en M$ / Md$ avec séparateurs selon la langue.
- Tous les textes de l'interface passent par i18n.js (FR par défaut, EN).
- Tester en local avec : python -m http.server 8000 -d docs
- Tests : python -m unittest discover -s scripts -v
- Après une modif de app.js / i18n.js / style.css : incrémenter le `?v=N` (index.html et import de i18n.js dans app.js), sinon le cache de GitHub Pages sert l'ancienne version.
