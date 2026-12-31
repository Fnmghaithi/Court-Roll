/** The parts of a case an announcement needs. */
export interface AnnouncedCase {
  caseNumber: string
  plaintiff: string
  defendant: string
  /** The hall's name, e.g. "قاعة محكمة الاستثمار 6". Only read when the hall option is on. */
  hall?: string
}

/** The hall's number from its name ("قاعة محكمة الاستثمار 6" → 6), or null when it has none. */
export function hallNumber(hall?: string) {
  const digits = hall?.match(/\d+(?!.*\d)/)?.[0]
  return digits ? Number.parseInt(digits, 10) : null
}

declare global {
  interface Window {
    /** Number-to-words from the backend's /js/tafqit.min.js. */
    tafqit?: (n: number) => string
  }
}

/** The two ways of wording a call. */
export type Wording = "classic" | "tashkeel"

export const WORDINGS: { value: Wording; label: string }[] = [
  { value: "classic", label: "الصيغة الحالية (tafqit.min.js)" },
  { value: "tashkeel", label: "الصيغة المشكولة" },
]

/**
 * The original hearing schedule's sentence, unchanged:
 * "القضية رقم <n>، على <n>، على <n>، تُنْظَرُ الْآنَ", with each part of the
 * case number spelled out by the backend's tafqit.min.js.
 */
export function classicAnnouncement(caseNumber: string, hall?: string) {
  const convert = (num: number) => {
    if (typeof window.tafqit === "function") {
      try {
        return window.tafqit(num)
      } catch (e) {
        console.error("Tafqit conversion failed:", e)
        return num.toString()
      }
    }
    console.warn("Tafqit library not available")
    return num.toString()
  }

  if (!caseNumber) return ""
  const parts = caseNumber.replace(/\*/g, "").trim().split("/")
  let result = "القضية رقم "
  for (let i = 0; i < parts.length; i++) {
    const num = parseInt(parts[i])
    if (!isNaN(num)) {
      result += convert(num)
      if (i < parts.length - 1) result += "، على "
    }
  }
  // Optional: "، في القاعة رقم <n>" after the case number (or the hall's name when it has no number).
  if (hall) {
    const n = hallNumber(hall)
    result += n !== null ? `، في القاعة رقم ${convert(n)}` : `، في ${hall}`
  }
  return result + "، تُنْظَرُ الْآنَ"
}

// Fully vowelled (tashkeel) number words, in the oblique pausal form announcers
// use after "رقم" and "لسنة". Final letters carry no case ending (waqf).
const ONES = ["", "وَاحِد", "اِثْنَيْن", "ثَلَاثَة", "أَرْبَعَة", "خَمْسَة", "سِتَّة", "سَبْعَة", "ثَمَانِيَة", "تِسْعَة"]
const TEENS = ["عَشَرَة", "أَحَدَ عَشَر", "اِثْنَيْ عَشَر", "ثَلَاثَةَ عَشَر", "أَرْبَعَةَ عَشَر", "خَمْسَةَ عَشَر", "سِتَّةَ عَشَر", "سَبْعَةَ عَشَر", "ثَمَانِيَةَ عَشَر", "تِسْعَةَ عَشَر"]
const TENS = ["", "", "عِشْرِين", "ثَلَاثِين", "أَرْبَعِين", "خَمْسِين", "سِتِّين", "سَبْعِين", "ثَمَانِين", "تِسْعِين"]
const HUNDREDS = ["", "مِئَة", "مِئَتَيْن", "ثَلَاثِمِئَة", "أَرْبَعِمِئَة", "خَمْسِمِئَة", "سِتِّمِئَة", "سَبْعِمِئَة", "ثَمَانِمِئَة", "تِسْعِمِئَة"]
const AND = "وَ"

/** "وَ" + word; a leading hamzat al-wasl (اِ) loses its vowel after it: "وَاثْنَيْ عَشَر". */
function and(word: string) {
  return AND + word.replace(/^اِ/, "ا")
}

