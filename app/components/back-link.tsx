import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon } from "./icon";

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="-ml-2 inline-flex min-h-11 items-center gap-1 pr-2 text-muted">
      <Icon name="back" />
      {children}
    </Link>
  );
}
