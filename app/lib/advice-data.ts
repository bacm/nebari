import type { Container, Material, Stage, Style, Substrate } from "./tree.ts";

/**
 * What Nebari says about each species, style and pot. The texts are in fr.json, under `advice.tips`.
 * Rules for adding one: docs/decisions/0007-conseils.md
 */

/** Pages about bonsai only, never about garden trees. */
export const SOURCES = {
  bjorholmJuniper: ["Bjorn Bjorholm", "https://www.bjornbjorholm.com/?p=13007"],
  bjorholmMaple: ["Bjorn Bjorholm", "https://www.bjornbjorholm.com/care-and-maintenance-guide-for-native-japanese-maple-bonsai-acer/"],
  bjorholmPine: ["Bjorn Bjorholm", "https://bjornbjorholm.com/?p=13063"],
  arnold: ["Arnold Arboretum", "https://arboretum.harvard.edu/plants/bonsai-penjing-collection-care"],
  bbgStyles: ["Brooklyn Botanic Garden", "https://www.bbg.org/article/bonsai_styles"],
  bonsai4meContainers: ["Bonsai4me", "https://bonsai4me.com/bonsai-myths-part-two-overpotting/"],
  bonsai4meElm: ["Bonsai4me", "https://bonsai4me.com/speciesguides/ulmus-elm-bonsai/"],
  bonsai4meFicus: ["Bonsai4me", "https://bonsai4me.com/?p=1443"],
  bonsai4meHornbeam: ["Bonsai4me", "https://bonsai4me.com/speciesguides/carpinus-hornbeam-bonsai/"],
  bonsai4meJuniper: ["Bonsai4me", "https://bonsai4me.com/?p=1488"],
  bonsai4meMaple: ["Bonsai4me", "https://bonsai4me.com/speciesguides/acer-palmatum-varieties-japanese-maples/"],
  bonsai4meOlive: ["Bonsai4me", "https://bonsai4me.com/speciesguides/olea-olive-bonsai/"],
  bonsai4mePine: ["Bonsai4me", "https://bonsai4me.com/speciesguides/pinus-pine-bonsai/"],
  bonsai4meSoil: ["Bonsai4me", "https://bonsai4me.com/an-introduction-to-bonsai-soils/"],
  bonsai4meStyles: ["Bonsai4me", "https://bonsai4me.com/styling-the-basic-forms-of-bonsai/"],
  bonsai4meWinter: ["Bonsai4me", "https://bonsai4me.com/winter-care-for-bonsai/"],
  bonsaiBark: ["Bonsai Bark", "https://bonsaibark.com/2016/04/15/resetting-the-spring-other-wonderful-things-you-can-cant-do-with-pines/"],
  bonsaiCoUk: ["bonsai.co.uk", "https://www.bonsai.co.uk/chinese-elm-bonsai-care/"],
  containers: ["Bonsai Containers as Ceramic Art", "https://www.arboretumfriends.org/gsbonsai/images/Containers.pdf"],
  crespi: ["Crespi Bonsai", "https://www.crespibonsai.com/en/8_carpinus"],
  directElm: ["Bonsai Direct", "https://www.bonsaidirect.co.uk/blog/bonsai-species/chinese-elm-bonsai/how-do-you-take-care-of-a-chinese-elm-bonsai-tree/"],
  directFicus: ["Bonsai Direct", "https://www.bonsaidirect.co.uk/blog/bonsai-species/ficus-bonsai/how-do-i-care-for-my-ficus-bonsai-tree/"],
  directKiryu: ["Bonsai Direct", "https://www.bonsaidirect.co.uk/product/kiryu-bonsai-soil-2l/"],
  directPots: ["Bonsai Direct", "https://www.bonsaidirect.co.uk/blog/bonsai-tree-care/bonsai-pots/what-is-the-rule-for-bonsai-pots/"],
  empireElm: ["Bonsai Empire", "https://www.bonsaiempire.com/tree-species/chinese-elm"],
  empireFicus: ["Bonsai Empire", "https://www.bonsaiempire.com/tree-species/ficus"],
  empireHornbeam: ["Bonsai Empire", "https://www.bonsaiempire.com/tree-species/hornbeam-beech"],
  empireJuniper: ["Bonsai Empire", "https://www.bonsaiempire.com/tree-species/juniper"],
  empireMaple: ["Bonsai Empire", "https://www.bonsaiempire.com/tree-species/maple"],
  empireOlive: ["Bonsai Empire", "https://www.bonsaiempire.com/tree-species/olive"],
  empireSoil: ["Bonsai Empire", "https://bonsaiempire.com/basics/bonsai-care/bonsai-soil"],
  empireStyles: ["Bonsai Empire", "https://www.bonsaiempire.com/origin/bonsai-styles"],
  empireWinter: ["Bonsai Empire", "https://www.bonsaiempire.com/basics/bonsai-care/overwintering"],
  evergreen: ["Evergreen Gardenworks", "https://evergreengardenworks.com/earthpot.htm"],
  galinouElm: ["Bonsaï Galinou", "https://bonsaigalinou.com/blog/orme-de-chine-bonsai-le-guide-complet-n31"],
  galinouHornbeam: ["Bonsaï Galinou", "https://www.bonsaigalinou.com/en/blog-module?id=44"],
  galinouPine: ["Bonsaï Galinou", "https://www.bonsaigalinou.com/en/blog-module?id=112"],
  gardenersPath: ["Gardener’s Path", "https://gardenerspath.com/how-to/pruning/grow-cascade-bonsai/"],
  learningCenter: ["Bonsai Learning Center", "https://bonsailearningcenter.com/literati-bonsai/"],
  longwood: ["Longwood Gardens", "https://longwoodgardens.org/blog/2023-05-17/beauty-bonsai-styles"],
  loveMyBonsai: ["Love My Bonsai", "https://lovemybonsai.com/blogs/bonsai-care-sheets/how-to-care-for-your-european-hornbeam-bonsai-tree"],
  miraiElm: ["Bonsai Mirai", "https://bonsaimirai.com/species/chinese-elm-bonsai"],
  miraiMaple: ["Bonsai Mirai", "https://bonsaimirai.com/species/japanese-maple-bonsai"],
  mistralHornbeam: ["Mistral Bonsai", "https://mistralbonsai.com/en/all-about-bonsai/bonsai-datasheets/outdoor-bonsai/carpinus-betulus"],
  mistralOlive: ["Mistral Bonsai", "https://mistralbonsai.com/en/olive-bonsai-care-guide-the-secret-to-take-care-of-your-olea-bonsai-step-by-step/"],
  plazaSoil: ["Bonsai Plaza", "https://www.bonsaiplaza.com/en/blogs/bonsai-care-guide/soil-matters-exploring-the-foundation-of-bonsai-he/"],
  rhsBonsai: ["Royal Horticultural Society (bonsaïs)", "https://www.rhs.org.uk/plants/types/trees/bonsai"],
  shopKanuma: ["bonsai-shop.com", "https://www.bonsai-shop.com/de/supplies/soil/kanuma"],
  shopPots: ["bonsai-shop.com", "https://www.bonsai-shop.com/en/bonsaipots/selection"],
  shopSoil: ["bonsai-shop.com", "https://www.bonsai-shop.com/en/supplies/soil?af=20"],
  tonightAkadama: ["Bonsai Tonight", "https://bonsaitonight.com/2016/07/15/all-about-akadama/"],
  tonightAzalea: ["Bonsai Tonight", "https://bonsaitonight.com/2019/08/20/top-5-tips-for-keeping-azalea-bonsai-healthy/"],
  tonightColander: ["Bonsai Tonight", "https://bonsaitonight.com/2017/08/04/not-use-colanders-developing-young-bonsai/"],
  tonightPine: ["Bonsai Tonight", "https://bonsaitonight.com/?p=22574"],
  tonightSoil: ["Bonsai Tonight", "https://bonsaitonight.com/2022/08/13/bonsai-soil-q-and-a/"],
  virginiaTech: ["Virginia Tech", "https://pubs.ext.vt.edu/426/426-601/426-601.html"],
  windswept: ["Bonsai Tree Gardener", "https://www.bonsaitreegardener.net/types/styles"],
} as const satisfies Record<string, readonly [site: string, url: string]>;

