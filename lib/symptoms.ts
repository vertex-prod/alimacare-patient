// Common symptoms, illnesses and conditions patients can pick from, organised
// into groups so the picker can show them by category.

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
    items: [  "Influenza (flu)", "COVID-19", "Dengue", "Typhoid fever", "Malaria", "Leptospirosis",
  "Tuberculosis (TB)", "Pneumonia", "Bronchitis", "Bronchiolitis", "Tonsillitis",
  "Pharyngitis", "Sinusitis", "Otitis media (ear infection)", "Otitis externa (swimmer's ear)",
  "Conjunctivitis (sore eyes)", "Stye", "Urinary tract infection (UTI)", "Kidney infection",
  "Cystitis", "Gastroenteritis", "Food poisoning", "Cholera", "Hepatitis A", "Hepatitis B",
  "Hepatitis C", "Measles", "Mumps", "Rubella (German measles)", "Chickenpox", "Shingles",
  "Hand, foot and mouth disease", "Scarlet fever", "Whooping cough (pertussis)", "Diphtheria",
  "Tetanus", "Rabies exposure (animal bite)", "Scabies", "Head lice", "Ringworm", "Athlete's foot",
  "Tinea versicolor", "Candidiasis (yeast infection)", "Oral thrush", "Cellulitis", "Impetigo",
  "Boil / abscess", "Wound infection", "HIV testing / counseling", "Sexually transmitted infection (STI)",
  "Chikungunya", "Zika", "Meningitis", "Mononucleosis", "Roundworm / intestinal worms",
  "Amoebiasis", "Giardiasis", "H. pylori infection", "Pelvic inflammatory disease",
  "Bacterial vaginosis", "Herpes", "Warts", "Molluscum contagiosum"],
  },
  {
    title: "Chronic & internal",
    items: [  "Hypertension", "Low blood pressure", "Diabetes", "High blood sugar", "Low blood sugar",
  "High cholesterol", "Asthma", "COPD", "Allergic rhinitis", "Hay fever", "Hives (urticaria)",
  "Food allergy", "Drug allergy", "Anaphylaxis", "Eczema", "Psoriasis", "Acne", "Dandruff",
  "Dermatitis", "Contact dermatitis", "Heat rash", "Sunburn", "Insect bite", "Bee sting",
  "Jellyfish sting", "Burn", "Frostbite", "Heat stroke", "Dehydration", "Malnutrition",
  "Obesity / weight concern", "Underweight / weight loss", "Anemia", "Sickle cell disease",
  "Thalassemia", "Hemophilia", "Hyperthyroidism", "Hypothyroidism", "Goiter", "Gout",
  "Arthritis", "Rheumatoid arthritis", "Osteoarthritis", "Osteoporosis", "Lupus", "Fibromyalgia",
  "Heart disease", "Heart attack", "Angina", "Heart failure", "Arrhythmia", "Heart murmur",
  "Stroke", "Mini-stroke (TIA)", "Varicose veins", "Deep vein thrombosis", "Peripheral artery disease",
  "Kidney stones", "Chronic kidney disease", "Kidney failure / dialysis", "Gallstones",
  "Gallbladder inflammation", "Appendicitis", "Hernia", "Hemorrhoids", "Anal fissure",
  "Acid reflux / GERD", "Peptic ulcer", "Gastritis", "Irritable bowel syndrome", "Crohn's disease",
  "Ulcerative colitis", "Fatty liver", "Cirrhosis", "Pancreatitis", "Constipation", "Bloating / gas",
  "Indigestion", "Lactose intolerance", "Celiac disease", "Cancer screening", "Cancer follow-up",
  "Breast lump", "Thyroid nodule", "Lymph node swelling", "Tumor / mass"],
  },
  {
    title: "Brain & mental health",
    items: [  "Migraine", "Tension headache", "Cluster headache", "Vertigo", "Fainting", "Seizure / epilepsy",
  "Numbness / tingling", "Tremors", "Parkinson's disease", "Dementia / memory loss", "Bell's palsy",
  "Neuropathy", "Sciatica", "Pinched nerve", "Insomnia", "Sleep apnea", "Excessive sleepiness",
  "Anxiety", "Panic attack", "Depression", "Stress / burnout", "Bipolar disorder", "Schizophrenia",
  "ADHD", "Autism concerns", "Substance use concern", "Alcohol withdrawal", "Smoking cessation",
  "Suicidal thoughts", "Self-harm"],
  },
  {
    title: "Women & pregnancy",
    items: [  "Pregnancy check-up", "Prenatal care", "Morning sickness", "Preeclampsia", "Threatened miscarriage",
  "Labor / contractions", "Postpartum check-up", "Postpartum depression", "Breastfeeding concern",
  "Mastitis", "Irregular menstruation", "Heavy menstrual bleeding", "Painful menstruation",
  "Missed period", "Menopause symptoms", "Vaginal discharge", "Vaginal itching", "Vaginal bleeding",
  "Pelvic pain", "Ovarian cyst", "Uterine fibroids", "Endometriosis", "PCOS", "Family planning",
  "Pap smear", "Infertility concern", "Ectopic pregnancy"],
  },
  {
    title: "Men & urinary",
    items: [  "Prostate problem", "Enlarged prostate", "Erectile dysfunction", "Testicular pain",
  "Testicular swelling", "Hydrocele", "Circumcision", "Blood in urine", "Frequent urination",
  "Difficulty urinating", "Urinary incontinence", "Bed-wetting"],
  },
  {
    title: "Children",
    items: [  "Child fever", "Child cough and colds", "Teething", "Colic", "Diaper rash", "Cradle cap",
  "Newborn jaundice", "Newborn check-up", "Child vaccination", "Child not eating", "Slow growth",
  "Delayed speech", "Febrile seizure", "Croup", "Worm infestation in child", "Child diarrhea",
  "Child vomiting", "Child ear pain", "Child skin rash"],
  },
  {
    title: "Ear, nose, eye & teeth",
    items: [  "Hearing loss", "Ringing in ears (tinnitus)", "Earwax blockage", "Nosebleed", "Nasal congestion",
  "Loss of smell", "Loss of taste", "Hoarseness / lost voice", "Difficulty swallowing", "Snoring",
  "Blurred vision", "Eye pain", "Red eye", "Itchy eyes", "Watery eyes", "Dry eyes", "Eye injury",
  "Floaters / flashes", "Cataract", "Glaucoma", "Eyeglasses / vision check", "Night blindness",
  "Cavity", "Gum bleeding", "Gum swelling", "Mouth ulcer (canker sore)", "Bad breath",
  "Tooth extraction", "Tooth abscess", "Loose tooth", "Broken tooth", "Wisdom tooth pain",
  "Jaw pain", "Dental cleaning", "Braces concern"],
  },
  {
    title: "Injury & emergency",
    items: [  "Fracture (broken bone)", "Sprain", "Strain / pulled muscle", "Dislocation", "Cut / laceration",
  "Dog bite", "Cat bite", "Snake bite", "Fall injury", "Road accident injury", "Head injury",
  "Concussion", "Burn injury", "Choking", "Poisoning", "Drowning incident", "Electric shock",
  "Foreign object in eye", "Foreign object in ear", "Foreign object in nose", "Fish bone stuck in throat",
  "Gunshot wound", "Stab wound", "Needle-stick injury", "Wound dressing", "Stitches removal",
  "Cast removal", "Splinter"],
  },
  {
    title: "Check-ups & others",
    items: [  "Medical certificate", "Pre-employment check-up", "Annual physical exam", "Blood test",
  "Laboratory request", "X-ray request", "Ultrasound request", "ECG", "Vaccination",
  "Flu shot", "Tetanus shot", "Anti-rabies shot", "Prescription refill", "Medication side effects",
  "Second opinion", "Review of lab results", "Blood pressure monitoring", "Blood sugar monitoring",
  "Wound care", "Nutrition counseling", "Weight management", "Travel health advice",
  "Hair loss", "Excessive sweating", "Body odor", "Fever of unknown cause", "Night sweats",
  "Unexplained weight loss", "Loss of appetite", "Increased thirst", "Swollen feet",
  "Swollen legs", "Cold hands and feet", "Palpitations", "Chest tightness", "Wheezing",
  "Coughing blood", "Blood in stool", "Black stool", "Vomiting blood", "Yellow skin / eyes (jaundice)"],
  },
];