function belowHundred(n: number) {
  if (n < 10) return ONES[n]
  if (n < 20) return TEENS[n - 10]
  const ones = n % 10
  const tens = TENS[Math.floor(n / 10)]
  return ones ? `${ONES[ones]} ${and(tens)}` : tens
}

function belowThousand(n: number) {
  const [first, ...rest] = [HUNDREDS[Math.floor(n / 100)], belowHundred(n % 100)].filter(Boolean)
  return [first, ...rest.map(and)].join(" ")
}

/**
 * Tafqit: spells out a whole number as spoken Arabic with tashkeel, in the form
 * used after "رقم" and "لسنة" (e.g. 2024 → "أَلْفَيْن وَأَرْبَعَة وَعِشْرِين").
 * Numbers of 10,000 and above, which don't occur in case numbers, stay as digits.
 */
export function numberToArabicWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 10_000) return String(n)
  if (n === 0) return "صِفْر"
  const thousands = Math.floor(n / 1000)
  const rest = n % 1000
  const head =
    thousands === 0 ? "" : thousands === 1 ? "أَلْف" : thousands === 2 ? "أَلْفَيْن" : `${ONES[thousands]} آلَاف`
  const [first, ...others] = [head, belowThousand(rest)].filter(Boolean)
  return [first, ...others.map(and)].join(" ")
}

/** Arabic diacritics (harakat, tanween, shadda, sukun, superscript alef). */
export const TASHKEEL = /[\u064B-\u0652\u0670]/g

/**
 * Prepares a party name for speech: drops company-form abbreviations such as
 * "ش م م" or "ش.ش.و" (which would be read letter by letter), list numbering
 * like "2/", and joins several parties with "و".
 */
