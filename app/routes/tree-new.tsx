import { useTranslation } from "react-i18next";
import { data, redirect } from "react-router";
import { TreeForm } from "~/components/tree-form";
import { keepFormOnFailure } from "~/lib/keep-form";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { parseTree, readTreeForm } from "~/lib/tree";
import { createTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree-new";

export async function action({ request, context }: Route.ActionArgs) {
  const values = readTreeForm(await request.formData());
  const { tree, errors } = parseTree(values, new Date().getFullYear());
  if (!tree) return data({ values, errors }, { status: 422 });
  return redirect(`/arbres/${createTree(db, context.get(userContext).id, tree)}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function NewTree({ actionData }: Route.ComponentProps) {
  const { t } = useTranslation();
  return <TreeForm title={t("tree.new")} cancelTo="/" {...actionData} />;
}
