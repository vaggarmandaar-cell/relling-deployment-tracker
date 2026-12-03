/* Pure model: no DOM. Runs in the browser (window.RPM) and in Node (module.exports). */
(function (root) {
  var STAGES = ["Scope", "Pre-build", "Configure", "Qualify", "Pilot", "Production", "Fleet"];
  var ONGOING_BAR = 2;              // display length (weeks) for open-ended stages
  var SLIP = { "Blocked": 2, "At Risk": 1 }; // planning assumption: weeks of delay by status
  var INSTALL_TARGET_WEEKS = 6;     // Relling: install in 6 weeks or less

  function weeksFor(stage, tpl) {
    var w = tpl[stage];
    return typeof w === "number" && w > 0 ? w : 0;
  }

  /* Schedule rows for one deployment, in weeks from scope start. */
  function schedule(dep, tpl) {
    var cur = STAGES.indexOf(dep.stage);
    var slip = SLIP[dep.status] || 0;
    var t = 0, rows = [];
    STAGES.forEach(function (s, i) {
      var w = weeksFor(s, tpl), ongoing = w === 0;
      var len = ongoing ? ONGOING_BAR : w;
      var ps = t, pe = t + len;
      var fs = ps, fe = pe;
      if (i === cur) fe = pe + slip;
      if (i > cur) { fs = ps + slip; fe = pe + slip; }
      rows.push({
        stage: s, idx: i, ongoing: ongoing,
        plannedStart: ps, plannedEnd: pe, fcStart: fs, fcEnd: fe,
        state: i < cur ? "done" : i === cur ? "current" : "upcoming"
      });
      t = pe;
    });
    var pilot = rows[STAGES.indexOf("Pilot")];
    return {
      rows: rows, slip: slip,
      plannedInstall: pilot.plannedEnd, forecastInstall: pilot.fcEnd,
      target: INSTALL_TARGET_WEEKS,
      total: Math.max.apply(null, rows.map(function (r) { return r.fcEnd; }))
    };
  }

  function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

  /* Urgency: 0 Overdue, 1 This week, 2 Later. today = "YYYY-MM-DD". */
  var BUCKETS = ["Overdue", "This week", "Later"];
  function todo(data, today, depId) {
    var items = [];
    var deps = data.deployments.filter(function (d) { return !depId || d.id === depId; });
    var byId = {}; data.deployments.forEach(function (d) { byId[d.id] = d; });
    function name(id) { return byId[id] ? byId[id].customer : ""; }
    deps.forEach(function (d) {
      if (d.status === "Complete" || d.status === "Live") return;
      var lvl = d.status === "Blocked" ? 0 : d.status === "At Risk" ? 1 : 2;
      var title = d.status === "Blocked" ? "Clear blocker: " + (d.notes || d.next) : d.next;
      items.push({ level: lvl, kind: "Deployment", title: title, detail: d.stage + " · " + d.status, depId: d.id, dep: d.customer });
    });
    data.parts.forEach(function (p) {
      if (depId && p.depId !== depId) return;
      if (p.status === "Received") return;
      var lvl = 2, why = p.status;
      if (p.status === "Late") { lvl = 0; why = "Late"; }
      else if (p.expected && today) {
        var d = daysBetween(today, p.expected);
        if (d < 0) { lvl = 0; why = "Past expected date"; }
        else if (d <= 7) { lvl = 1; why = "Due within 7 days"; }
      }
      items.push({ level: lvl, kind: "Order", title: "Chase " + p.item, detail: why + (p.supplier ? " · " + p.supplier : " · supplier not set"), depId: p.depId || "", dep: name(p.depId) });
    });
    data.edge.forEach(function (e) {
      if (depId && e.depId !== depId) return;
      if (e.retest === "Pass") return;
      var lvl = e.retest === "Fail" ? 0 : 1;
      items.push({ level: lvl, kind: "Problem", title: (e.retest === "Fail" ? "Fix and retest: " : "Finish retest: ") + e.wrong, detail: "Retest " + e.retest.toLowerCase(), depId: e.depId || "", dep: name(e.depId) });
    });
    if (!depId) {
      data.outreach.forEach(function (o) {
        if (o.status !== "Not Contacted") return;
        items.push({ level: 2, kind: "Outreach", title: "Contact " + o.company, detail: o.contact || "", depId: "", dep: "" });
      });
    }
    items.sort(function (a, b) { return a.level - b.level; });
    return items;
  }

  function count(arr, k, v) { return arr.filter(function (x) { return x[k] === v; }).length; }
  function summary(data) {
    return {
      deployments: data.deployments.length,
      blocked: count(data.deployments, "status", "Blocked"),
      atRisk: count(data.deployments, "status", "At Risk"),
      lateOrders: count(data.parts, "status", "Late"),
      openProblems: data.edge.filter(function (e) { return e.retest !== "Pass"; }).length,
      prospects: data.outreach.length
    };
  }
  function stageCounts(data) {
    return STAGES.map(function (s) { return count(data.deployments, "stage", s); });
  }

  /* Map pins: deployments that have coordinates. status key drives marker shape and color. */
  function pins(data) {
    var out = [], unpinned = 0;
    data.deployments.forEach(function (d) {
      var lat = parseFloat(d.lat), lng = parseFloat(d.lng);
      if (isNaN(lat) || isNaN(lng)) { unpinned++; return; }
      var key = d.status === "Blocked" ? "blocked" : d.status === "At Risk" ? "risk" : "ok";
      out.push({ id: d.id, name: d.customer, stage: d.stage, status: d.status, key: key, next: d.next, location: d.location || "", demo: !!d.demoLoc, approx: !!d.approx, lat: lat, lng: lng });
    });
    return { pins: out, unpinned: unpinned };
  }

  var api = { pins: pins, STAGES: STAGES, BUCKETS: BUCKETS, INSTALL_TARGET_WEEKS: INSTALL_TARGET_WEEKS, schedule: schedule, todo: todo, summary: summary, stageCounts: stageCounts };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.RPM = api;
})(typeof window !== "undefined" ? window : globalThis);
