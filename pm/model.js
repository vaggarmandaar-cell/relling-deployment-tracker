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

  /* ---------- email drafts, mail matching, calendar ---------- */
  function clean(s) { return String(s == null ? "" : s).replace(/\s*\([^)]*\)\s*/g, " ").replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim(); }
  function fmt(d) { if (!d) return ""; var p = String(d).split("-"); return p.length === 3 ? p[1] + "/" + p[2] + "/" + p[0] : d; }

  /* Draft for an Email button. kind: deployment | part | edge | outreach. Only uses fields the row has; no invented recipients. */
  function emailDraft(kind, row, dep) {
    var to = "", subject = "", lines = [];
    if (kind === "deployment") {
      to = row.email || "";
      subject = "Relling: " + clean(row.customer) + " (" + row.stage + ")";
      lines = ["Hi,", "", "Update on " + clean(row.customer) + " (" + (row.job || "deployment") + "). It is at the " + row.stage + " stage, status " + row.status + ".", "Next step: " + (row.next || "to be set") + "."];
    } else if (kind === "part") {
      to = row.email || "";
      subject = "Order check: " + row.item;
      lines = [row.supplier ? "Hi " + row.supplier + "," : "Hi,", "", "Checking on our order of " + row.item + (dep ? " for " + clean(dep.customer) : "") + ".",
        row.expected ? "We expected it on " + fmt(row.expected) + "." : "We do not have an expected date yet.", "Can you confirm where it is and when it will arrive?"];
    } else if (kind === "edge") {
      to = (dep && dep.email) || "";
      subject = "Edge case: " + (row.station || "problem") + " at " + row.cell;
      lines = ["Hi,", "", "Logging an edge case" + (row.part && row.part.charAt(0) !== "[" ? " on " + row.part : "") + ".", "Problem: " + row.wrong, row.root ? "Why it happened: " + row.root : "", row.fix ? "Fix: " + row.fix : "Fix: not yet.", "Retest: " + row.retest + "."].filter(function (x, i, a) { return x !== "" || a[i - 1] === ""; });
    } else {
      to = row.email || "";
      subject = "Relling robot cells for " + clean(row.company);
      lines = ["Hi,", "", "I am reaching out from Relling. " + (row.fit || "We think a Relling robot cell could help with your high-mix work."), "Relling installs a robot workcell in 6 weeks or less. Would a short call make sense?"];
    }
    return { to: to, subject: subject, body: lines.join("\n") + "\n\nThanks," };
  }
  function gmailUrl(d) {
    return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(d.to || "") + "&su=" + encodeURIComponent(d.subject || "") + "&body=" + encodeURIComponent(d.body || "");
  }

  /* Names we search the mailbox for: deployments, suppliers, prospects. Placeholder text in [brackets] is dropped. */
  function mailTerms(data) {
    var seen = {}, out = [];
    function add(kind, label, depId) {
      var t = clean(label);
      if (/^\s*\[/.test(String(label || "")) || t.length < 4 || /^(city|owner)/i.test(t) || seen[kind + t.toLowerCase()]) return;
      seen[kind + t.toLowerCase()] = 1; out.push({ kind: kind, term: t, depId: depId || "" });
    }
    data.deployments.forEach(function (d) { add("Deployment", d.customer, d.id); });
    data.parts.forEach(function (p) { add("Supplier", p.supplier, p.depId); });
    data.outreach.forEach(function (o) { add("Prospect", o.company, ""); });
    return out;
  }
  /* Tag fetched messages [{id,from,subject,snippet,date}] with the term they mention. Unmatched mail is dropped. */
  function matchMail(msgs, data) {
    var terms = mailTerms(data);
    return msgs.map(function (m) {
      var hay = (m.from + " " + m.subject + " " + m.snippet).toLowerCase();
      var tags = terms.filter(function (t) { return hay.indexOf(t.term.toLowerCase()) >= 0; });
      return { msg: m, tags: tags };
    }).filter(function (x) { return x.tags.length; });
  }

  /* Tag Drive files [{id,name,owner,...}] with the term their name mentions. Unmatched files are dropped. */
  function matchFiles(files, data) {
    var terms = mailTerms(data);
    return files.map(function (f) {
      var hay = (f.name + " " + f.owner).toLowerCase();
      return { file: f, tags: terms.filter(function (t) { return hay.indexOf(t.term.toLowerCase()) >= 0; }) };
    }).filter(function (x) { return x.tags.length; });
  }

  /* Calendar entries: the app's own dates plus Google events. Dates are "YYYY-MM-DD". */
  function calendarItems(data, events) {
    var items = [];
    function link(id, tab) { return id ? "#/deployment/" + id + "/" + tab : "#/" + tab; }
    data.parts.forEach(function (p) {
      if (p.expected && p.status !== "Received") items.push({ date: p.expected, kind: "Order", title: "Expected: " + p.item, href: link(p.depId, "parts"), depId: p.depId });
      if (p.received) items.push({ date: p.received, kind: "Order", title: "Received: " + p.item, href: link(p.depId, "parts"), depId: p.depId });
    });
    data.edge.forEach(function (e) {
      if (e.date) items.push({ date: e.date, kind: "Problem", title: (e.station || "Problem") + " · " + e.cell, href: link(e.depId, "edge"), depId: e.depId });
    });
    (events || []).forEach(function (ev) {
      var s = ev.start && (ev.start.date || (ev.start.dateTime || "").slice(0, 10));
      if (s) items.push({ date: s, kind: "Google", title: ev.summary || "(no title)", url: ev.htmlLink || "" });
    });
    items.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return items;
  }

  var api = { emailDraft: emailDraft, gmailUrl: gmailUrl, mailTerms: mailTerms, matchMail: matchMail, matchFiles: matchFiles, calendarItems: calendarItems, pins: pins, STAGES: STAGES, BUCKETS: BUCKETS, INSTALL_TARGET_WEEKS: INSTALL_TARGET_WEEKS, schedule: schedule, todo: todo, summary: summary, stageCounts: stageCounts };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.RPM = api;
})(typeof window !== "undefined" ? window : globalThis);
