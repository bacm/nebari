import { type FormEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { data, Form, Link, PrefetchPageLinks, redirect, useNavigation, useSubmit } from "react-router";
import { Icon } from "~/components/icon";
import { useUnsentWarning } from "~/components/photo-upload";
import { field, pageTitle, primaryButton, textLink } from "~/components/ui";
import { handOver } from "~/lib/arriving";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { keepFormOnFailure } from "~/lib/keep-form";
import { db, openai } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree-new";

export function loader() {
  return { draftId: newDraftId(), canPropose: openai !== null };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const { tree, errors } = parseTree({ ...readTreeForm(form), ageKind: "unknown" }, new Date().getFullYear());
  if (!tree) return data({ error: errors.name ?? "required" }, { status: 422 });
  // With photos, the name can wait: they follow, sent by the page of the tree.
  if (!tree.name && !form.has("photos")) return data({ error: "required" }, { status: 422 });
  const id = readDraftId(form);
  createTree(db, context.get(userContext).id, id, tree);
  // The page of the tree then looks for its species by itself.
  return redirect(openai ? `/arbres/${id}?nouveau` : `/arbres/${id}`);
}

export async function clientAction({ serverAction }: Route.ClientActionArgs) {
  try {
    return await keepFormOnFailure(serverAction);
  } catch (error) {
    // Signing in on this page would lose the photos chosen.
    const signedOut = error instanceof Response && error.headers.get("location") === "/connexion";
    if (signedOut) return data({ signedOut } as const, { status: 503 });
    throw error;
  }
}

const tile =
  "relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded px-6 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

export default function NewTree({ loaderData: { draftId, canPropose }, actionData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const submit = useSubmit();
  const saving = useNavigation().state !== "idle";
  const [files, setFiles] = useState<File[]>([]);
  const [nameMissing, setNameMissing] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const failure = saving ? undefined : actionData;
  const error = nameMissing ? "required" : failure && "error" in failure ? failure.error : undefined;
  const problem =
    failure && ("notSaved" in failure ? t("form.notSaved") : "signedOut" in failure ? t("newTree.signedOut") : null);
  // A photo just taken from the page may exist nowhere else.
  useUnsentWarning(files.length > 0);

  /** The tree exists as soon as its photos are chosen: nothing to fill in first. */
  function add(chosen: File[]) {
    if (saving) return;
    // After a failure, these join the ones that were not sent.
    const all = [...files, ...chosen];
    if (all.length === 0) return;
    setFiles(all);
    setNameMissing(false);
    handOver(draftId, all);
    const name = nameField.current?.value ?? "";
    void submit({ draftId, photos: "", name }, { method: "post", replace: true });
  }

  const input = (props: { multiple?: boolean; capture?: "environment" }) => (
    <input
      type="file"
      accept="image/*"
      {...props}
      disabled={saving}
      className="sr-only"
      onChange={(event) => {
        add(Array.from(event.target.files ?? []));
        // Allows choosing the same photo again.
        event.target.value = "";
      }}
    />
  );

  function submitName(event: FormEvent) {
    const missing = !nameField.current?.value.trim();
    setNameMissing(missing);
    if (!missing) return;
    event.preventDefault();
    nameField.current?.focus();
  }

  return (
    <div className="mx-auto max-w-xl">
      {/* The photos chosen wait in memory: the next page must open without reloading this one. */}
      <PrefetchPageLinks page={`/arbres/${draftId}`} />
      <title>{`${t("tree.new")} · ${t("app.name")}`}</title>
      <div className="flex items-center justify-between gap-4">
        <h1 className={pageTitle}>{t("tree.new")}</h1>
        {/* While saving, the tree may exist already. */}
        {!saving && (
          <Link to="/" className={textLink}>
            {t("form.cancel")}
          </Link>
        )}
      </div>

      <div className="mt-5 grid gap-3">
        {/* Straight to the camera. A computer has none worth opening: it only gets the second tile. */}
        <label className={`${tile} hidden h-[26svh] min-h-40 bg-ink text-paper pointer-coarse:flex`}>
          <Icon name="camera" large />
          <span className="text-xl font-semibold">{t("newTree.take")}</span>
          {input({ capture: "environment" })}
        </label>
        <label className={`${tile} h-[18svh] min-h-32 bg-surface`}>
          <Icon name="photos" large />
          <span className="text-xl font-semibold">{t("newTree.choose")}</span>
          <span className="text-sm text-muted">{t("newTree.several")}</span>
          {input({ multiple: true })}
        </label>
      </div>
      <p role="status" className="mt-3 min-h-6 text-center text-muted">
        {saving && t("newTree.adding")}
      </p>
      {problem && (
        <div role="alert" className="text-danger">
          <p>{problem}</p>
          {files.length > 0 && (
            <button type="button" onClick={() => add([])} className={textLink}>
              {t("newTree.retry")}
            </button>
          )}
        </div>
      )}

      <Form method="post" replace noValidate onSubmit={submitName} className="mt-3">
        <input type="hidden" name="draftId" value={draftId} />
        <p className="mb-4 flex items-center gap-4 text-muted before:h-px before:grow before:bg-line/40 after:h-px after:grow after:bg-line/40">
          {t("newTree.or")}
        </p>
        <label htmlFor="name" className="font-medium">
          {t("newTree.name")}
        </label>
        <div className="flex items-start gap-2.5">
          <input
            ref={nameField}
            id="name"
            name="name"
            maxLength={100}
            autoComplete="off"
            placeholder={t("newTree.example")}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "name-error" : undefined}
            className={field}
          />
          <button type="submit" disabled={saving} className={`${primaryButton} mt-1 shrink-0`}>
            {t("newTree.add")}
          </button>
        </div>
        {error && (
          <p id="name-error" role="alert" className="mt-1 text-danger">
            {t(`tree.errors.${error}`)}
          </p>
        )}
      </Form>
      {canPropose && <p className="mt-6 text-sm text-muted">{t("newTree.privacy")}</p>}
    </div>
  );
}
