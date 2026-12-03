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
      { id: "d3", tag: T, customer: "[Aerospace shop name]", industry: "Aerospace", job: "Edge deburring", stage: "Scope", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "[Owner]", status: "On Track", next: "Run scoping call and confirm part families", notes: "Template row showing format at Scope." },
      { id: "d4", tag: T, customer: "[Automotive shop name]", industry: "Automotive", job: "Weld grinding", stage: "Pre-build", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "[Owner]", status: "At Risk", next: "Confirm parts have shipped for the cell build", notes: "Template row showing format at Pre-build." },
      { id: "d5", tag: T, customer: "[Electronics shop name]", industry: "Electronics", job: "Surface sanding", stage: "Qualify", config: DEFAULT_CONFIG, install: DEFAULT_INSTALL, owner: "[Owner]", status: "Blocked", next: "Clear the blocker, then rerun qualification parts", notes: "Template row showing format at Qualify. Blocker goes here." }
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

  var api = { SEED: SEED, DEFAULT_CONFIG: DEFAULT_CONFIG, DEFAULT_INSTALL: DEFAULT_INSTALL };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.RPM_DATA = api;
})(typeof window !== "undefined" ? window : globalThis);
