import { data, isRouteErrorResponse } from "react-router";

/**
 * Runs a server action from a form that must survive a lost connection. Without it,
 * the error page replaces the form and everything typed is gone.
 */
export async function keepFormOnFailure<T>(serverAction: () => Promise<T>) {
  try {
    return await serverAction();
  } catch (error) {
    // Redirects and refusals from the server follow their normal path.
    if (error instanceof Response) throw error;
    if (isRouteErrorResponse(error) && error.status < 500) throw error;
    // An error status also tells React Router not to reload the page data.
    return data({ notSaved: true } as const, { status: 503 });
  }
}

/** The same for work that signing in on this page would lose, such as chosen photos or a drawing. */
export async function keepWorkOnFailure<T>(serverAction: () => Promise<T>) {
  try {
    return await keepFormOnFailure(serverAction);
  } catch (error) {
    const signedOut = error instanceof Response && error.headers.get("location") === "/connexion";
    if (signedOut) return data({ signedOut } as const, { status: 503 });
    throw error;
  }
}
