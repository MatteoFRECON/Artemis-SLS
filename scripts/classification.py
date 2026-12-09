"""Règles de filtrage, de classement par composant et de normalisation des noms (PLAN §5.2-5.5)."""
import re

COMPOSANTS = [
    {"id": "core", "fr": "Étage central", "en": "Core stage", "color": "#7F77DD"},
    {"id": "rs25", "fr": "Moteurs RS-25", "en": "RS-25 engines", "color": "#D85A30"},
    {"id": "boost", "fr": "Boosters à poudre", "en": "Solid rocket boosters", "color": "#BA7517"},
    {"id": "upper", "fr": "Étage supérieur (ICPS, EUS, RL10)", "en": "Upper stage (ICPS, EUS, RL10)", "color": "#D4537E"},
    {"id": "orion", "fr": "Capsule Orion", "en": "Orion spacecraft", "color": "#378ADD"},
    {"id": "hls", "fr": "Atterrisseur lunaire (HLS)", "en": "Human Landing System", "color": "#1D9E75"},
    {"id": "ground", "fr": "Sol, essais et lancement", "en": "Ground systems, test & launch", "color": "#639922"},
    {"id": "suits", "fr": "Combinaisons spatiales", "en": "Spacesuits (xEVA)", "color": "#E24B4A"},
    {"id": "other", "fr": "Ingénierie et support Artemis", "en": "Artemis engineering & support", "color": "#888780"},
]

FILTRE = re.compile(
    r"\bSLS\b|SPACE LAUNCH SYSTEM|ARTEMIS|\bORION\b|\bMPCV\b|HUMAN LANDING SYSTEM|\bHLS\b|"
    r"\bRS-?25\b|\bICPS\b|INTERIM CRYOGENIC|EXPLORATION UPPER STAGE|EXPLORATION GROUND SYSTEMS|"
    r"MOBILE LAUNCHER|XEVA|EXPLORATION EXTRAVEHICULAR|CORE STAGE",
    re.I,
)
ARES_I = re.compile(r"\bARES I\b", re.I)
# Pré-filtre rapide : sous-chaînes dont au moins une est nécessaire pour que FILTRE corresponde.
# (les regex à alternatives multiples sont lentes sur ~570 000 descriptions)
_JETONS = ("SLS", "SPACE LAUNCH SYSTEM", "ARTEMIS", "ORION", "MPCV", "HUMAN LANDING SYSTEM", "HLS",
           "RS25", "RS-25", "ICPS", "INTERIM CRYOGENIC", "EXPLORATION UPPER STAGE",
           "EXPLORATION GROUND SYSTEMS", "MOBILE LAUNCHER", "XEVA", "EXPLORATION EXTRAVEHICULAR", "CORE STAGE")

CONTRATS_FORCES = {
    "NNM07AB03C": "core",
    "80MSFC20C0052": "core",
    "NNM07AA75C": "boost",
    "NNM16AA02C": "rs25",
    "NNM12AA82C": "upper",
    "NNM16AA12C": "upper",
    "NNJ06TA25C": "orion",
    "NNK13MA14C": "ground",
    "80KSC019C0013": "ground",
}

REGLES = [
    ("upper", r"EXPLORATION UPPER STAGE|\bEUS\b|\bICPS\b|INTERIM CRYOGENIC|\bRL-?10\b|CENTAUR"),
    ("rs25", r"\bRS-?25\b"),
    ("boost", r"SOLID ROCKET BOOSTER|\bSRB\b|BOOSTER OBSOLESCENCE|\bBOLE\b|FIVE SEGMENT"),
    ("hls", r"HUMAN LANDING SYSTEM|\bHLS\b|LUNAR LANDER"),
    ("suits", r"XEVA|EXTRAVEHICULAR|SPACESUIT|SPACE SUIT|\bEVA\b"),
    ("orion", r"\bORION\b|\bMPCV\b|MULTI-PURPOSE CREW VEHICLE"),
    ("ground", r"EXPLORATION GROUND SYSTEMS|\bEGS\b|MOBILE LAUNCHER|\bML-?2\b|LAUNCH PAD|PAD 39|\bLC-?39|"
               r"CRAWLER|VEHICLE ASSEMBLY BUILDING|\bVAB\b|STENNIS|B-?2 TEST STAND|\bTOSC\b"),
    ("core", r"CORE STAGE"),
]
REGLES = [(c, re.compile(r, re.I)) for c, r in REGLES]

