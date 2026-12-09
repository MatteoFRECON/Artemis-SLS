// Graphe 3D de la supply chain Artemis / SLS.
// Données : data/artemis.json (produit par scripts/build_data.py).
import SpriteText from "three-spritetext";
import { t, compName, fmtMoney, fmtInt, fmtDate, applyStatic, getLang, setLang } from "./i18n.js?v=7";

const N_LABELS = 20;        // contractants avec une étiquette permanente
const N_CONTRACTS = 6;      // contrats listés dans le panneau
const N_COMP_TOP = 10;      // contractants listés pour un composant
const DIM = "rgba(60,66,84,0.12)"; // nœuds hors surbrillance (transparents)

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------------------------------------------------------------- état
const S = {
  data: null,
  comps: [],            // meta.components
  compById: {},
  active: new Set(),    // composants cochés
  sizeMode: "amount",
  fy0: 0, fy1: 0,
  nodes: new Map(),     // cache des objets nœuds (garde les positions)
  graph: { nodes: [], links: [] },
  neighbors: new Map(), // id -> Set(id)
  highlight: null,      // Set d'ids en surbrillance, ou null
  selected: null,       // id du nœud affiché dans le panneau
  labeled: new Set(),   // ids ayant une étiquette
  sprites: new Map(),   // id -> SpriteText
};

let Graph;

// ---------------------------------------------------------------- agrégation
/** Totaux par (contractant, composant) sur la période, composants actifs seulement. */
function aggregate() {
  const per = new Map(); // k -> Map(comp -> montant)
  for (const [k, c, fy, v] of S.data.flows) {
    if (fy < S.fy0 || fy > S.fy1) continue;
    let m = per.get(k);
    if (!m) per.set(k, (m = new Map()));
    m.set(c, (m.get(c) || 0) + v);
  }
  return per;
}

function getNode(id, init) {
  let n = S.nodes.get(id);
  if (!n) { n = { id, ...init }; S.nodes.set(id, n); }
  return n;
}

/** Recalcule nœuds et liens (filtres + période), en réutilisant les objets existants. */
function rebuild() {
  const per = aggregate();
  const nodes = [], links = [];
  const compTotal = Object.fromEntries(S.comps.map((c) => [c.id, 0]));
  const ctrNodes = [];

  for (const [k, m] of per) {
    const ctr = S.data.contractors[k];
    const byComp = [];
    for (const [c, v] of m) if (v > 0) byComp.push([c, v]);
    const visible = byComp.filter(([c]) => S.active.has(c));
    for (const [c, v] of byComp) compTotal[c] += v;
    if (!visible.length) continue;
    visible.sort((a, b) => b[1] - a[1]);
    const total = visible.reduce((s, [, v]) => s + v, 0);
    const n = getNode("k" + k, { type: "ctr", k, name: ctr.name });
    Object.assign(n, { total, byComp: visible, color: S.compById[visible[0][0]].color });
    ctrNodes.push(n);
    for (const [c, v] of visible) links.push({ source: "c:" + c, target: n.id, value: v, color: S.compById[c].color });
  }

  const root = getNode("root", { type: "root" });
  root.name = t("root");
  root.color = "#ffffff";
  root.fx = 0; root.fy = 0; root.fz = 0;

  let grand = 0;
  for (const c of S.comps) {
    if (!S.active.has(c.id)) continue;
    const n = getNode("c:" + c.id, { type: "comp", comp: c.id });
    n.name = compName(c);
    n.color = c.color;
    n.total = compTotal[c.id];
    grand += n.total;
    nodes.push(n);
    links.push({ source: "root", target: n.id, value: n.total, color: c.color, trunk: true });
  }
  root.total = grand;
  nodes.unshift(root);
  nodes.push(...ctrNodes);

  // tailles : rayon ∝ √montant, avec un minimum visible
  const maxV = Math.max(1, ...nodes.filter((n) => n.type !== "root").map((n) => n.total));
  const maxL = Math.max(1, ...links.map((l) => l.value));
  for (const n of nodes) {
    let r;
    if (n.type === "root") r = 9;
    else if (S.sizeMode === "uniform") r = n.type === "comp" ? 6 : 2.5;
    else r = Math.max(n.type === "comp" ? 4 : 1.3, 16 * Math.sqrt(Math.max(0, n.total) / maxV));
    n.r = r;
    n.val = r * r * r; // 3d-force-graph : rayon = nodeRelSize · ∛val, avec nodeRelSize = 1
  }
  for (const l of links) {
    // liens fins = simples lignes (beaucoup moins coûteux que des cylindres)
    const w = S.sizeMode === "uniform" ? 0 : 3.5 * Math.sqrt(l.value / maxL);
    l.width = w < 0.6 ? 0 : w;
  }

  // étiquettes : racine, composants et les N plus gros contractants
  S.labeled = new Set(["root", ...nodes.filter((n) => n.type === "comp").map((n) => n.id)]);
  [...ctrNodes].sort((a, b) => b.total - a.total).slice(0, N_LABELS).forEach((n) => S.labeled.add(n.id));

  // voisins (pour la surbrillance)
  S.neighbors = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
  for (const l of links) {
    S.neighbors.get(l.source).add(l.target);
    S.neighbors.get(l.target).add(l.source);
  }

  S.graph = { nodes, links };
  S.ctrTotal = ctrNodes.reduce((s, n) => s + n.total, 0);
  S.per = per;

  if (S.highlight && !S.neighbors.has(S.selected)) { S.highlight = null; S.selected = null; closeDetail(); }
  else if (S.selected) S.highlight = S.neighbors.get(S.selected);

  Graph.graphData(S.graph);
  S.sprites.clear();
  Graph.nodeThreeObject(Graph.nodeThreeObject()); // régénère les étiquettes
  updateSidebar();
  if (S.selected) showDetail(S.nodes.get(S.selected));
}

