export const field =
  "mt-1 block min-h-12 w-full min-w-0 appearance-none rounded-xl border border-line bg-paper px-4 text-base outline-none placeholder:text-muted focus-visible:border-ink focus-visible:ring-2 focus-visible:ring-ink aria-invalid:border-danger";

const button = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full";

export const primaryButton = `${button} bg-ink px-6 font-semibold text-paper disabled:opacity-60`;

export const secondaryButton = `${button} bg-surface px-5 font-medium text-ink`;

/** Around a lone icon, whose name is written for screen readers. */
export const iconButton = `${button} size-12 shrink-0 bg-surface text-ink`;

export const textLink = "inline-flex min-h-11 items-center font-medium underline underline-offset-4";

export const dangerLink = "min-h-11 font-medium text-danger underline underline-offset-4";

export const pageTitle = "text-4xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-5xl";

export const sectionTitle = "text-2xl font-semibold tracking-tight";
