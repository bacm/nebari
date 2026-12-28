import { useTranslation } from "react-i18next";
import { Form, Link, Outlet, useMatches } from "react-router";
import { Icon } from "~/components/icon";
import { requireUser } from "~/lib/session.server";
import type { Route } from "./+types/protected";

export const middleware: Route.MiddlewareFunction[] = [requireUser];

// Without a loader, client-side navigations would skip the middleware.
export function loader() {
  return null;
}

export default function Protected() {
  const { t } = useTranslation();
  // A page that exports `handle = { wholeScreen: true }` has its own way out.
  const wholeScreen = useMatches().some(({ handle }) => (handle as { wholeScreen?: boolean } | undefined)?.wholeScreen);
  if (wholeScreen) return <Outlet />;
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-3 sm:px-8">
        <Link to="/" className="inline-flex min-h-12 items-center gap-2.5 text-lg font-semibold">
          <img src="/icon.svg" alt="" width={34} height={34} className="rounded-lg" />
          {t("app.name")}
        </Link>
        <Form method="post" action="/deconnexion">
          <button type="submit" className="-mr-3 flex min-h-12 min-w-12 items-center justify-center text-muted">
            <span className="sr-only sm:not-sr-only">{t("logout")}</span>
            <span className="sm:hidden">
              <Icon name="signOut" />
            </span>
          </button>
        </Form>
      </header>
      <main className="mx-auto max-w-6xl px-5 pt-4 pb-12 sm:px-8">
        <Outlet />
      </main>
    </>
  );
}
