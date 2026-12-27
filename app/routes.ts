import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  // Public routes. Adding one here must be deliberate: see tests/unit/routes.test.ts.
  route("connexion", "routes/login.tsx"),
  route("health", "routes/health.ts"),

  // Everything else needs a session.
  layout("routes/protected.tsx", [
    index("routes/home.tsx"),
    route("deconnexion", "routes/logout.ts"),
  ]),
] satisfies RouteConfig;
