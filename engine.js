// KTF Readings free mini-check engine (2026-11-24).
// Same rules as ../saju.mjs (the paid reading): year pillar from 입춘 (Sun at 315°),
// day pillar from (JDN + 49) mod 60, branch relations from the same tables.
// The Sun's longitude comes from Meeus' low-precision formula (about 0.01°, so about
// 15 minutes of time), instead of JPL Horizons, so it runs offline in the browser.
(function (root) {
  const STEMS = [..."甲乙丙丁戊己庚辛壬癸"];
  const BRANCHES = [..."子丑寅卯辰巳午未申酉戌亥"];
  const BRANCH_KO = [..."자축인묘진사오미신유술해"];
  const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  const ANIMAL_KO = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
  const STEM_ELEM = ["Wood", "Wood", "Fire", "Fire", "Earth", "Earth", "Metal", "Metal", "Water", "Water"];

  const pillar = (i60) => {
    const s = i60 % 10, b = i60 % 12;
    return {index60: i60, hanja: STEMS[s] + BRANCHES[b], stem: STEMS[s], branch: BRANCHES[b], branchIdx: b,
      element: STEM_ELEM[s], animal: ANIMALS[b], animalKo: ANIMAL_KO[b], branchKo: BRANCH_KO[b]};
  };

  function jdn(Y, M, D) {
    const a = Math.floor((14 - M) / 12), y = Y + 4800 - a, m = M + 12 * a - 3;
    return D + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  }
  // Apparent solar longitude (degrees) at a Julian Date (UT is close enough at this precision).
  function sunLon(jd) {
    const T = (jd - 2451545) / 36525, r = Math.PI / 180;
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * r)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * M * r) + 0.000289 * Math.sin(3 * M * r);
    const om = 125.04 - 1934.136 * T;
    const lon = L0 + C - 0.00569 - 0.00478 * Math.sin(om * r);
    return ((lon % 360) + 360) % 360;
  }
  // Julian Date of local midnight starting the civil day Y-M-D at UTC offset tz (hours).
  const jdLocalMidnight = (Y, M, D, tz) => jdn(Y, M, D) - 0.5 - tz / 24;

  // Saju year for a civil date, given the Sun's longitude.
  const sajuYear = (Y, M, lon) => (M <= 2 && lon >= 270 && lon < 315 ? Y - 1 : Y);
  const yearPillarFor = (sy) => pillar((((sy - 4) % 60) + 60) % 60);

  /**
   * Year and day pillars for a civil birth date.
   * tz = the birthplace's UTC offset, or null when unknown (a buyer): then every offset from
   * -12 to +14 is tried and a 입춘 inside that window marks the year as ambiguous.
   */
  function chart(iso, tz) {
    const [Y, M, D] = iso.split("-").map(Number);
    const day = pillar((((jdn(Y, M, D) + 49) % 60) + 60) % 60);
    const known = tz !== null && tz !== undefined;
    const startJd = jdLocalMidnight(Y, M, D, known ? tz : 14), endJd = jdLocalMidnight(Y, M, D, known ? tz : -12) + 1;
    const yA = sajuYear(Y, M, sunLon(startJd)), yB = sajuYear(Y, M, sunLon(endJd));
    // Main answer: Korea's own clock (UTC+9) at noon, or the known birthplace at noon.
    const noon = jdLocalMidnight(Y, M, D, known ? tz : 9) + 0.5;
    const yMain = sajuYear(Y, M, sunLon(noon));
    const res = {date: iso, year: yearPillarFor(yMain), day};
    if (yA !== yB) {
      res.yearAmbiguous = true;
      res.yearAlt = yearPillarFor(yMain === yA ? yB : yA);
    }
    return res;
  }

  // Branch relations: a straight port of saju.mjs branchRelations.
  const set = (s) => new Set([...s]);
  const same = (A, B) => A.size === B.size && [...A].every((x) => B.has(x));
  const SAMHAP = [["申子辰", "Water"], ["亥卯未", "Wood"], ["寅午戌", "Fire"], ["巳酉丑", "Metal"]];
  const YUKHAP = ["子丑", "寅亥", "卯戌", "辰酉", "巳申", "午未"];
  const WONJIN = ["子未", "丑午", "寅酉", "卯申", "辰亥", "巳戌"];
  const HAE = ["子未", "丑午", "寅巳", "卯辰", "申亥", "酉戌"];
  const HYEONG = ["寅巳申", "丑戌未", "子卯"];
  const SELF_HYEONG = "辰午酉亥";
  function branchRelations(a, b) {
    const out = [], pair = set(a + b);
    if (a === b) {
      out.push({id: "same"});
      if (SELF_HYEONG.includes(a)) out.push({id: "self"});
    }
    for (const [g, el] of SAMHAP) if (a !== b && g.includes(a) && g.includes(b)) out.push({id: "half", group: g, el});
    if (YUKHAP.some((p) => same(set(p), pair))) out.push({id: "six"});
    if ((((BRANCHES.indexOf(a) - BRANCHES.indexOf(b)) % 12) + 12) % 12 === 6) out.push({id: "clash"});
    if (WONJIN.some((p) => same(set(p), pair))) out.push({id: "wonjin"});
    if (HAE.some((p) => same(set(p), pair))) out.push({id: "harm"});
    if (a !== b && HYEONG.some((g) => g.includes(a) && g.includes(b))) out.push({id: "punish"});
    if (!out.length) out.push({id: "none"});
    return out;
  }
  // Which relation leads, following the approved boundaries: six-harmony and clash lead over
  // punishment; 원진 leads over harm; harmonies before tensions.
  const ORDER = ["six", "half", "clash", "wonjin", "punish", "harm", "same", "none"];
  const lead = (rels) => ORDER.map((id) => rels.find((r) => r.id === id)).find(Boolean);

  // Animals whose year branch makes a six-harmony or half-harmony with branch b.
  function harmonyBranches(b) {
    return BRANCHES.filter((x) => x !== b && branchRelations(b, x).some((r) => r.id === "six" || r.id === "half"));
  }

  const api = {STEMS, BRANCHES, ANIMALS, STEM_ELEM, chart, branchRelations, lead, harmonyBranches, sunLon, jdn};
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.KTF = api;
})(typeof window !== "undefined" ? window : globalThis);
