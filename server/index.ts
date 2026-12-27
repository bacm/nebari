// Production server. Replaces react-router-serve, which ignores the headers of
// an HTTPS proxy and therefore rejects every form sent through one.
import path from "node:path";
import { createRequestHandler } from "@react-router/express";
import compression from "compression";
import express from "express";
import type { ServerBuild } from "react-router";
import { readEnv } from "../app/lib/env.server.ts";
import { clearIncoming } from "../app/lib/photos.server.ts";

await clearIncoming(readEnv(process.env).dataDir);

const port = Number(process.env.PORT ?? 3000);
const buildUrl = new URL("../build/server/index.js", import.meta.url);
const build: ServerBuild = await import(buildUrl.href);

const app = express();
app.disable("x-powered-by");
// Believe X-Forwarded-* only from a proxy on this machine or its private network.
app.set("trust proxy", ["loopback", "linklocal", "uniquelocal"]);

app.use((req, res, next) => {
  // Sign-in attempts are limited per address: pass on the one Express resolved, never the client's claim.
  req.headers["x-forwarded-for"] = req.ip;
  res.set({
    "Content-Security-Policy": "frame-ancestors 'none'",
    "Referrer-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  });
  next();
});
app.use(compression());

const client = path.resolve("build/client");
app.use("/assets", express.static(path.join(client, "assets"), { immutable: true, maxAge: "1y" }));
app.use(express.static(client, { maxAge: "1h" }));
app.use(createRequestHandler({ build }));

const server = app.listen(port, () => console.log(`Nebari écoute sur le port ${port}`));
// Large photos on a weak mobile network: Node gives up after 5 minutes by default.
server.requestTimeout = 30 * 60 * 1000;
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  });
}
