// Common symptoms, illnesses and conditions patients can pick from, organised
// into groups so the picker can show them by category. Curated to what a
// typical clinic visit actually reports; rare conditions are left out, and
// patients can still type anything else in the chief complaint field.

export interface SymptomGroup {
  title: string;
  items: string[];
}

const COMMON = [
  "Fever", "Cough", "Colds / runny nose", "Sore throat", "Headache", "Dizziness",
  "Body pain", "Stomach pain", "Vomiting", "Diarrhea", "Nausea", "Chest pain",
  "Shortness of breath", "Skin rash", "Itchiness", "Toothache", "Fatigue / weakness",
  "Injury / wound", "High blood pressure", "Check-up / follow-up",
];

const CONDITION_GROUPS: SymptomGroup[] = [
  {
    title: "Infections",
    items: [
      "Influenza (flu)", "COVID-19", "Dengue", "Typhoid fever", "Tuberculosis (TB)",
      "Pneumonia", "Bronchitis", "Tonsillitis", "Sinusitis", "Otitis media (ear infection)",
      "Conjunctivitis (sore eyes)", "Urinary tract infection (UTI)", "Gastroenteritis",
      "Food poisoning", "Hepatitis A", "Hepatitis B", "Measles", "Chickenpox", "Scabies",
      "Ringworm", "Athlete's foot", "Boil / abscess", "Wound infection",
      "Sexually transmitted infection (STI)", "HIV testing / counseling",
    ],
  },
  {
    title: "Chronic & internal",
    items: [
      "Hypertension", "Diabetes", "High blood sugar", "High cholesterol", "Asthma",
      "Allergic rhinitis", "Hives (urticaria)", "Eczema", "Acne", "Anemia", "Gout",
      "Arthritis", "Heart disease", "Kidney stones", "Acid reflux / GERD", "Peptic ulcer",
      "Gastritis", "Irritable bowel syndrome", "Constipation", "Hemorrhoids",
      "Obesity / weight concern", "Burn", "Insect bite",
    ],
  },
  {
    title: "Brain & mental health",
    items: [
      "Migraine", "Tension headache", "Vertigo", "Numbness / tingling", "Insomnia",
      "Anxiety", "Panic attack", "Depression", "Stress / burnout", "Suicidal thoughts",
    ],
  },
  {
    title: "Women & pregnancy",
    items: [
      "Pregnancy check-up", "Prenatal care", "Morning sickness", "Labor / contractions",
      "Postpartum check-up", "Breastfeeding concern", "Mastitis", "Irregular menstruation",
      "Heavy menstrual bleeding", "Painful menstruation", "Missed period",
      "Menopause symptoms", "Vaginal discharge", "Vaginal itching", "Pelvic pain",
      "Family planning", "Pap smear",
    ],
  },
  {
    title: "Men & urinary",
    items: [
      "Prostate problem", "Enlarged prostate", "Erectile dysfunction", "Testicular pain",
      "Circumcision", "Blood in urine", "Frequent urination", "Difficulty urinating",
      "Urinary incontinence",
    ],
  },
  {
    title: "Children",
    items: [
      "Child fever", "Child cough and colds", "Teething", "Colic", "Diaper rash",
      "Newborn check-up", "Child vaccination", "Child not eating", "Febrile seizure",
      "Child diarrhea", "Child vomiting", "Child ear pain", "Child skin rash",
    ],
  },
  {
    title: "Ear, nose, eye & teeth",
    items: [
      "Hearing loss", "Earwax blockage", "Nosebleed", "Nasal congestion",
      "Hoarseness / lost voice", "Difficulty swallowing", "Blurred vision",
      "Eyeglasses / vision check", "Eye pain", "Red eye", "Itchy eyes", "Gum bleeding",
      "Mouth ulcer (canker sore)", "Tooth extraction", "Tooth abscess",
      "Wisdom tooth pain", "Dental cleaning",
    ],
  },
  {
    title: "Injury & emergency",
    items: [
      "Fracture (broken bone)", "Sprain", "Strain / pulled muscle", "Dislocation",
      "Cut / laceration", "Dog bite", "Fall injury", "Road accident injury",
      "Head injury", "Burn injury", "Choking", "Poisoning", "Wound dressing",
    ],
  },
  {
    title: "Check-ups & others",
    items: [
      "Medical certificate", "Pre-employment check-up", "Annual physical exam",
      "Blood test", "Laboratory request", "X-ray request", "Ultrasound request", "ECG",
      "Vaccination", "Prescription refill", "Medication side effects",
      "Review of lab results", "Blood pressure monitoring", "Blood sugar monitoring",
      "Nutrition counseling", "Hair loss", "Palpitations", "Wheezing", "Loss of appetite",
      "Swollen feet",
    ],
  },
];

/** All groups, in display order. Duplicates across groups are dropped. */
const seen = new Set<string>();

export const SYMPTOM_GROUPS: SymptomGroup[] = [
  { title: "Common", items: COMMON },
  ...CONDITION_GROUPS,
]
  .map((group) => ({
    title: group.title,
    items: group.items.filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  }))
  .filter((group) => group.items.length > 0);

export const SYMPTOM_COUNT = SYMPTOM_GROUPS.reduce(
  (total, group) => total + group.items.length,
  0
);
