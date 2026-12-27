import { useTranslation } from "react-i18next";
import { data, Form, redirect, useNavigation } from "react-router";
import { readSmallForm } from "~/lib/form.server";
import { auth, callAuth } from "~/lib/services.server";
import type { Route } from "./+types/login";

export async function loader({ request }: Route.LoaderArgs) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (session) throw redirect("/");
  return null;
}

export async function action({ request }: Route.ActionArgs) {
  const form = await readSmallForm(request);
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");

  const response = await callAuth(request, "/sign-in/email", { email, password });
  if (response.ok) return redirect("/", { headers: response.headers });

  // 400 is a malformed address: say the same thing as for an unknown one.
  if (response.status === 401 || response.status === 400) {
    return data({ error: "invalid", email } as const, { status: 401 });
  }
  if (response.status === 429) {
    return data({ error: "rateLimited", email } as const, { status: 429 });
  }
  console.error("Sign-in failed", response.status, await response.text());
  return data({ error: "unavailable", email } as const, { status: 502 });
}

const field =
  "mt-1 block min-h-12 w-full rounded-lg border border-line bg-surface px-3 text-base outline-none focus-visible:border-moss focus-visible:ring-2 focus-visible:ring-moss";

export default function Login({ actionData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const submitting = useNavigation().state !== "idle";
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <title>{`${t("login.title")} · ${t("app.name")}`}</title>
      <img src="/icon.svg" alt="" width={72} height={72} className="rounded-2xl" />
      <h1 className="mt-5 font-serif text-4xl">{t("app.name")}</h1>
      <p className="mt-1 text-muted">{t("app.tagline")}</p>

      <Form method="post" className="mt-10 space-y-5">
        <label className="block">
          {t("login.email")}
          <input
            className={field}
            type="email"
            name="email"
            autoComplete="username"
            autoCapitalize="none"
            required
            defaultValue={actionData?.email}
          />
        </label>
        <label className="block">
          {t("login.password")}
          <input
            className={field}
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
        {actionData && (
          <p role="alert" className="text-danger">
            {t(`login.errors.${actionData.error}`)}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="min-h-12 w-full rounded-lg bg-moss font-medium text-paper disabled:opacity-60"
        >
          {submitting ? t("login.submitting") : t("login.submit")}
        </button>
      </Form>
    </main>
  );
}
