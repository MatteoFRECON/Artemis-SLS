// Textes de l'interface (FR par défaut, EN). Les noms de composants viennent de data/artemis.json (meta.components).

export const DICT = {
  fr: {
    title: "Artemis / SLS — supply chain",
    subtitle: "Contractants de la NASA regroupés par composant, d'après les contrats NPDV.",
    root: "Artemis / SLS",
    period: "Période (années fiscales)",
    periodTotal: "Total engagé :",
    counts: "{n} contractants · {l} liens",
    searchPh: "Rechercher un contractant…",
    notFound: "Aucun contractant visible ne correspond à « {q} ».",
    components: "Composants",
    all: "tout",
    none: "aucun",
    size: "Taille des nœuds",
    sizeAmount: "Montant engagé",
    sizeUniform: "Taille uniforme",
    warning: "Sommes engagées par année (obligations), hors sous-contrats et hors commandes < 25 000 $.",
    loading: "Chargement des données…",
    loadError: "Impossible de charger data/artemis.json. Servez la page avec « python -m http.server 8000 -d docs ».",
    engaged: "engagés",
    state: "État",
    byComponent: "Répartition par composant",
    topContracts: "Plus gros contrats sur la période",
    topContractors: "Principaux contractants",
    noContracts: "Aucun contrat détaillé sur cette période.",
    years: "FY",
    seeUsaspending: "Rechercher ce contrat sur USAspending",
    clickHint: "Cliquez sur un nœud pour le détail.",
    contractorsN: "{n} contractants",
    langSwitch: "EN",
    langTitle: "Switch to English",
    fold: "Replier / déplier le panneau",
    close: "Fermer",
    fyStart: "Année fiscale de début",
    fyEnd: "Année fiscale de fin",
    stateLbl: "État : {s}",
    info: "Légende, sources et méthode",
    legend: "Légende",
    lgRoot: "Programme Artemis / SLS (centre)",
    lgComp: "Composant de la fusée — couleur = composant",
    lgCtr: "Contractant — couleur = son plus gros composant, taille ∝ √montant",
    lgLink: "Lien contractant → composant, épaisseur ∝ montant",
    howto: "Glisser pour tourner, molette pour zoomer, clic droit pour déplacer. Cliquer sur un nœud pour le détail, dans le vide pour fermer.",
    sources: "Sources",
    via: "via",
    generated: "Données générées le",
    code: "Code source et méthode sur GitHub",
  },
  en: {
    title: "Artemis / SLS — supply chain",
    subtitle: "NASA contractors grouped by rocket component, from NPDV contract data.",
    root: "Artemis / SLS",
    period: "Period (fiscal years)",
    periodTotal: "Total obligated:",
    counts: "{n} contractors · {l} links",
    searchPh: "Search a contractor…",
    notFound: "No visible contractor matches “{q}”.",
    components: "Components",
    all: "all",
    none: "none",
    size: "Node size",
    sizeAmount: "Obligated amount",
    sizeUniform: "Uniform size",
    warning: "Amounts obligated per year, excluding subcontracts and orders under $25,000.",
    loading: "Loading data…",
    loadError: "Could not load data/artemis.json. Serve the page with “python -m http.server 8000 -d docs”.",
    engaged: "obligated",
    state: "State",
    byComponent: "Breakdown by component",
    topContracts: "Largest contracts in the period",
    topContractors: "Top contractors",
    noContracts: "No detailed contract in this period.",
    years: "FY",
    seeUsaspending: "Search this contract on USAspending",
    clickHint: "Click a node for details.",
    contractorsN: "{n} contractors",
    langSwitch: "FR",
    langTitle: "Passer en français",
    fold: "Collapse / expand the panel",
    close: "Close",
    fyStart: "Start fiscal year",
    fyEnd: "End fiscal year",
    stateLbl: "State: {s}",
    info: "Legend, sources & method",
    legend: "Legend",
    lgRoot: "Artemis / SLS program (center)",
    lgComp: "Rocket component — colour = component",
    lgCtr: "Contractor — colour = its largest component, size ∝ √amount",
    lgLink: "Contractor → component link, width ∝ amount",
    howto: "Drag to rotate, scroll to zoom, right-drag to pan. Click a node for details, click empty space to close.",
    sources: "Sources",
    via: "via",
    generated: "Data generated on",
    code: "Source code & method on GitHub",
  },
};

const KEY = "artemis-lang";
let lang = (() => {
  const saved = localStorage.getItem(KEY);
  if (saved === "fr" || saved === "en") return saved;
  return (navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en";
})();

export const getLang = () => lang;
export function setLang(l) {
  lang = l;
  localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
}

export function t(key, vars = {}) {
  const s = DICT[lang][key] ?? DICT.fr[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

/** Locale Intl de la langue courante. */
export const locale = () => (lang === "fr" ? "fr-FR" : "en-US");

/** Nombre entier avec séparateurs selon la langue. */
export const fmtInt = (n) => n.toLocaleString(locale());

/** Date ISO (AAAA-MM-JJ) -> date longue. */
export const fmtDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString(locale(), { year: "numeric", month: "long", day: "numeric" });

/** Nom d'un composant dans la langue courante. */
export const compName = (c) => c[lang] || c.fr;

/** Montant en $ -> « 1,2 Md$ » / « $1.2B ». */
export function fmtMoney(v) {
  const fr = lang === "fr";
  const loc = locale();
  const a = Math.abs(v);
  let n, unit;
  if (a >= 1e9) { n = v / 1e9; unit = fr ? " Md$" : "B"; }
  else if (a >= 1e6) { n = v / 1e6; unit = fr ? " M$" : "M"; }
  else if (a >= 1e3) { n = v / 1e3; unit = fr ? " k$" : "K"; }
  else { n = v; unit = fr ? " $" : ""; }
  const digits = Math.abs(n) >= 100 || unit === (fr ? " $" : "") ? 0 : 1;
  const s = n.toLocaleString(loc, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return fr ? s + unit : (v < 0 ? "-$" + s.replace("-", "") : "$" + s) + unit;
}

/** Applique les textes statiques (attributs data-i18n / data-i18n-ph). */
export function applyStatic(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
  document.title = t("title");
  document.documentElement.lang = lang;
}
