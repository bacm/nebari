import { type FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFetcher } from "react-router";
import type { SpeciesAnswer, SpeciesProposal } from "~/lib/species";
import type { action } from "~/routes/tree";
import { Icon } from "./icon";
import { field, primaryButton, sectionTitle, textLink } from "./ui";

/** Photos sent with the question: several angles help, but each one has a cost. */
const MAX_PHOTOS = 3;

type Remembered = { photos: string; answer: SpeciesAnswer | null };
const memory = (treeId: string) => `espece:${treeId}`;

/** Gives a new tree its name and its species, in one touch when Nebari has something to propose. */
export function Identify({
  tree,
  photoIds,
  sending,
  justAdded,
}: {
  tree: { id: string; name: string; species: string | null; canPropose: boolean };
  /** Latest first. */
  photoIds: string[];
  /** Photos are on their way: the question waits for all of them. */
  sending: boolean;
  justAdded: boolean;
}) {
  const { t } = useTranslation();
  const saving = useFetcher<typeof action>();
  const [answer, setAnswer] = useState<SpeciesAnswer | null>(null);
  const [asking, setAsking] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const request = useRef<AbortController>(null);
  const { id, name, species } = tree;
  const canAsk = tree.canPropose && !species && !sending && (photoIds.length > 0 || name !== "");
  const photos = photoIds.slice(0, MAX_PHOTOS).join();
  const busy = saving.state !== "idle";
  const failure = busy ? undefined : saving.data;
  const ownName = useRef<HTMLInputElement>(null);

  /** A name typed but not saved yet is kept: only without one does the tree take the name of its species. */
  function choose({ species, scientificName }: SpeciesProposal) {
    const typed = ownName.current?.value ?? "";
    void saving.submit({ intent: "identify", name: typed, species, scientificName }, { method: "post" });
  }

  async function ask() {
    request.current?.abort();
    const { signal } = (request.current = new AbortController());
    setAsking(true);
    setAnswer(null);
    let found: SpeciesAnswer = { proposals: [], from: "photos", failed: true };
    try {
      const response = await fetch(`/arbres/${id}/especes`, { method: "POST", redirect: "manual", signal });
      if (response.ok) found = (await response.json()) as SpeciesAnswer;
    } catch {
      // The network was lost, or the question is no longer asked.
    }
    if (signal.aborted) return;
    setAsking(false);
    if (found.failed) setAnswer(found);
    else settle(found);
  }

  /** Coming back to the page must not pay for the same question again. */
  function settle(answer: SpeciesAnswer | null) {
    setAnswer(answer);
    sessionStorage.setItem(memory(id), JSON.stringify({ photos, answer } satisfies Remembered));
  }

  function saveName(event: FormEvent) {
    const missing = !ownName.current?.value.trim();
    setNameMissing(missing);
    if (!missing) return;
    event.preventDefault();
    ownName.current?.focus();
  }

  // Asked without a touch for a tree that was just added, and again when it receives more photos.
  useEffect(() => {
    if (!canAsk || !justAdded) return;
    const remembered = JSON.parse(sessionStorage.getItem(memory(id)) ?? "null") as Remembered | null;
    if (remembered?.photos === photos) setAnswer(remembered.answer);
    else void ask();
  }, [canAsk, justAdded, photos]);
  useEffect(() => () => request.current?.abort(), []);

  if (name && (species || !tree.canPropose)) return null;
  if (name && !answer && !asking) {
    return (
      canAsk && (
        <button type="button" onClick={() => void ask()} className={`${textLink} mt-2`}>
          {t("identify.ask")}
        </button>
      )
    );
  }
  const proposals = canAsk && answer ? answer.proposals : [];

  return (
    <section className="mt-5 rounded-2xl bg-surface p-4">
      <h2 className={sectionTitle}>{t(proposals.length > 0 ? "identify.confirm" : name ? "identify.species" : "identify.nameIt")}</h2>
      <div role="status">
        {asking && <p className="mt-1 animate-pulse text-muted">{t("identify.reading")}</p>}
        {answer && proposals.length > 0 && (
          <p className="mt-1 text-sm text-muted">
            {t("identify.tap")} {t(`identify.from.${answer.from}`)}
          </p>
        )}
        {canAsk && answer && proposals.length === 0 && (
          <p className="mt-1 text-muted">{t(answer.failed ? "identify.failed" : "identify.nothing")}</p>
        )}
      </div>

      {proposals.length > 0 && (
        <ul className="mt-3 space-y-2">
          {proposals.map((proposal, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => choose(proposal)}
                disabled={busy}
                className="flex min-h-16 w-full items-center justify-between gap-3 rounded-xl bg-paper px-4 py-2 text-left"
              >
                <span className="min-w-0 wrap-anywhere">
                  <span className="block text-lg leading-tight font-semibold">{proposal.species}</span>
                  <span className="block text-sm text-muted">
                    <i>{proposal.scientificName}</i> · {t(`identify.certainty.${proposal.certainty}`)}
                  </span>
                </span>
                <Icon name="check" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!name && (
        <saving.Form method="post" onSubmit={saveName} className="mt-3 flex items-start gap-2.5">
          <input type="hidden" name="intent" value="identify" />
          <input
            ref={ownName}
            name="name"
            maxLength={100}
            autoComplete="off"
            aria-invalid={nameMissing || undefined}
            aria-describedby={nameMissing ? "own-name-error" : undefined}
            aria-label={t(proposals.length > 0 ? "identify.own" : "identify.nameIt")}
            placeholder={t(proposals.length > 0 ? "identify.own" : "newTree.example")}
            className={field}
          />
          <button type="submit" disabled={busy} className={`${primaryButton} mt-1 shrink-0`}>
            {t("identify.save")}
          </button>
        </saving.Form>
      )}
      {!name && nameMissing && (
        <p id="own-name-error" role="alert" className="mt-1 text-danger">
          {t("tree.errors.required")}
        </p>
      )}
      {failure && "notSaved" in failure && (
        <p role="alert" className="mt-2 text-danger">
          {t("form.notSaved")}
        </p>
      )}
      <div className="flex flex-wrap gap-x-6">
        {canAsk && !asking && (!answer || answer.failed) && (
          <button type="button" onClick={() => void ask()} className={textLink}>
            {t(answer ? "identify.again" : "identify.ask")}
          </button>
        )}
        {name && (
          <button type="button" onClick={() => {
              request.current?.abort();
              setAsking(false);
              settle(null);
            }} className={textLink}>
            {t("identify.later")}
          </button>
        )}
      </div>
    </section>
  );
}
