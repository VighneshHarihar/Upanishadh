// The canon of the Wheel: every mechanism in the tracker is traced to a passage of the 13 Principal Upanishads.
// Verse ids are corpus ids (KaU_1.2.2 …); the page loads their real translations at build time, so the reader can
// always check the teaching against the text. Paraphrases here are editorial and are labelled as such in the UI.

export type Kosha = "anna" | "prana" | "manas" | "vijnana" | "ananda";
export const KOSHAS: Kosha[] = ["anna", "prana", "manas", "vijnana", "ananda"];

export interface KoshaInfo {
  id: Kosha;
  iast: string;
  deva: string;
  en: string;
  /** What the sheath means in a modern day. */
  domain: string;
  examples: string;
  color: string;
  /** Default sphere (Īśā 11): avidyā = outer work in the world, vidyā = inner knowing. */
  sphere: "outer" | "inner";
}
export const KOSHA: Record<Kosha, KoshaInfo> = {
  anna: { id: "anna", iast: "Annamaya", deva: "अन्नमय", en: "Body", domain: "Food, sleep, movement, health", examples: "sleep on time · train · eat clean", color: "var(--k-anna)", sphere: "outer" },
  prana: { id: "prana", iast: "Prāṇamaya", deva: "प्राणमय", en: "Energy", domain: "Breath, vitality, rhythm, routine", examples: "breathwork · sunlight · daily rhythm", color: "var(--k-prana)", sphere: "outer" },
  manas: { id: "manas", iast: "Manomaya", deva: "मनोमय", en: "Mind", domain: "Emotions, attention, relationships", examples: "journal · call family · digital fast", color: "var(--k-manas)", sphere: "inner" },
  vijnana: { id: "vijnana", iast: "Vijñānamaya", deva: "विज्ञानमय", en: "Intellect", domain: "Learning, skill, work, discernment", examples: "deep work · study · teach back", color: "var(--k-vijnana)", sphere: "outer" },
  ananda: { id: "ananda", iast: "Ānandamaya", deva: "आनन्दमय", en: "Bliss", domain: "Meaning, meditation, service, creation", examples: "meditate · create · serve", color: "var(--k-ananda)", sphere: "inner" },
};

export interface Flow {
  id: string;
  n: number;
  iast: string;
  deva?: string;
  title: string;
  /** Corpus verse ids this flow rests on (first one is primary). */
  refs: string[];
  /** Words in the primary passage to centre its excerpt on, when the key line is not at the start. */
  focus?: string;
  /** The teaching in plain words (editorial paraphrase). */
  teaching: string;
  /** What the wheel computes or does with it. */
  mechanism: string;
  /** The formula, in plain text math. */
  formula?: string;
  /** Where it lives in the app. */
  where: "now" | "past" | "future" | "vows" | "wheel";
}

