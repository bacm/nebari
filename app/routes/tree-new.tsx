import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { data, Form, Link, redirect, useNavigation } from "react-router";
import { z } from "zod";
import { Icon } from "~/components/icon";
import { canRetry, type Problem, sendFile, useLeaveWarning } from "~/components/photo-upload";
import { field, pageTitle, primaryButton, textLink } from "~/components/ui";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { clockTime } from "~/lib/event";
import { keepFormOnFailure } from "~/lib/keep-form";
import { adoptDraft, canAdoptDraft } from "~/lib/photos.server";
import { dataDir, db, openai } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { SpeciesAnswer } from "~/lib/species";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree-new";

export function loader() {
  return { draftId: newDraftId(), canPropose: openai !== null };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const values = { ...readTreeForm(form), ageKind: "unknown" as const };
  const { tree, errors } = parseTree(values, new Date().getFullYear());
  if (!tree) return data({ values, errors }, { status: 422 });

  const key = { userId: context.get(userContext).id, treeId: readDraftId(form) };
  const photoId = z.union([z.uuid(), z.literal("")]).safeParse(form.get("photoId") ?? "");
  if (!photoId.success) throw new Response(null, { status: 400 });
  // Checked before anything is saved: a tree must not appear without the photo it was added with.
  if (photoId.data && !(await canAdoptDraft({ db, dataDir }, key, photoId.data))) {
    return data({ values, photoMissing: true }, { status: 422 });
  }
  createTree(db, key.userId, key.treeId, tree);
  if (photoId.data) await adoptDraft({ db, dataDir }, key, photoId.data, String(form.get("day") ?? ""));
  return redirect(`/arbres/${key.treeId}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

type Photo = {
  id: string;
  file: File;
  url: string;
  /** By the clock of the phone, for a photo without a date. */
  day: string;
  state: "sending" | "sent" | Problem;
};

/** `null` while nothing was asked, or when the owner did not wait for the answer. */
type Answer = (SpeciesAnswer & { from: "photo" | "name" | "both" }) | null;

const UNKNOWN = -1;

export default function NewTree({ loaderData, actionData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { canPropose } = loaderData;
  const [draftId, setDraftId] = useState(loaderData.draftId);
  const saving = useNavigation().state !== "idle";
  /** An earlier failure, which no longer matters once the owner started again. */
  const [forgotten, setForgotten] = useState<typeof actionData>();
  const failure = saving || actionData === forgotten ? undefined : actionData;
  const errors = failure && "errors" in failure ? failure.errors : undefined;
  const typed = failure && "values" in failure ? failure.values : undefined;

  const [step, setStep] = useState<"start" | "reading" | "confirm">("start");
  const [name, setName] = useState(typed?.name ?? "");
  const [nameMissing, setNameMissing] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [answer, setAnswer] = useState<Answer>(null);
  const [picked, setPicked] = useState(UNKNOWN);
  /** The name Nebari filled in, which follows the species until the owner types another one. */
  const proposedName = useRef("");
  const sending = useRef<AbortController>(null);
  const asking = useRef<AbortController>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameField = useRef<HTMLInputElement>(null);

  const proposals = answer?.proposals ?? [];
  const species = picked === UNKNOWN ? undefined : proposals[picked];
  const problem = photo && photo.state !== "sending" && photo.state !== "sent" ? photo.state : null;
  const nameError = errors?.name ?? (nameMissing ? "required" : undefined);

  // A photo just taken from the page may exist nowhere else.
  useLeaveWarning(photo !== null, t("newTree.leave"));

  // A new step replaces the screen: a screen reader must start from its title.
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);
  useEffect(() => {
    if (nameError) nameField.current?.focus();
  }, [nameError, failure]);
  useEffect(() => {
    if (failure && "photoMissing" in failure) setPhoto((current) => current && { ...current, state: "failed" });
  }, [failure]);
  useEffect(() => {
    const url = photo?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [photo?.url]);
  useEffect(
    () => () => {
      sending.current?.abort();
      asking.current?.abort();
    },
    [],
  );

  function pick(index: number, from = proposals) {
    setPicked(index);
    if (name.trim() && name !== proposedName.current) return;
    proposedName.current = index === UNKNOWN ? "" : from[index].species;
    setName(proposedName.current);
  }

  async function ask(photoId: string) {
    const { signal } = (asking.current = new AbortController());
    setStep("reading");
    let found: SpeciesAnswer = { proposals: [], failed: true };
    try {
      const body = new URLSearchParams({ photoId, name: name.trim() });
      const response = await fetch("/arbres/nouveau/especes", { method: "POST", body, redirect: "manual", signal });
      if (response.ok) found = (await response.json()) as SpeciesAnswer;
    } catch {
      // Without a network or an answer, the tree is added without a species.
    }
    if (signal.aborted) return;
    setAnswer({ ...found, from: photoId ? (name.trim() ? "both" : "photo") : "name" });
    // Only a likely species is chosen in advance: for the others, the owner decides.
    pick(found.proposals[0]?.certainty === "likely" ? 0 : UNKNOWN, found.proposals);
    setStep("confirm");
  }

  async function send(next: Photo) {
    const { signal } = (sending.current = new AbortController());
    // Asking for the species waits for the photo, but the owner does not have to.
    const { signal: skipped } = (asking.current = new AbortController());
    setPhoto({ ...next, state: "sending" });
    setAnswer(null);
    setPicked(UNKNOWN);
    setStep(canPropose ? "reading" : "confirm");
    const result = await sendFile(`/arbres/nouveau/photos/${next.id}`, next.file, signal);
    if (signal.aborted) return;
    setPhoto({ ...next, state: typeof result === "string" ? result : "sent" });
    if (typeof result === "string") setStep("confirm");
    else if (canPropose && !skipped.aborted) await ask(next.id);
  }

  function choose(file: File | undefined) {
    if (!file) return;
    setNameMissing(false);
    void send({
      id: crypto.randomUUID(),
      file,
      url: URL.createObjectURL(file),
      day: clockTime().slice(0, 10),
      state: "sending",
    });
  }

  function skip() {
    asking.current?.abort();
    setStep("confirm");
  }

  function restart() {
    sending.current?.abort();
    asking.current?.abort();
    if (name === proposedName.current) setName("");
    proposedName.current = "";
    setPhoto(null);
    setAnswer(null);
    setPicked(UNKNOWN);
    setNameMissing(false);
    // The first tree may be saved, its answer lost: the next one must not replace it.
    setDraftId(crypto.randomUUID());
    setForgotten(actionData);
    setStep("start");
  }

  function submit(event: FormEvent) {
    const missing = !name.trim();
    setNameMissing(missing);
    if (missing) {
      event.preventDefault();
      nameField.current?.focus();
    } else if (step === "start" && canPropose) {
      event.preventDefault();
      void ask("");
    }
  }

  const title = (text: string) => (
    <h1 ref={heading} tabIndex={-1} className={`${pageTitle} outline-none`}>
      {text}
    </h1>
  );

  const nameRow = (
    <div>
      <label htmlFor="name" className="font-medium">
        {t("newTree.name")}
      </label>
      <input
        ref={nameField}
        id="name"
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        required
        maxLength={100}
        autoComplete="off"
        placeholder={t("newTree.example")}
        aria-invalid={nameError ? true : undefined}
        aria-describedby={nameError ? "name-error" : undefined}
        className={field}
      />
      {nameError && (
        <p id="name-error" role="alert" className="mt-1 text-danger">
          {t(`tree.errors.${nameError}`)}
        </p>
      )}
    </div>
  );

  const notSaved = failure && "notSaved" in failure && (
    <p role="alert" className="mt-4 text-danger">
      {t("form.notSaved")}
    </p>
  );

  return (
    <Form method="post" noValidate onSubmit={submit}>
      <title>{`${t("tree.new")} · ${t("app.name")}`}</title>
      <input type="hidden" name="draftId" value={draftId} />

      {step === "start" && (
        <>
          <div className="flex items-center justify-between gap-4">
            {title(t("tree.new"))}
            <Link to="/" className={textLink}>
              {t("form.cancel")}
            </Link>
          </div>
          <div className="mt-5 lg:grid lg:grid-cols-[3fr_2fr] lg:items-center lg:gap-14">
            <label className="relative flex h-[42svh] min-h-60 cursor-pointer flex-col items-center justify-center gap-3 rounded bg-surface px-7 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink lg:h-[60svh]">
              <Icon name="camera" large />
              <span className="text-xl font-semibold">{t("newTree.choosePhoto")}</span>
              {/* The iPhone then offers its camera and its photo library. */}
              <input
                type="file"
                accept="image/*"
                aria-describedby={canPropose ? "proposes" : undefined}
                className="sr-only"
                onChange={(event) => {
                  choose(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              {canPropose && (
                <span id="proposes" aria-hidden="true" className="max-w-sm text-sm text-muted">
                  {t("newTree.proposes")}
                </span>
              )}
            </label>
            <div>
              <p className="my-5 flex items-center gap-4 text-muted before:h-px before:grow before:bg-line/40 after:h-px after:grow after:bg-line/40">
                {t("newTree.or")}
              </p>
              {nameRow}
              {notSaved}
              <button type="submit" disabled={saving} className={`${primaryButton} mt-4 w-full`}>
                {saving ? t("newTree.adding") : t(canPropose ? "newTree.continue" : "newTree.add")}
              </button>
            </div>
          </div>
        </>
      )}

      {step === "reading" && (
        <Beside photo={photo} large>
          <div className="text-center">
            {title(t(photo ? "newTree.readingPhoto" : "newTree.readingName"))}
            <p role="status" className="mt-2 text-muted">
              {photo?.state === "sending" ? t("newTree.sending") : t("newTree.wait")}
            </p>
            <button type="button" onClick={skip} className={`${textLink} mt-4`}>
              {t("newTree.skip")}
            </button>
          </div>
        </Beside>
      )}

      {step === "confirm" && (
        <Beside photo={photo}>
          {title(t(proposals.length ? "newTree.confirm" : answer && !answer.failed ? "newTree.nothing" : "newTree.nameIt"))}
          <p className="mt-2 text-muted">
            {proposals.length
              ? t(`newTree.from.${answer!.from}`)
              : `${answer?.failed ? `${t("newTree.failed")}. ` : ""}${t("newTree.speciesLater")}`}
          </p>

          {proposals.length > 0 && (
            <fieldset className="mt-5 space-y-2">
              <legend className="sr-only">{t("newTree.species")}</legend>
              {[...proposals, null].map((proposal, position) => {
                const index = proposal ? position : UNKNOWN;
                return (
                  <label
                    key={index}
                    className="relative flex min-h-16 cursor-pointer items-center gap-3.5 rounded-xl border border-line/60 px-4 py-2 has-checked:border-ink has-checked:ring-1 has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
                  >
                    <input
                      type="radio"
                      name="proposal"
                      checked={picked === index}
                      onChange={() => pick(index)}
                      className="size-5 shrink-0 accent-ink outline-none"
                    />
                    <span className="min-w-0 grow wrap-anywhere">
                      <span className="block font-semibold">{proposal ? proposal.species : t("newTree.unknown")}</span>
                      <span className="block text-sm text-muted">
                        {proposal ? <i>{proposal.scientificName}</i> : t("newTree.later")}
                      </span>
                    </span>
                    {proposal && (
                      <span className="text-sm text-muted">{t(`newTree.certainty.${proposal.certainty}`)}</span>
                    )}
                  </label>
                );
              })}
            </fieldset>
          )}

          <input type="hidden" name="species" value={species?.species ?? ""} />
          <input type="hidden" name="scientificName" value={species?.scientificName ?? ""} />
          <input type="hidden" name="photoId" value={photo?.id ?? ""} />
          <input type="hidden" name="day" value={photo?.day ?? ""} />
          <div className="mt-5">{nameRow}</div>

          {photo && problem && (
            <div role="alert" className="mt-4 text-danger">
              <p className="wrap-anywhere">{t(`photo.problem.${problem}`, { name: photo.file.name })}</p>
              <div className="flex flex-wrap gap-x-6">
                {canRetry({ problem }) && (
                  <button type="button" onClick={() => void send(photo)} className={textLink}>
                    {t("photo.retry")}
                  </button>
                )}
                <button type="button" onClick={() => setPhoto(null)} className={textLink}>
                  {t("newTree.withoutPhoto")}
                </button>
              </div>
            </div>
          )}
          {notSaved}
          <button
            type="submit"
            disabled={saving || (photo !== null && photo.state !== "sent")}
            className={`${primaryButton} mt-5 w-full`}
          >
            {saving ? t("newTree.adding") : t(photo?.state === "sending" ? "newTree.sending" : "newTree.add")}
          </button>
          <button type="button" onClick={restart} disabled={saving} className={`${textLink} mt-2 w-full justify-center`}>
            {t("newTree.restart")}
          </button>
        </Beside>
      )}
    </Form>
  );
}

/** The chosen photo above the step, or next to it on a large screen. */
function Beside({ photo, large = false, children }: { photo: Photo | null; large?: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  // Safari shows a HEIC photo, other browsers do not.
  const [unreadable, setUnreadable] = useState("");
  if (!photo || photo.url === unreadable) return <div className="mx-auto max-w-xl pt-2">{children}</div>;
  return (
    <div className="lg:grid lg:grid-cols-[3fr_2fr] lg:items-start lg:gap-14">
      <img
        src={photo.url}
        alt={t("newTree.photo")}
        onError={() => setUnreadable(photo.url)}
        className={`-mx-5 mb-6 w-[calc(100%+2.5rem)] max-w-none bg-surface object-cover sm:mx-0 sm:w-full sm:rounded lg:h-[70svh] ${large ? "h-[55svh]" : "h-52"}`}
      />
      <div>{children}</div>
    </div>
  );
}