export function speakableParties(names: string) {
  const spoken = names
    .replace(/\d+\s*\/\s*(?=\S)/g, "")
    .replace(/\./g, " ")
    .replace(/\(\s*ش(?:\s+[مشعبو]){1,3}\s*\)/g, " ")
    .replace(/(^|\s)ش(?:\s+[مشعبو]){1,3}(?=\s|$|-)/g, " ")
    .replace(/[()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  return spoken
    .split(/\s+-\s+|\s*-\s*$|^\s*-\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
    .join("، و")
}

const EN_ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

function englishBelowHundred(n: number) {
  if (n < 20) return EN_ONES[n]
  const ones = n % 10
  return ones ? `${EN_TENS[Math.floor(n / 10)]}-${EN_ONES[ones]}` : EN_TENS[Math.floor(n / 10)]
}

function englishBelowThousand(n: number) {
  const hundreds = Math.floor(n / 100)
  const rest = englishBelowHundred(n % 100)
  if (!hundreds) return rest
  return rest ? `${EN_ONES[hundreds]} hundred and ${rest}` : `${EN_ONES[hundreds]} hundred`
}

/** Spells out a whole number below 10,000 in English (e.g. 2024 → "two thousand and twenty-four"). */
export function numberToEnglishWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n >= 10_000) return String(n)
  if (n === 0) return "zero"
  const thousands = Math.floor(n / 1000)
  const rest = n % 1000
  if (!thousands) return englishBelowThousand(rest)
  const head = `${EN_ONES[thousands]} thousand`
  if (!rest) return head
  return rest < 100 ? `${head} and ${englishBelowHundred(rest)}` : `${head} ${englishBelowThousand(rest)}`
}

/** "210/7103/2024" → number 210, case type 7103, year 2024. */
function parseCaseNumber(caseNumber: string) {
  const parts = caseNumber.replace(/\*/g, "").split("/").map((p) => Number.parseInt(p, 10))
  const [number, type, year] = parts
  return parts.length === 3 && [number, type, year].every(Number.isFinite) ? { number, type, year } : null
}

/**
 * Spoken form of a case number like "210/7103/2024", in the same order as the original
 * sentence (number, case type, year): "رَقْم مِئَتَيْن وَعَشَرَة عَلَى سَبْعَة آلَاف وَمِئَة وَثَلَاثَة لِسَنَة أَلْفَيْن وَأَرْبَعَة وَعِشْرِين".
 */
export function speakableCaseNumber(caseNumber: string) {
  const parsed = parseCaseNumber(caseNumber)
  return parsed
    ? `رَقْم ${numberToArabicWords(parsed.number)} عَلَى ${numberToArabicWords(parsed.type)} لِسَنَة ${numberToArabicWords(parsed.year)}`
    : `رَقْم ${caseNumber}`
}

/** What a call names: the case number, the parties, or both. */
export type CallMode = "number" | "parties" | "both"

export const CALL_MODES: { value: CallMode; label: string }[] = [
  { value: "number", label: "رقم الدعوى" },
  { value: "parties", label: "أسماء الأطراف" },
  { value: "both", label: "الرقم والأطراف معاً" },
]

/** A piece of an announcement and the language the voice should read it in. */
export interface SpeechSegment {
  text: string
  lang: AnnouncementLanguage
}

export type AnnouncementLanguage = "ar" | "en"

export const ANNOUNCEMENT_LANGUAGES: { value: AnnouncementLanguage; label: string }[] = [
  { value: "ar", label: "العربية" },
  { value: "en", label: "English" },
]

/**
 * What is announced in the hall when a case is called. Party names are always
 * read in Arabic, since they are written in Arabic; in English the surrounding
 * words are read in English.
 */
export function buildAnnouncement(
  courtCase: AnnouncedCase,
  lang: AnnouncementLanguage = "ar",
  mode: CallMode = "both"
): SpeechSegment[] {
  const plaintiff = speakableParties(courtCase.plaintiff)
  const defendant = speakableParties(courtCase.defendant)
  const withNumber = mode !== "parties"
  const withParties = mode !== "number"
  const hallNo = courtCase.hall ? hallNumber(courtCase.hall) : null

  if (lang === "en") {
    const parsed = parseCaseNumber(courtCase.caseNumber)
    const number = parsed
      ? `${numberToEnglishWords(parsed.number)}, ${numberToEnglishWords(parsed.type)}, of ${numberToEnglishWords(parsed.year)}`
      : courtCase.caseNumber
    const inHall = hallNo !== null ? `, in hall number ${numberToEnglishWords(hallNo)}` : ""
    if (!withParties) return [{ lang: "en", text: `Now being heard: case number ${number}${inHall}.` }]
    return [
      {
        lang: "en",
        text: withNumber
          ? `Now being heard: case number ${number}${inHall}. The appellant:`
          : `Now being heard${inHall}. The appellant:`,
      },
      { lang: "ar", text: `${plaintiff}.` },
      { lang: "en", text: "The appellee:" },
      { lang: "ar", text: `${defendant}.` },
    ]
  }

  const inHall = !courtCase.hall
    ? ""
    : hallNo !== null
      ? ` فِي القَاعَةِ رَقْم ${numberToArabicWords(hallNo)}`
      : ` فِي ${courtCase.hall}`
  const opening = withNumber
    ? `تُنْظَرُ الآنَ الدَّعْوَى ${speakableCaseNumber(courtCase.caseNumber)}${inHall}.`
    : `تُنْظَرُ الآنَ الدَّعْوَى${inHall}.`
  const parties = withParties ? [`المستأنف: ${plaintiff}.`, `المستأنف ضده: ${defendant}.`] : []
  return [{ lang: "ar", text: [opening, ...parties].join(" ") }]
}

/** A short sentence for checking the voice settings. */
export function testAnnouncement(lang: AnnouncementLanguage): SpeechSegment[] {
  return lang === "en"
    ? [{ lang: "en", text: "This is a test of the courtroom announcement system." }]
    : [{ lang: "ar", text: "هذا اختبار لنظام النداء الصوتي في قاعة المحكمة." }]
}
