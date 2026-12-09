# Artemis / SLS — supply chain en 3D

Graphe 3D des contractants NASA du programme Artemis / SLS, regroupés par composant de fusée, construit à partir des contrats NASA (NPDV, via [planetary-society/nasa-contracts](https://github.com/planetary-society/nasa-contracts), licence MIT).

> En construction — voir [PLAN.md](PLAN.md).

## Régénérer les données

```bash
git clone --depth 1 https://github.com/planetary-society/nasa-contracts.git   # première fois
git -C nasa-contracts pull
pip install -r requirements.txt
python scripts/build_data.py --repo nasa-contracts --from 2011 --to 2026 --out docs/data/artemis.json
python -m http.server 8000 -d docs   # puis http://localhost:8000 (file:// bloque fetch)
```
