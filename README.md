<div align="center">

# 🚀 Artemis / SLS — la supply chain en 3D

**Qui construit la fusée lunaire de la NASA ?**
Un graphe 3D interactif des **459 contractants** du programme Artemis / SLS, regroupés par composant de fusée,
construit à partir des **vrais contrats NASA** (FY2011 → FY2026, **45,6 Md$** engagés).

### [▶ Ouvrir la visualisation](https://matteofrecon.github.io/Artemis-SLS/)

[![Site](https://img.shields.io/badge/site-GitHub%20Pages-0b0e17?logo=github)](https://matteofrecon.github.io/Artemis-SLS/)
![Données](https://img.shields.io/badge/donn%C3%A9es-NASA%20NPDV-378ADD)
![Stack](https://img.shields.io/badge/stack-vanilla%20JS%20%2B%20WebGL-7F77DD)
![Build](https://img.shields.io/badge/build-aucun-1D9E75)
![Langues](https://img.shields.io/badge/langues-FR%20%7C%20EN-D85A30)

<a href="https://matteofrecon.github.io/Artemis-SLS/"><img src="docs/screenshot.png" alt="Graphe 3D des contractants Artemis / SLS, colorés par composant" width="820"></a>

*🇬🇧 English summary [at the bottom](#-english-summary).*

</div>

---

## Sommaire

- [Ce que montre la page](#-ce-que-montre-la-page)
- [Les chiffres clés](#-les-chiffres-clés)
- [Fonctionnalités](#-fonctionnalités)
- [Comment c'est construit](#-comment-cest-construit)
- [Méthode de classement](#-méthode-de-classement)
- [Limites à connaître](#️-limites-à-connaître)
- [Lancer en local](#-lancer-en-local)
- [Mettre à jour les données](#-mettre-à-jour-les-données)
- [Structure du projet](#-structure-du-projet)
- [Sources et crédits](#-sources-et-crédits)

---

## 🔭 Ce que montre la page

```
                         ┌──────────────┐
                         │ Artemis / SLS│   nœud central
                         └──────┬───────┘
        ┌───────────┬───────────┼───────────┬───────────┐
   Étage central  RS-25     Boosters      Orion        HLS   …  9 composants
        │           │           │           │           │
     Boeing     Aerojet     Northrop    Lockheed    SpaceX
        …           …           …           …      Blue Origin …   459 contractants
```

- **Au centre**, le programme. **Autour**, les 9 composants de la fusée et du programme.
- **En périphérie**, chaque entreprise ou université qui a reçu un contrat NASA lié à Artemis. Un contractant qui travaille sur plusieurs composants a plusieurs liens : Boeing est relié à l'étage central, à l'étage supérieur et à HLS.
- **La taille** d'un nœud et **l'épaisseur** d'un lien sont proportionnelles aux sommes engagées sur la période choisie.

## 📊 Les chiffres clés

Sommes engagées FY2011-FY2026, par composant :

| Composant | Engagé | Contractants | Principal titulaire |
|---|---:|---:|---|
| 🟣 Étage central | 13,1 Md$ | 18 | Boeing (13,0 Md$) |
| 🔵 Capsule Orion | 12,4 Md$ | 200 | Lockheed Martin (12,0 Md$) |
| 🟢 Atterrisseur lunaire (HLS) | 6,5 Md$ | 72 | SpaceX (3,2 Md$), Blue Origin (2,7 Md$) |
| 🟠 Moteurs RS-25 | 4,0 Md$ | 10 | Aerojet Rocketdyne (4,0 Md$) |
| 🟩 Sol, essais et lancement | 3,9 Md$ | 40 | Jacobs (2,1 Md$), Bechtel (1,5 Md$) |
| 🟤 Boosters à poudre | 3,3 Md$ | 7 | Northrop Grumman (3,3 Md$) |
| 🩷 Étage supérieur (ICPS, EUS, RL10) | 1,8 Md$ | 23 | Boeing (1,4 Md$) |
| 🔴 Combinaisons spatiales | 0,2 Md$ | 9 | Axiom Space (0,1 Md$) |
| ⚪ Ingénierie et support Artemis | 0,5 Md$ | 206 | Air Products (0,1 Md$) |
| **Total** | **45,6 Md$** | **459** | |

> La concentration est frappante : les 4 piliers historiques (Boeing, Lockheed Martin, Aerojet Rocketdyne, Northrop Grumman) captent **75 %** des sommes. Avec SpaceX et Blue Origin, on dépasse 87 %. Des centaines de PME, universités et prestataires se partagent le reste.

## ✨ Fonctionnalités

| | |
|---|---|
| **Graphe 3D** | Rotation (glisser), zoom (molette), déplacement (clic droit). Étiquettes permanentes sur les composants et les 20 plus gros contractants, infobulle sur les autres. |
| **Filtre par composant** | Une case par composant, boutons « tout » / « aucun ». Un contractant disparaît quand il n'a plus aucun lien visible. |
| **Curseur d'années** | Double curseur FY2011 → FY2026. Tout est recalculé sur la période : tailles, liens, totaux, panneau de détail. |
| **Recherche** | Autocomplétion sur les 459 noms. Entrée → la caméra vole vers le nœud et met en surbrillance ses voisins. |
| **Panneau de détail** | Total, répartition par composant, État US, 6 plus gros contrats avec centre NASA, années et lien vers USAspending. Un clic sur un composant liste ses 10 plus gros contractants. |
| **Taille** | Bascule « montant engagé » (rayon ∝ √montant) ou « taille uniforme ». |
| **FR / EN** | Toute l'interface, y compris les étiquettes 3D. Langue du navigateur par défaut, choix mémorisé. |
| **Mobile** | Panneau repliable, détail en bas de l'écran. |

<p align="center"><img src="docs/screenshot-detail.jpg" alt="Panneau de détail de Boeing, en anglais" width="620"></p>

## 🛠 Comment c'est construit

```
planetary-society/nasa-contracts      568 000 lignes de contrats NASA (CSV NPDV, FY2011-2026)
            │
            ▼
scripts/build_data.py  (pandas)       filtre Artemis → classe par composant → normalise les noms
            │                         → agrège par (contractant, composant, année)
            ▼
docs/data/artemis.json  (0,3 Mo)      + scripts/rapport_classification.csv pour contrôle humain
            │
            ▼
docs/index.html + app.js + i18n.js    3d-force-graph (WebGL) + three-spritetext, depuis jsDelivr
            │
            ▼
GitHub Pages                          site 100 % statique : pas de build, pas de npm, pas de backend
```

- **Préparation en Python** : environ 30 s pour lire 16 années de CSV, avec un pré-filtre par sous-chaînes avant les regex.
- **Agrégation dans le navigateur** : le JSON contient des lignes `[contractant, composant, année, montant]`. `app.js` recalcule nœuds et liens à chaque filtre et réutilise les objets nœuds, ce qui garde les positions.
- **Versions CDN figées** : `3d-force-graph@1.80.3`, `three@0.187.0`, `three-spritetext@1.10.0`.

## 🧭 Méthode de classement

1. **Filtrage.** Une ligne est gardée si sa description mentionne le programme (`SLS`, `ARTEMIS`, `ORION`, `HLS`, `RS-25`, `ICPS`, `EXPLORATION GROUND SYSTEMS`, `MOBILE LAUNCHER`, `XEVA`, `CORE STAGE`…) ou si son contrat fait partie des 9 contrats « forcés ». Les restes du programme Constellation (`ARES I`) sont exclus.
2. **Contrats forcés.** Certains gros contrats ont des descriptions trompeuses. Le contrat Boeing NNM07AB03C, par exemple, parle encore « d'étage supérieur Ares I » alors qu'il finance l'étage central du SLS. Ces 9 contrats sont classés à la main, voir [`classification.py`](scripts/classification.py).
3. **Mots-clés.** Les autres lignes sont classées par règles ordonnées : étage supérieur → RS-25 → boosters → HLS → combinaisons → Orion → sol → étage central → sinon « ingénierie et support ».
4. **Noms.** Les variantes d'un même groupe sont fusionnées. « THE BOEING COMPANY » et « BOEING COMPANY, THE » deviennent Boeing. Les 3 entités Blue Origin deviennent Blue Origin. ATK, Orbital ATK et Orbital Sciences deviennent Northrop Grumman. Pratt & Whitney Rocketdyne et L3Harris deviennent Aerojet Rocketdyne.
5. **Contrôle.** `build_data.py` écrit [`rapport_classification.csv`](scripts/rapport_classification.csv), qui liste chaque contrat avec son composant et son montant. 14 tests unitaires couvrent les contrats forcés, les règles et la normalisation.

## ⚠️ Limites à connaître

- **« Sommes engagées », pas valeur des contrats.** Les montants sont les *obligations* NPDV : l'argent engagé chaque année, désengagements négatifs compris. Ce n'est pas la valeur totale d'un contrat.
- **Rang 1 seulement.** Les sous-traitants des grands titulaires (fournisseurs de Boeing, de Lockheed…) ne figurent pas dans les données NASA.
- **Seuil de 25 000 $.** Les petites commandes ne sont pas publiées dans la NPDV.
- **Classement par mots-clés.** Il est imparfait. Quelques subventions qui citent « Artemis » sans y contribuer directement peuvent être comptées, et quelques contrats de support peuvent être mal rangés. Le rapport de classification sert à les repérer.
- **FY2026 incomplet** : l'année fiscale en cours est mise à jour au fil des publications NPDV.

## 💻 Lancer en local

Prérequis : Python 3.9+.

```powershell
git clone https://github.com/MatteoFRECON/Artemis-SLS.git
cd Artemis-SLS
python -m http.server 8000 -d docs
```

Puis ouvrir http://localhost:8000.

> Ouvrir `docs/index.html` par double-clic ne marche pas : en `file://`, le navigateur bloque le chargement du JSON.

## 🔄 Mettre à jour les données

```powershell
pip install -r requirements.txt
git clone --depth 1 https://github.com/planetary-society/nasa-contracts.git   # la première fois
git -C nasa-contracts pull                                                     # ensuite
python scripts/build_data.py --repo nasa-contracts --from 2011 --to 2026 --out docs/data/artemis.json
python -m unittest discover -s scripts -v
git add docs/data/artemis.json scripts/rapport_classification.csv
git commit -m "Données mises à jour"
git push                     # GitHub Pages republie le site en ~1 minute
```

Le résumé affiché en console donne le total par composant et la liste des contractants classés « autre » au-delà de 10 M$, à vérifier à la main.

## 📁 Structure du projet

```
Artemis-SLS/
├── docs/                        ← racine publiée par GitHub Pages
│   ├── index.html               page, métadonnées Open Graph, importmap CDN
│   ├── app.js                   graphe, filtres, curseur, recherche, panneau de détail
│   ├── i18n.js                  dictionnaire FR / EN, formats de montants et de dates
│   ├── style.css
│   ├── favicon.svg
│   └── data/artemis.json        données générées (ne pas éditer à la main)
├── scripts/
│   ├── build_data.py            CSV NPDV → artemis.json + rapport
│   ├── classification.py        filtrage, règles par composant, normalisation des noms
│   ├── test_classification.py   tests unitaires (unittest)
│   └── rapport_classification.csv
├── PLAN.md                      cahier des charges et jalons J0 → J7
├── CLAUDE.md                    consignes de développement
└── requirements.txt             pandas
```

## 📚 Sources et crédits

- **Données** : [NASA Procurement Data View (NPDV)](https://prod.nais.nasa.gov/cgibin/npdv/npdv.cgi), compilées par la [Planetary Society](https://github.com/planetary-society/nasa-contracts) (licence MIT).
- **Rendu 3D** : [3d-force-graph](https://github.com/vasturiano/3d-force-graph) et [three-spritetext](https://github.com/vasturiano/three-spritetext) de Vasco Asturiano, sur [three.js](https://threejs.org/).
- Projet indépendant, sans lien avec la NASA ni avec les entreprises citées.

---

## 🇬🇧 English summary

**[Artemis / SLS supply chain in 3D](https://matteofrecon.github.io/Artemis-SLS/)** is an interactive 3D graph of the **459 NASA contractors** behind the Artemis / SLS program, built from real NASA contract data (NPDV via [planetary-society/nasa-contracts](https://github.com/planetary-society/nasa-contracts), FY2011-2026, **$45.6B obligated**) and grouped into 9 rocket components: core stage, RS-25 engines, solid rocket boosters, upper stage, Orion, Human Landing System, ground systems, spacesuits, and engineering & support.

- Filter by component, pick a fiscal-year range, search a contractor (the camera flies to it), and click any node for a breakdown and its largest contracts, with links to USAspending.
- The full interface is available in French and English.
- A Python/pandas script filters and classifies about 568k contract actions. It uses keyword rules, 9 hand-assigned contracts and company-name normalisation, and writes a review report.
- The site is fully static (vanilla JS + WebGL) and served by GitHub Pages.
- **Caveats:** amounts are yearly *obligations*, not contract values, and they cover prime contracts only (no subcontractors, nothing under $25k).

Run locally with `python -m http.server 8000 -d docs`, then open http://localhost:8000.