// ---------------------------------------------------------------- graphe
function makeLabel(n) {
  if (!S.labeled.has(n.id)) return null;
  const h = n.type === "root" ? 7 : n.type === "comp" ? 4.5 : 3;
  const s = new SpriteText(n.name, h, n.type === "ctr" ? "#d6d9e2" : "#ffffff");
  s.fontFace = "system-ui, Segoe UI, sans-serif";
  s.fontWeight = n.type === "ctr" ? "normal" : "bold";
  s.material.depthWrite = false;
  s.position.y = n.r + h * 0.9;
  s.material.transparent = true;
  s.material.opacity = isLit(n.id) ? 1 : 0.15;
  S.sprites.set(n.id, s);
  return s;
}

const isLit = (id) => !S.highlight || S.highlight.has(id);
const linkLit = (l) => !S.highlight || (S.highlight.has(l.source.id ?? l.source) && S.highlight.has(l.target.id ?? l.target)
  && (S.selected === (l.source.id ?? l.source) || S.selected === (l.target.id ?? l.target)));

function tooltip(n) {
  if (n.type === "root") return `<b>${esc(n.name)}</b><br>${fmtMoney(n.total)} ${t("engaged")}`;
  return `<b>${esc(n.name)}</b><br>${fmtMoney(n.total)} ${t("engaged")}`;
}

function initGraph() {
  Graph = ForceGraph3D()($("#graph"))
    .backgroundColor("#0b0e17")
    .showNavInfo(false)
    .nodeRelSize(1)
    .nodeVal("val")
    .nodeResolution(10)
    .nodeOpacity(0.92)
    .nodeColor((n) => (isLit(n.id) ? n.color : DIM))
    .nodeLabel(tooltip)
    .nodeThreeObjectExtend(true)
    .nodeThreeObject(makeLabel)
    .linkColor((l) => (linkLit(l) ? l.color : "rgba(40,44,58,0.25)"))
    .linkOpacity(0.45)
    .linkWidth((l) => l.width)
    .linkResolution(4)
    .onNodeClick((n) => select(n, false))
    .onBackgroundClick(() => { clearSelection(); })
    .onEngineStop(() => { if (!S.fitted) { S.fitted = true; fitView(800); } })
    .cooldownTicks(300)
    .cooldownTime(4000)
    .warmupTicks(30);

  Graph.d3Force("link")
    .distance((l) => (l.trunk ? 120 : 30))
    .strength((l) => (l.trunk ? 1 : 0.6));
  Graph.d3Force("charge").strength(-45);

  window.addEventListener("resize", () => Graph.width(innerWidth).height(innerHeight));
}

