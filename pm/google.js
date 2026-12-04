/* Browser-only Google connector: Google Identity Services token flow, no server, no secret.
   The OAuth client ID is stored in localStorage; the access token is held in memory only. */
(function (root) {
  "use strict";
  var KEY = "relling.pm.google.v1";
  var SCOPE = "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/drive.metadata.readonly";
  var token = "", expires = 0, gsi = null;

  function clientId() { try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } }
  function setClientId(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} }
  function httpOk() { return location.protocol === "http:" || location.protocol === "https:"; }
  function connected() { return !!token && Date.now() < expires; }

  /* Load Google's sign-in script ahead of time so the popup opens straight from the click. */
  function preload() {
    if (gsi || !httpOk()) return gsi;
    gsi = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = res; s.onerror = function () { gsi = null; rej(new Error("Could not load Google sign-in (offline?).")); };
      document.head.appendChild(s);
    });
    return gsi;
  }

  function connect() {
    var id = clientId();
    if (!id) return Promise.reject(new Error("Add your Google client ID first."));
    if (!httpOk()) return Promise.reject(new Error("Open the app over http://localhost, not as a file."));
    if (!root.google || !root.google.accounts) { preload(); return Promise.reject(new Error("Google sign-in is still loading. Try again in a second.")); }
    return new Promise(function (res, rej) {
      var c = root.google.accounts.oauth2.initTokenClient({
        client_id: id, scope: SCOPE,
        callback: function (r) {
          if (r.error) return rej(new Error(r.error_description || r.error));
          token = r.access_token; expires = Date.now() + (r.expires_in || 3600) * 1000 - 30000; res();
        },
        error_callback: function (e) { rej(new Error(e && e.type === "popup_closed" ? "Sign-in was closed." : "Google sign-in failed.")); }
      });
      c.requestAccessToken({ prompt: "" });
    });
  }
  function disconnect() {
    var t = token; token = ""; expires = 0;
    try { if (t && root.google && root.google.accounts) root.google.accounts.oauth2.revoke(t, function () {}); } catch (e) {}
  }

  function api(url) {
    if (!connected()) return Promise.reject(new Error("Connect Google first."));
    return fetch(url, { headers: { Authorization: "Bearer " + token } }).then(function (r) {
      if (r.status === 401) { token = ""; throw new Error("Google session expired. Connect again."); }
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error((j.error && j.error.message) || "Google returned " + r.status); });
      return r.json();
    });
  }

  /* Recent mail matching the given terms. Returns [{id,from,subject,snippet,date}]. */
  function inbox(terms, max) {
    var q = "newer_than:90d (" + terms.slice(0, 20).map(function (t) { return '"' + t.replace(/"/g, "") + '"'; }).join(" OR ") + ")";
    var base = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
    return api(base + "?maxResults=" + (max || 20) + "&q=" + encodeURIComponent(q)).then(function (j) {
      return Promise.all((j.messages || []).map(function (m) {
        return api(base + "/" + m.id + "?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date").then(function (d) {
          var h = {}; ((d.payload && d.payload.headers) || []).forEach(function (x) { h[x.name.toLowerCase()] = x.value; });
          return { id: d.id, from: h.from || "", subject: h.subject || "(no subject)", date: h.date || "", snippet: d.snippet || "" };
        });
      }));
    });
  }
  /* Primary-calendar events between two ISO timestamps. */
  function events(timeMin, timeMax) {
    return api("https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=" +
      encodeURIComponent(timeMin) + "&timeMax=" + encodeURIComponent(timeMax)).then(function (j) { return j.items || []; });
  }

  /* Drive files whose name contains any term (metadata only: name, type, owner, link). Returns [{id,name,mimeType,modified,link,owner}]. */
  function files(terms, max) {
    var q = "trashed=false and (" + terms.slice(0, 15).map(function (t) { return "name contains '" + t.replace(/\\/g, "").replace(/'/g, "\\'") + "'"; }).join(" or ") + ")";
    return api("https://www.googleapis.com/drive/v3/files?pageSize=" + (max || 30) + "&orderBy=modifiedTime%20desc&fields=" +
      encodeURIComponent("files(id,name,mimeType,modifiedTime,webViewLink,owners(displayName))") + "&q=" + encodeURIComponent(q)).then(function (j) {
      return (j.files || []).map(function (f) {
        return { id: f.id, name: f.name || "(untitled)", mimeType: f.mimeType || "", modified: f.modifiedTime || "", link: f.webViewLink || "", owner: (f.owners && f.owners[0] && f.owners[0].displayName) || "" };
      });
    });
  }

  root.RGoogle = { clientId: clientId, setClientId: setClientId, httpOk: httpOk, connected: connected, preload: preload, connect: connect, disconnect: disconnect, inbox: inbox, events: events, files: files };
})(window);
