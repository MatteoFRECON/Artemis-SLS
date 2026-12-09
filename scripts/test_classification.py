"""Tests unitaires : python -m unittest discover -s scripts -v"""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from classification import CONTRATS_FORCES, classer, contrat_base, est_artemis, nom_propre  # noqa: E402


class ContratsForces(unittest.TestCase):
    """Les 9 contrats de la table §5.3, avec des descriptions réelles (souvent trompeuses)."""

    CAS = [
        ("NNM07AB03C", "PROVIDE DEVELOPMENTAL HARDWARE AND TEST ARTICLES, AND MANUFACTURE AND ASSEMBLE ARES I UPPER STAGES.", "core"),
        ("80MSFC20C0052", "SPACE LAUNCH SYSTEM (SLS) STAGES PRODUCTION AND EVOLUTION CONTRACT (SPEC), CORE STAGE 3 & 4 PRODUCTION AND MATERIALS, CS 5 & 6 MATERIALS, EXPLORATION UPPER STAGE 2 & 3", "core"),
        ("NNM07AA75C", "COVID-19 FIRST DDT AND E, ARES I-X, AND FLIGHT TESTS.  FIRST STAGE WILL BE A FIVE SEGMENT, SOLID ROCKET BOOSTER", "boost"),
        ("NNM16AA02C", "IGF::CT::IGF RS-25 PRODUCTION RESTART TO BE UNDERTAKEN BY THE CONTRACTOR", "rs25"),
        ("NNM12AA82C", "INTERIM CRYOGENIC PROPULSION STAGE FOR SLS", "upper"),
        ("NNM16AA12C", "EO14042 EXPLORATION UPPER STAGE ENGINES: MSFC WILL PROCURE TEN (10) RL10 FLIGHT ENGINES", "upper"),
        ("NNJ06TA25C", "DESCRIPTION OF REQUIREMENT:(LIMIT 250 CHARACTERS)CURRENT: 40EO14042 ORION CREW EXPLORATION VEHICLE CONTRACT.", "orion"),
        ("NNK13MA14C", "THE TEST AND OPERATIONS SUPPORT CONTRACT (TOSC) IS A COST-PLUS-AWARD-FEE CONTRACT", "ground"),
        ("80KSC019C0013", "DESIGN AND CONSTRUCTION OF THE NASA SPACE LAUNCH SYSTEM (SLS) MOBILE LAUNCHER 2 (ML2).", "ground"),
    ]

    def test_les_9_contrats(self):
        self.assertEqual(len({c[0] for c in self.CAS}), 9)
        self.assertEqual({c[0] for c in self.CAS}, set(CONTRATS_FORCES))
        for base, desc, attendu in self.CAS:
            with self.subTest(base=base):
                self.assertEqual(classer(base, desc), attendu)
                self.assertTrue(est_artemis(base, desc), "contrat forcé gardé même s'il mentionne ARES I")

    def test_forces_sans_mot_cle(self):
        self.assertTrue(est_artemis("NNM07AB03C", "INCREMENTAL FUNDING"))
        self.assertEqual(classer("NNM07AB03C", "INCREMENTAL FUNDING"), "core")

    def test_exception_eus_boeing(self):
        self.assertEqual(classer("NNM07AB03C", "INCREMENTAL FUNDING / INCREASE FOR CLIN 10, EXPLORATION UPPER STAGE"), "upper")


