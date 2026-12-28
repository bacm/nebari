import { type Certainty, type Guide, GUIDES, POT_TIPS, SOURCES, STYLE_TIPS, type Tip } from "./advice-data.ts";
import type { tree } from "./schema.server.ts";
import { normalize, type Stage, type Style } from "./tree.ts";

export type GuideId = keyof typeof GUIDES;
type Tree = typeof tree.$inferSelect;

/** A piece of advice as it is shown. Its texts are `advice.tips.<key>.title` and `.text`. */
export type Advice = {
  key: string;
  certainty: Certainty;
  sources: { site: string; url: string }[];
  months: number[] | null;
  undated: boolean;
  stages: Stage[] | null;
  repotting: boolean;
};

const guide = (id: GuideId): Guide => GUIDES[id];

export const GUIDE_LIST = (Object.keys(GUIDES) as GuideId[]).map((id) => ({
  id,
  scientificName: GUIDES[id].scientificName,
}));

/** `sure` is false when the name also covers other species, such as "pin": only the owner knows. */
export function findGuide({ species, scientificName }: Pick<Tree, "species" | "scientificName">) {
  const [common, scientific] = [species, scientificName].map((name) =>
    normalize(name ?? "").replace(/[’'"]/g, "'").replace(/\s+/g, " "),
  );
  const search = (name: string, group: "names" | "vague") =>
    GUIDE_LIST.find(({ id }) =>
      guide(id)[group].some((known) => (known.includes(" ") ? ` ${name} `.includes(` ${known} `) : name === known)),
    );
  // A full botanical name leaves no doubt, whatever the common one says.
  const names = scientific.includes(" ") ? [scientific] : [common, scientific];
  for (const group of ["names", "vague"] as const) {
    for (const name of names) {
      const found = search(name, group);
      if (found) return { ...found, sure: group === "names" };
    }
  }
  return null;
}

/** Japanese names, and the French ones the owner may have typed. */
const STYLE_NAMES: Record<Style, string[]> = {
  Chokkan: ["chokkan", "chokan", "droitformel"],
  Moyogi: ["moyogi", "droitinformel"],
  Shakan: ["shakan", "penche", "incline"],
  Kengai: ["kengai", "cascade"],
  "Han-kengai": ["hankengai", "semicascade"],
  Bunjingi: ["bunjingi", "bunjin", "literati", "lettre"],
  Hokidachi: ["hokidachi", "balai"],
  Fukinagashi: ["fukinagashi", "battuparlesvents", "battuparlevent"],
};

export function findStyle(text: string | null): Style | null {
  const name = normalize(text ?? "").replace(/[^a-z]/g, "");
  const found = Object.entries(STYLE_NAMES).find(([, names]) => names.includes(name));
  return found ? (found[0] as Style) : null;
}

const show = (key: string, { certainty, sources, months, undated, stages, repotting }: Tip): Advice => ({
  key,
  certainty,
  sources: sources.map((id) => ({ site: SOURCES[id][0], url: SOURCES[id][1] })),
  months: months ?? null,
  undated: undated ?? false,
  stages: stages ?? null,
  repotting: repotting ?? false,
});

/** Everything Nebari can say about this tree. `month` goes from 1 to 12. */
export function adviseTree(tree: Tree, month: number) {
  const found = findGuide(tree);
  const id = found?.sure ? found.id : null;
  const indoors = tree.exposure === null ? id !== null && guide(id).indoors === true : tree.exposure === "indoors";
  const suits = ({ place, stages, potted }: Tip) =>
    !(potted && tree.container === "ground") &&
    (!place || (place === "indoors") === indoors) &&
    // Without a stage on the sheet, the advice says itself which ones it is for.
    (!stages || tree.stages.length === 0 || stages.some((stage) => tree.stages.includes(stage)));

  const tips = id ? Object.entries(guide(id).tips).filter(([, tip]) => suits(tip)) : [];
  const isNow = ([name, { months }]: [string, Tip]) => (months ? months.includes(month) : name === "indoors");
  // A tree that is not where it should live comes first, then what will not wait.
  const urgency = ([name, { months, stages }]: [string, Tip]) =>
    (name === "indoors" ? 0 : (months?.length ?? 12)) + (stages && tree.stages.length === 0 ? 12 : 0);
  const view = ([name, tip]: [string, Tip]) => show(`${id}.${name}`, tip);

  const style = findStyle(tree.targetStyle);
  return {
    guide: found,
    now: tips
      .filter(isNow)
      .sort((a, b) => urgency(a) - urgency(b))
      .map(view),
    other: tips.filter((tip) => !isNow(tip)).map(view),
    style: {
      name: style,
      species: id && show(`${id}.style`, guide(id).style),
      tips: style ? Object.entries(STYLE_TIPS[style]).map(([name, tip]) => show(`${style}.${name}`, tip)) : [],
    },
    pot: Object.entries(POT_TIPS)
      .filter(
        ([, tip]) =>
          suits(tip) &&
          (!tip.containers || (tree.container !== null && tip.containers.includes(tree.container))) &&
          (!tip.materials || (tree.potMaterial !== null && tip.materials.includes(tree.potMaterial))) &&
          (!tip.substrate || tree.substrate.includes(tip.substrate)),
      )
      .map(([name, tip]) => show(`pot.${name}`, tip)),
  };
}