const REGIONS: Array<{ title: string; parts: string[] }> = [
  { title: "Head & face", parts: ["head", "forehead", "temple", "scalp", "face", "jaw", "ear", "eye", "eyelid", "nose", "mouth", "tongue", "lip", "gums", "tooth"] },
  { title: "Neck & shoulders", parts: ["neck", "throat", "shoulder"] },
  { title: "Chest & back", parts: ["chest", "rib", "breast", "upper back", "lower back", "spine"] },
  { title: "Abdomen & pelvis", parts: ["abdomen (upper)", "abdomen (lower)", "belly button", "side / flank", "groin", "hip", "buttock"] },
  { title: "Arms & hands", parts: ["upper arm", "elbow", "forearm", "wrist", "hand", "palm", "finger", "thumb", "armpit"] },
  { title: "Legs & feet", parts: ["thigh", "knee", "shin", "calf", "ankle", "foot", "heel", "toe"] },
  { title: "Skin, nails & muscles", parts: ["skin", "nail", "muscle", "joint", "bone"] },
];

const PROBLEMS = [
  "pain", "swelling", "numbness", "tingling", "rash", "itching", "redness", "burning sensation",
  "stiffness", "weakness", "bruising", "lump", "wound", "bleeding", "cramps", "injury",
];

const cap = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

const BODY_GROUPS: SymptomGroup[] = REGIONS.map((region) => ({
  title: region.title,
  items: region.parts.flatMap((part) =>
    PROBLEMS.map((problem) => `${cap(part)} ${problem}`)
  ),
}));

/** All groups, in display order. Duplicates across groups are dropped. */
const seen = new Set<string>();

export const SYMPTOM_GROUPS: SymptomGroup[] = [
  { title: "Common", items: COMMON },
  ...CONDITION_GROUPS,
  ...BODY_GROUPS,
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