/** Sixteen flows: one for each kalā (ChU 6.7, PU 6). */
export const FLOWS: Flow[] = [
  {
    id: "kama-kratu-karma", n: 1, iast: "Kāma → Kratu → Karma", deva: "यथाकामो भवति तत्क्रतुर्भवति", title: "Desire becomes resolve, resolve becomes deed, deed becomes you",
    refs: ["BU_4.4.5"], focus: "What it desires",
    teaching: "What one desires, one resolves; what one resolves, one works out; what one works out, one attains. As one acts, so one becomes.",
    mechanism: "The whole app is this pipeline. Āśā (aims) → Saṅkalpa (today's intentions) → Karma (deeds done) → Bhava (who you are becoming). The wheel measures the conversion at every stage, so you can see where your potential leaks.",
    formula: "conversion = deeds done that were intended ÷ intentions set", where: "now",
  },
  {
    id: "samskara", n: 2, iast: "Saṁskāra", deva: "यथाकारी यथाचारी तथा भवति", title: "You become what you repeat",
    refs: ["BU_4.4.5", "MaiU_6.34"], focus: "As it does and acts",
    teaching: "By doing good one becomes good. What is one's thought, that one becomes. Each act leaves an impression; impressions add up to a character.",
    mechanism: "Every deed deposits impressions (saṁskāra) in its sheath. Impressions fade within weeks, so only repetition builds a level; impressions kept for months settle into character, which fades far more slowly. Levels saturate near 100: the first steps count most.",
    formula: "Sₖ(t) = Sₖ(t−1)·e^(−1/21) + Pₖ(t)        fast: impressions\nDₖ(t) = Dₖ(t−1) + (Sₖ(t) − Dₖ(t−1)) ÷ 180    slow: character\nLevelₖ = 100·(1 − e^(−(Sₖ + Dₖ)/60))", where: "past",
  },
  {
    id: "kosha", n: 3, iast: "Pañca-kośa", deva: "पञ्चकोश", title: "Five sheaths of a human potential",
    refs: ["TU_2.2", "TU_2.5", "TU_3.6"],
    teaching: "A person is layered: food, breath, mind, understanding and bliss, each filling the one outside it. Bhṛgu came to know them one by one, through practice.",
    mechanism: "Every vow and deed belongs to a sheath. Wholeness (Pūrṇatā) is a geometric mean, so neglecting one sheath pulls the whole person down: you cannot out-meditate no sleep.",
    formula: "Pūrṇatā = (Π (Levelₖ + 1))^(1/5) − 1", where: "wheel",
  },
  {
    id: "shreyas-preyas", n: 4, iast: "Śreyas · Preyas", deva: "श्रेयश्च प्रेयश्च", title: "The good and the pleasant",
    refs: ["KaU_1.2.1", "KaU_1.2.2", "KaU_1.1.26"],
    teaching: "The good and the pleasant both approach a person. The wise one examines and separates them, and chooses the good. Pleasures last only until tomorrow and wear out the senses.",
    mechanism: "Each deed is marked śreyas (good later) or preyas (pleasant now). Preyas feels good today and erodes the sheath; śreyas costs today and compounds. The Dhīra index is your share of the good.",
    formula: "Dhīra = Σ śreyas potency ÷ Σ (śreyas + preyas) potency, last 7 days", where: "now",
  },
  {
    id: "chariot", n: 5, iast: "Ratha-kalpanā", deva: "आत्मानं रथिनं विद्धि", title: "The chariot: driver, reins, horses",
    refs: ["KaU_1.3.3", "KaU_1.3.4", "KaU_1.3.5", "KaU_1.3.6", "KaU_1.3.9"],
    teaching: "The body is the chariot, the intellect the driver, the mind the reins, the senses the horses. With a discerning driver and steady reins one reaches the end of the road.",
    mechanism: "The Sārathi index measures whether what your intellect plans is what your body does: follow-through on intentions, weighted with your own daily rating of horses, reins and driver.",
    formula: "Sārathi = 100 · F^0.6 · R^0.4\nF = intended deeds done ÷ intended,  R = (mean rating − 1) ÷ 4", where: "now",
  },
  {
    id: "vidya-avidya", n: 6, iast: "Vidyā · Avidyā", deva: "विद्यां चाविद्यां च", title: "Inner and outer, together",
    refs: ["IU_11", "IU_9", "IU_2"],
    teaching: "Into darkness go those who follow only outer work; into greater darkness those who delight only in inner knowledge. Knowing both together, one crosses death by the one and reaches the deathless by the other.",
    mechanism: "Every vow is outer (work, body, world) or inner (mind, meaning, self). The balance score is 1 only when both grow together and falls towards 0 as either side starves.",
    formula: "Balance = 2·O·I ÷ (O² + I²)", where: "now",
  },
  {
    id: "virya", n: 7, iast: "Vīryavattara", deva: "यदेव विद्यया करोति श्रद्धयोपनिषदा तदेव वीर्यवत्तरं भवति", title: "Knowledge, faith and attention multiply an act",
    refs: ["ChU_1.1.10"],
    teaching: "Whatever is done with knowledge, with faith and with inner attention becomes more potent.",
    mechanism: "When you log a deed you can mark three things: you knew why (vidyā), you believed in it (śraddhā), you were fully present (upaniṣad). Each multiplies the deed's potency.",
    formula: "Potency = (1 + ln(1 + minutes/15)) × 1.2^(vidyā + śraddhā + upaniṣad)   (up to ×1.73)", where: "now",
  },
  {
    id: "tapas", n: 8, iast: "Tapas", deva: "तपसा ब्रह्मचर्येण श्रद्धया", title: "Practice is heat; vigilance keeps it",
    refs: ["PU_1.2", "KaU_2.3.11", "TU_3.2"],
    teaching: "Live a year with discipline, restraint and faith, then ask. Yoga comes and goes, so be vigilant.",
    mechanism: "Every vow has a heat (tapas) between 0 and 100. Each day you keep it the fire rises; each day you skip it cools with a half-life of 7 days. Heat measures consistency, not intensity.",
    formula: "Heat(t) = Heat(t−1)·e^(−κ) + (1 − e^(−κ))·100·doneₜ ÷ p*,  κ = ln 2 ÷ 7,  p* = cadence ÷ 7", where: "vows",
  },
  {
    id: "ember", n: 9, iast: "Aṅgāra", deva: "खद्योतमात्रमङ्गारम्", title: "One ember is enough",
    refs: ["ChU_6.7.5", "ChU_6.7.6"],
    teaching: "From a great fire one ember the size of a firefly remains; fed with straw it blazes up again. Of your sixteen parts one remained, and nourished, it blazed.",
    mechanism: "Every vow has an ember version: the smallest act that keeps the thread (one push-up, one page, one breath). Logging it keeps the fire alive. A fire you ever lit never falls below one sixteenth.",
    formula: "Heat ≥ 100 ÷ 16 = 6.25 once lit;  an ember deed counts 0.5", where: "vows",
  },
  {
    id: "kala", n: 10, iast: "Ṣoḍaśa-kalā", deva: "षोडशकलः पुरुषः", title: "Sixteen digits of mastery",
    refs: ["PU_6.6", "ChU_6.7.6"],
    teaching: "Know the Person in whom the sixteen parts are fixed like spokes in a hub. Like the moon, a person waxes digit by digit.",
    mechanism: "Mastery of a vow is shown as a moon of 16 digits. Mastery grows with every day kept (around 66 days for most of the moon, close to how long modern research finds a habit takes to become automatic) and wanes slowly with neglect.",
    formula: "Mastery = 1 − e^(−n/30),  n = days kept (decaying, half-life 120 days);  kalā = ⌈16·Mastery⌉", where: "vows",
  },
  {
    id: "eka-vrata", n: 11, iast: "Eka-vrata", deva: "एकमेव व्रतं चरेत्", title: "One vow that does not tire",
    refs: ["BU_1.5.21", "BU_1.5.23"],
    teaching: "Death seized speech, eye and ear as fatigue, but not the breath, which works without wearying. Therefore one should keep a single vow, today and tomorrow.",
    mechanism: "Choose one keystone vow (eka-vrata). It is put first every day, and on days you keep it the other vows become 10% more likely in your branches (the keystone effect). The fatigue check warns when a vow is too big to be kept like breath: large minutes with falling heat.",
    formula: "fatigue warning when minutes > 45 and heat falls 3 weeks in a row", where: "vows",
  },
  {
    id: "smara-asha-prana", n: 12, iast: "Smara · Āśā · Prāṇa", deva: "स्मर आशा प्राण", title: "Memory, hope, and the breath at the hub",
    refs: ["ChU_7.13.1", "ChU_7.14.1", "ChU_7.15.1"],
    teaching: "Memory is greater than space; hope is greater than memory; prāṇa is greater than hope. As spokes are fixed to the hub, so all this is fixed to prāṇa.",
    mechanism: "The wheel's three tenses. Smṛti (past) is what you remember and learn from; Āśā (future) is what you aim at; Prāṇa (now) is the hub every spoke runs through. The app always opens on Now.",
    where: "wheel",
  },
  {
    id: "nishtha", n: 13, iast: "Kṛti → Niṣṭhā", deva: "यदा वै करोत्यथ निस्तिष्ठति", title: "Only by acting does one become steadfast",
    refs: ["ChU_7.21.1", "ChU_7.22.1", "ChU_7.23.1"],
    teaching: "When one acts, one becomes steadfast; without acting one does not. One acts when one finds joy, and joy lies in the vast, not in the small.",
    mechanism: "Steadfastness (niṣṭhā) is not willpower you need first; it is computed from your actions: the share of the last 21 days on which you did at least one good deed. Small, joyful deeds come first.",
    formula: "Niṣṭhā = days with ≥ 1 śreyas deed ÷ 21", where: "past",
  },
  {
    id: "ahara", n: 14, iast: "Āhāra-śuddhi", deva: "आहारशुद्धौ सत्त्वशुद्धिः", title: "Pure intake, clear mind",
    refs: ["ChU_7.26.2", "ChU_6.5.4"], focus: "When nourishment",
    teaching: "When intake is pure the mind is pure; when the mind is pure memory is firm; when memory is firm every knot of the heart is loosened. The mind is made of food.",
    mechanism: "Your check-in records intake (food, media, company) and next-day clarity. The wheel computes your personal correlations, such as intake → clarity and sleep → clarity, from your own data, never from averages.",
    formula: "r = Pearson(xₜ, sattvaₜ₊₁) over your check-ins (shown from 7 pairs)", where: "past",
  },
  {
    id: "two-paths", n: 15, iast: "Uttara · Dakṣiṇa · Tṛtīya", deva: "उत्तरायण दक्षिणायन", title: "Two paths and a third: the branches",
    refs: ["PU_1.9", "PU_1.10", "ChU_5.10.1", "ChU_5.10.8", "MuU_3.1.6"],
    teaching: "Those who work only for results take the southern path and come back again. Those who seek with discipline, restraint, faith and knowledge take the northern path and do not return. Those on neither path go round and round: be born, die.",
    mechanism: "The Future view simulates your life along three branches, with hundreds of Monte Carlo runs each. Dakṣiṇa: your current pattern repeats. Uttara: your vows mature towards their target with full potency. Tṛtīya: consistency erodes. You can also build your own what-if branch.",
    formula: "doneₜ ~ Bernoulli(pₜ);  Uttara: pₜ = p̂ + (p* − p̂)(1 − e^(−t/66));  Tṛtīya: pₜ = p̂·(0.3 + 0.7·e^(−t/120));  p̂ = (kept + 1) ÷ (due + 2)", where: "future",
  },
  {
    id: "time-wheel", n: 16, iast: "Kāla-cakra", deva: "कालः संवत्सरः", title: "Year, fortnight, day, and a life of 116 years",
    refs: ["PU_1.12", "PU_1.13", "ChU_3.16.1", "ChU_3.16.7", "SvU_1.6", "MaiU_6.15"],
    teaching: "The year, the month and the day-and-night are each the Lord of creatures, each with a bright half and a dark half. A person is a sacrifice of three pressings: 24 years, 44 years, 48 years. Mahidāsa lived 116 years. In this wheel the soul wanders until it knows itself.",
    mechanism: "The rings of the wheel are these real cycles: the hours of your day, the lunar fortnight (computed from the actual moon), the sun's northern and southern halves of the year, and your life in three pressings.",
    where: "wheel",
  },
];

