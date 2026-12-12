export type TopicItem = { label: string; question: string; arabic: string };
export type Topic = { slug: string; name: string; nameAr: string; blurb: string; items: TopicItem[] };

// "arabic" is the term searched literally in the texts; "question" opens the research assistant.
export const TOPICS: Topic[] = [
  {
    slug: "aqeedah",
    name: "Aqeedah",
    nameAr: "العقيدة",
    blurb: "The divine names and attributes, faith, decree and the unseen.",
    items: [
      { label: "The divine attributes", question: "How does Ibn Taymiyyah say the attributes of Allah should be affirmed?", arabic: "من غير تحريف ولا تعطيل" },
      { label: "Istiwa' over the Throne", question: "What does Ibn Taymiyyah say about Allah's istiwa' over the Throne?", arabic: "الاستواء على العرش" },
      { label: "The reality of faith", question: "How does Ibn Taymiyyah define iman, and does it increase and decrease?", arabic: "الإيمان قول وعمل" },
      { label: "Divine decree", question: "What is Ibn Taymiyyah's position on using the divine decree as an excuse for sin?", arabic: "الاحتجاج بالقدر" },
    ],
  },
  {
    slug: "tawheed",
    name: "Tawheed",
    nameAr: "التوحيد",
    blurb: "Worship of Allah alone, intercession, tawassul and visiting graves.",
    items: [
      { label: "Categories of tawheed", question: "How does Ibn Taymiyyah distinguish tawhid al-rububiyyah from tawhid al-uluhiyyah?", arabic: "توحيد الربوبية" },
      { label: "Tawassul", question: "Which forms of tawassul does Ibn Taymiyyah consider legislated and which not?", arabic: "التوسل" },
      { label: "Seeking aid from the dead", question: "What does Ibn Taymiyyah say about seeking help from the dead?", arabic: "الاستغاثة بالميت" },
      { label: "Travelling to visit graves", question: "What is Ibn Taymiyyah's view on travelling specifically to visit graves?", arabic: "شد الرحال" },
    ],
  },
  {
    slug: "fiqh",
    name: "Fiqh",
    nameAr: "الفقه",
    blurb: "Rulings on worship, transactions, divorce and governance.",
    items: [
      { label: "Triple divorce", question: "What is Ibn Taymiyyah's position on three divorces pronounced at once?", arabic: "الطلاق الثلاث" },
      { label: "Following a madhhab", question: "What does Ibn Taymiyyah say about being bound to one madhhab?", arabic: "التقليد" },
      { label: "Differences among the imams", question: "How does Ibn Taymiyyah explain why the great imams differed from some hadiths?", arabic: "رفع الملام" },
      { label: "Governance", question: "What does Ibn Taymiyyah say are the duties of rulers?", arabic: "ولاة الأمور" },
    ],
  },
  {
    slug: "hadith",
    name: "Hadith",
    nameAr: "الحديث",
    blurb: "Authenticity, solitary reports and the status of the Sunnah.",
    items: [
      { label: "Solitary reports", question: "What does Ibn Taymiyyah say about whether khabar al-wahid yields knowledge?", arabic: "خبر الواحد" },
      { label: "Weak hadith", question: "What does Ibn Taymiyyah say about acting on weak hadith in virtuous deeds?", arabic: "الحديث الضعيف" },
      { label: "Fabricated reports", question: "How does Ibn Taymiyyah describe recognising fabricated hadith?", arabic: "الأحاديث الموضوعة" },
    ],
  },
  {
    slug: "tafsir",
    name: "Tafsir",
    nameAr: "التفسير",
    blurb: "Principles of exegesis and the interpretation of the Qur'an.",
    items: [
      { label: "Best methods of tafsir", question: "What does Ibn Taymiyyah say is the best method of explaining the Qur'an?", arabic: "أحسن طرق التفسير" },
      { label: "Ta'wil", question: "How does Ibn Taymiyyah explain the meanings of the word ta'wil?", arabic: "لفظ التأويل" },
      { label: "Isra'iliyyat", question: "What is Ibn Taymiyyah's view on Israelite narrations in tafsir?", arabic: "الإسرائيليات" },
    ],
  },
  {
    slug: "bidah",
    name: "Bid'ah",
    nameAr: "البدعة",
    blurb: "Innovation in religion, festivals and imitation of others.",
    items: [
      { label: "Defining innovation", question: "How does Ibn Taymiyyah define bid'ah in religion?", arabic: "البدعة في الدين" },
      { label: "The Mawlid", question: "What does Ibn Taymiyyah say about celebrating the Prophet's birthday?", arabic: "المولد" },
      { label: "Imitating other nations", question: "What does Ibn Taymiyyah say about imitating non-Muslims in their festivals?", arabic: "التشبه بالكفار" },
    ],
  },
  {
    slug: "sufism",
    name: "Sufism",
    nameAr: "التصوف",
    blurb: "The early Sufis, spiritual states, sama' and wahdat al-wujud.",
    items: [
      { label: "The Sufis", question: "How does Ibn Taymiyyah assess the Sufis and their categories?", arabic: "الصوفية" },
      { label: "Awliya' of Allah", question: "Who are the awliya' of Allah according to Ibn Taymiyyah?", arabic: "أولياء الله" },
      { label: "Wahdat al-wujud", question: "What does Ibn Taymiyyah say about the doctrine of wahdat al-wujud?", arabic: "وحدة الوجود" },
      { label: "Sama'", question: "What is Ibn Taymiyyah's position on devotional listening (sama')?", arabic: "السماع" },
    ],
  },
  {
    slug: "philosophy",
    name: "Philosophy & Kalam",
    nameAr: "الفلسفة والكلام",
    blurb: "Reason and revelation, logic, and the theologians.",
    items: [
      { label: "Reason and revelation", question: "What does Ibn Taymiyyah say when reason and revelation appear to conflict?", arabic: "تعارض العقل والنقل" },
      { label: "Greek logic", question: "What are Ibn Taymiyyah's main criticisms of Greek logic?", arabic: "المنطق اليوناني" },
      { label: "The Ash'aris", question: "How does Ibn Taymiyyah assess the Ash'ari school?", arabic: "الأشعرية" },
      { label: "Eternity of the world", question: "What does Ibn Taymiyyah say about the philosophers' claim that the world is eternal?", arabic: "قدم العالم" },
    ],
  },
  {
    slug: "suluk",
    name: "Purification of the Heart",
    nameAr: "تزكية النفوس",
    blurb: "Servitude, love, patience, repentance and diseases of the heart.",
    items: [
      { label: "Servitude", question: "How does Ibn Taymiyyah define 'ibadah?", arabic: "العبادة اسم جامع" },
      { label: "Diseases of the heart", question: "What does Ibn Taymiyyah say about envy as a disease of the heart?", arabic: "مرض القلب" },
      { label: "Repentance", question: "What does Ibn Taymiyyah say about the conditions of repentance?", arabic: "التوبة" },
    ],
  },
];

export const SUGGESTED_QUESTIONS = [
  "How does Ibn Taymiyyah define worship ('ibadah)?",
  "What does Ibn Taymiyyah say about Allah's istiwa' over the Throne?",
  "What is Ibn Taymiyyah's view on travelling specifically to visit graves?",
  "What does Ibn Taymiyyah say when reason and revelation appear to conflict?",
  "ما قول ابن تيمية في التوسل بالنبي صلى الله عليه وسلم؟",
  "ابن تیمیہ نے ایمان کی تعریف کیا بیان کی ہے؟",
];
