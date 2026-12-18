import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/library.server";
import { ASSET_PATH } from "@/lib/site-settings";

// Serves the admin's uploaded logo and background pictures. File names are unique per upload, so they cache well.
export const Route = createFileRoute("/api/site-asset/$")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ params }) => {
        const path = params._splat ?? "";
        if (!ASSET_PATH.test(path)) return new Response("Not found", { status: 404 });
        // Only pictures the site is using right now are served; the files themselves are closed to direct access.
        const used = await publicDb().from("site_settings").select("key").eq("value", path).limit(1);
        if (used.error || !used.data?.length) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from("site-assets").download(path);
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