/** Cadre tout le graphe (zoomToFit se trompe à cause des étiquettes sprite). */
function fitView(ms = 0) {
  const R = Math.max(50, ...S.graph.nodes.map((n) => Math.hypot(n.x || 0, n.y || 0, n.z || 0) + n.r));
  const fov = (Graph.camera().fov * Math.PI) / 180;
  const dist = (R / Math.sin(fov / 2)) * 0.95;
  Graph.cameraPosition({ x: 0, y: 0, z: dist }, { x: 0, y: 0, z: 0 }, ms);
}

function refreshColors() {
  Graph.nodeColor(Graph.nodeColor()).linkColor(Graph.linkColor());
  for (const [id, sp] of S.sprites) sp.material.opacity = isLit(id) ? 1 : 0.15;
}

function select(n, fly) {
  S.selected = n.id;
  S.highlight = S.neighbors.get(n.id);
  refreshColors();
  showDetail(n);
  if (fly) { S.fitted = true; flyTo(n); } // pas de recadrage automatique après un vol
}

function clearSelection() {
  S.selected = null;
  S.highlight = null;
  refreshColors();
  closeDetail();
}

function flyTo(n) {
  // garde la direction de vue actuelle : la caméra recule depuis le nœud vers sa position courante
  const cam = Graph.cameraPosition();
  const p = { x: n.x || 0, y: n.y || 0, z: n.z || 0 };
  let d = { x: cam.x - p.x, y: cam.y - p.y, z: cam.z - p.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const dist = 45 + n.r * 6;
  d = { x: (d.x / len) * dist, y: (d.y / len) * dist, z: (d.z / len) * dist };
  Graph.cameraPosition({ x: p.x + d.x, y: p.y + d.y, z: p.z + d.z }, p, 1200);
}

// ---------------------------------------------------------------- panneau gauche
function buildSidebar() {
  const { fy0, fy1 } = S.data.meta;
  for (const id of ["#fy0", "#fy1"]) Object.assign($(id), { min: fy0, max: fy1 });
  $("#fy0").value = S.fy0;
  $("#fy1").value = S.fy1;

  const ul = $("#comps");
  ul.innerHTML = "";
  for (const c of S.comps) {
    const li = document.createElement("li");
    li.dataset.comp = c.id;
    li.innerHTML = `<label><input type="checkbox" checked><span class="swatch" style="background:${c.color}"></span>
      <span class="name"></span></label><span class="amt"></span>`;
    li.querySelector("input").addEventListener("change", (e) => {
      e.target.checked ? S.active.add(c.id) : S.active.delete(c.id);
      rebuild();
    });
    ul.append(li);
  }

  $("#all").onclick = () => { S.comps.forEach((c) => S.active.add(c.id)); rebuild(); };
  $("#none").onclick = () => { S.active.clear(); rebuild(); };
  document.querySelectorAll('input[name="size"]').forEach((r) =>
    r.addEventListener("change", () => { S.sizeMode = r.value; rebuild(); }));

  // double curseur : libellé à chaque mouvement, recalcul au relâchement
  const onInput = (e) => {
    let a = +$("#fy0").value, b = +$("#fy1").value;
    if (a > b) { if (e.target.id === "fy0") $("#fy1").value = b = a; else $("#fy0").value = a = b; }
    $("#fy-label").textContent = a === b ? `FY${a}` : `FY${a} – FY${b}`;
    // le curseur du dessus doit rester attrapable quand les deux se touchent
    const mid = (+$("#fy0").min + +$("#fy0").max) / 2;
    $("#fy0").style.zIndex = a === b && a > mid ? 3 : 1;
  };
  const onChange = () => {
    S.fy0 = +$("#fy0").value; S.fy1 = +$("#fy1").value;
    rebuild();
  };
  for (const id of ["#fy0", "#fy1"]) {
    $(id).addEventListener("input", onInput);
    $(id).addEventListener("change", onChange);
  }
  onInput({ target: $("#fy0") });

  // recherche
  const search = $("#search");
  search.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const q = search.value.trim().toLowerCase();
    if (!q) return;
    const ctrs = S.graph.nodes.filter((n) => n.type !== "root");
    const n = ctrs.find((n) => n.name.toLowerCase() === q)
      || ctrs.find((n) => n.name.toLowerCase().startsWith(q))
      || ctrs.find((n) => n.name.toLowerCase().includes(q));
    if (n) { select(n, true); search.blur(); }
    else { search.setCustomValidity(t("notFound", { q: search.value })); search.reportValidity(); }
  });
  search.addEventListener("input", () => search.setCustomValidity(""));
  // choisir une suggestion dans la liste vaut validation
  search.addEventListener("change", () => {
    if (S.graph.nodes.some((n) => n.name === search.value))
      search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  });

  $("#close").onclick = clearSelection;

  // FR / EN : textes statiques, noms des nœuds, étiquettes 3D, panneaux
  $("#lang").onclick = () => {
    setLang(getLang() === "fr" ? "en" : "fr");
    applyLang();
    rebuild();
  };

  // repli du panneau (utile sur mobile)
  $("#fold").onclick = () => {
    const folded = $("#left").classList.toggle("folded");
    $("#fold").setAttribute("aria-expanded", String(!folded));
  };
  if (matchMedia("(max-width: 760px)").matches) $("#fold").click();
}

