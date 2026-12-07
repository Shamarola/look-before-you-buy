import { cached } from "@/lib/cache";
import { allowRequest, clientIp, json } from "@/lib/http";
import { allowedImageUrl, imageHostAllowed } from "@/lib/remote-image";
import { fetchChecked } from "@/lib/safe-url";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 500_000;

export async function GET(request: Request) {
  if (!(await allowRequest(clientIp(request), 60, 60_000, "image"))) {
    return json({ ok: false, error: "rate", message: "Too many images. Wait a minute and try again." }, 429, 0);
  }
  const url = allowedImageUrl(new URL(request.url).searchParams.get("url"));
  if (!url) return json({ ok: false, error: "bad-image", message: "That image isn't allowed." }, 400, 0);
  const image = await cached(`image:${url}`, 90_000, () =>
    fetchChecked(url, { allowHost: imageHostAllowed, maxBytes: MAX_IMAGE_BYTES, timeoutMs: 2_500 }),
  );
  if (!image || !image.contentType.startsWith("image/")) {
    return json({ ok: false, error: "missing", message: "That image didn't load." }, 404, 0);
  }
  return new Response(Buffer.from(image.body), {
    status: 200,
    headers: {
      "content-type": image.contentType.split(";")[0] || "application/octet-stream",
      "cache-control": "public, max-age=90, s-maxage=90",
      "x-content-type-options": "nosniff",
    },
  });
}