/**
 * `established`: two sites that do not depend on each other agree. `debated`: they do not.
 * `single`: only one says it.
 */
export type Certainty = "established" | "debated" | "single";

export type Tip = {
  certainty: Certainty;
  sources: (keyof typeof SOURCES)[];
  /** 1 to 12, for the northern hemisphere and a temperate climate. The whole year when missing. */
  months?: number[];
  /** The sources do not say when. */
  undated?: true;
  /** Only for trees at one of these stages. */
  stages?: Stage[];
  /** Only for a tree kept there. */
  place?: "outdoors" | "indoors";
  /** Shown with the date of the last repotting. */
  repotting?: true;
  /** Means nothing for a tree in the ground. */
  potted?: true;
};

export type Guide = {
  scientificName: string;
  /** Lower case, no accents. Several words are found anywhere in a name, a single one must be the whole name. */
  names: string[];
  /** Names shared with other species: the owner is asked before any advice. */
  vague: string[];
  /** Usually kept inside. The others are taken to be outside until their sheet says otherwise. */
  indoors?: true;
  tips: Record<string, Tip>;
  /** Which styles suit the species. */
  style: Tip;
};

const GROWN: Stage[] = ["preBonsai", "trunkThickening", "primaryBranches", "ramification", "refinement", "mature"];
const BRANCHES: Stage[] = ["primaryBranches", "ramification", "refinement", "mature"];
const FINE: Stage[] = ["ramification", "refinement"];
const GROWTH = [4, 5, 6, 7, 8, 9];
const REST = [11, 12, 1, 2];