/** Sixteen companions, a second moon of sixteen digits: teachings used throughout the practice (17–26), and the thread of time that the year is made of (27–32, BU 1.5.14). */
export const COMPANIONS: Flow[] = [
  { id: "banyan", n: 17, iast: "Nyagrodha", title: "The banyan in the seed", refs: ["ChU_6.12.2"], where: "future",
    teaching: "Break the seed and you see nothing; from that subtle essence the great banyan stands. Have faith.",
    mechanism: "Your ceiling: for each sheath, the level your current behaviour converges to, and the time to reach 90% of it. Potential is invisible until it is projected." ,
    formula: "S* = E[P] ÷ (1 − e^(−1/21));  ceiling = 100·(1 − e^(−2S*/60))" },
  { id: "satyakama", n: 18, iast: "Satyakāma's herd", title: "400 lean cows to 1,000", refs: ["ChU_4.4.5", "ChU_4.5.1"], where: "future",
    teaching: "Given four hundred lean cows, Satyakāma said: I shall not return until they are a thousand. He lived away a long time, until they were.",
    mechanism: "An aim can carry a number (current → target) and a growth rate. The wheel computes when it arrives by compounding.",
    formula: "t = ln(target ÷ current) ÷ ln(1 + g)" },
  { id: "boons", n: 19, iast: "Trayo varāḥ", title: "Three boons, three horizons", refs: ["KaU_1.1.10", "KaU_1.1.13", "KaU_1.1.20"], where: "future",
    teaching: "Naciketas asked for three boons: his father's peace, the fire that leads to heaven, and the truth beyond death.",
    mechanism: "Aims are sorted into three boons: Peace (people, home), Fire (mastery, work, wealth) and Truth (meaning, the Self). A full life keeps one aim in each." },
  { id: "bow", n: 20, iast: "Dhanus · Śara · Lakṣya", title: "Bow, arrow, target", refs: ["MuU_2.2.3", "MuU_2.2.4"], where: "future",
    teaching: "Take the great bow, fix an arrow sharpened by meditation, draw it with a mind absorbed, and hit the target without distraction.",
    mechanism: "Each aim has a bow (its method: the vows that serve it), an arrow (you, and your heat) and a target. Aims without vows are flagged as unstrung bows." },
  { id: "two-birds", n: 21, iast: "Dvā suparṇā", title: "Two birds on one tree", refs: ["MuU_3.1.1"], where: "now",
    teaching: "Two birds cling to the same tree: one eats the fruits sweet and bitter, the other looks on without eating.",
    mechanism: "Every check-in has a witness line: one sentence from the bird that watches. The Past view keeps them as a journal of the witness." },
  { id: "da", n: 22, iast: "Da · Da · Da", title: "Restrain, give, have compassion", refs: ["BU_5.2.1", "BU_5.2.3"], where: "now",
    teaching: "To gods, humans and demons the thunder said the same syllable: Da. Dāmyata, datta, dayadhvam: restrain yourselves, give, be compassionate.",
    mechanism: "Three ticks in the evening check-in. The week's tally shows which of the three you neglect." },
  { id: "guna", n: 23, iast: "Tamas → Rajas → Sattva", title: "Inertia, drive, clarity", refs: ["MaiU_5.5"], focus: "this world was Darkness", where: "now",
    teaching: "In the beginning there was darkness; impelled, it became passion; impelled, passion became purity, and purity flowed as essence.",
    mechanism: "You place today's state in the triangle of the three guṇas. The advice follows the text's order: from tamas, act (rajas); from rajas, refine (sattva); from sattva, create and give." },
  { id: "bhrigu", n: 24, iast: "Bhṛgu-vallī", title: "The weekly ascent", refs: ["TU_3.1", "TU_3.2", "TU_3.6"], where: "past",
    teaching: "Bhṛgu practised, knew food as Brahman, returned; practised again and knew breath, mind, understanding and at last bliss.",
    mechanism: "The weekly review climbs the five sheaths in Bhṛgu's order. For each: what did I learn, and what is my one adjustment. Then back to practice." },
  { id: "arise", n: 25, iast: "Uttiṣṭhata jāgrata", title: "Arise, awake", refs: ["KaU_1.3.14"], where: "now",
    teaching: "Arise, awake, and learn from the great ones: the path is a razor's edge, hard to cross.",
    mechanism: "The morning prompt: set today's saṅkalpa before the day sets it for you." },
  { id: "limit", n: 26, iast: "Nāsty akṛtaḥ kṛtena", title: "What doing cannot reach", refs: ["MuU_1.2.12", "IU_1"], where: "wheel",
    teaching: "Having examined the worlds won by action, the seeker sees: the uncreated is not reached by what is made. Enjoy by letting go; do not covet.",
    mechanism: "The honest limit of this tool. It measures actions, never your worth or the Self. Scores track the process, not outcomes, so that you can act and let the fruit go." },
  // ── The thread of time (v2): the continuous day, woven into the same wheel ──
  { id: "sutra", n: 27, iast: "Sūtra", deva: "वायुर्वै गौतम तत्सूत्रम्", title: "One thread through the day", refs: ["BU_3.7.2", "MuU_2.2.5", "MuU_3.1.1"], where: "now",
    teaching: "There is a thread by which this world, the next and all beings are strung together. Two birds sit on one tree: one eats the fruit, the other only watches.",
    mechanism: "Your day is one thread, and only one thing is ever on it now: beginning the next ends the last at the same instant, so spans never overlap. You may also stop. Until you begin again the thread is left honestly untracked: time the watching bird kept, not counted for or against you.",
    formula: "end(spanₙ) ≤ start(spanₙ₊₁)  (equal when you switch; a gap when you stop);  at most one open span, the last" },
  { id: "kala-pacati", n: 28, iast: "Kālaḥ pacati", title: "Time cooks all beings", refs: ["MaiU_6.15", "MaiU_6.14"], focus: "Time that cooks", where: "past",
    teaching: "Brahman has two forms, time and the timeless. Time, which has parts, is the year; through it creatures grow. It is time that cooks all things in the great Self.",
    mechanism: "Where the time went: hours per sheath and per activity for a day, a week, a month or a year, each activity against its measure, and your sleep. Every span of the good or the pleasant also enters your sheaths as a deed of that length, so time spent is what you become.",
    formula: "potency(span) = potency of a deed of the span's minutes, split at local midnight;  ember when a vow's span is under half its minutes" },
  { id: "annam", n: 29, iast: "Annaṃ na nindyāt", title: "The sustaining hours are not to be despised", refs: ["TU_3.7", "TU_3.9"], where: "now",
    teaching: "His vow is that he should not speak ill of food; his vow is that he should make food plentiful. Breath is food and the body is its eater: one food is lodged in another.",
    mechanism: "Besides the good and the pleasant, an hour can be sustaining: sleep, meals, chores, commuting. Sustaining time holds the chariot together. It neither builds a sheath nor erodes one, so it is counted, never judged." },
  { id: "svapiti", n: 30, iast: "Svapiti", deva: "स्वमपीतो भवति", title: "Sleep: going back to one's own", refs: ["ChU_6.8.1", "BU_4.3.19", "MaU_5"], where: "now",
    teaching: "When a person sleeps, he has become one with being; he has gone to his own. As a tired hawk folds its wings and flies to its nest, so the self hastens to that state where it desires nothing and sees no dream.",
    mechanism: "Spans marked as rest are measured as the night's sleep (from 6 pm to 2 pm the next day). The evening check-in is filled from them, and the Past view shows your average night." },
  { id: "apramatta", n: 31, iast: "Lakṣya · apramatta", title: "Each activity: one target, one measure", refs: ["MuU_2.2.4", "MuU_2.2.3", "KaU_2.3.11"], where: "past",
    teaching: "Om is the bow, the self is the arrow, Brahman the target: it is hit by one who is not careless, becoming one with it as the arrow does. Yoga comes and goes, so be vigilant.",
    mechanism: "An arrow flies at one target. Each activity may carry one focus (lakṣya), a label of your own such as Career or Health, and a measure in minutes. The sheath says what an hour does to you; the focus says what it was for. While it runs the wheel shows the measure, can alert you at the mark, and compares time to it.",
    formula: "one activity → at most one focus;  focuses are yours to name, colour and archive" },
  { id: "satyam", n: 32, iast: "Satyaṃ vada", title: "Mend the record, keep it true", refs: ["TU_1.11", "ChU_7.13.1"], where: "past",
    teaching: "Speak the truth. Practise righteousness. Make no mistake about study. Memory is greater than space.",
    mechanism: "The past can be corrected without breaking the thread: move the boundary between two spans and both move together; split a span; paint in a block you forgot; remove one and its neighbour closes the gap. Every edit keeps every minute accounted for." },
];

