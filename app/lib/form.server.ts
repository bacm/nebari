const MAX_BYTES = 10_000;

/** Reads a text-only form. Stops early on a large body, so that anonymous visitors cannot fill the memory. */
export async function readSmallForm(request: Request) {
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array<ArrayBuffer>>) {
      size += chunk.byteLength;
      if (size > MAX_BYTES) throw new Response(null, { status: 413 });
      chunks.push(chunk);
    }
  }
  const type = request.headers.get("content-type") ?? "";
  try {
    return await new Response(new Blob(chunks), { headers: { "content-type": type } }).formData();
  } catch {
    throw new Response(null, { status: 400 });
  }
}