class Regles(unittest.TestCase):
    def test_hls(self):
        d = "EO14042 WORK REQUIRED FOR THE DESIGN, DEVELOPMENT ... OF THE HUMAN LANDING SYSTEM (HLS) INTEGRATED LANDER."
        self.assertTrue(est_artemis("80MSFC20C0034", d))
        self.assertEqual(classer("80MSFC20C0034", d), "hls")

    def test_suits(self):
        d = "EXPLORATION EXTRAVEHICULAR ACTIVITY SERVICE (XEVAS) ARTEMIS PROGRAM"
        self.assertEqual(classer("80JSC022FA103", d), "suits")

    def test_ground(self):
        d = "KENNEDY EXPLORATION GROUND SYSTEMS (EGS) PROGRAM (LX) SUPPORT SERVICES CONTRACT THREE (KLXS III)."
        self.assertEqual(classer("80KSC019C0016", d), "ground")

    def test_core_hors_boeing(self):
        d = "THIS DELIVERY ORDER SUPPORTS THE MSFC, SPACE LAUNCH SYSTEMS (SLS) PROGRAM, STAGES ELEMENT OFFICE, CORE STAGE (CS) PATHFINDER"
        self.assertEqual(classer("NNM16AB80D", d), "core")

    def test_ordre_upper_avant_core(self):
        d = "MOBILE LAUNCHER 2 (ML-2) EXPLORATION UPPER STAGE UMBILICAL (EUSU) FABRICATION"
        self.assertEqual(classer("80KSC019F0229", d), "upper")

    def test_other(self):
        d = "NEW TASK ORDER FOR SUPPORT OF THE SPACE LAUNCH SYSTEM (SLS) SPACECRAFT/PAYLOAD INTEGRATION AND EVOLUTION OFFICE (SPIE)"
        self.assertTrue(est_artemis("80MSFC19F0225", d))
        self.assertEqual(classer("80MSFC19F0225", d), "other")

    def test_hors_perimetre(self):
        self.assertFalse(est_artemis("NNX00AA00A", "MARS SAMPLE RETURN STUDY"))
        self.assertFalse(est_artemis("NNX00AA00A", "ARES I UPPER STAGE CORE STAGE TOOLING"))  # reste Constellation
        self.assertFalse(est_artemis("NNX00AA00A", "SLSQP OPTIMISATION"))  # \bSLS\b

    def test_contrat_base(self):
        self.assertEqual(contrat_base("NNM07AB03C Modification 211"), "NNM07AB03C")
        self.assertEqual(contrat_base("80LARC23F0007 Modification 0 (Base Record)"), "80LARC23F0007")


class Noms(unittest.TestCase):
    def test_regroupements(self):
        groupes = {
            "Boeing": ["THE BOEING COMPANY", "BOEING COMPANY, THE"],
            "Aerojet Rocketdyne (L3Harris)": ["AEROJET ROCKETDYNE OF DE, INC", "AEROJET ROCKETDYNE, INC.", "L3HARRIS TECHNOLOGIES, INC.", "PRATT & WHITNEY ROCKETDYNE, INC."],
            "Northrop Grumman (ex-ATK)": ["ATK LAUNCH SYSTEMS INCORPORATED", "NORTHROP GRUMMAN SYSTEMS CORPORATION", "ORBITAL ATK, INC."],
            "Blue Origin": ["BLUE ORIGIN LLC", "BLUE ORIGIN MANUFACTURING, LLC", "BLUE ORIGIN FEDERATION, LLC"],
            "SpaceX": ["SPACE EXPLORATION TECHNOLOGIES CORP."],
            "Lockheed Martin": ["LOCKHEED MARTIN CORPORATION"],
        }
        for attendu, bruts in groupes.items():
            for b in bruts:
                with self.subTest(brut=b):
                    self.assertEqual(nom_propre(b), attendu)

    def test_suffixes_et_casse(self):
        self.assertEqual(nom_propre("DYNETICS, INC."), "Dynetics")
        self.assertEqual(nom_propre("THE AEROSPACE CORPORATION"), "The Aerospace Corporation")
        self.assertEqual(nom_propre("AIR PRODUCTS AND CHEMICALS, INC."), "Air Products and Chemicals")
        self.assertEqual(nom_propre("J.P. DONOVAN CONSTRUCTION, INC."), "J.P. Donovan Construction")


class DonneesGenerees(unittest.TestCase):
    """Contrôle du JSON produit, s'il existe : un seul nom par grand groupe industriel."""

    CHEMIN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs", "data", "artemis.json")

    @unittest.skipUnless(os.path.exists(CHEMIN), "docs/data/artemis.json absent")
    def test_pas_de_doublons(self):
        import json
        with open(self.CHEMIN, encoding="utf-8") as f:
            noms = [c["name"] for c in json.load(f)["contractors"]]
        for mot in ("BOEING", "NORTHROP", "AEROJET", "BLUE ORIGIN", "LOCKHEED"):
            with self.subTest(mot=mot):
                self.assertEqual(len([n for n in noms if mot in n.upper()]), 1, [n for n in noms if mot in n.upper()])


if __name__ == "__main__":
    unittest.main()