export const ALL_FLOWS = [...FLOWS, ...COMPANIONS];
export const flowById = (id: string) => ALL_FLOWS.find((f) => f.id === id);


/** "KaU_1.2.2" → "KaU 1.2.2" */
export const refLabel = (id: string) => id.replace("_", " ");

/** Three branches (PU 1.9–10, ChU 5.10). */
export type BranchId = "uttara" | "dakshina" | "tritiya" | "custom";
export const BRANCH: Record<BranchId, { iast: string; en: string; desc: string; color: string; ref: string }> = {
  uttara: { iast: "Uttarāyaṇa", en: "The path of ascent", desc: "Your vows mature to their target cadence, kept with knowledge, faith and attention.", color: "var(--b-uttara)", ref: "PU_1.10" },
  dakshina: { iast: "Dakṣiṇāyana", en: "The path of return", desc: "Your current pattern simply repeats: what you do now, again and again.", color: "var(--b-dakshina)", ref: "PU_1.9" },
  tritiya: { iast: "Tṛtīya sthāna", en: "The third state: drift", desc: "Consistency slowly erodes and the pleasant crowds out the good.", color: "var(--b-tritiya)", ref: "ChU_5.10.8" },
  custom: { iast: "Saṅkalpa", en: "Your what-if", desc: "A branch you design: one practice, a cadence, and a duration.", color: "var(--b-custom)", ref: "BU_4.4.5" },
};

