import { expect, test } from "vitest";
import { writeMonths } from "~/components/advice";
import { adviseTree, findGuide, findStyle } from "~/lib/advice";
import { GUIDES, POT_TIPS, SOURCES, STYLE_TIPS, type Tip } from "~/lib/advice-data";
import type { tree } from "~/lib/schema.server";
import { parseTree, readTreeForm, STYLES } from "~/lib/tree";
import fr from "~/locales/fr.json";

function make(fields: Record<string, string | string[]>) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ ageKind: "unknown", ...fields })) {
    for (const one of [value].flat()) form.append(name, one);
  }
  return parseTree(readTreeForm(form), 2026).tree as typeof tree.$inferSelect;
}
const MAPLE = { species: "Érable du Japon", scientificName: "Acer palmatum" };
const keys = (tips: { key: string }[]) => tips.map(({ key }) => key);

const all: [string, Tip][] = [
  ...Object.entries(GUIDES).flatMap(([id, guide]) => [
    ...Object.entries(guide.tips).map(([name, tip]): [string, Tip] => [`${id}.${name}`, tip]),
    [`${id}.style`, guide.style] as [string, Tip],
  ]),
  ...Object.entries(STYLE_TIPS).flatMap(([style, tips]) =>
    Object.entries(tips).map(([name, tip]): [string, Tip] => [`${style}.${name}`, tip]),
  ),
  ...Object.entries(POT_TIPS).map(([name, tip]): [string, Tip] => [`pot.${name}`, tip]),
];

test("AC-44: every piece of advice has its text, and as many sources as it claims", () => {
  const written = Object.entries(fr.advice.tips).flatMap(([group, tips]) =>
    Object.entries(tips).map(([name, { title, text }]) => {
      expect(title && text, `${group}.${name}`).toBeTruthy();
      return `${group}.${name}`;
    }),
  );
  expect(written.sort()).toEqual(all.map(([key]) => key).sort());

  for (const [key, { certainty, sources }] of all) {
    const sites = new Set(sources.map((id) => SOURCES[id][0]));
    expect(sites.size, `${key} counts a site twice`).toBe(sources.length);
    if (certainty === "single") expect(sites.size, key).toBe(1);
    else expect(sites.size, key).toBeGreaterThan(1);
  }
  const used = new Set(all.flatMap(([, { sources }]) => sources));
  expect(Object.keys(SOURCES).filter((id) => !used.has(id as keyof typeof SOURCES))).toEqual([]);
});

test("AC-41: a species is recognised by its names, and asked when the name covers several", () => {
  const find = (species: string, scientificName = "") => {
    const found = findGuide({ species, scientificName });
    return found && [found.id, found.sure];
  };
  expect(find("érable du  Japon")).toEqual(["japaneseMaple", true]);
  expect(find("", "Acer palmatum 'Deshojo'")).toEqual(["japaneseMaple", true]);
  expect(find("Genévrier de Chine Itoigawa")).toEqual(["chineseJuniper", true]);
  expect(find("Olivier")).toEqual(["olive", true]);
  expect(find("Pin")).toEqual(["scotsPine", false]);
  expect(find("", "Pinus")).toEqual(["scotsPine", false]);
  // Other species of the same genus have other needs.
  expect(find("Pin noir du Japon")).toBeNull();
  expect(find("Pin", "Pinus thunbergii")).toBeNull();
  expect(find("Érable du Japon", "Acer buergerianum")).toBeNull();
  expect(find("Olivier de Bohême")).toBeNull();
  expect(find("")).toBeNull();
});

test("AC-42: advice follows the season, the stage and the place of the tree", () => {
  const spring = adviseTree(make({ ...MAPLE, exposure: "partialShade" }), 4);
  expect(keys(spring.now)).toContain("japaneseMaple.repotting");
  expect(keys(spring.now)).not.toContain("japaneseMaple.waterWinter");
  expect(keys(spring.other)).toContain("japaneseMaple.waterWinter");
  expect(keys([...spring.now, ...spring.other])).not.toContain("japaneseMaple.indoors");

  // Advice for one stage comes last when the stage is not known, and goes away when it is another one.
  expect(spring.now.at(-1)!.stages).not.toBeNull();
  const young = adviseTree(make({ ...MAPLE, stages: "youngPlant" }), 4);
  expect(young.now.every(({ stages }) => stages === null)).toBe(true);
  expect(keys(adviseTree(make({ ...MAPLE, stages: "refinement" }), 4).now)).toContain("japaneseMaple.pinching");

  // An outdoor tree kept inside: that comes before anything else, in any month.
  for (let month = 1; month <= 12; month++) {
    const { now } = adviseTree(make({ ...MAPLE, exposure: "indoors" }), month);
    expect(now[0].key).toBe("japaneseMaple.indoors");
    expect(keys(now)).not.toContain("japaneseMaple.frost");
  }
  // In the ground, there is nothing to repot nor to shelter.
  const planted = adviseTree(make({ ...MAPLE, container: "ground" }), 3);
  expect(keys(planted.now)).not.toContain("japaneseMaple.repotting");
  expect(keys(planted.now)).not.toContain("japaneseMaple.frost");
  // A ficus is taken to be inside until its sheet says otherwise.
  expect(keys(adviseTree(make({ species: "Ficus retusa" }), 1).now)).toContain("ficus.light");
  expect(keys(adviseTree(make({ species: "Ficus retusa", exposure: "shade" }), 1).now)).not.toContain("ficus.light");
});

test("AC-41: a vague or unknown species gets no advice of its own", () => {
  for (const species of ["Pin", "Chêne", ""]) {
    const { now, other, style } = adviseTree(make({ species }), 6);
    expect([...now, ...other, style.species].filter(Boolean)).toEqual([]);
  }
});

test("AC-43: advice follows the style aimed at, under its Japanese or French name", () => {
  for (const style of STYLES) expect(findStyle(style)).toBe(style);
  expect(findStyle("Semi-cascade")).toBe("Han-kengai");
  expect(findStyle("cascade")).toBe("Kengai");
  expect(findStyle("Droit informel")).toBe("Moyogi");
  expect(findStyle("Sokan")).toBeNull();
  const { style } = adviseTree(make({ ...MAPLE, targetStyle: "Moyogi" }), 1);
  expect(style.species).toMatchObject({ key: "japaneseMaple.style" });
  expect(keys(style.tips)).toEqual(["Moyogi.trunk", "Moyogi.branches", "Moyogi.pot"]);
});

test("AC-43: advice follows the pot and what is in it", () => {
  const pot = (fields: Record<string, string | string[]>) => keys(adviseTree(make(fields), 1).pot);
  expect(pot({})).toEqual([]);
  expect(pot({ container: "colander", substrate: ["akadama", "pumice"] })).toEqual([
    "pot.colander",
    "pot.akadama",
    "pot.akadamaAge",
    "pot.pumice",
  ]);
  expect(pot({ container: "bonsaiPot", potMaterial: "glazed" })).toContain("pot.frost");
  expect(pot({ container: "bonsaiPot", potMaterial: "glazed", exposure: "indoors" })).not.toContain("pot.frost");
  expect(pot({ container: "ground" })).toEqual([]);
});

test("AC-42: months are written out", () => {
  expect(writeMonths([11, 12, 1, 2])).toBe("de novembre à février");
  expect(writeMonths([4, 5, 6])).toBe("d’avril à juin");
  expect(writeMonths([3, 8, 9])).toBe("mars, août et septembre");
  expect(writeMonths([2, 3, 7, 8, 9])).toBe("février, mars et de juillet à septembre");
  expect(writeMonths([2, 3])).toBe("février et mars");
});
