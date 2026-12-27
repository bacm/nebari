import { createContext, redirect, type MiddlewareFunction } from "react-router";
import type { Auth } from "./auth.server.ts";
import { auth } from "./services.server.ts";

export const userContext = createContext<Auth["$Infer"]["Session"]["user"]>();

/** Lets a request through only with a valid session. */
export const requireUser: MiddlewareFunction<Response> = async ({ request, context }, next) => {
  const { headers, response: session } = await auth.api.getSession({
    headers: request.headers,
    returnHeaders: true,
  });
  if (!session) throw redirect("/connexion");

  context.set(userContext, session.user);
  const response = await next();
  // Extends the cookie when the session is renewed.
  for (const cookie of headers.getSetCookie()) response.headers.append("set-cookie", cookie);
  if (!response.headers.has("cache-control")) response.headers.set("cache-control", "private, no-store");
  return response;
};
