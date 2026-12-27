import { redirect } from "react-router";
import { callAuth } from "~/lib/services.server";
import type { Route } from "./+types/logout";

export function loader() {
  return redirect("/");
}

export async function action({ request }: Route.ActionArgs) {
  const response = await callAuth(request, "/sign-out", {});
  if (!response.ok) throw new Response(null, { status: 502 });
  return redirect("/connexion", { headers: response.headers });
}
