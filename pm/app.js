(function () {
"use strict";
var M = window.RPM, D = window.RPM_DATA;
var STAGES = M.STAGES;
var DEMO_EMAIL = "demo@relling.demo", DEMO_PASS = "relling-demo";
var LS_AUTH = "relling.pm.auth.v1", LS_DATA = "relling.pm.data.v1";
var INDUSTRIES = ["Automotive", "Aerospace", "Electronics", "Defense", "Metals", "Other"];
var DEP_STATUS = ["On Track", "At Risk", "Blocked", "Complete", "Live"];
var PART_STATUS = ["Ordered", "In Transit", "Received", "Late"];
var RETEST = ["Pass", "Fail", "Pending"];
var OUT_STATUS = ["Not Contacted", "Contacted", "Scoping", "Pilot"];

/* ---------- helpers ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function uid() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function today() { return new Date().toISOString().slice(0, 10); }
function fmtDate(d) { if (!d) return ""; var p = d.split("-"); return p.length === 3 ? p[1] + "/" + p[2] + "/" + p[0] : d; }
function safeUrl(u) { try { var p = new URL(u); return p.protocol === "http:" || p.protocol === "https:"; } catch (e) { return false; } }
function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove("show"); }, 1800); }

var authMem = false;
function isAuthed() { try { return localStorage.getItem(LS_AUTH) === "1"; } catch (e) { return authMem; } }
function setAuthed(v) { authMem = v; try { v ? localStorage.setItem(LS_AUTH, "1") : localStorage.removeItem(LS_AUTH); } catch (e) {} }

function clone(o) { return JSON.parse(JSON.stringify(o)); }
var data = (function () {
  try {
    var s = localStorage.getItem(LS_DATA);
    if (s) {
      var d = JSON.parse(s);
      D.SEED.deployments.forEach(function (sd) {
        var cur = d.deployments.filter(function (x) { return x.id === sd.id; })[0];
        if (cur && sd.lat != null && cur.lat === undefined && cur.location === undefined) { cur.location = sd.location; cur.lat = sd.lat; cur.lng = sd.lng; cur.demoLoc = sd.demoLoc; }
      });
      return d;
    }
  } catch (e) {}
  return clone(D.SEED);
})();
function save() { try { localStorage.setItem(LS_DATA, JSON.stringify(data)); } catch (e) {} }

/* ---------- schemas ---------- */
function depOptions() { return [["", "(none)"]].concat(data.deployments.map(function (d) { return [d.id, d.customer]; })); }
var SCHEMA = {
  deployments: { label: "deployment", fields: [
    { k: "customer", l: "Customer / Shop", t: "text", req: 1 },
    { k: "industry", l: "Industry", t: "select", o: INDUSTRIES, d: "Other" },
    { k: "job", l: "Part / Job", t: "text", req: 1, ph: "Edge deburring, weld grinding, surface sanding…" },
    { k: "location", l: "Location (City, ST)", t: "text", ph: "e.g. Detroit, MI. Shows a pin on the map" },
    { k: "stage", l: "Stage", t: "select", o: STAGES, d: "Scope" },
    { k: "owner", l: "Owner", t: "text", req: 1 },
    { k: "email", l: "Contact email (for the Email button)", t: "email", ph: "name@company.com" },
    { k: "status", l: "Status", t: "select", o: DEP_STATUS, d: "On Track" },
    { k: "next", l: "Next Action", t: "text", req: 1, ph: "The single next step" },
    { k: "notes", l: "Blocker / Notes", t: "textarea" },
    { k: "config", l: "Cell Config", t: "text", d: D.DEFAULT_CONFIG },
    { k: "install", l: "Install Target", t: "text", d: D.DEFAULT_INSTALL }
  ] },
  parts: { label: "order", fields: [
    { k: "item", l: "Part / Item", t: "text", req: 1 },
    { k: "depId", l: "Deployment", t: "select", o: depOptions },
    { k: "supplier", l: "Supplier", t: "text", ph: "Who it was ordered from" },
    { k: "email", l: "Supplier email (for the Email button)", t: "email", ph: "name@supplier.com" },
    { k: "orderDate", l: "Order Date", t: "date" },
    { k: "expected", l: "Expected Date", t: "date" },
    { k: "received", l: "Received Date", t: "date" },
    { k: "status", l: "Status", t: "select", o: PART_STATUS, d: "Ordered" },
    { k: "assignment", l: "Cell Assignment", t: "text", ph: "e.g. Cell 1" },
    { k: "notes", l: "Notes", t: "textarea" }
  ] },
  edge: { label: "edge case", fields: [
    { k: "date", l: "Date", t: "date", req: 1 },
    { k: "depId", l: "Deployment", t: "select", o: depOptions },
    { k: "cell", l: "Cell / Shop", t: "text", req: 1 },
    { k: "part", l: "Part", t: "text" },
    { k: "station", l: "Station / Task", t: "text", ph: "Deburring, inspection, changeover…" },
    { k: "wrong", l: "What Went Wrong", t: "textarea", req: 1 },
    { k: "root", l: "Root Cause", t: "textarea" },
    { k: "fix", l: "Fix Applied", t: "textarea" },
    { k: "retest", l: "Retest Result", t: "select", o: RETEST, d: "Pending" },
    { k: "lesson", l: "Lesson for Next Deployment", t: "textarea", req: 1 },
    { k: "owner", l: "Owner", t: "text", req: 1 }
  ] },
  outreach: { label: "prospect", fields: [
    { k: "company", l: "Company", t: "text", req: 1 },
    { k: "industry", l: "Industry", t: "select", o: INDUSTRIES, d: "Other" },
    { k: "location", l: "Location", t: "text", ph: "City, ST" },
    { k: "types", l: "Likely Part Types", t: "text" },
    { k: "fit", l: "Fit Note", t: "text", ph: "One line on why this shop fits" },
    { k: "source", l: "Source Link", t: "url", req: 1, ph: "https://…" },
    { k: "contact", l: "Contact Role to Reach", t: "text" },
    { k: "email", l: "Contact email (for the Email button)", t: "email", ph: "name@company.com" },
    { k: "status", l: "Status", t: "select", o: OUT_STATUS, d: "Not Contacted" }
  ] }
};

/* ---------- badges ---------- */
var SYM = { "On Track": "✓", "At Risk": "▲", "Blocked": "■", "Complete": "✓", "Live": "●", "Ordered": "○", "In Transit": "→", "Received": "✓", "Late": "!", "Pass": "✓", "Fail": "✕", "Pending": "…" };
var CLS = { "Blocked": "b-bad", "Late": "b-bad", "Fail": "b-bad", "At Risk": "b-warn", "In Transit": "b-warn", "Pending": "b-warn", "Ordered": "b-dash", "On Track": "b-ok", "Live": "b-ok", "Complete": "b-ok", "Received": "b-ok", "Pass": "b-ok" };
function sb(label, prefix) { return '<span class="badge ' + (CLS[label] || "") + '">' + (SYM[label] || "") + " " + (prefix || "") + esc(label) + "</span>"; }
function tagBadge(r) { return r.tag ? '<span class="badge b-tag">' + esc(r.tag) + "</span>" : '<span class="badge b-live">Live record</span>'; }
function dl(pairs) { var rows = pairs.filter(function (p) { return p[1]; }).map(function (p) { return "<dt>" + p[0] + "</dt><dd>" + p[1] + "</dd>"; }).join(""); return rows ? "<dl>" + rows + "</dl>" : ""; }
function lead(label, v) { return v ? '<div class="lead"><small>' + label + "</small>" + esc(v) + "</div>" : ""; }
function depName(id) { var d = data.deployments.filter(function (x) { return x.id === id; })[0]; return d ? d.customer : ""; }
function emailBtn(kind, row, dep) {
  return '<a class="btn small" target="_blank" rel="noopener noreferrer" title="Opens a draft in Gmail" href="' + esc(M.gmailUrl(M.emailDraft(kind, row, dep))) + '">Email</a>';
}
function depOf(id) { return data.deployments.filter(function (x) { return x.id === id; })[0]; }
function actionBtns(kind, id) { return '<button class="btn small" data-edit="' + kind + ":" + id + '">Edit</button><button class="btn small danger" data-del="' + kind + ":" + id + '">Delete</button>'; }

/* ---------- router ---------- */
function route() {
  var h = (location.hash || "").replace(/^#\/?/, "").split("/");
  var page = h[0] || "portfolio";
  return { page: page, id: h[1] || "", tab: h[2] || "timeline" };
}
window.addEventListener("hashchange", render);

/* ---------- shell ---------- */
var partFilter = "";
/* Official Relling lockup from rellingsystems.com/brand: black on light, white on dark, never recolored. */
function logo(w) {
  return '<picture><source media="(prefers-color-scheme: dark)" srcset="assets/relling-lockup-white.svg"><img src="assets/relling-lockup-black.svg" width="' + w + '" alt="Relling"></picture>';
}
function googleBlock() {
  var on = RGoogle.connected();
  return '<div class="google"><span class="gstat"><i class="gdot ' + (on ? "on" : "") + '"></i>' + (on ? "Google connected" : "Google not connected") + "</span>" +
    (on ? '<button class="btn small" data-g="off">Disconnect</button>' : '<button class="btn small" data-g="on">Connect Google</button>') + "</div>";
}
function shell(content, r) {
  var navs = [["portfolio", "Portfolio"], ["todo", "To do"], ["parts", "Parts and orders"], ["edge", "Edge cases"], ["outreach", "Outreach"], ["inbox", "Inbox"], ["calendar", "Calendar"], ["files", "Files"]];
  var cur = r.page === "deployment" ? "portfolio" : r.page;
  return '<div class="layout"><aside class="side"><a class="brand" href="#/portfolio">' + logo(120) + '</a><nav class="nav" aria-label="Main">' +
    navs.map(function (n) { return '<a href="#/' + n[0] + '" class="' + (cur === n[0] ? "on" : "") + '">' + n[1] + "</a>"; }).join("") +
    '</nav><div class="side-foot">' + googleBlock() + '<span class="who">' + DEMO_EMAIL + '</span><button class="btn small" id="signout">Sign out</button></div></aside><div class="content"><main>' + content + "</main>" +
    "<footer><b>Prototype built from public Relling material, not Relling's internal system.</b> Real public examples and templates only; no real customers, orders, suppliers or incidents. Stage weeks are planning assumptions. Relling's published figure is install in 6 weeks or less. Cell: about 2×2 m, 12.5 kg payload, 1.3 m reach, ±0.05 mm, 100% inspection. The login is a demo gate only.</footer></div></div>";
}

function loginView() {
  return '<div class="login"><form class="login-card" id="loginForm" novalidate><h1 class="login-logo">' + logo(168) + '</h1>' +
    "<p>Manage every robot cell deployment, its parts, its problems, and what to do next.</p>" +
    '<div id="loginErr" class="banner-err hidden" role="alert"></div>' +
    '<label class="f" id="fEmail">Email<input type="email" id="email" autocomplete="username"><div class="err" id="eEmail"></div></label>' +
    '<label class="f" id="fPass">Password<input type="password" id="password" autocomplete="current-password"><div class="err" id="ePass"></div></label>' +
    '<button class="btn primary block" type="submit">Sign in</button>' +
    '<div class="demo">Prototype gate for the demo. Demo login: <b>demo@relling.demo</b> / <b>relling-demo</b>. Not connected to Relling accounts. Do not use a real company password.</div></form></div>';
}

/* ---------- pages ---------- */
function pagePortfolio() {
  var s = M.summary(data), sc = M.stageCounts(data);
  var strip = [
    ["#/portfolio", s.deployments, "Deployments", s.blocked + " blocked, " + s.atRisk + " at risk"],
    ["#/parts", s.lateOrders, "Late orders", "Needs a chase today"],
    ["#/edge", s.openProblems, "Open problems", "Retest pending or failed"],
    ["#/outreach", s.prospects, "Prospects", "Shops to talk to"]
  ].map(function (c) { return '<a class="stat" href="' + c[0] + '"><b>' + c[1] + "</b>" + c[2] + "<br><span>" + c[3] + "</span></a>"; }).join("");
  var cols = STAGES.map(function (st, i) {
    var items = data.deployments.filter(function (d) { return d.stage === st; });
    return '<section class="col"><h3><span>' + (i + 1) + ". " + st + "</span><span>" + sc[i] + "</span></h3><div class=\"cards\">" +
      (items.length ? items.map(function (d) {
        return '<a class="mini ' + (d.status === "Blocked" ? "blocked" : "") + '" href="#/deployment/' + d.id + '/timeline"><b>' + esc(d.customer) + "</b>" + sb(d.status) + "<small>" + esc(d.next) + "</small></a>";
      }).join("") : '<div class="none">None</div>') + "</div></section>";
  }).join("");
  return '<div class="head"><div class="grow"><h1 class="page">Portfolio</h1><p class="sub" style="margin:0">Every deployment, by stage. Open one for its timeline, to do list, parts and problems.</p></div><button class="btn primary" data-add="deployments">+ Add deployment</button></div>' +
    '<div class="strip">' + strip + '</div>' + mapSection() + '<h2 class="sec">Deployments by stage</h2><div class="board">' + cols + "</div>";
}

function bucketHtml(items, showDep) {
  if (!items.length) return '<div class="empty">Nothing to do right now.</div>';
  return M.BUCKETS.map(function (b, lvl) {
    var its = items.filter(function (i) { return i.level === lvl; });
    if (!its.length) return "";
    return '<div class="bucket"><h3>' + b + ' <span class="badge ' + (lvl === 0 ? "b-bad" : lvl === 1 ? "b-warn" : "") + '">' + its.length + '</span></h3><ul class="todo">' +
      its.map(function (i) {
        var link = showDep && i.depId ? ' · <a href="#/deployment/' + esc(i.depId) + '/todo">' + esc(i.dep) + "</a>" : "";
        return '<li class="l' + i.level + '"><span class="badge b-dash">' + esc(i.kind) + '</span><div class="body"><b>' + esc(i.title) + "</b><small>" + esc(i.detail) + link + "</small></div></li>";
      }).join("") + "</ul></div>";
  }).join("");
}
function pageTodo() {
  return '<h1 class="page">To do</h1><p class="sub">Everything that needs action, most urgent first. Built from next actions, blockers, orders and open problems.</p>' + bucketHtml(M.todo(data, today()), true);
}

function partCard(r, showDep) {
  var late = r.status === "Late";
  return '<article class="rec ' + (late ? "late" : "") + '">' + (late ? '<div class="latebar">! LATE ORDER</div>' : "") +
    '<div class="row">' + sb(r.status) + tagBadge(r) + "</div><h3>" + esc(r.item) + "</h3>" +
    lead("Expected", r.received ? "Arrived " + fmtDate(r.received) : (r.expected ? fmtDate(r.expected) : "No date set")) +
    dl([["Deployment", showDep && r.depId ? '<a href="#/deployment/' + esc(r.depId) + '/parts">' + esc(depName(r.depId)) + "</a>" : ""],
        ["Supplier", r.supplier ? esc(r.supplier) : '<span class="prompt">Fill in supplier</span>'],
        ["For", esc(r.assignment || "")], ["Ordered", fmtDate(r.orderDate)], ["Notes", esc(r.notes || "")]]) +
    '<div class="actions">' + emailBtn("part", r, depOf(r.depId)) + '<span style="flex:1"></span>' + actionBtns("parts", r.id) + "</div></article>";
}
function edgeCard(r, showDep) {
  return '<article class="rec"><div class="row">' + sb(r.retest, "Retest: ") + tagBadge(r) + "</div><h3>" + esc(r.station || "Problem") + " · " + esc(r.cell) + "</h3>" +
    dl([["Deployment", showDep && r.depId ? '<a href="#/deployment/' + esc(r.depId) + '/edge">' + esc(depName(r.depId)) + "</a>" : ""], ["Date", fmtDate(r.date)], ["Part", esc(r.part || "")], ["Owner", esc(r.owner || "")]]) +
    '<div class="twocol"><div><b>Problem</b>' + esc(r.wrong) + (r.root ? '<br><b style="margin-top:6px">Why it happened</b>' + esc(r.root) : "") + "</div>" +
    '<div class="fixc"><b>Fix</b>' + (r.fix ? esc(r.fix) : '<span class="prompt">Not fixed yet</span>') + '<br><b style="margin-top:6px">Lesson for next time</b><strong>' + esc(r.lesson) + "</strong></div></div>" +
    '<div class="actions">' + emailBtn("edge", r, depOf(r.depId)) + '<span style="flex:1"></span>' + actionBtns("edge", r.id) + "</div></article>";
}
function outreachCard(r) {
  return '<article class="rec"><div class="row"><span class="badge ' + (r.status === "Not Contacted" ? "b-dash" : "b-warn") + '">' + esc(r.status) + "</span>" + tagBadge(r) + "</div><h3>" + esc(r.company) + "</h3>" +
    lead("Why it fits", r.fit) +
    dl([["Where", esc(r.location || "")], ["Industry", esc(r.industry)], ["Likely work", esc(r.types || "")], ["Talk to", esc(r.contact || "")],
        ["Source", safeUrl(r.source) ? '<a href="' + esc(r.source) + '" target="_blank" rel="noopener noreferrer">Open source link</a>' : ""]]) +
    '<div class="actions">' + emailBtn("outreach", r) + '<span style="flex:1"></span>' + actionBtns("outreach", r.id) + "</div></article>";
}
function gridOf(list, fn, empty) { return list.length ? '<div class="grid">' + list.map(fn).join("") + "</div>" : '<div class="empty">' + empty + "</div>"; }

function pageParts() {
  var list = data.parts.filter(function (p) { return !partFilter || p.status === partFilter; });
  return '<div class="head"><div class="grow"><h1 class="page">Parts and orders</h1><p class="sub" style="margin:0">Every part ordered. Late orders have a thick border and a black bar.</p></div><button class="btn primary" data-add="parts">+ Add order</button></div>' +
    '<div class="filters"><label>Status <select id="pfilter"><option value="">All</option>' + PART_STATUS.map(function (s) { return "<option" + (partFilter === s ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></label></div>" +
    gridOf(list, function (r) { return partCard(r, true); }, "No orders match this filter.");
}
function pageEdge() {
  return '<div class="head"><div class="grow"><h1 class="page">Edge cases</h1><p class="sub" style="margin:0">What went wrong, the fix, and what to do differently next time.</p></div><button class="btn primary" data-add="edge">+ Log edge case</button></div>' +
    gridOf(data.edge, function (r) { return edgeCard(r, true); }, "No edge cases logged yet.");
}
function pageOutreach() {
  return '<div class="head"><div class="grow"><h1 class="page">Outreach</h1><p class="sub" style="margin:0">Shops we want to talk to. Every row needs a source link.</p></div><button class="btn primary" data-add="outreach">+ Add prospect</button></div>' +
    '<div class="rules"><b>Sourcing rules</b><ul><li>Source from Thomasnet, Built In, and the YC defense and industrial event company lists.</li><li>Every row needs a source link.</li><li>No companies are invented.</li></ul>' +
    '<div style="margin-top:6px">Target profile: small machine shops one layer below the primes, doing high-mix work with manual deburring or finishing today.</div></div>' +
    gridOf(data.outreach, outreachCard, "No prospects yet. The first real task: add one real, sourced row.");
}

/* deployment page */
function gantt(dep) {
  var sc = M.schedule(dep, data.weeks);
  var total = Math.max(8, Math.ceil(sc.total) + 1);
  var pct = function (w) { return (w / total * 100) + "%"; };
  var axis = '<div class="g-axis"><div></div><div class="ticks">' + Array.apply(null, Array(total)).map(function (_, i) { return "<span>W" + i + "</span>"; }).join("") + "</div></div>";
  var rows = sc.rows.map(function (r) {
    var cls = r.state === "done" ? "" : r.state === "current" ? "cur" : "up";
    return '<div class="g-row"><div class="g-label">' + (r.idx + 1) + ". " + r.stage + "<small>" + (r.state === "done" ? "Done" : r.state === "current" ? "Now" : "Upcoming") + (r.ongoing ? " · ongoing" : "") + '</small></div>' +
      '<div class="g-track" style="--wk:' + pct(1) + '"><div class="g-plan" style="left:' + pct(r.plannedStart) + ";width:" + pct(r.plannedEnd - r.plannedStart) + '"></div>' +
      '<div class="g-fc ' + cls + (r.ongoing ? " open" : "") + '" style="left:' + pct(r.fcStart) + ";width:" + pct(r.fcEnd - r.fcStart) + '"></div></div></div>';
  }).join("");
  var late = sc.forecastInstall > sc.target;
  var verdict = "Install forecast: <b>" + sc.forecastInstall + " weeks</b> from scope (planned " + sc.plannedInstall + ", Relling target " + sc.target + " or less)." +
    (sc.slip ? " Status <b>" + esc(dep.status) + "</b> adds " + sc.slip + " week" + (sc.slip > 1 ? "s" : "") + " to the current and later stages." : "") +
    (late ? " <b>Over the 6-week target.</b>" : "");
  return '<div class="gantt">' + axis + rows + '<div class="legend"><span><i style="background:var(--surface);border-color:var(--border-strong)"></i>Planned</span><span><i style="background:var(--text);border-color:var(--text)"></i>Done</span><span><i style="background:repeating-linear-gradient(45deg,var(--signal) 0,var(--signal) 4px,var(--signal-hi) 4px,var(--signal-hi) 6px);border-color:var(--signal-hi)"></i>Current</span><span><i style="background:var(--raised)"></i>Upcoming (forecast)</span></div></div>' +
    '<div class="note">' + verdict + '<br><span style="color:var(--mute)">Stage weeks and the delay per status (Blocked +2, At Risk +1) are planning assumptions, not Relling figures. <button class="btn small" data-weeks="1">Edit stage weeks</button></span></div>';
}
function stageTable(dep) {
  var sc = M.schedule(dep, data.weeks);
  return '<div class="tablewrap"><table class="t"><thead><tr><th>Stage</th><th>State</th><th>Planned (weeks)</th><th>Forecast (weeks)</th></tr></thead><tbody>' +
    sc.rows.map(function (r) {
      return "<tr><td><b>" + (r.idx + 1) + ". " + r.stage + "</b></td><td>" + (r.state === "done" ? "✓ Done" : r.state === "current" ? "● Now" : "○ Upcoming") + "</td><td>" + (r.ongoing ? "ongoing from W" + r.plannedStart : "W" + r.plannedStart + " to W" + r.plannedEnd) + "</td><td>" + (r.ongoing ? "ongoing from W" + r.fcStart : "W" + r.fcStart + " to W" + r.fcEnd) + "</td></tr>";
    }).join("") + "</tbody></table></div>";
}
function pageDeployment(r) {
  var dep = data.deployments.filter(function (d) { return d.id === r.id; })[0];
  if (!dep) return '<div class="empty">Deployment not found. <a href="#/portfolio">Back to portfolio</a></div>';
  var tabs = [["timeline", "Timeline"], ["todo", "To do"], ["parts", "Parts and orders"], ["edge", "Edge cases"]];
  var parts = data.parts.filter(function (p) { return p.depId === dep.id; });
  var edge = data.edge.filter(function (e) { return e.depId === dep.id; });
  var body;
  if (r.tab === "todo") body = bucketHtml(M.todo(data, today(), dep.id), false);
  else if (r.tab === "parts") body = '<div class="head"><div class="grow"></div><button class="btn primary" data-add="parts" data-dep="' + dep.id + '">+ Add order</button></div>' + gridOf(parts, function (p) { return partCard(p, false); }, "No orders linked to this deployment.");
  else if (r.tab === "edge") body = '<div class="head"><div class="grow"></div><button class="btn primary" data-add="edge" data-dep="' + dep.id + '">+ Log edge case</button></div>' + gridOf(edge, function (e) { return edgeCard(e, false); }, "No edge cases linked to this deployment.");
  else body = gantt(dep) + '<h2 class="sec">Stages</h2>' + stageTable(dep);
  var cfg = dep.config && dep.config !== D.DEFAULT_CONFIG ? ["Cell config", esc(dep.config)] : ["", ""];
  var ins = dep.install && dep.install !== D.DEFAULT_INSTALL ? ["Install target", esc(dep.install)] : ["", ""];
  return '<div class="crumb"><a href="#/portfolio">← Portfolio</a></div><div class="head"><div class="grow"><div class="row">' + sb(dep.status) + '<span class="badge">Stage: ' + esc(dep.stage) + "</span>" + tagBadge(dep) + '</div><h1 class="page" style="margin-top:8px">' + esc(dep.customer) + "</h1></div>" +
    '<label class="filters" style="margin:0">Move to <select class="moveSel" data-move="' + dep.id + '">' + STAGES.map(function (s) { return "<option" + (s === dep.stage ? " selected" : "") + ">" + s + "</option>"; }).join("") + "</select></label>" +
    emailBtn("deployment", dep) + actionBtns("deployments", dep.id) + "</div>" +
    '<div class="rec" style="margin-bottom:6px">' + lead("Next action", dep.next) + lead("Blocker / notes", dep.notes) + dl([["Job", esc(dep.job)], ["Industry", esc(dep.industry)], ["Location", dep.location ? esc(dep.location) + (dep.demoLoc ? " (demo placeholder)" : dep.approx ? " (approximate)" : "") : ""], ["Owner", esc(dep.owner)], cfg, ins]) + "</div>" +
    '<nav class="tabs">' + tabs.map(function (t) { return '<a href="#/deployment/' + dep.id + "/" + t[0] + '" class="' + (r.tab === t[0] ? "on" : "") + '">' + t[1] + "</a>"; }).join("") + "</nav>" + body;
}


/* ---------- map ---------- */
var mapInst = null;
var PIN_LABEL = { ok: "On track, live or complete", risk: "At risk", blocked: "Blocked" };
var PIN_GLYPH = { ok: "✓", risk: "▲", blocked: "■" };
function mapSection() {
  var p = M.pins(data);
  var legend = ["ok", "risk", "blocked"].map(function (k) { return '<span><i class="dot dot-' + k + '">' + PIN_GLYPH[k] + "</i>" + PIN_LABEL[k] + "</span>"; }).join("");
  var note = (p.unpinned ? p.unpinned + " deployment" + (p.unpinned > 1 ? "s have" : " has") + " no location yet. Add one in the deployment's form. " : "") +
    (p.pins.some(function (x) { return x.demo; }) ? "Pins on template rows are demo placeholders, not real sites." : "");
  return '<section class="panel map-panel"><div id="map" role="region" aria-label="Map of your deployments"></div><div id="mapfall" class="hidden"></div>' +
    '<div class="map-legend">' + legend + "</div></section>" + (note ? '<p class="mapnote">' + esc(note) + "</p>" : "");
}
function destroyMap() { if (mapInst) { try { mapInst.remove(); } catch (e) {} mapInst = null; } }
function mapFallback(msg, pins) {
  var el = $("#map"), f = $("#mapfall"); if (!el || !f) return;
  el.classList.add("hidden"); f.classList.remove("hidden");
  f.innerHTML = '<div class="empty">' + esc(msg) + "</div>" + (pins.length ? '<ul class="todo" style="margin-top:10px">' + pins.map(function (x) {
    return '<li><span class="badge ' + (x.key === "blocked" ? "b-bad" : x.key === "risk" ? "b-warn" : "b-ok") + '">' + esc(x.status) + '</span><div class="body"><b><a href="#/deployment/' + esc(x.id) + '/timeline">' + esc(x.name) + "</a></b><small>" + esc(x.location) + (x.demo ? " (demo placeholder)" : "") + "</small></div></li>";
  }).join("") + "</ul>" : "");
}
function initMap() {
  var el = $("#map"); if (!el) return;
  var p = M.pins(data);
  if (!window.L) { mapFallback("The map library could not load (are you offline?). Pinned deployments:", p.pins); return; }
  mapInst = L.map(el, { scrollWheelZoom: true, zoomControl: true, attributionControl: true, worldCopyJump: true }).setView([39.5, -98.35], 4);
  /* OpenStreetMap blocks tile requests from pages opened as local files (no referrer), so a file:// page
     uses Esri's street map instead. Served over http(s) it uses OpenStreetMap. */
  var osm = location.protocol === "http:" || location.protocol === "https:";
  var tiles = osm
    ? L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
    : L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Tiles &copy; Esri, HERE, Garmin, OpenStreetMap contributors" });
  tiles.addTo(mapInst);
  var warned = false;
  tiles.on("tileerror", function () { if (warned) return; warned = true; var n = $(".mapnote"); if (n) n.textContent = "Map tiles could not load (offline?). Pins still work. " + n.textContent; });
  var pts = [];
  p.pins.forEach(function (x) {
    var icon = L.divIcon({ className: "pin-wrap", html: '<span class="dot dot-' + x.key + '">' + PIN_GLYPH[x.key] + "</span>", iconSize: [24, 24], iconAnchor: [12, 12] });
    var tip = '<div class="map-tip"><strong>' + esc(x.name) + "</strong><small>" + esc(x.location || "No location") + " · " + esc(x.stage) + (x.demo ? " · demo placeholder" : x.approx ? " · approximate" : "") + "</small>" +
      '<span class="badge ' + (x.key === "blocked" ? "b-bad" : x.key === "risk" ? "b-warn" : "b-ok") + '">' + esc(x.status) + "</span>" + (x.next ? "<p>" + esc(x.next) + "</p>" : "") + "</div>";
    var mk = L.marker([x.lat, x.lng], { icon: icon, keyboard: true, title: x.name }).addTo(mapInst);
    mk.bindTooltip(tip, { direction: "top", offset: [0, -10], opacity: 1, className: "map-tooltip" });
    mk.on("click", function () { location.hash = "#/deployment/" + x.id + "/timeline"; });
    pts.push([x.lat, x.lng]);
  });
  if (pts.length) mapInst.fitBounds(L.latLngBounds(pts).pad(0.15), { maxZoom: 6 });
  setTimeout(function () { if (mapInst) mapInst.invalidateSize(); }, 50);
}


/* ---------- Google: inbox and calendar ---------- */
var mail = { state: "idle", items: [], error: "", terms: 0 };
var evCache = {};   // "YYYY-MM" -> { state, items, error }
var drive = { state: "idle", items: [], error: "", terms: 0 };

function loadInbox(force) {
  if (!RGoogle.connected()) return;
  if (!force && mail.state !== "idle") return;
  var terms = M.mailTerms(data); mail.terms = terms.length;
  if (!terms.length) { mail.state = "done"; mail.items = []; return rerender(); }
  mail.state = "loading"; mail.error = "";
  RGoogle.inbox(terms.map(function (t) { return t.term; }), 25).then(function (msgs) {
    mail.items = M.matchMail(msgs, data); mail.state = "done";
  }).catch(function (e) { mail.state = "error"; mail.error = e.message; }).then(function () { if (route().page === "inbox") rerender(); });
}
function pageInbox() {
  var head = '<div class="head"><div class="grow"><h1 class="page">Inbox</h1><p class="sub" style="margin:0">Recent email that mentions your deployments, suppliers or prospects. Click one to open it in Gmail.</p></div>' +
    '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://mail.google.com/mail/u/0/#inbox">Go to my email</a>' +
    (RGoogle.connected() ? '<button class="btn" data-g="refresh">Refresh</button>' : "") + "</div>";
  var body;
  if (!RGoogle.httpOk()) body = '<div class="empty">The Inbox needs the app served over http. Run <b>python3 -m http.server 8000 --directory pm</b> and open <b>http://localhost:8000</b>. See the README.</div>';
  else if (!RGoogle.connected()) body = '<div class="empty">Connect Google to see your mail here. Nothing is read until you connect, and mail is only requested from Google, never stored by this app.<br><br><button class="btn primary" data-g="on">Connect Google</button></div>';
  else if (mail.state === "loading" || mail.state === "idle") body = '<div class="empty">Looking through your mail…</div>';
  else if (mail.state === "error") body = '<div class="banner-err" role="alert">' + esc(mail.error) + '</div>';
  else if (!mail.terms) body = '<div class="empty">Nothing to search for yet. Add a real customer, supplier or prospect name and it will show up here.</div>';
  else if (!mail.items.length) body = '<div class="empty">No recent mail (last 90 days) mentions your deployments, suppliers or prospects.</div>';
  else body = '<ul class="todo">' + mail.items.map(function (x) {
    var m = x.msg;
    return '<li><span class="badge b-dash">' + esc(x.tags[0].kind) + '</span><div class="body"><b><a target="_blank" rel="noopener noreferrer" href="https://mail.google.com/mail/u/0/#all/' + esc(m.id) + '">' + esc(m.subject) + "</a></b>" +
      "<small>" + esc(m.from) + (m.date ? " · " + esc(m.date.replace(/ [+-]\d{4}.*$/, "")) : "") + "</small><small>" + esc(m.snippet) + "</small>" +
      "<small>Mentions: " + x.tags.map(function (t) { return t.depId ? '<a href="#/deployment/' + esc(t.depId) + '/timeline">' + esc(t.term) + "</a>" : esc(t.term); }).join(", ") + "</small></div></li>";
  }).join("") + "</ul>";
  return head + body;
}

function loadFiles(force) {
  if (!RGoogle.connected()) return;
  if (!force && drive.state !== "idle") return;
  var terms = M.mailTerms(data); drive.terms = terms.length;
  if (!terms.length) { drive.state = "done"; drive.items = []; return rerender(); }
  drive.state = "loading"; drive.error = "";
  RGoogle.files(terms.map(function (t) { return t.term; }), 30).then(function (files) {
    drive.items = M.matchFiles(files, data); drive.state = "done";
  }).catch(function (e) { drive.state = "error"; drive.error = /insufficient|scope|permission/i.test(e.message) ? "Drive access was not granted. Disconnect, then Connect Google again and tick the Drive permission." : e.message; })
    .then(function () { if (route().page === "files") rerender(); });
}
function fileKind(mt) {
  return /document$/.test(mt) ? "Doc" : /spreadsheet$/.test(mt) ? "Sheet" : /presentation$/.test(mt) ? "Slides" : /pdf$/.test(mt) ? "PDF" : /folder$/.test(mt) ? "Folder" : /^image\//.test(mt) ? "Image" : "File";
}
function pageFiles() {
  var head = '<div class="head"><div class="grow"><h1 class="page">Files</h1><p class="sub" style="margin:0">Google Drive files whose name mentions your deployments, suppliers or prospects. The app reads file names only, never the contents.</p></div>' +
    '<a class="btn" target="_blank" rel="noopener noreferrer" href="https://drive.google.com/drive/my-drive">Go to my Drive</a>' +
    (RGoogle.connected() ? '<button class="btn" data-g="refresh-files">Refresh</button>' : "") + "</div>";
  var body;
  if (!RGoogle.httpOk()) body = '<div class="empty">Files needs the app served over http. Run <b>python3 -m http.server 8000 --directory pm</b> and open <b>http://localhost:8000</b>. See the README.</div>';
  else if (!RGoogle.connected()) body = '<div class="empty">Connect Google to see your Drive files here. Nothing is read until you connect.<br><br><button class="btn primary" data-g="on">Connect Google</button></div>';
  else if (drive.state === "loading" || drive.state === "idle") body = '<div class="empty">Looking through your Drive…</div>';
  else if (drive.state === "error") body = '<div class="banner-err" role="alert">' + esc(drive.error) + '</div>';
  else if (!drive.terms) body = '<div class="empty">Nothing to search for yet. Add a real customer, supplier or prospect name and matching files will show up here.</div>';
  else if (!drive.items.length) body = '<div class="empty">No Drive file names mention your deployments, suppliers or prospects.</div>';
  else body = '<ul class="todo">' + drive.items.map(function (x) {
    var f = x.file;
    return '<li><span class="badge b-dash">' + esc(fileKind(f.mimeType)) + '</span><div class="body"><b>' + (safeUrl(f.link) ? '<a target="_blank" rel="noopener noreferrer" href="' + esc(f.link) + '">' + esc(f.name) + "</a>" : esc(f.name)) + "</b>" +
      "<small>" + esc(f.owner) + (f.modified ? " · edited " + esc(f.modified.slice(0, 10)) : "") + "</small>" +
      "<small>Mentions: " + x.tags.map(function (t) { return t.depId ? '<a href="#/deployment/' + esc(t.depId) + '/timeline">' + esc(t.term) + "</a>" : esc(t.term); }).join(", ") + "</small></div></li>";
  }).join("") + "</ul>";
  return head + body;
}

var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function calMonth(r) { return /^\d{4}-\d{2}$/.test(r.id) ? r.id : today().slice(0, 7); }
function shiftMonth(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + ("0" + (m + 1)).slice(-2); }
function loadEvents(ym) {
  if (!RGoogle.connected() || (evCache[ym] && evCache[ym].state !== "error")) return;
  evCache[ym] = { state: "loading", items: [], error: "" };
  var a = new Date(ym + "-01T00:00:00"), b = new Date(shiftMonth(ym, 1) + "-01T00:00:00");
  RGoogle.events(a.toISOString(), b.toISOString()).then(function (items) { evCache[ym] = { state: "done", items: items, error: "" }; })
    .catch(function (e) { evCache[ym] = { state: "error", items: [], error: e.message }; })
    .then(function () { if (route().page === "calendar" && calMonth(route()) === ym) rerender(); });
}
function pageCalendar(r) {
  var ym = calMonth(r), y = +ym.slice(0, 4), m = +ym.slice(5) - 1;
  var ev = evCache[ym] || { state: "idle", items: [], error: "" };
  var items = M.calendarItems(data, ev.items).filter(function (i) { return i.date.slice(0, 7) === ym; });
  var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), t = today();
  var cells = "";
  for (var i = 0; i < first; i++) cells += '<div class="cal-cell blank"></div>';
  for (var d = 1; d <= days; d++) {
    var ds = ym + "-" + ("0" + d).slice(-2), its = items.filter(function (x) { return x.date === ds; });
    cells += '<div class="cal-cell' + (ds === t ? " today" : "") + '"><span class="cal-d">' + d + "</span>" + its.slice(0, 3).map(function (x) {
      var cls = "cal-item k-" + x.kind.toLowerCase();
      return x.url ? '<a class="' + cls + '" target="_blank" rel="noopener noreferrer" href="' + esc(x.url) + '" title="' + esc(x.title) + '">' + esc(x.title) + "</a>"
        : '<a class="' + cls + '" href="' + esc(x.href) + '" title="' + esc(x.title) + '">' + esc(x.title) + "</a>";
    }).join("") + (its.length > 3 ? '<span class="cal-more">+' + (its.length - 3) + " more</span>" : "") + "</div>";
  }
  var note = RGoogle.connected()
    ? (ev.state === "loading" ? "Loading your Google Calendar…" : ev.state === "error" ? "Google Calendar: " + ev.error : "Showing your Google Calendar events too.")
    : "Showing this app's own dates only (order dates and logged problems). Connect Google to add your calendar.";
  return '<div class="head"><div class="grow"><h1 class="page">Calendar</h1><p class="sub" style="margin:0">Expected and received parts, logged edge cases' + (RGoogle.connected() ? ", and your Google Calendar" : "") + ".</p></div>" +
    '<a class="btn small" href="#/calendar/' + shiftMonth(ym, -1) + '">← Prev</a><a class="btn small" href="#/calendar/' + today().slice(0, 7) + '">Today</a><a class="btn small" href="#/calendar/' + shiftMonth(ym, 1) + '">Next →</a></div>' +
    '<h2 class="sec" style="margin-top:0">' + MONTHS[m] + " " + y + '</h2><div class="cal">' +
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (n) { return '<div class="cal-h">' + n + "</div>"; }).join("") + cells + "</div>" +
    '<p class="mapnote">' + esc(note) + "</p>" +
    (RGoogle.connected() ? "" : '<p><button class="btn primary" data-g="on">Connect Google</button></p>');
}

function openGoogleSetup() {
  var origin = location.origin && location.origin !== "null" ? location.origin : "http://localhost:8000";
  $("#modal-root").innerHTML = '<div class="overlay" id="ov"><form class="modal" id="gForm" novalidate><h2>Connect Google</h2>' +
    '<p style="color:var(--mute);font-size:14px">One-time setup so the app can read your Gmail and Google Calendar. No password or secret is stored here, and the access token is kept in memory only.</p>' +
    '<ol class="steps"><li>In <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud console</a>, create a project and enable the <b>Gmail API</b> and <b>Google Calendar API</b>.</li>' +
    "<li>Set up the OAuth consent screen, and add yourself as a test user.</li>" +
    "<li>Credentials → Create credentials → <b>OAuth client ID</b> → Web application. Under <b>Authorized JavaScript origins</b> add <b>" + esc(origin) + "</b>.</li>" +
    "<li>Paste the client ID below.</li></ol>" +
    '<label class="f" data-f="cid">Client ID<input name="cid" type="text" value="' + esc(RGoogle.clientId()) + '" placeholder="123…apps.googleusercontent.com"><div class="err"></div></label>' +
    '<div class="btns"><button type="button" class="btn" id="cancel">Cancel</button><button class="btn primary" type="submit">Save and connect</button></div></form></div>';
  $("#cancel").onclick = closeModal;
  $("#ov").addEventListener("mousedown", function (e) { if (e.target.id === "ov") closeModal(); });
  $("#gForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = new FormData(e.target).get("cid").toString().trim(), w = e.target.querySelector('[data-f="cid"]');
    var bad = !/^[A-Za-z0-9_-]{3,200}\.apps\.googleusercontent\.com$/.test(v);
    w.classList.toggle("invalid", bad); w.querySelector(".err").textContent = bad ? "That does not look like a Google client ID (it ends in .apps.googleusercontent.com)." : "";
    if (bad) return;
    RGoogle.setClientId(v); closeModal(); startConnect();
  });
}
function startConnect() {
  if (!RGoogle.httpOk()) { toast("Open the app at http://localhost:8000 (not as a file) to connect Google."); return; }
  if (!RGoogle.clientId()) return openGoogleSetup();
  RGoogle.connect().then(function () { mail.state = "idle"; drive.state = "idle"; evCache = {}; rerender(); toast("Google connected"); })
    .catch(function (e) { toast(e.message); });
}


/* ---------- render ---------- */
function render() {
  var app = $("#app");
  if (!isAuthed()) { app.innerHTML = loginView(); return; }
  var r = route(), content;
  if (r.page === "todo") content = pageTodo();
  else if (r.page === "parts") content = pageParts();
  else if (r.page === "edge") content = pageEdge();
  else if (r.page === "outreach") content = pageOutreach();
  else if (r.page === "deployment") content = pageDeployment(r);
  else if (r.page === "inbox") content = pageInbox();
  else if (r.page === "calendar") content = pageCalendar(r);
  else if (r.page === "files") content = pageFiles();
  else content = pagePortfolio();
  destroyMap();
  app.innerHTML = shell(content, r);
  if (!/^(todo|parts|edge|outreach|deployment|inbox|calendar|files)$/.test(r.page)) initMap();
  if (r.page === "inbox") loadInbox(false);
  if (r.page === "files") loadFiles(false);
  if (r.page === "calendar") loadEvents(calMonth(r));
  window.scrollTo(0, 0);
}
function rerender() { var y = window.scrollY; render(); window.scrollTo(0, y); }

/* ---------- events ---------- */
document.addEventListener("submit", function (e) {
  if (e.target.id !== "loginForm") return;
  e.preventDefault();
  var em = $("#email").value.trim(), pw = $("#password").value;
  $("#fEmail").classList.toggle("invalid", !em); $("#eEmail").textContent = em ? "" : "Email is required.";
  $("#fPass").classList.toggle("invalid", !pw); $("#ePass").textContent = pw ? "" : "Password is required.";
  var be = $("#loginErr"); be.classList.add("hidden");
  if (!em || !pw) return;
  if (em.toLowerCase() === DEMO_EMAIL && pw === DEMO_PASS) { setAuthed(true); if (!location.hash) location.hash = "#/portfolio"; render(); }
  else { be.textContent = "The email or password does not match. Try again."; be.classList.remove("hidden"); }
});
document.addEventListener("click", function (e) {
  var t = e.target.closest("button"); if (!t) return;
  if (t.id === "signout") { setAuthed(false); render(); return; }
  if (t.dataset.g === "on") return startConnect();
  if (t.dataset.g === "off") { RGoogle.disconnect(); mail = { state: "idle", items: [], error: "", terms: 0 }; drive = { state: "idle", items: [], error: "", terms: 0 }; evCache = {}; rerender(); return toast("Google disconnected"); }
  if (t.dataset.g === "refresh") { mail.state = "idle"; return loadInbox(true); }
  if (t.dataset.g === "refresh-files") { drive.state = "idle"; return loadFiles(true); }
  if (t.dataset.add) return openForm(t.dataset.add, null, t.dataset.dep);
  if (t.dataset.edit) { var p = t.dataset.edit.split(":"); return openForm(p[0], p[1]); }
  if (t.dataset.del) { var q = t.dataset.del.split(":"); return confirmDelete(q[0], q[1]); }
  if (t.dataset.weeks) return openWeeks();
});
document.addEventListener("change", function (e) {
  var t = e.target;
  if (t.id === "pfilter") { partFilter = t.value; rerender(); }
  else if (t.dataset && t.dataset.move) {
    var d = data.deployments.filter(function (x) { return x.id === t.dataset.move; })[0];
    if (d) { d.stage = t.value; save(); rerender(); toast("Moved to " + t.value); }
  }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

/* ---------- modals ---------- */
function closeModal() { $("#modal-root").innerHTML = ""; }
function openForm(sec, id, presetDep) {
  var S = SCHEMA[sec], rec = id ? data[sec].filter(function (r) { return r.id === id; })[0] : null;
  function v(f) { if (rec) return rec[f.k] || ""; if (f.k === "date") return today(); if (f.k === "depId") return presetDep || ""; return f.d || ""; }
  var inputs = S.fields.map(function (f) {
    var cur = v(f), ctl;
    if (f.t === "select") {
      var opts = typeof f.o === "function" ? f.o() : f.o.map(function (o) { return [o, o]; });
      ctl = '<select name="' + f.k + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === cur ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>";
    } else if (f.t === "textarea") ctl = '<textarea name="' + f.k + '" rows="2">' + esc(cur) + "</textarea>";
    else ctl = '<input name="' + f.k + '" type="' + f.t + '" value="' + esc(cur) + '" placeholder="' + esc(f.ph || "") + '">';
    return '<label class="f" data-f="' + f.k + '">' + esc(f.l) + (f.req ? ' <span class="req" title="Required">*</span>' : "") + ctl + '<div class="err"></div></label>';
  }).join("");
  $("#modal-root").innerHTML = '<div class="overlay" id="ov"><form class="modal" id="recForm" novalidate><h2>' + (rec ? "Edit " : "Add ") + S.label + "</h2>" + inputs +
    '<div class="btns"><button type="button" class="btn" id="cancel">Cancel</button><button class="btn primary" type="submit">Save</button></div></form></div>';
  var first = $("#recForm").querySelector("input,select,textarea"); if (first) first.focus();
  $("#cancel").onclick = closeModal;
  $("#ov").addEventListener("mousedown", function (e) { if (e.target.id === "ov") closeModal(); });
  $("#recForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(e.target), bad = false, out = {};
    S.fields.forEach(function (f) {
      var val = (fd.get(f.k) || "").toString().trim(); out[f.k] = val;
      var w = e.target.querySelector('[data-f="' + f.k + '"]'), msg = "";
      if (f.req && !val) msg = "This field is required.";
      else if (f.t === "email" && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) msg = "Enter a full email address.";
      else if (f.t === "url" && val && !safeUrl(val)) msg = "Enter a full link starting with http:// or https://.";
      w.classList.toggle("invalid", !!msg); w.querySelector(".err").textContent = msg; if (msg) bad = true;
    });
    if (bad) return;
    var mapNote = "";
    if (sec === "deployments") {
      var keepDemo = rec && rec.demoLoc && out.location === (rec.location || "");
      if (!keepDemo) {
        var g = D.geocode(out.location);
        out.lat = g ? g.lat : ""; out.lng = g ? g.lng : ""; out.approx = g ? g.approx : false; out.demoLoc = false;
        if (out.location && !g) mapNote = " No map pin: use City, ST (for example Detroit, MI).";
        else if (g && g.approx) mapNote = " Pinned at the state center; that city is not in the built-in list.";
      }
    }
    if (rec) Object.assign(rec, out); else data[sec].unshift(Object.assign({ id: uid(), tag: "" }, out));
    save(); closeModal(); rerender(); toast("Saved." + mapNote);
  });
}
function confirmDelete(sec, id) {
  var rec = data[sec].filter(function (r) { return r.id === id; })[0]; if (!rec) return;
  var extra = sec === "deployments" ? " Its linked orders and edge cases stay in their lists, unlinked." : "";
  $("#modal-root").innerHTML = '<div class="overlay"><div class="modal" style="max-width:420px"><h2>Delete this ' + SCHEMA[sec].label + '?</h2><p>This cannot be undone.' + esc(extra) + '</p><div class="btns"><button class="btn" id="no">Cancel</button><button class="btn danger" id="yes">Delete</button></div></div></div>';
  $("#no").onclick = closeModal;
  $("#yes").onclick = function () {
    data[sec] = data[sec].filter(function (r) { return r.id !== id; });
    if (sec === "deployments") { data.parts.forEach(function (p) { if (p.depId === id) p.depId = ""; }); data.edge.forEach(function (x) { if (x.depId === id) x.depId = ""; }); }
    save(); closeModal();
    if (sec === "deployments") location.hash = "#/portfolio";
    rerender(); toast("Deleted");
  };
}
function openWeeks() {
  var keys = STAGES.slice(0, 5);
  $("#modal-root").innerHTML = '<div class="overlay" id="ov"><form class="modal" id="wkForm" novalidate><h2>Stage weeks (planning assumptions)</h2>' +
    '<p style="color:var(--mute);font-size:14px">Relling publishes only "install in 6 weeks or less". Production and Fleet are ongoing.</p>' +
    keys.map(function (k) { return '<label class="f">' + k + '<input name="' + k + '" type="number" min="1" max="12" step="1" value="' + (data.weeks[k] || 1) + '"></label>'; }).join("") +
    '<div class="btns"><button type="button" class="btn" id="reset">Reset</button><button type="button" class="btn" id="cancel">Cancel</button><button class="btn primary" type="submit">Save</button></div></form></div>';
  $("#cancel").onclick = closeModal;
  $("#reset").onclick = function () { data.weeks = clone(D.SEED.weeks); save(); closeModal(); rerender(); };
  $("#wkForm").addEventListener("submit", function (e) {
    e.preventDefault(); var fd = new FormData(e.target);
    keys.forEach(function (k) { var n = parseInt(fd.get(k), 10); data.weeks[k] = n >= 1 && n <= 12 ? n : 1; });
    save(); closeModal(); rerender(); toast("Saved");
  });
}

RGoogle.preload();
if (!location.hash) { try { history.replaceState(null, "", "#/portfolio"); } catch (e) {} }
render();
})();