/** Three boons (KaU 1.1.10–20): horizons for aims. */
export type Boon = "peace" | "fire" | "truth";
export const BOON: Record<Boon, { n: number; iast: string; en: string; desc: string; ref: string }> = {
  peace: { n: 1, iast: "Śānti", en: "Peace", desc: "People, home, relationships", ref: "KaU_1.1.10" },
  fire: { n: 2, iast: "Agni", en: "Fire", desc: "Mastery, work, wealth, health", ref: "KaU_1.1.13" },
  truth: { n: 3, iast: "Satya", en: "Truth", desc: "Meaning, inner life, the Self", ref: "KaU_1.1.20" },
};

/** Life as a sacrifice of three pressings (ChU 3.16): 24 + 44 + 48 = 116 years. */
export const SAVANA = [
  { id: "pratah", iast: "Prātaḥ-savana", en: "Morning pressing", from: 0, to: 24, gods: "Vasus", gift: "the prāṇas that make all stable: build the foundation", ref: "ChU_3.16.1" },
  { id: "madhyandina", iast: "Mādhyandina-savana", en: "Midday pressing", from: 24, to: 68, gods: "Rudras", gift: "the prāṇas that make all weep: the fierce years of work, power and responsibility", ref: "ChU_3.16.3" },
  { id: "tritiya", iast: "Tṛtīya-savana", en: "Evening pressing", from: 68, to: 116, gods: "Ādityas", gift: "the prāṇas that take all in: wisdom, giving and illumination", ref: "ChU_3.16.5" },
] as const;

