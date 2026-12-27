import { useTranslation } from "react-i18next";
import { data, redirect } from "react-router";
import { TreeForm } from "~/components/tree-form";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { keepFormOnFailure } from "~/lib/keep-form";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree-new";

export function loader() {
  return { draftId: newDraftId() };
}

export async function action({ request, context }: Route.ActionArgs) {
  const form = await request.formData();
  const values = readTreeForm(form);
  const { tree, errors } = parseTree(values, new Date().getFullYear());
  if (!tree) return data({ values, errors }, { status: 422 });
  const id = readDraftId(form);
  createTree(db, context.get(userContext).id, id, tree);
  return redirect(`/arbres/${id}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function NewTree({ loaderData, actionData }: Route.ComponentProps) {
  const { t } = useTranslation();
  return <TreeForm title={t("tree.new")} cancelTo="/" draftId={loaderData.draftId} {...actionData} />;
}
