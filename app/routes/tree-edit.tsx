import { useTranslation } from "react-i18next";
import { data, redirect } from "react-router";
import { TreeForm } from "~/components/tree-form";
import { keepFormOnFailure } from "~/lib/keep-form";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { parseTree, readTreeForm, treeValues } from "~/lib/tree";
import { getTree, updateTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree-edit";

export function loader({ params, context }: Route.LoaderArgs) {
  const tree = getTree(db, context.get(userContext).id, params.treeId);
  return { name: tree.name, values: treeValues(tree, new Date().getFullYear()) };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const values = readTreeForm(await request.formData());
  const { tree, errors } = parseTree(values, new Date().getFullYear());
  if (!tree) return data({ values, errors }, { status: 422 });
  updateTree(db, context.get(userContext).id, params.treeId, tree);
  return redirect(`/arbres/${params.treeId}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function EditTree({ loaderData, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  return (
    <TreeForm
      title={t("tree.editTitle", { name: loaderData.name })}
      cancelTo={`/arbres/${params.treeId}`}
      values={loaderData.values}
      {...actionData}
    />
  );
}