NOMS = [
    (r"BOEING", "Boeing"),
    # Ajouts au §5.5 : Pratt & Whitney Rocketdyne (racheté par Aerojet en 2013) et
    # Orbital Sciences (fusionné dans Orbital ATK, puis Northrop) ; doublons de noms vus au J1.
    (r"AEROJET|L3HARRIS|PRATT (?:AND|&) WHITNEY ROCKETDYNE", "Aerojet Rocketdyne (L3Harris)"),
    (r"ATK LAUNCH|ORBITAL ATK|ORBITAL SCIENCES|ALLIANT TECH|NORTHROP GRUMMAN", "Northrop Grumman (ex-ATK)"),
    (r"^(?:THE )?AEROSPACE CORP", "The Aerospace Corporation"),
    (r"^SAUER\b", "Sauer"),
    (r"BLUE ORIGIN", "Blue Origin"),
    (r"LOCKHEED MARTIN", "Lockheed Martin"),
    (r"SPACE EXPLORATION TECHNOLOGIES", "SpaceX"),
    (r"UNITED LAUNCH", "United Launch Alliance"),
    (r"JACOBS", "Jacobs"),
    (r"BECHTEL", "Bechtel"),
    (r"CALIFORNIA INSTITUTE OF TECHNOLOGY", "Caltech / JPL"),
    (r"REGENTS OF THE UNIVERSITY OF COLORADO", "University of Colorado"),
    (r"BOOZ ALLEN", "Booz Allen Hamilton"),
    (r"REYNOLDS SMITH|RS&H", "RS&H"),
]
NOMS = [(re.compile(r), n) for r, n in NOMS]
SUFFIXES = re.compile(
    r"(?:[\s,]+(?:THE|INC|INCORPORATED|LLC|L\.L\.C|CORP|CORPORATION|CO|COMPANY|LTD|LP|L\.P)\.?)+\s*$"
)
PETITS_MOTS = {"OF", "AND", "THE", "FOR", "AT", "IN", "DE", "ON"}


def contrat_base(numero):
    """Premier mot de « Contract/Mod Number »."""
    return str(numero or "").strip().split(" ")[0].upper()


def est_artemis(base, desc):
    """§5.2 : la ligne fait-elle partie du périmètre Artemis / SLS ?"""
    desc = desc or ""
    if base in CONTRATS_FORCES:
        return True
    haut = desc.upper()
    if not any(j in haut for j in _JETONS):
        return False
    if not FILTRE.search(desc):
        return False
    return not ARES_I.search(desc)


def classer(base, desc):
    """§5.3 puis §5.4 : composant d'une ligne de contrat."""
    desc = desc or ""
    if base == "NNM07AB03C" and re.search(r"EXPLORATION UPPER STAGE", desc, re.I):
        return "upper"
    if base in CONTRATS_FORCES:
        return CONTRATS_FORCES[base]
    for comp, rx in REGLES:
        if rx.search(desc):
            return comp
    return "other"


def _titre(mot):
    if not mot:
        return mot
    if any(ch.isdigit() for ch in mot) or ("&" in mot and len(mot) <= 5):
        return mot
    if re.fullmatch(r"(?:[A-Z]\.)+[A-Z]?\.?,?", mot):  # initiales : J.P. -> J.P.
        return mot
    return "-".join(p[:1].upper() + p[1:].lower() for p in mot.split("-"))


def nom_propre(nom):
    """§5.5 : nom affiché d'un contractant."""
    brut = re.sub(r"\s+", " ", str(nom or "").strip().upper())
    for rx, affiche in NOMS:
        if rx.search(brut):
            return affiche
    n = re.sub(r"^THE\s+", "", brut)
    n = SUFFIXES.sub("", n).strip(" ,.")
    if not n:
        n = brut
    mots = n.split(" ")
    out = [_titre(m) if (i == 0 or m not in PETITS_MOTS) else m.lower() for i, m in enumerate(mots)]
    return " ".join(out)
