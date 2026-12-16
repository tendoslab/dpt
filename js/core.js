/* Question bank loader and specialty definitions. Loaded before the data files. */
(function () {
  "use strict";

  // The nine specialist fields recognised by the Australian College of Physiotherapists,
  // plus "General" for core skills that sit across all of them.
  const SPECS = [
    { key: "cardio", name: "Cardiorespiratory", short: "Cardio", hue: 4,
      blurb: "Heart and lung conditions: wards, ICU and surgery, airway clearance, oxygen, and cardiac and pulmonary rehab." },
    { key: "msk", name: "Musculoskeletal", short: "MSK", hue: 26,
      blurb: "Joints, bones, muscles, tendons and ligaments: triage, assessment, injury management and exercise rehab." },
    { key: "sports", name: "Sports", short: "Sports", hue: 46,
      blurb: "Acute and overuse injuries in active people: on-field care, load management and return to sport." },
    { key: "occ", name: "Occupational", short: "Occ", hue: 88,
      blurb: "Health at work: hazards and risk, ergonomics, manual handling, occupational disease and return to work." },
    { key: "pelvic", name: "Continence & Pelvic Health", short: "Pelvic", hue: 164,
      blurb: "Bladder, bowel and pelvic floor, pregnancy and the postnatal period, and pelvic health in all genders." },
    { key: "gero", name: "Gerontological", short: "Gero", hue: 196,
      blurb: "Older adults: falls, frailty, delirium and dementia, fractures, and healthy ageing." },
    { key: "neuro", name: "Neurological", short: "Neuro", hue: 232,
      blurb: "Stroke, brain and spinal cord injury and neuropathies: retraining movement, balance and coordination." },
    { key: "pain", name: "Pain", short: "Pain", hue: 268,
      blurb: "Persistent and complex pain: pain behaviour, referred pain and the psychosocial factors that shape recovery." },
    { key: "paeds", name: "Paediatric", short: "Paeds", hue: 318,
      blurb: "Infants, children and adolescents: growth plates and apophyses, juvenile arthritis and development." },
    { key: "gen", name: "General & Foundations", short: "General", hue: 210, neutral: true,
      blurb: "Core skills every physio uses: assessment, notes, reasoning, evidence, communication, culture and health promotion." }
  ];
  const SPEC_KEYS = new Set(SPECS.map(s => s.key));

  function hash(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  const QB = {
    SPECS,
    items: [],
    byId: Object.create(null),
    units: [],
    problems: [],
    add(meta, rows) {
      if (!this.units.some(u => u.name === meta.unit)) this.units.push({ name: meta.unit, sem: meta.sem });
      rows.forEach((row, i) => {
        const [type, specStr, topic, q] = row;
        const where = meta.unit + " row " + (i + 1);
        let specs = String(specStr || "").split(/\s+/).filter(Boolean);
        const bad = specs.filter(s => !SPEC_KEYS.has(s));
        if (bad.length) this.problems.push(where + ": unknown specialty " + bad.join(", "));
        specs = specs.filter(s => SPEC_KEYS.has(s));
        if (!specs.length) specs = ["gen"];
        const item = { type, specs, topic, q, sem: meta.sem, unit: meta.unit };
        if (type === "m") {
          item.options = row[4];
          item.answer = row[5];
          item.explain = row[6] || "";
          if (!Array.isArray(item.options) || item.options.length < 2 || !(item.answer >= 0 && item.answer < item.options.length))
            this.problems.push(where + ": bad options or answer index");
        } else if (type === "r") {
          item.model = row[4];
          if (!item.model) this.problems.push(where + ": recall row has no model answer");
        } else {
          this.problems.push(where + ": unknown row type " + type);
          return;
        }
        let id = "q" + hash(meta.unit + "|" + q);
        while (this.byId[id]) { this.problems.push(where + ": duplicate question text"); id += "x"; }
        item.id = id;
        this.byId[id] = item;
        this.items.push(item);
      });
    }
  };
  window.QB = QB;
})();
