export const READING_LANGUAGES = [
  { code: "ar", label: "العربية", name: "Arabic", dir: "rtl" },
  { code: "en", label: "English", name: "English", dir: "ltr" },
  { code: "ur", label: "اردو", name: "Urdu", dir: "rtl" },
  { code: "hi", label: "हिन्दी", name: "Hindi", dir: "ltr" },
] as const;

export type ReadingLanguage = (typeof READING_LANGUAGES)[number]["code"];
export type TranslationLanguage = Exclude<ReadingLanguage, "ar">;

export function isReadingLanguage(v: unknown): v is ReadingLanguage {
  return READING_LANGUAGES.some((l) => l.code === v);
}
