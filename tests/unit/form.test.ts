import { expect, test } from "vitest";
import { readSmallForm } from "~/lib/form.server";

const post = (body: BodyInit) =>
  new Request("http://localhost", { method: "POST", body, duplex: "half" } as RequestInit);

test("reads the fields of a form", async () => {
  const form = await readSmallForm(post(new URLSearchParams({ email: "me@example.com" })));
  expect(form.get("email")).toBe("me@example.com");
});

test("stops reading an endless body", async () => {
  let sent = 0;
  const endless = new ReadableStream({
    pull(controller) {
      sent += 1000;
      controller.enqueue(new Uint8Array(1000));
    },
  });
  await expect(readSmallForm(post(endless))).rejects.toMatchObject({ status: 413 });
  expect(sent).toBeLessThan(20_000);
});
