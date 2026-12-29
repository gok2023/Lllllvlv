import { createHash } from "node:crypto";
import { recapArt } from "../../src/shared/recap-art";
import type { Fetcher } from "../providers/types";

// The renderer can select one catalogued image, never a URL. Do not pass its headers,
// user identity, referrer or the Jellyfin partition to the museum.
export async function serveRecapArt(request: Request, fetcher: Fetcher): Promise<Response> {
  const url = new URL(request.url);
  const art = Object.values(recapArt).find((item) => url.pathname === `/${item.sha256}.jpg`);
  if (!art || request.method !== "GET" || url.search || url.host !== "recap")
    return new Response(null, { status: 404 });
  try {
    const response = await fetcher(art.image, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      cache: "force-cache",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(20000)]),
    });
    if (!response.ok || !response.body) return new Response(null, { status: 502 });
    const bytes = new Uint8Array(art.bytes);
    const reader = response.body.getReader();
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.length + offset > bytes.length) {
        await reader.cancel();
        return new Response(null, { status: 502 });
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    if (offset !== art.bytes || createHash("sha256").update(bytes).digest("hex") !== art.sha256)
      return new Response(null, { status: 502 });
    return new Response(bytes, {
      headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