export const GUIDES = {
  olive: {
    scientificName: "Olea europaea",
    names: ["olea europaea", "olivier", "olivier sauvage", "olivier d'europe", "oleastre"],
    vague: ["olea"],
    tips: {
      waterSummer: { certainty: "established", sources: ["empireOlive", "mistralOlive"], months: GROWTH, place: "outdoors" },
      waterWinter: { certainty: "established", sources: ["bonsai4meOlive", "mistralOlive"], months: [10, 11, 12, 1, 2, 3], place: "outdoors" },
      light: { certainty: "established", sources: ["empireOlive", "bonsai4meOlive"], place: "outdoors" },
      indoors: { certainty: "established", sources: ["empireOlive", "mistralOlive"], place: "indoors" },
      frost: { certainty: "debated", sources: ["empireOlive", "bonsai4meOlive", "mistralOlive"], months: [11, 12, 1, 2, 3], place: "outdoors", potted: true },
      feeding: { certainty: "established", sources: ["empireOlive", "bonsai4meOlive"], months: [3, 4, 5, 6, 7, 8, 9, 10] },
      repotting: { certainty: "debated", sources: ["empireOlive", "bonsai4meOlive", "mistralOlive"], months: [3, 6, 7], repotting: true, potted: true },
      pruning: { certainty: "established", sources: ["empireOlive", "mistralOlive"], months: [2, 3], stages: GROWN },
      pinching: { certainty: "established", sources: ["empireOlive", "mistralOlive", "bonsai4meOlive"], months: [4, 5, 6, 7, 8, 9, 10], stages: FINE },
      defoliation: { certainty: "single", sources: ["empireOlive"], undated: true, stages: ["refinement"] },
      pests: { certainty: "established", sources: ["empireOlive", "bonsai4meOlive"], months: [10, 11, 12, 1, 2, 3] },
    },
    style: { certainty: "single", sources: ["bonsai4meOlive"] },
  },
  japaneseMaple: {
    scientificName: "Acer palmatum",
    names: ["acer palmatum", "erable du japon", "erable japonais", "erable palme"],
    vague: ["erable", "acer"],
    tips: {
      waterSummer: { certainty: "established", sources: ["bjorholmMaple", "miraiMaple"], months: [5, 6, 7, 8, 9], place: "outdoors" },
      waterWinter: { certainty: "established", sources: ["bjorholmMaple", "bonsai4meWinter"], months: REST, place: "outdoors" },
      light: { certainty: "established", sources: ["bjorholmMaple", "miraiMaple"], months: [6, 7, 8, 9], place: "outdoors" },
      indoors: { certainty: "established", sources: ["empireMaple", "bonsai4meWinter"], place: "indoors" },
      frost: { certainty: "established", sources: ["empireMaple", "miraiMaple", "bonsai4meMaple"], months: [11, 12, 1, 2, 3], place: "outdoors", potted: true },
      feeding: { certainty: "debated", sources: ["bjorholmMaple", "empireMaple"], months: GROWTH },
      repotting: { certainty: "established", sources: ["bjorholmMaple", "bonsai4meMaple", "miraiMaple"], months: [2, 3, 4], repotting: true, potted: true },
      pruning: { certainty: "debated", sources: ["empireMaple", "bonsai4meMaple", "miraiMaple"], months: [2, 3, 7, 8, 9, 10, 11], stages: GROWN },
      pinching: { certainty: "established", sources: ["bjorholmMaple", "empireMaple", "arnold"], months: [4, 5], stages: FINE },
      defoliation: { certainty: "debated", sources: ["bjorholmMaple", "bonsai4meMaple", "empireMaple"], months: [5, 6, 7], stages: ["refinement"] },
      wiring: { certainty: "established", sources: ["bjorholmMaple", "bonsai4meMaple"], months: [4, 5, 6, 7], stages: BRANCHES },
      pests: { certainty: "single", sources: ["bjorholmMaple"], months: GROWTH },
    },
    style: { certainty: "established", sources: ["bonsai4meMaple", "miraiMaple"] },
  },
  chineseElm: {
    scientificName: "Ulmus parvifolia",
    names: ["ulmus parvifolia", "orme de chine", "orme chinois", "zelkova parvifolia"],
    vague: ["orme", "ulmus"],
    tips: {
      waterSummer: { certainty: "established", sources: ["empireElm", "galinouElm", "bonsai4meElm"], months: [5, 6, 7, 8, 9] },
      waterWinter: { certainty: "established", sources: ["rhsBonsai", "bonsai4meWinter"], months: REST, place: "outdoors" },
      light: { certainty: "established", sources: ["empireElm", "miraiElm", "galinouElm"], months: GROWTH, place: "outdoors" },
      indoors: { certainty: "debated", sources: ["miraiElm", "empireElm", "galinouElm", "bonsaiCoUk"], place: "indoors" },
      frost: { certainty: "debated", sources: ["empireElm", "miraiElm", "galinouElm", "bonsai4meElm"], months: [10, 11, 12, 1, 2, 3], place: "outdoors", potted: true },
      feeding: { certainty: "established", sources: ["galinouElm", "bonsai4meElm"], months: GROWTH },
      repotting: { certainty: "established", sources: ["empireElm", "miraiElm", "directElm", "galinouElm"], months: [2, 3, 4], repotting: true, potted: true },
      pruning: { certainty: "debated", sources: ["empireElm", "miraiElm", "bonsai4meElm", "rhsBonsai"], months: [2, 3, 10, 11], stages: GROWN },
      pinching: { certainty: "established", sources: ["empireElm", "galinouElm"], months: [5, 6, 7, 8], stages: FINE },
      wiring: { certainty: "established", sources: ["miraiElm", "bonsai4meElm", "directElm"], months: GROWTH, stages: BRANCHES },
      pests: { certainty: "single", sources: ["empireElm"] },
    },
    style: { certainty: "established", sources: ["bonsai4meElm", "empireStyles"] },
  },
  hornbeam: {
    scientificName: "Carpinus betulus",
    names: ["carpinus betulus", "charme commun", "charme europeen"],
    vague: ["charme", "carpinus"],
    tips: {
      waterSummer: { certainty: "established", sources: ["galinouHornbeam", "empireHornbeam", "crespi"], months: [5, 6, 7, 8, 9], place: "outdoors" },
      waterWinter: { certainty: "established", sources: ["loveMyBonsai", "bonsai4meWinter"], months: REST, place: "outdoors" },
      light: { certainty: "established", sources: ["bonsai4meHornbeam", "galinouHornbeam", "crespi"], months: [6, 7, 8], place: "outdoors" },
      indoors: { certainty: "established", sources: ["loveMyBonsai", "bonsai4meWinter"], place: "indoors" },
      frost: { certainty: "established", sources: ["empireHornbeam", "galinouHornbeam", "bonsai4meHornbeam"], months: [10, 11, 12, 1, 2, 3], place: "outdoors", potted: true },
      feeding: { certainty: "established", sources: ["bonsai4meHornbeam", "galinouHornbeam"], months: [5, 6, 7, 8, 9] },
      repotting: { certainty: "established", sources: ["galinouHornbeam", "empireHornbeam", "crespi"], months: [2, 3, 4], repotting: true, potted: true },
      pruning: { certainty: "debated", sources: ["galinouHornbeam", "mistralHornbeam", "empireHornbeam", "crespi"], months: [12, 1, 2, 3], stages: GROWN },
      pinching: { certainty: "debated", sources: ["empireHornbeam", "galinouHornbeam", "mistralHornbeam", "bonsai4meHornbeam"], months: [5, 6, 7], stages: FINE },
      defoliation: { certainty: "debated", sources: ["galinouHornbeam", "bonsai4meHornbeam"], months: [6, 7], stages: ["refinement"] },
      wiring: { certainty: "established", sources: ["empireHornbeam", "crespi"], months: GROWTH, stages: BRANCHES },
      pests: { certainty: "single", sources: ["empireHornbeam"], months: GROWTH },
    },
    style: { certainty: "debated", sources: ["galinouHornbeam", "bonsai4meHornbeam"] },
  },
  chineseJuniper: {
    scientificName: "Juniperus chinensis",
    names: ["juniperus chinensis", "genevrier de chine", "genevrier shimpaku", "genevrier itoigawa", "shimpaku", "itoigawa"],
    vague: ["genevrier", "juniperus"],
    tips: {
      waterSummer: { certainty: "established", sources: ["bjorholmJuniper", "empireJuniper", "bonsai4meJuniper"], months: GROWTH, place: "outdoors" },
      waterWinter: { certainty: "established", sources: ["bjorholmJuniper", "empireWinter"], months: REST, place: "outdoors" },
      light: { certainty: "established", sources: ["bjorholmJuniper", "empireJuniper", "bonsai4meJuniper"], place: "outdoors" },
      indoors: { certainty: "established", sources: ["empireJuniper", "bonsai4meJuniper"], place: "indoors" },
      frost: { certainty: "established", sources: ["empireJuniper", "bonsai4meJuniper"], months: [11, 12, 1, 2, 3], place: "outdoors", potted: true },
      feeding: { certainty: "established", sources: ["bjorholmJuniper", "empireJuniper"], months: [3, 4, 5, 6, 7, 8, 9, 10] },
      repotting: { certainty: "debated", sources: ["bjorholmJuniper", "empireJuniper", "bonsai4meJuniper"], months: [3, 8, 9], repotting: true, potted: true },
      thinning: { certainty: "established", sources: ["bonsai4meJuniper", "arnold", "empireJuniper"], months: [6, 7], stages: BRANCHES },
      pinching: { certainty: "debated", sources: ["bjorholmJuniper", "empireJuniper", "bonsai4meJuniper", "arnold"], months: [5, 6, 7, 8], stages: FINE },
      heavyWiring: { certainty: "single", sources: ["bjorholmJuniper"], months: [9, 10, 11], stages: BRANCHES },
      wiring: { certainty: "single", sources: ["bonsai4meJuniper"], months: [6, 7, 8], stages: BRANCHES },
    },
    style: { certainty: "single", sources: ["empireJuniper"] },
  },
  scotsPine: {
    scientificName: "Pinus sylvestris",
    names: ["pinus sylvestris", "pin sylvestre"],
    vague: ["pin", "pinus"],
    tips: {
      waterSummer: { certainty: "established", sources: ["bjorholmPine", "galinouPine", "bonsai4mePine"], months: GROWTH, place: "outdoors" },
      waterWinter: { certainty: "established", sources: ["bjorholmPine", "empireWinter"], months: REST, place: "outdoors" },
      light: { certainty: "established", sources: ["bjorholmPine", "galinouPine", "bonsai4mePine"], place: "outdoors" },
      indoors: { certainty: "established", sources: ["galinouPine", "bjorholmPine"], place: "indoors" },
      frost: { certainty: "single", sources: ["bonsai4mePine"], months: [11, 12, 1, 2, 3], place: "outdoors", potted: true },
      feeding: { certainty: "debated", sources: ["bjorholmPine", "bonsai4mePine"], months: [4, 5, 6, 7, 8, 9], stages: ["refinement", "mature"] },
      repotting: { certainty: "debated", sources: ["bjorholmPine", "galinouPine", "bonsai4mePine"], months: [3, 8, 9], repotting: true, potted: true },
      pruning: { certainty: "established", sources: ["bjorholmPine", "bonsai4mePine", "galinouPine"], months: [9, 10, 11], stages: GROWN },
      candles: { certainty: "debated", sources: ["bjorholmPine", "bonsaiBark"], months: [4, 5, 6], stages: FINE },
      decandling: { certainty: "debated", sources: ["galinouPine", "bjorholmPine", "tonightPine"], months: [5, 6, 7], stages: FINE },
      wiring: { certainty: "established", sources: ["bjorholmPine", "galinouPine"], months: [8, 9, 10, 11], stages: BRANCHES },
      needles: { certainty: "single", sources: ["bonsai4mePine"], months: [3, 4, 5, 9, 10] },
    },
    style: { certainty: "single", sources: ["bonsai4mePine"] },
  },
  ficus: {
    scientificName: "Ficus microcarpa",
    names: ["ficus microcarpa", "ficus retusa", "ficus ginseng"],
    vague: ["ficus"],
    indoors: true,
    tips: {
      water: { certainty: "established", sources: ["empireFicus", "directFicus", "bonsai4meFicus"], months: GROWTH },
      waterWinter: { certainty: "single", sources: ["directFicus"], months: [10, 11, 12, 1, 2, 3], place: "indoors" },
      light: { certainty: "established", sources: ["bonsai4meFicus", "empireFicus"], months: [10, 11, 12, 1, 2, 3], place: "indoors" },
      summer: { certainty: "established", sources: ["empireFicus", "bonsai4meFicus", "directFicus"], months: [6, 7, 8] },
      cold: { certainty: "established", sources: ["bonsai4meFicus", "directFicus"], months: [9, 10, 11, 12, 1, 2, 3, 4] },
      feeding: { certainty: "established", sources: ["empireFicus", "bonsai4meFicus"] },
      repotting: { certainty: "established", sources: ["empireFicus", "bonsai4meFicus"], months: [3, 4, 5], repotting: true, potted: true },
      pruning: { certainty: "single", sources: ["bonsai4meFicus"], months: [3, 4, 5], stages: GROWN },
      pinching: { certainty: "single", sources: ["empireFicus"], months: GROWTH, stages: FINE },
      defoliation: { certainty: "debated", sources: ["empireFicus", "directFicus"], undated: true, stages: ["refinement"] },
      wiring: { certainty: "single", sources: ["directFicus"], stages: BRANCHES },
      pests: { certainty: "established", sources: ["bonsai4meFicus", "directFicus"], months: [11, 12, 1, 2, 3], place: "indoors" },
    },
    style: { certainty: "single", sources: ["bonsai4meFicus"] },
  },
} as const satisfies Record<string, Guide>;