function applyLang() {
  applyStatic();
  $("#gen-date").textContent = fmtDate(S.data.meta.generated);
}

function updateSidebar() {
  $("#total").textContent = fmtMoney(S.ctrTotal);
  const nCtr = S.graph.nodes.filter((n) => n.type === "ctr").length;
  $("#counts").textContent = t("counts", { n: fmtInt(nCtr), l: fmtInt(S.graph.links.length) });
  for (const li of $("#comps").children) {
    const c = S.compById[li.dataset.comp];
    const on = S.active.has(c.id);
    li.classList.toggle("off", !on);
    li.querySelector("input").checked = on;
    li.querySelector(".name").textContent = compName(c);
    let tot = 0;
    for (const m of S.per.values()) { const v = m.get(c.id); if (v > 0) tot += v; }
    li.querySelector(".amt").textContent = fmtMoney(tot);
  }
  const names = S.graph.nodes.filter((n) => n.type === "ctr").map((n) => n.name).sort((a, b) => a.localeCompare(b));
  $("#names").innerHTML = names.map((n) => `<option value="${esc(n)}">`).join("");
}

// ---------------------------------------------------------------- panneau de détail
function bars(items, onClick) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return `<ul class="bars">${items.map((i, idx) => `
    <li${onClick ? ` class="link" data-i="${idx}"` : ""}>
      <div class="lbl"><span>${esc(i.label)}</span><span>${fmtMoney(i.value)}</span></div>
      <div class="bar"><i style="width:${(100 * i.value / max).toFixed(1)}%;background:${i.color}"></i></div>
    </li>`).join("")}</ul>`;
}

/** Montant d'un contrat sur la période choisie, et ses années actives. */
function contractInPeriod(c) {
  let sum = 0; const yrs = [];
  for (const [fy, v] of Object.entries(c.m)) {
    if (+fy >= S.fy0 && +fy <= S.fy1) { sum += v; if (v) yrs.push(+fy); }
  }
  return { sum, a: Math.min(...yrs), b: Math.max(...yrs) };
}

