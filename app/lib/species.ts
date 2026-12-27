/** What a proposal is worth. Never shown without it, nor without saying where it comes from. */
export const CERTAINTIES = ["likely", "possible"] as const;

export type SpeciesProposal = {
  species: string;
  scientificName: string;
  certainty: (typeof CERTAINTIES)[number];
};

/** `failed` tells an answer without any species from no answer at all. */
export type SpeciesAnswer = {
  proposals: SpeciesProposal[];
  /** What the proposals come from, to be shown with them. */
  from: "photos" | "name" | "both";
  failed: boolean;
};
