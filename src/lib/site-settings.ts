// Appearance the admin can change. Values are file paths in the site pictures folder.
export type SiteSettings = {
  logo: string | null;
  heroBackground: string | null;
  pageBackground: string | null;
};

export const SETTING_KEYS = {
  logo: "logo_path",
  heroBackground: "hero_background_path",
  pageBackground: "page_background_path",
} as const;

export type SettingName = keyof typeof SETTING_KEYS;

export const ASSET_PATH = /^[a-z0-9][a-z0-9._-]{0,120}\.(png|jpe?g|webp)$/;

/** Address the browser uses to load an uploaded picture. */
export function assetUrl(path: string): string {
  return `/api/site-asset/${path}`;
}