/** Starter vows, one shelf per sheath. Practical, small, each with an ember version. */
export interface VowTemplate {
  title: string;
  kosha: Kosha;
  cadence: number;
  minutes: number;
  ember: string;
  why: string;
}
export const TEMPLATES: VowTemplate[] = [
  { title: "Asleep by 11 pm", kosha: "anna", cadence: 6, minutes: 0, ember: "Screens off by 11", why: "The body is the chariot (KaU 1.3.3); it must be sound to travel." },
  { title: "Move for 30 minutes", kosha: "anna", cadence: 5, minutes: 30, ember: "Ten squats", why: "Annamaya first: every inner sheath is filled through this one (TU 2.2)." },
  { title: "One clean, home-cooked meal", kosha: "anna", cadence: 5, minutes: 0, ember: "One fruit instead of a snack", why: "When intake is pure the mind is pure (ChU 7.26.2)." },
  { title: "Ten minutes of breathwork", kosha: "prana", cadence: 7, minutes: 10, ember: "Three slow breaths", why: "The breath is the vow that never tires (BU 1.5.23)." },
  { title: "Morning sunlight, no phone first hour", kosha: "prana", cadence: 6, minutes: 15, ember: "Step outside for one minute", why: "Day is prāṇa (PU 1.13): begin it with light." },
  { title: "Evening journal", kosha: "manas", cadence: 5, minutes: 10, ember: "One line: what happened, what I felt", why: "The watching bird (MuU 3.1.1)." },
  { title: "Call or truly listen to someone close", kosha: "manas", cadence: 3, minutes: 20, ember: "Send one warm message", why: "The first boon was a father's peace (KaU 1.1.10)." },
  { title: "Deep work, 90 minutes, no notifications", kosha: "vijnana", cadence: 5, minutes: 90, ember: "Ten focused minutes", why: "The arrow, sharpened by attention, hits the target (MuU 2.2.3)." },
  { title: "Read 20 pages (svādhyāya)", kosha: "vijnana", cadence: 6, minutes: 30, ember: "Read one page", why: "Do not neglect study (TU 1.11)." },
  { title: "Teach or explain what I learned", kosha: "vijnana", cadence: 2, minutes: 20, ember: "Write one sentence of it for someone", why: "Learning and teaching go together (TU 1.9)." },
  { title: "Meditate 15 minutes", kosha: "ananda", cadence: 7, minutes: 15, ember: "One minute of silence", why: "Bhṛgu's last sheath is bliss (TU 3.6)." },
  { title: "Create or play, for its own sake", kosha: "ananda", cadence: 3, minutes: 30, ember: "Five minutes of making anything", why: "One acts only when one finds joy (ChU 7.22.1)." },
  { title: "Serve or give, without being asked", kosha: "ananda", cadence: 2, minutes: 30, ember: "One small anonymous kindness", why: "Datta: give (BU 5.2.3)." },
];