/** Conventions, not laws. The last one of each is about the pot. */
export const STYLE_TIPS: Record<Style, Record<string, Tip>> = {
  Chokkan: {
    trunk: { certainty: "established", sources: ["bbgStyles", "empireStyles"] },
    branches: { certainty: "established", sources: ["bbgStyles", "virginiaTech"] },
    pot: { certainty: "established", sources: ["containers", "directPots"] },
  },
  Moyogi: {
    trunk: { certainty: "established", sources: ["longwood", "bonsai4meStyles"] },
    branches: { certainty: "established", sources: ["bonsai4meStyles", "virginiaTech", "empireStyles"] },
    pot: { certainty: "established", sources: ["containers", "directPots"] },
  },
  Shakan: {
    branches: { certainty: "established", sources: ["empireStyles", "virginiaTech"] },
    roots: { certainty: "established", sources: ["bonsai4meStyles", "bbgStyles"] },
    pot: { certainty: "established", sources: ["containers", "directPots"] },
  },
  Kengai: {
    trunk: { certainty: "established", sources: ["bbgStyles", "empireStyles"] },
    stand: { certainty: "established", sources: ["bbgStyles", "longwood"] },
    species: { certainty: "single", sources: ["gardenersPath"] },
    pot: { certainty: "established", sources: ["containers", "virginiaTech"] },
  },
  "Han-kengai": {
    trunk: { certainty: "established", sources: ["bbgStyles", "empireStyles"] },
    pot: { certainty: "established", sources: ["containers", "virginiaTech"] },
  },
  Bunjingi: {
    branches: { certainty: "established", sources: ["bonsai4meStyles", "learningCenter"] },
    species: { certainty: "single", sources: ["learningCenter"] },
    pot: { certainty: "established", sources: ["learningCenter", "shopPots", "containers"] },
  },
  Hokidachi: {
    trunk: { certainty: "established", sources: ["empireStyles", "bonsai4meStyles"] },
    species: { certainty: "established", sources: ["bonsai4meStyles", "longwood"] },
    pot: { certainty: "established", sources: ["containers", "directPots"] },
  },
  Fukinagashi: {
    trunk: { certainty: "established", sources: ["windswept", "empireStyles"] },
    branches: { certainty: "established", sources: ["empireStyles", "bonsai4meStyles"] },
    pot: { certainty: "single", sources: ["containers"] },
  },
};

