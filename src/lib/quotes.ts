// Well-known statements shown on /quotes. Only the place and the wording to look for
// are kept here: the Arabic that visitors see is cut from the stored page, and an
// entry whose wording is not found on its page is not shown at all.

export type FeaturedQuoteSpec = {
  bookId: string;
  volume: number;
  page: number;
  /** Wording to find on that page. */
  phrase: string;
  topic: string;
  /** English rendering made for this site; not his words. */
  translation: string;
  note?: string;
};

export const FEATURED_QUOTES: FeaturedQuoteSpec[] = [
  {
    bookId: "al-ubudiyyah",
    volume: 1,
    page: 44,
    phrase: "العبادة هي اسم جامع لكل ما يحبه الله ويرضاه من الأقوال والأعمال الباطنة والظاهرة",
    topic: "Worship",
    translation:
      "Worship is a comprehensive name for everything that Allah loves and is pleased with, of words and deeds, inward and outward.",
  },
  {
    bookId: "al-ubudiyyah",
    volume: 1,
    page: 97,
    phrase:
      "فالقلب لا يصلح ولا يفلح ولا ينعم ولا يسر ولا يلتذ ولا يطيب ولا يسكن ولا يطمئن إلا بعبادة ربه وحبه والإنابة إليه",
    topic: "The heart",
    translation:
      "The heart is not set right, does not succeed, finds no bliss, no joy, no delight, no goodness, no rest and no tranquillity except through worshipping its Lord, loving Him and turning back to Him.",
  },
  {
    bookId: "majmu-al-fatawa",
    volume: 13,
    page: 136,
    phrase: "والعلم ما قام عليه الدليل والنافع منه ما جاء به الرسول",
    topic: "Knowledge",
    translation:
      "Knowledge is that which is established by proof, and the beneficial part of it is what the Messenger brought.",
  },
  {
    bookId: "majmu-al-fatawa",
    volume: 16,
    page: 96,
    phrase: "وأهل السنة والعلم والإيمان يعلمون الحق ويرحمون الخلق؛ يتبعون الرسول فلا يبتدعون",
    topic: "Ahl al-Sunnah",
    translation:
      "The people of the Sunnah, knowledge and faith know the truth and show mercy to creation; they follow the Messenger and do not innovate.",
  },
  {
    bookId: "al-wasitiyyah",
    volume: 1,
    page: 113,
    phrase: "أن الدين والإيمان: قول، وعمل",
    topic: "Faith",
    translation: "…that religion and faith are speech and action.",
    note: "Part of a longer sentence listing the principles of the saved group; open the page for the full wording.",
  },
  {
    bookId: "minhaj-al-sunnah",
    volume: 8,
    page: 412,
    phrase: "والاعتبار في الفضائل بكمال النهاية لا بنقص البداية",
    topic: "Virtue",
    translation:
      "In matters of virtue, what counts is the perfection of the end, not the shortcoming of the beginning.",
  },
  {
    bookId: "al-amr-bi-al-maruf",
    volume: 1,
    page: 29,
    phrase: "إن الله يقيم الدولة العادلة وإن كانت كافرة، ولا يقيم الظالمة وإن كانت مسلمة",
    topic: "Justice",
    translation:
      "Allah upholds the just state even if it is unbelieving, and does not uphold the unjust one even if it is Muslim.",
    note: "He introduces this with “ولهذا قيل” (“for this reason it has been said”): he is citing a saying, not wording it as his own.",
  },
];