function showDetail(n) {
  const body = $("#detail-body");
  let html = "";
  let clickable = null;

  if (n.type === "ctr") {
    const ctr = S.data.contractors[n.k];
    const all = [...(S.per.get(n.k) || [])].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const total = all.reduce((s, [, v]) => s + v, 0);
    const contracts = S.data.contracts
      .filter((c) => c.k === n.k)
      .map((c) => ({ c, ...contractInPeriod(c) }))
      .filter((x) => x.sum > 0)
      .sort((a, b) => b.sum - a.sum)
      .slice(0, N_CONTRACTS);
    html = `<h3>${esc(n.name)}</h3>
      <div class="kv">${ctr.state ? `${esc(t("stateLbl", { s: ctr.state }))} · ` : ""}FY${S.fy0}–FY${S.fy1}</div>
      <div class="big">${fmtMoney(total)} <span class="muted small">${t("engaged")}</span></div>
      <h2>${t("byComponent")}</h2>
      ${bars(all.map(([c, v]) => ({ label: compName(S.compById[c]), value: v, color: S.compById[c].color })))}
      <h2>${t("topContracts")}</h2>
      ${contracts.length ? `<ul class="contracts">${contracts.map(({ c, sum, a, b }) => `
        <li>
          <div class="top">
            <span class="num"><span class="dot" style="background:${S.compById[c.c].color}"></span>
              <a href="https://www.usaspending.gov/keyword_search/${encodeURIComponent(c.n)}" target="_blank" rel="noopener" title="${esc(t("seeUsaspending"))}">${esc(c.n)}</a></span>
            <strong>${fmtMoney(sum)}</strong>
          </div>
          <div class="meta">${esc(c.ctr)} · ${t("years")}${a}${b > a ? "–" + b : ""} · ${esc(compName(S.compById[c.c]))}</div>
          <div class="desc">${esc(c.d.length > 160 ? c.d.slice(0, 160) + "…" : c.d)}</div>
        </li>`).join("")}</ul>` : `<p class="muted">${t("noContracts")}</p>`}`;
  } else if (n.type === "comp") {
    const top = S.graph.nodes
      .filter((x) => x.type === "ctr")
      .map((x) => ({ node: x, value: x.byComp.find(([c]) => c === n.comp)?.[1] || 0 }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
    clickable = top.slice(0, N_COMP_TOP).map((x) => x.node);
    html = `<h3><span class="dot" style="background:${n.color}"></span>${esc(n.name)}</h3>
      <div class="kv">${t("contractorsN", { n: fmtInt(top.length) })} · FY${S.fy0}–FY${S.fy1}</div>
      <div class="big">${fmtMoney(n.total)} <span class="muted small">${t("engaged")}</span></div>
      <h2>${t("topContractors")}</h2>
      ${bars(top.slice(0, N_COMP_TOP).map((x) => ({ label: x.node.name, value: x.value, color: n.color })), true)}`;
  } else {
    const comps = S.graph.nodes.filter((x) => x.type === "comp").sort((a, b) => b.total - a.total);
    clickable = comps;
    html = `<h3>${esc(n.name)}</h3>
      <div class="kv">FY${S.fy0}–FY${S.fy1}</div>
      <div class="big">${fmtMoney(n.total)} <span class="muted small">${t("engaged")}</span></div>
      <h2>${t("byComponent")}</h2>
      ${bars(comps.map((x) => ({ label: x.name, value: x.total, color: x.color })), true)}
      <p class="muted small">${t("clickHint")}</p>`;
  }

  body.innerHTML = html;
  if (clickable) body.querySelectorAll(".bars li.link").forEach((li) => {
    li.onclick = () => select(clickable[+li.dataset.i], true);
  });
  $("#detail").hidden = false;
}

function closeDetail() { $("#detail").hidden = true; }

// ---------------------------------------------------------------- démarrage
async function main() {
  applyStatic();
  try {
    const res = await fetch("data/artemis.json");
    if (!res.ok) throw new Error(res.status);
    S.data = await res.json();
  } catch (e) {
    $("#loading").textContent = t("loadError");
    $("#loading").classList.add("err");
    throw e;
  }
  S.comps = S.data.meta.components;
  S.compById = Object.fromEntries(S.comps.map((c) => [c.id, c]));
  S.comps.forEach((c) => S.active.add(c.id));
  S.fy0 = S.data.meta.fy0;
  S.fy1 = S.data.meta.fy1;

  initGraph();
  buildSidebar();
  applyLang();
  rebuild();
  $("#loading").remove();
  window.__artemis = { S, Graph }; // débogage
}

main();
