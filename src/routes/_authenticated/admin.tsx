import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Loader2, RotateCcw, Upload } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { useAuth, useIsAdmin } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { assetUrl, SETTING_KEYS, type SettingName } from "@/lib/site-settings";
import { getRouteApi } from "@tanstack/react-router";

const rootApi = getRouteApi("__root__");

export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [{ title: "Admin Panel — Ibn Taymiyyah" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

const ITEMS: { name: SettingName; title: string; help: string; wide: boolean }[] = [
  { name: "logo", title: "Website logo", help: "Shown at the top left of every page and as the browser tab icon. A square picture works best.", wide: false },
  { name: "heroBackground", title: "Home page banner background", help: "The picture behind the main heading on the home page. A dark tint is added so the text stays readable.", wide: true },
  { name: "pageBackground", title: "Page background", help: "The picture behind the content of every page. Choose a light, calm picture so text stays readable.", wide: true },
];

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;

function PictureSetting({ item, current }: { item: (typeof ITEMS)[number]; current: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  const save = useMutation({
    mutationFn: async (file: File) => {
      const ext = EXT[file.type];
      if (!ext) throw new Error("Please choose a PNG, JPG or WebP picture.");
      if (file.size > MAX_BYTES) throw new Error("The picture must be smaller than 5 MB.");
      const path = `${SETTING_KEYS[item.name].replace(/_path$/, "").replace(/_/g, "-")}-${Date.now()}.${ext}`;
      const up = await supabase.storage
        .from("site-assets")
        .upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (up.error) throw new Error("The picture could not be uploaded.");
      const { error } = await supabase
        .from("site_settings")
        .upsert({ key: SETTING_KEYS[item.name], value: path, updated_at: new Date().toISOString() });
      if (error) throw new Error("The picture was uploaded but could not be saved.");
      if (current) await supabase.storage.from("site-assets").remove([current]);
    },
    onSuccess: async () => {
      toast.success(`${item.title} updated`);
      await router.invalidate();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong."),
  });

  const reset = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("site_settings").delete().eq("key", SETTING_KEYS[item.name]);
      if (error) throw new Error("The default could not be restored.");
      if (current) await supabase.storage.from("site-assets").remove([current]);
    },
    onSuccess: async () => {
      toast.success(`${item.title} restored to the default`);
      await router.invalidate();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Something went wrong."),
  });

  const busy = save.isPending || reset.isPending;

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
      <h2 className="text-2xl font-semibold">{item.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{item.help}</p>
      <div className="mt-4">
        {current ? (
          <img
            src={assetUrl(current)}
            alt={`Current ${item.title.toLowerCase()}`}
            className={`rounded-md border border-border bg-muted object-cover ${item.wide ? "aspect-[16/6] w-full" : "size-24 object-contain"}`}
          />
        ) : (
          <p className="rounded-md border border-dashed border-border p-4 text-sm text-muted-foreground">
            Using the default design.
          </p>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label={`Choose a picture for: ${item.title}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) save.mutate(file);
        }}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={() => input.current?.click()}>
          {save.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
          {current ? "Replace picture" : "Upload picture"}
        </Button>
        {current && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => reset.mutate()}>
            <RotateCcw />
            Use default
          </Button>
        )}
      </div>
    </section>
  );
}

function AdminPage() {
  const { user } = useAuth();
  const { isAdmin, checking } = useIsAdmin();
  const settings = rootApi.useLoaderData();

  if (checking) return <p className="p-10 text-center text-muted-foreground">Loading…</p>;

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-4xl font-semibold">Admin Panel</h1>
        <p className="mt-3 text-muted-foreground">
          {user?.email ?? "This account"} is not an admin of this website.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/">Back to the home page</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-4xl font-semibold">Admin Panel</h1>
      <p className="mt-2 text-muted-foreground">
        Change the website's logo and background pictures. Changes appear for every visitor
        straight away. Pictures: PNG, JPG or WebP, up to 5 MB.
      </p>
      <div className="mt-6 space-y-6">
        {ITEMS.map((item) => (
          <PictureSetting key={item.name} item={item} current={settings[item.name]} />
        ))}
      </div>
    </div>
  );
}