/**
 * The quality of an hour. A deed is śreyas or preyas (KaU 1.2.1); time can also be sustaining (TU 3.7): sleep, meals,
 * chores. Sustaining time is counted on the thread but neither builds nor erodes a sheath.
 */
export type TimeQuality = "shreyas" | "preyas" | "sustain";
export const TIME_QUALITY: Record<TimeQuality, { iast: string; en: string; desc: string; color: string; ref: string }> = {
  shreyas: { iast: "Śreyas", en: "Good", desc: "builds the sheath, even if hard", color: "var(--accent)", ref: "KaU_1.2.2" },
  sustain: { iast: "Annam", en: "Sustaining", desc: "holds the chariot: sleep, food, chores", color: "var(--text-3)", ref: "TU_3.7" },
  preyas: { iast: "Preyas", en: "Pleasant", desc: "pleasant now, costly later", color: "var(--preyas)", ref: "KaU_1.2.1" },
};

/**
 * Lakṣya, a focus (MuU 2.2.4: the arrow and its one target): a label of the person's own, such as Career or Health,
 * that says what an activity is for. Any number of focuses; at most one per activity.
 */
export interface Focus {
  id: string;
  title: string;
  /** A hex colour, shown as a small mark next to the sheath (identity never by colour alone). */
  color: string;
  order: number;
  archived?: boolean;
}
/** ChronoLog's six focuses, kept as the defaults. Stable ids, so devices seeding them agree. */
export const DEFAULT_FOCUSES: Focus[] = [
  { id: "f-relax", title: "Relaxation", color: "#7A9E9F", order: 0 },
  { id: "f-fun", title: "Fun", color: "#C4A35A", order: 1 },
  { id: "f-creative", title: "Creative Expressions", color: "#B07BAC", order: 2 },
  { id: "f-career", title: "Career, Work & Money", color: "#6B8FCE", order: 3 },
  { id: "f-people", title: "Friends & Family", color: "#D4786A", order: 4 },
  { id: "f-health", title: "Health & Fitness", color: "#6AAB7A", order: 5 },
];
/** Colours offered for a new focus: desaturated, legible on both themes. */
export const FOCUS_COLORS = ["#7A9E9F", "#C4A35A", "#B07BAC", "#6B8FCE", "#D4786A", "#6AAB7A", "#9C8FD6", "#C98A5B", "#5FA3B8", "#A3A35A", "#C77391", "#8A9099"];

