import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/library.server";
import { ASSET_PATH } from "@/lib/site-settings";

// Serves the admin's uploaded logo and background pictures. File names are unique per upload, so they cache well.
export const Route = createFileRoute("/api/site-asset/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const path = params._splat ?? "";
        if (!ASSET_PATH.test(path)) return new Response("Not found", { status: 404 });
        const { data, error } = await publicDb().storage.from("site-assets").download(path);
        if (error || !data) return new Response("Not found", { status: 404 });
        return new Response(data, {
          headers: {
            "content-type": data.type || "application/octet-stream",
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
