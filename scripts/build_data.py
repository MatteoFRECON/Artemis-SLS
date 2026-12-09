"""CSV NPDV (planetary-society/nasa-contracts) -> docs/data/artemis.json.

Usage :
    python scripts/build_data.py --repo nasa-contracts --from 2011 --to 2026 --out docs/data/artemis.json
"""
import argparse
import datetime as dt
import json
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classification import COMPOSANTS, classer, contrat_base, est_artemis, nom_propre  # noqa: E402

COLS = ["State", "Contractor", "Contract/Mod Number", "NASA Center", "Obligations", "Description"]
N_CONTRATS = 10
LONG_DESC = 220


def charger(repo, fy0, fy1):
    morceaux = []
    for fy in range(fy0, fy1 + 1):
        chemin = os.path.join(repo, "data", f"nasa_awards_{fy}.csv")
        if not os.path.exists(chemin):
            print(f"  ! fichier absent : {chemin}")
            continue
        df = pd.read_csv(chemin, dtype=str, keep_default_na=False, usecols=COLS)
        df["FY"] = fy
        morceaux.append(df)
        print(f"  FY{fy} : {len(df):>6} lignes")
    return pd.concat(morceaux, ignore_index=True)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8")  # console Windows
    except AttributeError:
        pass
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", default="nasa-contracts")
    ap.add_argument("--from", dest="fy0", type=int, default=2011)
    ap.add_argument("--to", dest="fy1", type=int, default=2026)
    ap.add_argument("--out", default="docs/data/artemis.json")
    ap.add_argument("--rapport", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "rapport_classification.csv"))
    a = ap.parse_args()

    print(f"Lecture des CSV FY{a.fy0}-FY{a.fy1}…")
    df = charger(a.repo, a.fy0, a.fy1)
    n_total = len(df)

    df["base"] = df["Contract/Mod Number"].map(contrat_base)
    garde = [est_artemis(b, d) for b, d in zip(df["base"], df["Description"])]
    df = df[garde].copy()
    df["comp"] = [classer(b, d) for b, d in zip(df["base"], df["Description"])]
    df["nom"] = df["Contractor"].map(nom_propre)
    df["obl"] = pd.to_numeric(df["Obligations"], errors="coerce").fillna(0).round().astype("int64")
    df["centre"] = df["NASA Center"].str.split(" - ").str[0].str.strip()
    df["Description"] = df["Description"].str.strip()

    # --- contractants (on ne garde que ceux qui ont au moins un total positif) ---
    tot_nom = df.groupby("nom")["obl"].sum()
    noms = sorted(tot_nom[tot_nom > 0].index, key=lambda n: -tot_nom[n])
    df = df[df["nom"].isin(noms)]
    idx = {n: i for i, n in enumerate(noms)}
    etat = (
        df[df["obl"] > 0].groupby(["nom", "State"])["obl"].sum().reset_index()
        .sort_values("obl", ascending=False).drop_duplicates("nom").set_index("nom")["State"]
    )
    contractors = [{"id": idx[n], "name": n, "state": etat.get(n, "")} for n in noms]

    # --- flux (contractant, composant, FY) ---
    fl = df.groupby(["nom", "comp", "FY"])["obl"].sum().reset_index()
    fl = fl[fl["obl"] != 0]
    flows = [[idx[r.nom], r.comp, int(r.FY), int(r.obl)] for r in fl.itertuples()]

    # --- contrats : 10 plus gros par contractant ---
    def desc_principale(g):
        return g.loc[g["obl"].abs().idxmax(), "Description"] if len(g) else ""

    gc = df.groupby(["nom", "base", "comp"])
    tot_c = gc["obl"].sum().reset_index()
    tot_c = tot_c[tot_c["obl"] > 0].sort_values("obl", ascending=False)
    tot_c = tot_c.groupby("nom").head(N_CONTRATS)
    contracts = []
    for r in tot_c.itertuples():
        g = gc.get_group((r.nom, r.base, r.comp))
        par_fy = g.groupby("FY")["obl"].sum()
        par_fy = par_fy[par_fy != 0]
        centre = g.groupby("centre")["obl"].sum().abs().idxmax()
        contracts.append({
            "k": idx[r.nom], "n": r.base, "c": r.comp,
            "fy0": int(g["FY"].min()), "fy1": int(g["FY"].max()),
            "m": {str(int(k)): int(v) for k, v in par_fy.items()},
            "ctr": centre, "d": desc_principale(g)[:LONG_DESC],
        })

    out = {
        "meta": {
            "generated": dt.date.today().isoformat(), "fy0": a.fy0, "fy1": a.fy1,
            "source": "NASA NPDV via planetary-society/nasa-contracts (MIT)",
            "components": COMPOSANTS,
        },
        "contractors": contractors, "flows": flows, "contracts": contracts,
    }
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))

    # --- rapport de classification ---
    rap = (
        df.groupby(["base", "nom", "comp"])
        .agg(total=("obl", "sum"), description=("Description", lambda s: max(s, key=len)[:LONG_DESC]))
        .reset_index().sort_values("total", ascending=False)
        .rename(columns={"base": "contrat", "nom": "contractant", "comp": "composant"})
    )
    rap.to_csv(a.rapport, index=False, encoding="utf-8-sig")

    # --- résumé console ---
    taille = os.path.getsize(a.out)
    print()
    print(f"Lignes lues : {n_total} · lignes Artemis : {len(df)} · contrats : {df['base'].nunique()} · contractants : {len(noms)}")
    print(f"JSON : {a.out} ({taille / 1e6:.2f} Mo) · rapport : {a.rapport}")
    print("\nTotal par composant (M$) et principaux contractants :")
    pc = df.groupby(["comp", "nom"])["obl"].sum()
    for c in COMPOSANTS:
        if c["id"] not in pc.index.get_level_values(0):
            print(f"  {c['id']:<7} {0:>10,.0f}")
            continue
        s = pc[c["id"]].sort_values(ascending=False)
        top = ", ".join(f"{n} {v / 1e6:,.0f}" for n, v in s.head(3).items())
        print(f"  {c['id']:<7} {s.sum() / 1e6:>10,.0f}   {top}")
    print(f"  {'TOTAL':<7} {df['obl'].sum() / 1e6:>10,.0f}")
    t1826 = df[df["FY"] >= 2018]["obl"].sum()
    print(f"\nTotal FY2018-{a.fy1} : {t1826 / 1e9:,.1f} Md$")
    autres = pc.get("other", pd.Series(dtype="int64"))
    autres = autres[autres > 10e6].sort_values(ascending=False)
    print(f"\nContractants classés « other » > 10 M$ ({len(autres)}) — à vérifier :")
    for n, v in autres.items():
        print(f"  {v / 1e6:>8,.0f} M$  {n}")


if __name__ == "__main__":
    main()