/** Kriyā: anything the hours of a day go to. Vows are kriyā too; these are the rest of the day. */
export interface Activity {
  id: string;
  title: string;
  kosha: Kosha;
  sphere: "outer" | "inner";
  quality: TimeQuality;
  /** Its measure in minutes (0 = none): progress and the alert while it runs, target in the ledger. */
  minutes: number;
  /** Counts as the night's sleep (ChU 6.8.1). */
  rest?: boolean;
  /** Its one focus (lakṣya), if any. */
  focusId?: string;
  order: number;
  archived?: boolean;
}
/** Which ChronoLog focus each default activity belongs to. */
export const DEFAULT_FOCUS_OF: Record<string, string> = {
  "k-breathe": "f-relax", "k-nap": "f-relax", "k-readfun": "f-relax", "k-chores": "f-relax",
  "k-tv": "f-fun", "k-gaming": "f-fun", "k-social": "f-fun", "k-play": "f-fun",
  "k-motion": "f-creative", "k-journal": "f-creative", "k-art": "f-creative", "k-ideas": "f-creative",
  "k-code": "f-career", "k-repos": "f-career", "k-deep": "f-career", "k-meet": "f-career", "k-money": "f-career",
  "k-call": "f-people", "k-family": "f-people", "k-friends": "f-people", "k-serve": "f-people",
  "k-gym": "f-health", "k-run": "f-health", "k-eat": "f-health", "k-yoga": "f-health", "k-sleep": "f-health",
};
const act = (id: string, title: string, kosha: Kosha, quality: TimeQuality, minutes: number, order: number, rest?: boolean): Activity => ({
  id, title, kosha, sphere: KOSHA[kosha].sphere, quality, minutes, order, ...(rest ? { rest: true } : {}), ...(DEFAULT_FOCUS_OF[id] ? { focusId: DEFAULT_FOCUS_OF[id] } : {}),
});
/** The default activities: the whole day, sheath by sheath. Stable ids, so devices seeding them agree. */
export const DEFAULT_ACTIVITIES: Activity[] = [
  act("k-sleep", "Sleep", "anna", "sustain", 480, 0, true),
  act("k-nap", "Napping / Resting", "anna", "sustain", 30, 1, true),
  act("k-eat", "Meal Prep / Eating", "anna", "sustain", 30, 2),
  act("k-gym", "Workout / Gym Session", "anna", "shreyas", 60, 3),
  act("k-run", "Running / Walking", "anna", "shreyas", 30, 4),
  act("k-errands", "Commute / Errands", "anna", "sustain", 30, 5),
  act("k-breathe", "Meditating / Breathing", "prana", "shreyas", 15, 10),
  act("k-yoga", "Yoga / Stretching", "prana", "shreyas", 20, 11),
  act("k-chores", "Unwinding / Mindless Chores", "prana", "sustain", 20, 12),
  act("k-call", "Catching up / Phone Call", "manas", "shreyas", 30, 20),
  act("k-family", "Quality Time with Family", "manas", "shreyas", 60, 21),
  act("k-friends", "Hanging out with Friends", "manas", "shreyas", 90, 22),
  act("k-journal", "Writing / Journaling", "manas", "shreyas", 30, 23),
  act("k-readfun", "Reading for Pleasure", "manas", "shreyas", 30, 24),
  act("k-tv", "Watching Movies / TV Shows", "manas", "preyas", 60, 25),
  act("k-gaming", "Gaming", "manas", "preyas", 45, 26),
  act("k-social", "Social Media / Browsing", "manas", "preyas", 20, 27),
  act("k-deep", "Deep Focused Work", "vijnana", "shreyas", 90, 30),
  act("k-code", "Coding / Software Development", "vijnana", "shreyas", 60, 31),
  act("k-ideas", "Brainstorming & Ideation", "vijnana", "shreyas", 30, 32),
  act("k-meet", "Meetings / Administrative Tasks", "vijnana", "sustain", 30, 33),
  act("k-repos", "Managing Repositories & Permissions", "vijnana", "sustain", 30, 34),
  act("k-money", "Financial Planning / Housing & Property Operations", "vijnana", "sustain", 45, 35),
  act("k-motion", "Digital Video Animation & Motion Graphics", "ananda", "shreyas", 60, 40),
  act("k-art", "Design & Art Projects", "ananda", "shreyas", 45, 41),
  act("k-play", "Hobbies & Play", "ananda", "shreyas", 40, 42),
  act("k-serve", "Community / Society Service", "ananda", "shreyas", 45, 43),
];

/** Every verse the Wheel quotes: loaded at build time from the corpus. */
export const ALL_REFS = [...new Set([...ALL_FLOWS.flatMap((f) => f.refs), ...SAVANA.map((s) => s.ref), ...Object.values(BRANCH).map((b) => b.ref), ...Object.values(BOON).map((b) => b.ref), ...Object.values(TIME_QUALITY).map((q) => q.ref)])];
