# PLAN — Graphe 3D de la supply chain Artemis / SLS (GitHub Pages)

> Document de cadrage à donner à Claude Code.
> Règle : **avancer jalon par jalon**. À la fin de chaque jalon, s'arrêter, montrer comment vérifier, attendre mon feu vert.

---

## 1. Objectif

Publier sur GitHub Pages une page web qui affiche en **3D** la supply chain du programme **Artemis / SLS** de la NASA, construite à partir des **vrais contrats NASA**. Les fournisseurs sont **regroupés par composant de fusée**.

**Critère de réussite :**
- la page s'ouvre sur `https://<user>.github.io/<repo>/` sans erreur dans la console ;
- tous les contractants dont le total est > 0 $ apparaissent, rattachés à au moins un composant ;
- les 4 piliers attendus sont visibles et bien classés : Boeing (étage central), Aerojet Rocketdyne (RS-25), Northrop Grumman (boosters), Lockheed Martin (Orion) ;
- les filtres, la recherche, le curseur d'années, le panneau de détail et la bascule FR/EN fonctionnent ;
- la page reste fluide (≥ 30 FPS) sur un PC portable.

## 2. Périmètre

**Dans le périmètre**
- Données : dépôt `planetary-society/nasa-contracts` (CSV issus de la NPDV, licence MIT), années fiscales **2011 → 2026**.
- Programme NASA Artemis / SLS uniquement.
- Génération **manuelle** : je lance un script Python quand je veux mettre à jour.
- Site **statique sans build** : HTML + JS + JSON.

