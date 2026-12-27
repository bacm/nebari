import { useTranslation } from "react-i18next";
import { Form, Link, Outlet } from "react-router";
import { requireUser } from "~/lib/session.server";
import type { Route } from "./+types/protected";

export const middleware: Route.MiddlewareFunction[] = [requireUser];

// Without a loader, client-side navigations would skip the middleware.
export function loader() {
  return null;
}

export default function Protected() {
  const { t } = useTranslation();
  return (
    <>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 pt-4">
        <Link to="/" className="py-2 font-serif text-xl text-moss">
          {t("app.name")}
        </Link>
        <Form method="post" action="/deconnexion">
          <button type="submit" className="min-h-11 text-muted underline underline-offset-4">
            {t("logout")}
          </button>
        </Form>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-8">
        <Outlet />
      </main>
    </>
  );
}
