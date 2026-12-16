import { createServerFn } from "@tanstack/react-start";
import { publicDb } from "./library.server";
import { ASSET_PATH, SETTING_KEYS, type SiteSettings } from "./site-settings";

export const getSiteSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteSettings> => {
    const empty: SiteSettings = { logo: null, heroBackground: null, pageBackground: null };
    const { data, error } = await publicDb().from("site_settings").select("key, value");
    if (error) {
      console.error("site settings unavailable", error.message);
      return empty;
    }
    const map = new Map((data ?? []).map((r) => [r.key, r.value]));
    const pick = (k: string) => {
      const v = map.get(k);
      return v && ASSET_PATH.test(v) ? v : null;
    };
    return {
      logo: pick(SETTING_KEYS.logo),
      heroBackground: pick(SETTING_KEYS.heroBackground),
      pageBackground: pick(SETTING_KEYS.pageBackground),
    };
  },
);