**Hors périmètre**
- Ariane 6 et SpaceX en tant que programmes (SpaceX n'apparaît que comme contractant NASA, pour HLS).
- Sous-traitants de rang 2 : ils ne sont pas dans les données.
- Mise à jour automatique (GitHub Action), backend, base de données.

## 3. Fonctions de la page

| Fonction | Détail attendu |
|---|---|
| Graphe 3D | Nœud central « Artemis / SLS » → 9 nœuds composants → nœuds contractants. Un contractant lié à plusieurs composants a plusieurs liens. Rotation, zoom et déplacement à la souris. |
| Filtre par composant | Une case à cocher par composant, couleur assortie. Décocher masque le composant, ses liens et les contractants qui n'ont plus aucun lien visible. Boutons « tout » / « aucun ». |
| Taille ∝ montant (option) | Bascule « Taille : montant engagé / taille uniforme ». En mode montant, rayon ∝ √(montant), avec un minimum visible. L'épaisseur des liens suit aussi le montant. |
| Curseur d'années | Double curseur FY début / FY fin (2011-2026). Montants, tailles et liens sont recalculés sur la période ; un contractant à 0 $ sur la période disparaît. Le total de la période est affiché. |
| Recherche | Champ texte avec autocomplétion sur les noms de contractants. Entrée → la caméra vole vers le nœud, qui est mis en surbrillance avec ses voisins. |
| Panneau de détail au clic | Nom, total sur la période, répartition par composant (petites barres), État US, liste des 6 plus gros contrats (n° de base, description tronquée, centre NASA, années, montant). Lien vers la recherche du contrat sur USAspending. |
| FR / EN | Bouton FR/EN : toute l'interface et les noms de composants changent de langue. Langue par défaut = celle du navigateur, mémorisée dans `localStorage`. |
| Infos | Légende des couleurs, sources (NPDV, nasa-contracts, MIT) et date de génération des données. Avertissement : « sommes engagées par année, hors sous-contrats et hors commandes < 25 000 $ ». |

## 4. Architecture

```
nasa-contracts (CSV NPDV, cloné à côté, non versionné)
        │
        ▼
scripts/build_data.py  ── pandas : filtre Artemis, classe par composant,
        │                 normalise les noms, agrège par (contractant, composant, FY)
        ▼
docs/data/artemis.json  (+ scripts/rapport_classification.csv pour contrôle)
        │
        ▼
docs/index.html + docs/app.js + docs/style.css + docs/i18n.js
        │   3d-force-graph (CDN jsDelivr, version figée)
        ▼
GitHub Pages (branche main, dossier /docs)
```

### Arborescence

```
artemis-supply-chain-3d/
├── CLAUDE.md                  # consignes courtes pour Claude Code (voir §9)
├── PLAN.md                    # ce fichier
├── README.md                  # présentation, captures, comment régénérer
├── requirements.txt           # pandas
├── .gitignore                 # nasa-contracts/, __pycache__/
├── scripts/
│   ├── build_data.py          # CSV -> docs/data/artemis.json
│   ├── classification.py      # règles composants + normalisation des noms (importé par build_data)
│   └── test_classification.py # tests unitaires (unittest)
└── docs/                      # racine publiée par GitHub Pages
    ├── index.html
    ├── style.css
    ├── app.js                 # graphe, filtres, curseur, recherche, panneau
    ├── i18n.js                # dictionnaire FR / EN
    └── data/artemis.json
```

### Choix techniques
- **Python + pandas** pour la préparation : les CSV font environ 30 000 lignes par an, pandas les traite en quelques secondes.
- **3d-force-graph** (`https://cdn.jsdelivr.net/npm/3d-force-graph@1.80.3/dist/3d-force-graph.min.js`) : graphe 3D WebGL prêt à l'emploi, gère quelques centaines de nœuds sans problème. Alternative : Three.js à la main, mais beaucoup plus long.
- **Étiquettes 3D** : `three-spritetext@1.10.0` en module ES, avec une importmap qui pointe `three` vers `three@0.187.0` sur jsDelivr. Seuls les nœuds composants et les ~20 plus gros contractants ont une étiquette permanente ; les autres s'affichent au survol (`nodeLabel`).
- **Vanilla JS, sans framework ni build** : déploiement direct sur Pages, rien à compiler.
- **Données dans un JSON séparé**, chargé avec `fetch` : facile à régénérer. Conséquence : en local, il faut servir la page avec `python -m http.server`, car `file://` bloque `fetch`.
- **Agrégation côté navigateur** : le JSON contient des lignes (contractant, composant, FY, montant). `app.js` recalcule nœuds et liens à chaque changement de filtre ou d'années.

## 5. Données

### 5.1 Composants (id → FR / EN → couleur)

| id | FR | EN | Couleur |
|---|---|---|---|
| core | Étage central | Core stage | #7F77DD |
| rs25 | Moteurs RS-25 | RS-25 engines | #D85A30 |
| boost | Boosters à poudre | Solid rocket boosters | #BA7517 |
| upper | Étage supérieur (ICPS, EUS, RL10) | Upper stage (ICPS, EUS, RL10) | #D4537E |
| orion | Capsule Orion | Orion spacecraft | #378ADD |
| hls | Atterrisseur lunaire (HLS) | Human Landing System | #1D9E75 |
| ground | Sol, essais et lancement | Ground systems, test & launch | #639922 |
| suits | Combinaisons spatiales | Spacesuits (xEVA) | #E24B4A |
| other | Ingénierie et support Artemis | Artemis engineering & support | #888780 |

### 5.2 Filtrage (garder une ligne si…)
La description contient (regex, insensible à la casse) :
`\bSLS\b|SPACE LAUNCH SYSTEM|ARTEMIS|\bORION\b|\bMPCV\b|HUMAN LANDING SYSTEM|\bHLS\b|\bRS-?25\b|\bICPS\b|INTERIM CRYOGENIC|EXPLORATION UPPER STAGE|EXPLORATION GROUND SYSTEMS|MOBILE LAUNCHER|XEVA|EXPLORATION EXTRAVEHICULAR|CORE STAGE`
**ou** le n° de contrat de base est dans la table §5.3.
Ensuite, exclure les lignes qui mentionnent `ARES I` sans appartenir à un contrat de la table §5.3. Ce sont des restes du programme Constellation.

N° de contrat de base = premier mot de la colonne `Contract/Mod Number`.

### 5.3 Contrats forcés (descriptions trompeuses)

| Contrat | Titulaire | Composant | Raison |
|---|---|---|---|
| NNM07AB03C | Boeing | core | Ex-contrat Ares I réutilisé pour l'étage central. **Exception :** si la description contient `EXPLORATION UPPER STAGE` → upper |
| 80MSFC20C0052 | Boeing | core | SPEC (Stages Production and Evolution Contract) |
| NNM07AA75C | ATK / Northrop | boost | Boosters 5 segments |
| NNM16AA02C | Aerojet Rocketdyne | rs25 | Redémarrage de la production RS-25 |
| NNM12AA82C | Boeing / ULA | upper | ICPS |
| NNM16AA12C | Aerojet Rocketdyne | upper | RL10 pour EUS |
| NNJ06TA25C | Lockheed Martin | orion | Orion |
| NNK13MA14C | Jacobs | ground | TOSC, opérations à Kennedy |
| 80KSC019C0013 | Bechtel | ground | Mobile Launcher 2 |

### 5.4 Règles de classement (sur la description, dans cet ordre, la première qui correspond gagne)
1. upper : `EXPLORATION UPPER STAGE|\bEUS\b|\bICPS\b|INTERIM CRYOGENIC|\bRL-?10\b|CENTAUR`
2. rs25 : `\bRS-?25\b`
3. boost : `SOLID ROCKET BOOSTER|\bSRB\b|BOOSTER OBSOLESCENCE|\bBOLE\b|FIVE SEGMENT`
4. hls : `HUMAN LANDING SYSTEM|\bHLS\b|LUNAR LANDER`
5. suits : `XEVA|EXTRAVEHICULAR|SPACESUIT|SPACE SUIT|\bEVA\b`
6. orion : `\bORION\b|\bMPCV\b|MULTI-PURPOSE CREW VEHICLE`
7. ground : `EXPLORATION GROUND SYSTEMS|\bEGS\b|MOBILE LAUNCHER|\bML-?2\b|LAUNCH PAD|PAD 39|\bLC-?39|CRAWLER|VEHICLE ASSEMBLY BUILDING|\bVAB\b|STENNIS|B-?2 TEST STAND|\bTOSC\b`
8. core : `CORE STAGE`
9. sinon → other

### 5.5 Normalisation des noms de contractants
Regroupements obligatoires : la regex sur le nom brut en majuscules donne le nom affiché.
- `BOEING` → Boeing
- `AEROJET|L3HARRIS` → Aerojet Rocketdyne (L3Harris)
- `ATK LAUNCH|ORBITAL ATK|ALLIANT TECH|NORTHROP GRUMMAN` → Northrop Grumman (ex-ATK)
- `BLUE ORIGIN` → Blue Origin
- `LOCKHEED MARTIN` → Lockheed Martin
- `SPACE EXPLORATION TECHNOLOGIES` → SpaceX
- `UNITED LAUNCH` → United Launch Alliance
- `JACOBS` → Jacobs · `BECHTEL` → Bechtel · `CALIFORNIA INSTITUTE OF TECHNOLOGY` → Caltech / JPL
- `REGENTS OF THE UNIVERSITY OF COLORADO` → University of Colorado · `BOOZ ALLEN` → Booz Allen Hamilton · `REYNOLDS SMITH|RS&H` → RS&H

Sinon : retirer `THE` en tête et les suffixes (`, THE`, `INC`, `INCORPORATED`, `LLC`, `CORP`, `CORPORATION`, `CO`, `COMPANY`, `LTD`, `LP`), puis mettre en casse « Titre ».

### 5.6 Format de `docs/data/artemis.json`

```json
{
  "meta": {
    "generated": "2026-12-07", "fy0": 2011, "fy1": 2026,
    "source": "NASA NPDV via planetary-society/nasa-contracts (MIT)",
    "components": [{"id": "core", "fr": "Étage central", "en": "Core stage", "color": "#7F77DD"}]
  },
  "contractors": [
    {"id": 0, "name": "Boeing", "state": "AL"}
  ],
  "flows": [
    [0, "core", 2021, 512345678]
  ],
  "contracts": [
    {"k": 0, "n": "80MSFC20C0052", "c": "core", "fy0": 2020, "fy1": 2026,
     "m": {"2020": 1000000, "2021": 2000000}, "ctr": "MSFC", "d": "SPACE LAUNCH SYSTEM (SLS) STAGES ..."}
  ]
}
```
- `flows` = [index contractant, composant, FY, montant en $ entiers] : somme des `Obligations` par (contractant, composant, FY). On garde les valeurs négatives (désengagements) dans le JSON ; le JS somme sur la période, puis masque les totaux ≤ 0.
- `contracts` : pour chaque contractant, ses **10** plus gros contrats en total positif, avec le montant par FY. Le panneau peut ainsi afficher le montant **sur la période choisie**. Description tronquée à 220 caractères.
- Objectif de taille : **< 1,5 Mo**.

### 5.7 Contrôles produits par `build_data.py`
- `scripts/rapport_classification.csv` : (contrat de base, contractant, composant, total, description tronquée) trié par montant. Je le relis pour vérifier les 50 premières lignes.
- Résumé affiché dans la console : nombre de lignes, de contrats et de contractants ; total par composant en M$ ; liste des contractants classés `other` avec plus de 10 M$, à vérifier à la main.

## 6. Risques et points durs

| Risque | Comment le vérifier tôt |
|---|---|
| Classement par mots-clés imparfait : faux positifs comme « ORION » hors programme, ou `\bEVA\b` côté ISS | Rapport de classification (§5.7) relu au jalon 1. Tests unitaires sur 15 descriptions réelles. |
| Doublons de noms (Boeing ×2, ATK/Northrop…) | Le test liste les noms normalisés qui contiennent BOEING, NORTHROP, AEROJET, BLUE ORIGIN : un seul nom chacun. |
| Montants trompeurs : « Obligations » = argent engagé dans l'année, pas la valeur totale du contrat ; négatifs possibles | Afficher « sommes engagées » partout. Vérifier que le total 2018-2026 se situe autour de 27 Md$ (ordre de grandeur mesuré sur un premier essai). |
| Conflit de versions three.js entre 3d-force-graph (UMD, three intégré) et three-spritetext (ESM) | Jalon 2 : page minimale avec 1 étiquette sprite. Console vide d'erreurs et rendu correct dans Chrome et Firefox. |
| `fetch` bloqué en `file://` | Toujours tester avec `python -m http.server 8000 -d docs`. Le README l'indique. |
| Lenteur quand le curseur d'années bouge (recalcul + relance de la simulation) | Recalculer au relâchement du curseur (`change`), pas à chaque `input`. Réutiliser les objets nœuds existants pour garder les positions. Mesurer avec les outils Performance du navigateur. |

## 7. Jalons (chacun testable seul — s'arrêter après chacun)

**J0 — Mise en place**
- Créer l'arborescence §4, `.gitignore`, `requirements.txt`.
- Cloner les données : `git clone --depth 1 https://github.com/planetary-society/nasa-contracts.git`. Le dossier est ignoré par git.
- ✅ Vérif : `python -c "import pandas"` OK ; `ls nasa-contracts/data/nasa_awards_2026.csv` existe.

**J1 — Données (brique la plus risquée en premier)**
- `scripts/classification.py` : `classer(base, desc)` et `nom_propre(nom)` selon §5.3-5.5.
- `scripts/build_data.py --repo nasa-contracts --from 2011 --to 2026 --out docs/data/artemis.json`.
- `scripts/test_classification.py` : au moins 15 cas, dont les 9 contrats forcés, l'exception EUS de NNM07AB03C, 3 normalisations de noms, et 1 cas `other`.
- ✅ Vérif : `python -m unittest discover -s scripts -v` passe ; le JSON fait moins de 1,5 Mo ; le résumé console montre Boeing / core, Aerojet / rs25, Northrop / boost, Lockheed / orion, SpaceX + Blue Origin / hls, Bechtel + Jacobs / ground. **Je relis `rapport_classification.csv` avant de passer à J2.**

**J2 — Graphe 3D minimal**
- `index.html` + `app.js` : charge le JSON, construit racine → composants → contractants sur toute la période, couleurs par composant, étiquettes sprite sur racine, composants et top 20.
- ✅ Vérif : `python -m http.server 8000 -d docs` → http://localhost:8000 ; graphe visible, rotation et zoom OK, console sans erreur.

**J3 — Filtre composants + taille ∝ montant**
- Panneau latéral gauche : cases à cocher colorées, « tout » / « aucun », bascule de taille.
- ✅ Vérif : décocher « Capsule Orion » masque Lockheed Martin, sauf si Lockheed a d'autres liens visibles (HLS) ; la bascule de taille change visiblement les rayons.

**J4 — Curseur d'années + recherche**
- Double curseur 2011-2026, total de la période affiché, recalcul au relâchement.
- Recherche avec `<datalist>` ; Entrée → `cameraPosition` vers le nœud + surbrillance des voisins.
- ✅ Vérif : période 2023-2026 → Blue Origin grossit nettement (HLS 2023) ; période 2011-2015 → pas de SpaceX ; taper « Bechtel » puis Entrée → la caméra se centre dessus.

**J5 — Panneau de détail**
- Au clic sur un contractant : panneau à droite, contenu §3, montants sur la période choisie. Clic sur un composant : liste de ses 10 plus gros contractants. Clic dans le vide : fermer.
- ✅ Vérif : clic sur Boeing → étage central + étage supérieur, contrats NNM07AB03C, 80MSFC20C0052 et NNM12AA82C présents, montants cohérents avec le rapport J1.

**J6 — FR / EN**
- `i18n.js` : dictionnaire `{fr: {...}, en: {...}}` pour tous les textes et les noms de composants. Bouton FR/EN, langue mémorisée.
- ✅ Vérif : aucun texte en dur restant (rechercher les accents dans `app.js`) ; recharger la page garde la langue.

**J7 — Finition + publication**
- Légende, sources, avertissement sur les montants, `<meta>` description et Open Graph, favicon simple, version mobile lisible (panneaux repliables).
- README : capture d'écran, commande de régénération, lien vers la page.
- Paramètres GitHub → Pages → Deploy from branch → `main` / `docs`.
- ✅ Vérif : la page en ligne s'ouvre, console vide, Lighthouse Performance ≥ 70 sur ordinateur, tous les critères du §1 cochés.

## 8. Commande de régénération (à mettre dans le README)

```bash
git -C nasa-contracts pull          # récupérer les dernières données
python scripts/build_data.py --repo nasa-contracts --from 2011 --to 2026 --out docs/data/artemis.json
python -m http.server 8000 -d docs  # vérifier en local
git add docs/data/artemis.json && git commit -m "Données mises à jour" && git push
```

## 9. Contenu à mettre dans `CLAUDE.md`

Voir le fichier `CLAUDE.md` à la racine.
