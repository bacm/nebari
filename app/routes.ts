import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  // Public routes. Adding one here must be deliberate: see tests/unit/routes.test.ts.
  route("connexion", "routes/login.tsx"),
  route("health", "routes/health.ts"),

  // Everything else needs a session.
  layout("routes/protected.tsx", [
    index("routes/home.tsx"),
    route("arbres/nouveau", "routes/tree-new.tsx"),
    route("arbres/:treeId", "routes/tree.tsx"),
    route("arbres/:treeId/conseils", "routes/advice.tsx"),
    route("arbres/:treeId/especes", "routes/species.ts"),
    route("arbres/:treeId/modifier", "routes/tree-edit.tsx"),
    route("arbres/:treeId/journal", "routes/journal.tsx"),
    route("arbres/:treeId/journal/nouveau", "routes/event-new.tsx"),
    route("arbres/:treeId/journal/:eventId", "routes/event-edit.tsx"),
    route("arbres/:treeId/photos", "routes/photos.tsx"),
    route("arbres/:treeId/photos/:photoId", "routes/photo.tsx"),
    route("arbres/:treeId/photos/:photoId/envoi", "routes/photo-upload.ts"),
    route("arbres/:treeId/photos/:photoId/:size", "routes/photo-file.ts"),
    route("arbres/:treeId/comparer", "routes/compare.tsx"),
    route("arbres/:treeId/avenir/nouveau", "routes/design-new.tsx"),
    route("arbres/:treeId/avenir/:designId", "routes/design.tsx"),
    route("arbres/:treeId/avenir/:designId/dessin", "routes/design-draw.tsx"),
    route("arbres/:treeId/mesures", "routes/measures.tsx"),
    route("arbres/:treeId/mesures/nouvelles", "routes/measures-new.tsx"),
    route("arbres/:treeId/mesures/:measureId", "routes/measure-edit.tsx"),
    route("donnees", "routes/data.tsx"),
    route("donnees/export", "routes/export.ts"),
    route("deconnexion", "routes/logout.ts"),
  ]),
] satisfies RouteConfig;