type PotTip = Tip & { containers?: Container[]; materials?: Material[]; substrate?: Substrate };

export const POT_TIPS: Record<string, PotTip> = {
  length: { certainty: "established", sources: ["directPots", "containers"], containers: ["bonsaiPot"] },
  depth: { certainty: "debated", sources: ["directPots", "evergreen"], containers: ["bonsaiPot"] },
  tooLarge: { certainty: "established", sources: ["evergreen", "bonsai4meContainers"], containers: ["bonsaiPot", "nurseryPot"] },
  colander: { certainty: "single", sources: ["tonightColander"], containers: ["colander"] },
  glaze: { certainty: "established", sources: ["shopPots", "directPots"], containers: ["bonsaiPot"], materials: ["unglazed", "glazed"] },
  frost: { certainty: "single", sources: ["shopPots"], place: "outdoors", materials: ["unglazed", "glazed"] },
  akadama: { certainty: "established", sources: ["tonightAkadama", "empireSoil"], substrate: "akadama" },
  akadamaAge: { certainty: "established", sources: ["empireSoil", "bonsai4meSoil", "tonightAkadama"], substrate: "akadama" },
  pumice: { certainty: "established", sources: ["tonightSoil", "plazaSoil", "empireSoil"], substrate: "pumice" },
  lava: { certainty: "established", sources: ["empireSoil", "plazaSoil"], substrate: "lava" },
  kiryu: { certainty: "established", sources: ["directKiryu", "shopSoil"], substrate: "kiryu" },
  kanuma: { certainty: "established", sources: ["shopKanuma", "tonightAzalea", "plazaSoil"], substrate: "kanuma" },
  pottingSoil: { certainty: "established", sources: ["empireSoil", "bonsai4meSoil"], substrate: "pottingSoil" },
};
