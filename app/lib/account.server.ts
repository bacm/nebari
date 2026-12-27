import { eq } from "drizzle-orm";
import { z } from "zod";
import { MIN_PASSWORD_LENGTH, type Auth } from "./auth.server.ts";
import type { Db } from "./db.server.ts";
import { user } from "./schema.server.ts";

const credentials = z.object({
  email: z.email().toLowerCase(),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(128),
});

/**
 * Creates the only account of this installation, or changes its password.
 * Changing the password signs out every device.
 */
export async function saveAccount(db: Db, auth: Auth, input: z.input<typeof credentials>) {
  const { email, password } = credentials.parse(input);
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);

  const existing = db.select().from(user).all();
  const owner = existing.find((row) => row.email === email);

  if (owner) {
    await ctx.internalAdapter.updatePassword(owner.id, hash);
    await ctx.internalAdapter.deleteUserSessions(owner.id);
    return "updated";
  }
  if (existing.length > 0) {
    throw new Error("This installation already has an account with another email address.");
  }

  const created = await ctx.internalAdapter.createUser(
    { email, name: email, emailVerified: true },
    { method: "email-password" },
  );
  try {
    await ctx.internalAdapter.linkAccount({
      userId: created.id,
      accountId: created.id,
      providerId: "credential",
      password: hash,
    });
  } catch (error) {
    // Never leave an account that cannot sign in.
    db.delete(user).where(eq(user.id, created.id)).run();
    throw error;
  }
  return "created";
}
