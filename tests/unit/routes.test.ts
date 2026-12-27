import type { RouteConfigEntry } from "@react-router/dev/routes";
import { expect, test } from "vitest";
import routes from "../../app/routes";

// A route outside the protected layout can be read by anyone. Keep this list short.
const PUBLIC_ROUTES = ["routes/login.tsx", "routes/health.ts"];

test("AC-01: every route is protected unless listed as public", () => {
  const outside = (routes as RouteConfigEntry[])
    .map((route) => route.file)
    .filter((file) => file !== "routes/protected.tsx");
  expect(outside.sort()).toEqual([...PUBLIC_ROUTES].sort());
});
