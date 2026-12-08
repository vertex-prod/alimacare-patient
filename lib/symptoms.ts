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
    title: "Common illnesses",
    items: [
      "Influenza (flu)", "COVID-19", "Dengue", "Typhoid fever", "Tuberculosis (TB)",
      "Pneumonia", "Bronchitis", "Tonsillitis", "Urinary tract infection (UTI)",
      "Gastroenteritis", "Conjunctivitis (sore eyes)", "Chickenpox", "Scabies",
      "Hypertension", "Diabetes", "Asthma", "Allergic rhinitis", "Acid reflux / GERD",
      "Gastritis", "Migraine", "Anemia", "Gout", "Arthritis",
    ],
  },
  {
    title: "Women & pregnancy",
    items: [
      "Pregnancy check-up", "Prenatal care", "Irregular menstruation",
      "Painful menstruation", "Vaginal discharge", "Family planning",
    ],
  },
  {
    title: "Children",
    items: [
      "Child fever", "Child cough and colds", "Child diarrhea", "Child vomiting",
      "Child skin rash", "Newborn check-up", "Child vaccination",
    ],
  },
  {
    title: "Injury",
    items: [
      "Sprain", "Fracture (broken bone)", "Cut / laceration", "Dog bite", "Burn injury",
      "Wound dressing",
    ],
  },
  {
    title: "Check-ups & others",
    items: [
      "Medical certificate", "Pre-employment check-up", "Annual physical exam",
      "Blood test", "Vaccination", "Prescription refill", "Blood pressure monitoring",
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
