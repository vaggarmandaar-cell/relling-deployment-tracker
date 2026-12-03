/* Seed data for the Relling PM app.
   Only the rows from the original tracker: 2 real public examples, templates, and 1 format example.
   No invented customers, suppliers or incidents. */
(function (root) {
  var DEFAULT_CONFIG = "12.5 kg payload, 1.3 m reach, ±0.05 mm";
  var DEFAULT_INSTALL = "6 weeks or less from scope";
  var R = "Real example", T = "Template", F = "Format example";

  var SEED = {
    // Planning assumptions (weeks per stage). Relling only publishes "install in 6 weeks or less".
    // Production and Fleet are ongoing. Editable in the app.
    weeks: { "Scope": 1, "Pre-build": 1, "Configure": 1, "Qualify": 1, "Pilot": 2 },
    deployments: [
      { id: "d1", tag: R, customer: "Deburring pilot shop (Jai Relan talk, Sept 30, 2026)", industry: "Other", job: "Edge deburring", stage: "Production", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "Relling", status: "Complete", next: "Expand to additional cells as the work pays for them", notes: "Automated for about $150,000 and now making 5 times as many parts." },
      { id: "d2", tag: R, customer: "Partner production floor cell (reported May 26, 2026)", industry: "Other", job: "Production floor cell", stage: "Production", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "Relling", status: "Live", next: "Keep cell running and log any edge cases same day", notes: "Partner production floor cell reported May 26, 2026." },
      { id: "d3", tag: T, location: "Wichita, KS", lat: 37.6872, lng: -97.3301, demoLoc: true, customer: "[Aerospace shop name]", industry: "Aerospace", job: "Edge deburring", stage: "Scope", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "[Owner]", status: "On Track", next: "Run scoping call and confirm part families", notes: "Template row showing format at Scope." },
      { id: "d4", tag: T, location: "Detroit, MI", lat: 42.3314, lng: -83.0458, demoLoc: true, customer: "[Automotive shop name]", industry: "Automotive", job: "Weld grinding", stage: "Pre-build", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "[Owner]", status: "At Risk", next: "Confirm parts have shipped for the cell build", notes: "Template row showing format at Pre-build." },
      { id: "d5", tag: T, location: "San Jose, CA", lat: 37.3382, lng: -121.8863, demoLoc: true, customer: "[Electronics shop name]", industry: "Electronics", job: "Surface sanding", stage: "Qualify", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "[Owner]", status: "Blocked", next: "Clear the blocker, then rerun qualification parts", notes: "Template row showing format at Qualify. Blocker goes here." }
    ],
    parts: [
      { id: "p1", tag: T, depId: "d4", item: "Robot arm", supplier: "", orderDate: "", expected: "", received: "", status: "Late", assignment: "Cell 1", notes: "Template. Core cell component (12.5 kg payload, 1.3 m reach)." },
      { id: "p2", tag: T, depId: "d5", item: "Camera and vision plus probe kit", supplier: "", orderDate: "", expected: "", received: "", status: "In Transit", assignment: "Cell 1", notes: "Template. Enables 100% inspection on every part." },
      { id: "p3", tag: T, depId: "d3", item: "Deburring and finishing tooling", supplier: "", orderDate: "", expected: "", received: "", status: "Ordered", assignment: "Cell 1", notes: "Template. Tooling for the job at this cell." }
    ],
    edge: [
      { id: "e1", tag: T, depId: "d3", date: "", cell: "[Cell / Shop]", part: "[New part number]", station: "Deburring", wrong: "Part variation on a new part number.", root: "New part geometry not yet in the cell's program.", fix: "Handled as a software reconfiguration, not a rebuild of the cell.", retest: "Pass", lesson: "A new part is a reconfiguration in software. Capture the new part's settings for reuse.", owner: "[Owner]" },
      { id: "e2", tag: T, depId: "d4", date: "", cell: "[Cell / Shop]", part: "[Part]", station: "Inspection", wrong: "Vision system flagged an out-of-spec part under 100% inspection.", root: "Part out of tolerance, caught by cameras and probes.", fix: "Part pulled and logged; upstream process checked.", retest: "Pending", lesson: "100% inspection catches what sampling would miss. Log each flag with its cause.", owner: "[Owner]" },
      { id: "e3", tag: T, depId: "d5", date: "", cell: "[Cell / Shop]", part: "[Part]", station: "Changeover", wrong: "Changeover ran long.", root: "Tooling and skills changes were not sequenced.", fix: "Sequence tooling and skills changes before starting changeover.", retest: "Fail", lesson: "Plan tooling and skills changes as one sequenced step.", owner: "[Owner]" }
    ],
    outreach: [
      { id: "o1", tag: F, company: "[Example Precision Machining]", industry: "Aerospace", location: "City, ST", types: "Edge deburring on high-mix machined parts", fit: "Small shop one layer below the primes with manual deburring today.", source: "https://www.thomasnet.com/", contact: "Owner or Operations Lead", status: "Not Contacted" }
    ]
  };


  /* Offline lookup so "City, ST" can be pinned with no network call. Coordinates are approximate. */
  var CITIES = {
    "birmingham, al":[33.52,-86.80],"phoenix, az":[33.45,-112.07],"tucson, az":[32.22,-110.97],"little rock, ar":[34.75,-92.29],
    "los angeles, ca":[34.05,-118.24],"san diego, ca":[32.72,-117.16],"san jose, ca":[37.34,-121.89],"sacramento, ca":[38.58,-121.49],"fremont, ca":[37.55,-121.99],
    "denver, co":[39.74,-104.99],"hartford, ct":[41.76,-72.67],"wilmington, de":[39.74,-75.55],"jacksonville, fl":[30.33,-81.66],"orlando, fl":[28.54,-81.38],"tampa, fl":[27.95,-82.46],
    "atlanta, ga":[33.75,-84.39],"boise, id":[43.62,-116.20],"chicago, il":[41.88,-87.63],"rockford, il":[42.27,-89.09],
    "indianapolis, in":[39.77,-86.16],"fort wayne, in":[41.08,-85.14],"des moines, ia":[41.59,-93.62],"cedar rapids, ia":[41.98,-91.67],"wichita, ks":[37.69,-97.33],
    "louisville, ky":[38.25,-85.76],"new orleans, la":[29.95,-90.07],"portland, me":[43.66,-70.26],"baltimore, md":[39.29,-76.61],"boston, ma":[42.36,-71.06],"worcester, ma":[42.26,-71.80],
    "detroit, mi":[42.33,-83.05],"grand rapids, mi":[42.96,-85.67],"minneapolis, mn":[44.98,-93.27],"jackson, ms":[32.30,-90.18],"kansas city, mo":[39.10,-94.58],"st. louis, mo":[38.63,-90.20],"saint louis, mo":[38.63,-90.20],
    "billings, mt":[45.78,-108.50],"omaha, ne":[41.26,-95.93],"las vegas, nv":[36.17,-115.14],"manchester, nh":[42.99,-71.46],"newark, nj":[40.74,-74.17],"albuquerque, nm":[35.08,-106.65],
    "new york, ny":[40.71,-74.01],"buffalo, ny":[42.89,-78.88],"rochester, ny":[43.16,-77.61],"charlotte, nc":[35.23,-80.84],"raleigh, nc":[35.78,-78.64],"greensboro, nc":[36.07,-79.79],
    "fargo, nd":[46.88,-96.79],"columbus, oh":[39.96,-83.00],"cleveland, oh":[41.50,-81.69],"cincinnati, oh":[39.10,-84.51],"dayton, oh":[39.76,-84.19],"toledo, oh":[41.65,-83.54],
    "oklahoma city, ok":[35.47,-97.52],"tulsa, ok":[36.15,-95.99],"portland, or":[45.52,-122.68],"pittsburgh, pa":[40.44,-79.99],"philadelphia, pa":[39.95,-75.17],"erie, pa":[42.13,-80.09],
    "providence, ri":[41.82,-71.41],"greenville, sc":[34.85,-82.39],"charleston, sc":[32.78,-79.93],"sioux falls, sd":[43.55,-96.73],"nashville, tn":[36.16,-86.78],"memphis, tn":[35.15,-90.05],"chattanooga, tn":[35.05,-85.31],
    "houston, tx":[29.76,-95.37],"dallas, tx":[32.78,-96.80],"austin, tx":[30.27,-97.74],"san antonio, tx":[29.42,-98.49],"el paso, tx":[31.76,-106.49],"fort worth, tx":[32.76,-97.33],
    "salt lake city, ut":[40.76,-111.89],"burlington, vt":[44.48,-73.21],"richmond, va":[37.54,-77.44],"seattle, wa":[47.61,-122.33],"spokane, wa":[47.66,-117.43],"charleston, wv":[38.35,-81.63],
    "milwaukee, wi":[43.04,-87.91],"madison, wi":[43.07,-89.40],"green bay, wi":[44.52,-88.02],"cheyenne, wy":[41.14,-104.82],"anchorage, ak":[61.22,-149.90],"honolulu, hi":[21.31,-157.86]
  };
  var STATES = {AL:[32.8,-86.8],AK:[64.2,-149.5],AZ:[34.2,-111.7],AR:[34.9,-92.4],CA:[37.2,-119.5],CO:[39.0,-105.5],CT:[41.6,-72.7],DE:[39.0,-75.5],FL:[28.6,-82.4],GA:[32.7,-83.4],HI:[20.8,-156.3],ID:[44.4,-114.6],IL:[40.0,-89.2],IN:[39.9,-86.3],IA:[42.1,-93.5],KS:[38.5,-98.4],KY:[37.5,-85.3],LA:[31.0,-92.0],ME:[45.4,-69.2],MD:[39.0,-76.8],MA:[42.3,-71.8],MI:[44.3,-85.4],MN:[46.3,-94.3],MS:[32.7,-89.7],MO:[38.4,-92.5],MT:[47.0,-109.6],NE:[41.5,-99.8],NV:[39.3,-116.6],NH:[43.7,-71.6],NJ:[40.1,-74.7],NM:[34.4,-106.1],NY:[42.9,-75.5],NC:[35.5,-79.4],ND:[47.5,-100.5],OH:[40.3,-82.8],OK:[35.6,-97.5],OR:[43.9,-120.6],PA:[40.9,-77.8],RI:[41.7,-71.5],SC:[33.9,-80.9],SD:[44.4,-100.2],TN:[35.8,-86.3],TX:[31.5,-99.3],UT:[39.3,-111.7],VT:[44.1,-72.7],VA:[37.5,-78.8],WA:[47.4,-120.5],WV:[38.6,-80.6],WI:[44.6,-89.9],WY:[43.0,-107.5]};
  /* "Detroit, MI" or "Detroit MI" -> {lat,lng,approx}. A known state with an unknown city gives an approximate state-level pin. */
  function geocode(text) {
    var t = String(text || "").trim().replace(/\s+/g, " ");
    var m = t.match(/^(.*?)[,\s]+([A-Za-z]{2})$/);
    var st = m ? m[2].toUpperCase() : (/^[A-Za-z]{2}$/.test(t) ? t.toUpperCase() : "");
    if (!st || !STATES[st]) return null;
    if (m) {
      var c = CITIES[m[1].trim().toLowerCase() + ", " + st.toLowerCase()];
      if (c) return { lat: c[0], lng: c[1], approx: false };
    }
    return { lat: STATES[st][0], lng: STATES[st][1], approx: true };
  }

  var api = { geocode: geocode, SEED: SEED, DEFAULT_CONFIG: DEFAULT_CONFIG, DEFAULT_INSTALL: DEFAULT_INSTALL };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.RPM_DATA = api;
})(typeof window !== "undefined" ? window : globalThis);
