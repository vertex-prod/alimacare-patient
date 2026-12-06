"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  CreditCard,
  FlaskConical,
  Loader2,
  MapPin,
  PenLine,
  Phone,
  Search,
  ShieldCheck,
  Siren,
  Stethoscope,
  User,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import {
  deleteProfile,
  loadProfiles,
  saveProfile,
  type SavedProfile,
} from "@/lib/saved-profiles";
import {
  MAX_AGE,
  formatPhilhealth,
  isValidMemberNumber,
  isValidPhilhealth,
  normalizePhContact,
  sanitizeDigits,
  sanitizeMemberNumber,
  sanitizePhone,
} from "@/lib/input-rules";
import { SYMPTOM_GROUPS } from "@/lib/symptoms";
import { Logo } from "@/components/ui/Logo";
import {
  SignaturePad,
  type SignaturePadHandle,
} from "@/components/patient/SignaturePad";
import { IntakeTicket } from "@/components/patient/IntakeTicket";
import { AppointmentSchedule } from "@/components/patient/AppointmentSchedule";
import { AppointmentTicket } from "@/components/patient/AppointmentTicket";
import {
  PAYMENT_TYPE_LABELS,
  VISIT_PURPOSE_LABELS,
} from "@/lib/intake-labels";
import type {
  AppointmentBooking,
  CivilStatus,
  CreatePatientInput,
  GuardianRelationship,
  Patient,
  PaymentType,
  PriorityLane,
  RespondentRole,
  RoomPreference,
  VisitPurpose,
} from "@/lib/types";

type Sex = "Male" | "Female" | "Other";
type RequestSlip = "yes" | "no" | "";
type Step = "router" | "form" | "schedule" | "ticket";
type FlowMode = "walk_in" | "appointment";

interface FormState {
  fullName: string;
  identityUnknown: boolean;
  dob: string;
  age: string;
  sex: Sex;
  civilStatus: CivilStatus;
  address: string;
  contactNumber: string;
  chiefComplaint: string;
  allergies: string;
  symptomDuration: string;
  symptomSeverity: string;
  medicalHistory: string;
  currentMedications: string;
  hasRequestSlip: RequestSlip;
  priorityLane: PriorityLane;
  priorityIdNumber: string;
  priorityDeclaration: boolean;
  paymentType: PaymentType;
  hmoProvider: string;
  hmoNo: string;
  philhealthPin: string;
  employerName: string;
  roomPreference: RoomPreference | "";
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactNumber: string;
  guardianFullName: string;
  guardianRelationship: GuardianRelationship;
  guardianContactNumber: string;
  guardianIdType: string;
  consentGiven: boolean;
}

const INITIAL_FORM: FormState = {
  fullName: "",
  identityUnknown: false,
  dob: "",
  age: "",
  sex: "Male",
  civilStatus: "single",
  address: "",
  contactNumber: "",
  chiefComplaint: "",
  allergies: "",
  symptomDuration: "",
  symptomSeverity: "",
  medicalHistory: "",
  currentMedications: "",
  hasRequestSlip: "",
  priorityLane: "regular",
  priorityIdNumber: "",
  priorityDeclaration: false,
  paymentType: "cash",
  hmoProvider: "",
  hmoNo: "",
  philhealthPin: "",
  employerName: "",
  roomPreference: "",
  emergencyContactName: "",
  emergencyContactRelationship: "",
  emergencyContactNumber: "",
  guardianFullName: "",
  guardianRelationship: "parent",
  guardianContactNumber: "",
  guardianIdType: "",
  consentGiven: false,
};

const ROLE_OPTIONS: Array<{
  value: RespondentRole;
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: "self",
    title: "Self",
    description: "I am the patient filling out my own details.",
    icon: User,
  },
  {
    value: "guardian",
    title: "Guardian / Companion",
    description: "I am filling this out for someone else.",
    icon: Users,
  },
];

const PURPOSE_OPTIONS: Array<{
  value: VisitPurpose;
  title: string;
  description: string;
  icon: LucideIcon;
  tone: ChoiceTone;
}> = [
  {
    value: "consultation",
    title: "Check-up / Consultation",
    description: "Routine visit, follow-up, or doctor consultation.",
    icon: Stethoscope,
    tone: "blue",
  },
  {
    value: "diagnostic",
    title: "Diagnostic Assessment",
    description: "Laboratory tests, imaging, or a doctor's request slip.",
    icon: FlaskConical,
    tone: "green",
  },
  {
    value: "emergency",
    title: "Emergency / For Admission",
    description: "Urgent care, ER triage, or hospital admission.",
    icon: Siren,
    tone: "red",
  },
];

const PRIORITY_OPTIONS: Array<{
  value: PriorityLane;
  title: string;
  description: string;
}> = [
  {
    value: "regular",
    title: "Regular",
    description: "Standard queue",
  },
  {
    value: "senior_citizen",
    title: "Senior Citizen",
    description: "Priority lane",
  },
  {
    value: "pwd",
    title: "PWD",
    description: "Priority lane",
  },
  {
    value: "pregnant",
    title: "Pregnant",
    description: "Priority lane",
  },
];

const LANE_ID_LABELS: Partial<Record<PriorityLane, string>> = {
  senior_citizen: "Senior Citizen (OSCA) ID number",
  pwd: "PWD ID number",
};

/** Returns why a priority lane is not available, or null when it is. */
function priorityLaneBlock(
  lane: PriorityLane,
  age: number | undefined,
  sex: Sex
): string | null {
  if (lane === "senior_citizen") {
    if (age === undefined) return "Enter your date of birth first.";
    if (age < 60) return "For patients aged 60 and above.";
  }

  if (lane === "pregnant") {
    if (sex !== "Female") return "For female patients only.";
    if (age !== undefined && (age < 10 || age > 60)) {
      return "Not available for this age.";
    }
  }

  return null;
}

const PAYMENT_OPTIONS: PaymentType[] = ["cash", "hmo", "philhealth"];

const CIVIL_STATUS_OPTIONS: Array<{
  value: CivilStatus;
  label: string;
}> = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "widowed", label: "Widowed" },
  { value: "separated", label: "Separated" },
  { value: "other", label: "Other" },
];

const RELATIONSHIP_OPTIONS: Array<{
  value: GuardianRelationship;
  label: string;
}> = [
  { value: "parent", label: "Parent" },
  { value: "spouse", label: "Spouse" },
  { value: "child", label: "Child" },
  { value: "relative", label: "Relative" },
  { value: "other", label: "Other" },
];

const ROOM_OPTIONS: Array<{
  value: RoomPreference;
  label: string;
}> = [
  { value: "ward", label: "Ward" },
  { value: "semi_private", label: "Semi-Private" },
  { value: "private", label: "Private" },
  { value: "suite", label: "Suite" },
];

const ID_TYPE_OPTIONS = [
  "Philippine ID (PhilSys)",
  "Driver's License",
  "Passport",
  "UMID",
  "Company ID",
  "Other",
];

function SymptomPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const selected = new Set(parts.map((part) => part.toLowerCase()));
  const q = query.trim().toLowerCase();

  // Searching looks through every category; otherwise show the chosen one.
  const visibleGroups = SYMPTOM_GROUPS.filter(
    (group) => q || category === "All" || group.title === category
  )
    .map((group) => ({
      title: group.title,
      items: q
        ? group.items.filter((item) => item.toLowerCase().includes(q))
        : group.items,
    }))
    .filter((group) => group.items.length > 0);

  const total = visibleGroups.reduce((sum, group) => sum + group.items.length, 0);

  function toggle(symptom: string) {
    const key = symptom.toLowerCase();
    const next = selected.has(key)
      ? parts.filter((part) => part.toLowerCase() !== key)
      : [...parts, symptom];
    onChange(next.join(", "));
  }

  return (
    <div className="mb-3 min-w-0 max-w-full space-y-2">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search symptoms or illness (e.g. fever, headache)"
          aria-label="Search common symptoms"
          className={`${inputClass} pl-10`}
        />
      </div>

      <div
        role="tablist"
        aria-label="Symptom categories"
        className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
      >
        {["All", ...SYMPTOM_GROUPS.map((group) => group.title)].map((title) => {
          const active = !q && category === title;
          return (
            <button
              key={title}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setCategory(title);
                setQuery("");
              }}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-medical-blue text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {title}
            </button>
          );
        })}
      </div>

      <div className="max-h-64 space-y-4 overflow-y-auto rounded-xl border border-gray-100 bg-gray-50/50 p-3">
        {visibleGroups.length === 0 ? (
          <p className="text-sm text-gray-500">
            No match — you can type it in the box below.
          </p>
        ) : (
          visibleGroups.map((group) => (
            <div key={group.title}>
              {(category === "All" || q) && (
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {group.title}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {group.items.map((symptom) => {
                  const active = selected.has(symptom.toLowerCase());
                  return (
                    <button
                      key={symptom}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggle(symptom)}
                      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                        active
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50"
                      }`}
                    >
                      {symptom}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
      <p className="text-xs text-gray-500">
        {q
          ? `${total} match${total === 1 ? "" : "es"}.`
          : `${total} option${total === 1 ? "" : "s"} — pick a category, scroll, or search.`}
      </p>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm transition placeholder:text-gray-400 focus:border-medical-blue focus:outline-none focus:ring-4 focus:ring-medical-blue/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500";

type ChoiceTone = "blue" | "green" | "red";

const CHOICE_TONES: Record<
  ChoiceTone,
  { icon: string; selected: string; check: string }
> = {
  blue: {
    icon: "bg-medical-blue-light text-medical-blue-dark",
    selected: "border-medical-blue bg-medical-blue-light/30 ring-1 ring-medical-blue",
    check: "text-medical-blue",
  },
  green: {
    icon: "bg-soft-green-light text-soft-green-dark",
    selected: "border-soft-green bg-soft-green-light/30 ring-1 ring-soft-green",
    check: "text-soft-green-dark",
  },
  red: {
    icon: "bg-red-light text-red-dark",
    selected: "border-red bg-red-light/40 ring-1 ring-red",
    check: "text-red",
  },
};

function FieldLabel({
  htmlFor,
  children,
  optional = false,
  required = false,
}: {
  htmlFor?: string;
  children: ReactNode;
  optional?: boolean;
  required?: boolean;
}) {
  const text = (
    <span className="text-sm font-medium text-gray-700">
      {children}
      {required && <span className="ml-0.5 text-red">*</span>}
    </span>
  );

  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      {htmlFor ? <label htmlFor={htmlFor}>{text}</label> : text}
      {optional && (
        <span className="text-xs font-normal text-gray-400">Optional</span>
      )}
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-medical-blue-light text-medical-blue-dark">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-gray-500">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-gray-400">{description}</p>
      </div>
    </div>
  );
}

function Brand({
  compact = false,
  subtitle = "Adaptive hospital intake",
}: {
  compact?: boolean;
  subtitle?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <Logo className="h-11 w-11 drop-shadow-md" />
      <div>
        <p
          className={`text-lg font-semibold tracking-tight ${
            compact ? "text-gray-900" : "text-white"
          }`}
        >
          AlimaCare
        </p>
        <p
          className={`text-xs ${compact ? "text-gray-400" : "text-white/75"}`}
        >
          {subtitle}
        </p>
      </div>
    </div>
  );
}

function ChoiceCard({
  selected,
  onSelect,
  icon: Icon,
  title,
  description,
  tone = "blue",
}: {
  selected: boolean;
  onSelect: () => void;
  icon: LucideIcon;
  title: string;
  description: string;
  tone?: ChoiceTone;
}) {
  const palette = CHOICE_TONES[tone];

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`group flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
        selected
          ? palette.selected
          : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
      }`}
    >
      <span
        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
          selected ? palette.icon : "bg-gray-100 text-gray-500"
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-gray-900">
          {title}
        </span>
        <span className="mt-0.5 block text-xs leading-5 text-gray-500">
          {description}
        </span>
      </span>
      <CheckCircle2
        className={`mt-0.5 h-5 w-5 shrink-0 ${
          selected ? palette.check : "text-transparent"
        }`}
      />
    </button>
  );
}

function ageFromDob(dob: string): number | null {
  if (!dob) return null;

  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();

  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }

  return age >= 0 ? age : null;
}

const DRAFT_KEYS: Record<FlowMode, string> = {
  walk_in: "alimacare:intake-draft",
  appointment: "alimacare:appointment-draft",
};

interface Draft {
  step: Step;
  role: RespondentRole | null;
  purpose: VisitPurpose | null;
  form: FormState;
  created: Patient | null;
}

export function IntakeFlow({ mode = "walk_in" }: { mode?: FlowMode }) {
  const isAppointment = mode === "appointment";
  const draftKey = DRAFT_KEYS[mode];
  const [step, setStep] = useState<Step>("router");
  const [role, setRole] = useState<RespondentRole | null>(null);
  const [purpose, setPurpose] = useState<VisitPurpose | null>(null);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [created, setCreated] = useState<Patient | null>(null);
  const [intake, setIntake] = useState<CreatePatientInput | null>(null);
  const [booking, setBooking] = useState<AppointmentBooking | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [profiles, setProfiles] = useState<SavedProfile[]>([]);
  const [rememberDetails, setRememberDetails] = useState(true);
  const [appliedProfile, setAppliedProfile] = useState<string | null>(null);
  const signatureRef = useRef<SignaturePadHandle>(null);

  // Restore progress after a refresh. Kept in sessionStorage (this tab only,
  // cleared when the tab closes). The signature is intentionally not saved.
  useEffect(() => {
    let cancelled = false;

    const restore = () => {
      if (cancelled) return;
      try {
        const raw = sessionStorage.getItem(draftKey);
        if (raw) {
          const draft = JSON.parse(raw) as Draft;
          setRole(draft.role);
          setPurpose(draft.purpose);
          setForm({ ...INITIAL_FORM, ...draft.form });
          setCreated(draft.created);

          // The schedule step depends on in-memory state, so a refresh goes
          // back to the form. A booking confirmation is never restored.
          if (draft.step === "schedule") setStep("form");
          else if (draft.step === "ticket") {
            setStep(draft.created ? "ticket" : "router");
          } else {
            setStep(draft.step);
          }
        }
      } catch {
        sessionStorage.removeItem(draftKey);
      }
      setProfiles(loadProfiles());
      setHydrated(true);
    };

    queueMicrotask(restore);
    return () => {
      cancelled = true;
    };
  }, [draftKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const draft: Draft = { step, role, purpose, form, created };
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      // Storage full or unavailable: the form still works, just unsaved.
    }
  }, [draftKey, hydrated, step, role, purpose, form, created]);

  const computedAge = useMemo(() => ageFromDob(form.dob), [form.dob]);
  const isEmergency = purpose === "emergency";
  const isGuardian = role === "guardian";

  const applyProfile = (profile: SavedProfile) => {
    setForm((current) => ({
      ...current,
      fullName: profile.fullName,
      dob: profile.dob,
      age: String(ageFromDob(profile.dob) ?? ""),
      sex: profile.sex,
      civilStatus: profile.civilStatus as CivilStatus,
      address: profile.address,
      contactNumber: profile.contactNumber,
      emergencyContactName: profile.emergencyContactName,
      emergencyContactRelationship: profile.emergencyContactRelationship,
      emergencyContactNumber: profile.emergencyContactNumber,
      paymentType: profile.paymentType as PaymentType,
      hmoProvider: profile.hmoProvider,
      hmoNo: profile.hmoNo,
      philhealthPin: profile.philhealthPin,
      guardianFullName: isGuardian
        ? profile.guardianFullName || current.guardianFullName
        : current.guardianFullName,
      guardianRelationship: isGuardian
        ? ((profile.guardianRelationship ||
            current.guardianRelationship) as GuardianRelationship)
        : current.guardianRelationship,
      guardianContactNumber: isGuardian
        ? profile.guardianContactNumber || current.guardianContactNumber
        : current.guardianContactNumber,
    }));
    setAppliedProfile(profile.id);
  };

  const update = <K extends keyof FormState>(
    key: K,
    value: FormState[K]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleDobChange = (value: string) => {
    const age = ageFromDob(value);
    setForm((current) => ({
      ...current,
      dob: value,
      age: age !== null ? String(age) : "",
    }));
  };

  const handleUnknownToggle = (checked: boolean) => {
    setForm((current) => ({
      ...current,
      identityUnknown: checked,
      fullName: checked ? "Unknown / Unconscious" : "",
    }));
  };

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startForm = () => {
    if (!role || !purpose) return;

    // Clear answers that only belong to a previous branch of the router.
    setForm((current) => {
      let next = current;

      if (purpose !== "emergency" && current.identityUnknown) {
        next = { ...next, identityUnknown: false, fullName: "" };
      }

      if (purpose !== "diagnostic") {
        next = { ...next, hasRequestSlip: "" };
      }

      if (purpose !== "emergency") {
        next = {
          ...next,
          employerName: "",
          roomPreference: "",
          guardianIdType: "",
        };
      }

      if (role !== "guardian" && purpose !== "emergency") {
        next = {
          ...next,
          guardianFullName: "",
          guardianContactNumber: "",
          guardianIdType: "",
        };
      }

      return next;
    });

    setError(null);
    setStep("form");
    scrollTop();
  };

  const backToRouter = () => {
    setError(null);
    setStep("router");
    scrollTop();
  };

  const resetForm = () => {
    setCreated(null);
    setIntake(null);
    setBooking(null);
    setStep("router");
    setRole(null);
    setPurpose(null);
    setForm(INITIAL_FORM);
    setError(null);
    signatureRef.current?.clear();
    sessionStorage.removeItem(draftKey);
    scrollTop();
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!role || !purpose) {
      setStep("router");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (!form.consentGiven) {
        throw new Error("Please accept the data privacy consent.");
      }

      if (purpose === "diagnostic" && !form.hasRequestSlip) {
        throw new Error(
          "Please indicate whether you have a doctor's request slip."
        );
      }

      if (isGuardian && !form.guardianFullName.trim()) {
        throw new Error("Guardian full name is required.");
      }

      if (isGuardian && !form.guardianContactNumber.trim()) {
        throw new Error("Guardian contact number is required.");
      }

      if (!isEmergency && form.priorityLane !== "regular") {
        const block = priorityLaneBlock(
          form.priorityLane,
          computedAge ?? (form.age ? Number(form.age) : undefined),
          form.sex
        );

        if (block) {
          throw new Error(
            `The selected priority lane is not available: ${block} Choose Regular or correct your details.`
          );
        }

        if (LANE_ID_LABELS[form.priorityLane] && !form.priorityIdNumber.trim()) {
          throw new Error(
            `Please enter your ${LANE_ID_LABELS[form.priorityLane]}.`
          );
        }

        if (!form.priorityDeclaration) {
          throw new Error(
            "Please confirm that your priority lane information is true."
          );
        }
      }

      const signature = signatureRef.current?.toDataURL() ?? undefined;

      if (!isEmergency && !signature) {
        throw new Error("Please add your signature before submitting.");
      }

      if (form.dob) {
        const dobTime = new Date(`${form.dob}T00:00:00`).getTime();
        if (Number.isFinite(dobTime) && dobTime > Date.now()) {
          throw new Error("Date of birth cannot be in the future.");
        }
      }

      const age = computedAge ?? (form.age ? Number(form.age) : undefined);

      if (
        age === undefined ||
        !Number.isInteger(age) ||
        age < 0 ||
        age > MAX_AGE
      ) {
        throw new Error(
          isEmergency
            ? "Enter an approximate age or a date of birth."
            : "Date of birth is required."
        );
      }

      const paymentType: PaymentType = isEmergency
        ? form.philhealthPin.trim()
          ? "philhealth"
          : form.hmoNo.trim()
            ? "hmo"
            : "cash"
        : form.paymentType;

      const phoneChecks: Array<[string, string]> = [
        [form.contactNumber, "Contact number"],
        [form.emergencyContactNumber, "Emergency contact number"],
        [form.guardianContactNumber, "Guardian contact number"],
      ];

      for (const [value, label] of phoneChecks) {
        if (value.trim() && !normalizePhContact(value)) {
          throw new Error(
            `${label} must be a valid Philippine contact number (mobile 09171234567 or landline 0331234567).`
          );
        }
      }

      if (form.philhealthPin.trim() && !isValidPhilhealth(form.philhealthPin)) {
        throw new Error("PhilHealth PIN must be exactly 12 digits.");
      }

      if (form.hmoNo.trim() && !isValidMemberNumber(form.hmoNo)) {
        throw new Error(
          "HMO number may only contain letters, numbers, dashes and slashes (at least 4 characters)."
        );
      }

      const payloadBody: CreatePatientInput = {
        respondentRole: role,
        visitPurpose: purpose,
        fullName: form.identityUnknown
          ? "Unknown / Unconscious"
          : form.fullName.trim(),
        identityUnknown: isEmergency ? form.identityUnknown : false,
        dob: form.dob || undefined,
        age,
        sex: form.sex,
        civilStatus: isEmergency ? undefined : form.civilStatus,
        address: form.address.trim() || undefined,
        contactNumber: form.contactNumber.trim() || undefined,
        chiefComplaint: form.chiefComplaint.trim(),
        allergies: form.allergies.trim() || undefined,
        symptomDuration:
          purpose !== "diagnostic"
            ? form.symptomDuration.trim() || undefined
            : undefined,
        symptomSeverity:
          purpose !== "diagnostic" && form.symptomSeverity
            ? Number(form.symptomSeverity)
            : undefined,
        medicalHistory:
          purpose !== "diagnostic"
            ? form.medicalHistory.trim() || undefined
            : undefined,
        currentMedications:
          purpose !== "diagnostic"
            ? form.currentMedications.trim() || undefined
            : undefined,
        hasRequestSlip:
          purpose === "diagnostic" ? form.hasRequestSlip === "yes" : undefined,
        priorityLane: isEmergency ? "regular" : form.priorityLane,
        priorityIdNumber:
          !isEmergency && form.priorityLane !== "regular"
            ? form.priorityIdNumber.trim() || undefined
            : undefined,
        paymentType,
        hmoProvider: form.hmoProvider.trim() || undefined,
        hmoNo: form.hmoNo.trim() || undefined,
        philhealthPin: form.philhealthPin.trim() || undefined,
        employerName: isEmergency
          ? form.employerName.trim() || undefined
          : undefined,
        roomPreference:
          isEmergency && form.roomPreference
            ? form.roomPreference
            : undefined,
        emergencyContactName: !isEmergency
          ? form.emergencyContactName.trim() || undefined
          : undefined,
        emergencyContactRelationship: !isEmergency
          ? form.emergencyContactRelationship.trim() || undefined
          : undefined,
        emergencyContactNumber: !isEmergency
          ? form.emergencyContactNumber.trim() || undefined
          : undefined,
        guardianFullName:
          isGuardian || isEmergency
            ? form.guardianFullName.trim() || undefined
            : undefined,
        guardianRelationship:
          isGuardian ||
          (isEmergency && form.guardianFullName.trim())
            ? form.guardianRelationship
            : undefined,
        guardianContactNumber:
          isGuardian || isEmergency
            ? form.guardianContactNumber.trim() || undefined
            : undefined,
        guardianIdType: isEmergency
          ? form.guardianIdType.trim() || undefined
          : undefined,
        signatureData: signature,
        consentGiven: form.consentGiven,
      };

      if (isAppointment) {
        // The schedule step books the appointment with this intake payload.
        setIntake(payloadBody);
        setStep("schedule");
        scrollTop();
        return;
      }

      const response = await fetch("/api/patient", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });

      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.error ?? "Registration failed.");
      }

      // Remember the stable details on this device (never for emergencies,
      // where the patient may be unconscious or someone else is filling in).
      if (rememberDetails && !isEmergency && form.dob && form.fullName.trim()) {
        setProfiles(
          saveProfile({
            fullName: form.fullName.trim(),
            dob: form.dob,
            sex: form.sex,
            civilStatus: form.civilStatus,
            address: form.address.trim(),
            contactNumber: form.contactNumber.trim(),
            emergencyContactName: form.emergencyContactName.trim(),
            emergencyContactRelationship:
              form.emergencyContactRelationship.trim(),
            emergencyContactNumber: form.emergencyContactNumber.trim(),
            paymentType: form.paymentType,
            hmoProvider: form.hmoProvider.trim(),
            hmoNo: form.hmoNo.trim(),
            philhealthPin: form.philhealthPin.trim(),
            guardianFullName: isGuardian ? form.guardianFullName.trim() : "",
            guardianRelationship: isGuardian ? form.guardianRelationship : "",
            guardianContactNumber: isGuardian
              ? form.guardianContactNumber.trim()
              : "",
          })
        );
      }

      setCreated(payload as Patient);
      setStep("ticket");
      scrollTop();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to register patient. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (step === "ticket") {
    if (isAppointment && booking) {
      return <AppointmentTicket booking={booking} onReset={resetForm} />;
    }

    if (created) {
      return <IntakeTicket patient={created} onReset={resetForm} />;
    }
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#f3f7fc] px-4 py-8 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-medical-blue/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-soft-green/10 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full min-w-0 max-w-3xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 px-1">
          <Brand
            compact
            subtitle={
              isAppointment ? "Scheduled appointments" : "Adaptive hospital intake"
            }
          />
          {isAppointment ? (
            <Link
              href="/patient"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-600 shadow-sm transition hover:text-medical-blue"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Walk-in intake
            </Link>
          ) : (
            <p className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-gray-600 shadow-sm">
              <Clock3 className="h-3.5 w-3.5" />
              About 2 minutes to complete
            </p>
          )}
        </header>

        <section className="min-w-0 rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-xl shadow-slate-200/60 backdrop-blur sm:p-8">
          {step === "router" ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
                    Step 1 of {isAppointment ? 3 : 2}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    {isAppointment
                      ? "Let's set up your appointment"
                      : "Let's route your visit"}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    {isAppointment
                      ? "Answer the same questions as a walk-in, then choose a doctor, date, and time."
                      : "Two quick questions help us show only the fields you need."}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-green-light px-3 py-1 text-xs font-semibold text-soft-green-dark">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Secure intake
                </span>
              </div>

              <div className="mt-7">
                <h3 className="text-sm font-semibold text-gray-900">
                  Who is filling out this form?
                </h3>
                <p className="mt-0.5 text-xs text-gray-400">
                  This changes whose details we ask for first.
                </p>
                <div
                  role="radiogroup"
                  aria-label="Who is filling out this form?"
                  className="mt-3 grid gap-3 sm:grid-cols-2"
                >
                  {ROLE_OPTIONS.map((option) => (
                    <ChoiceCard
                      key={option.value}
                      selected={role === option.value}
                      onSelect={() => setRole(option.value)}
                      icon={option.icon}
                      title={option.title}
                      description={option.description}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-7">
                <h3 className="text-sm font-semibold text-gray-900">
                  What brings you in today?
                </h3>
                <p className="mt-0.5 text-xs text-gray-400">
                  {isAppointment
                    ? "Scheduled visits are for consultations and diagnostics."
                    : "Emergency visits switch to a fast-track form."}
                </p>
                <div
                  role="radiogroup"
                  aria-label="What brings you in today?"
                  className="mt-3 space-y-3"
                >
                  {PURPOSE_OPTIONS.filter(
                    (option) => !isAppointment || option.value !== "emergency"
                  ).map((option) => (
                    <ChoiceCard
                      key={option.value}
                      selected={purpose === option.value}
                      onSelect={() => setPurpose(option.value)}
                      icon={option.icon}
                      title={option.title}
                      description={option.description}
                      tone={option.tone}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={startForm}
                disabled={!role || !purpose}
                className="group mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </button>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-3">
                <div className="flex items-start gap-2.5">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-medical-blue" />
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      {isAppointment
                        ? "Prefer a walk-in visit?"
                        : "Prefer a scheduled visit?"}
                    </p>
                    <p className="text-xs text-gray-500">
                      {isAppointment
                        ? "No appointment needed. Join today's queue."
                        : "Book a specific doctor, date, and time."}
                    </p>
                  </div>
                </div>
                <Link
                  href={isAppointment ? "/patient" : "/appointment"}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-medical-blue bg-white px-3 py-2 text-xs font-semibold text-medical-blue transition hover:bg-medical-blue-light"
                >
                  {isAppointment ? "Walk-in intake" : "Book an appointment"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <p className="mt-4 text-center text-xs leading-5 text-gray-400">
                {isAppointment
                  ? "For a life-threatening emergency, go straight to ER triage. Do not wait to book an appointment."
                  : "If this is a life-threatening emergency, go straight to ER triage. Do not wait to finish the form."}
              </p>
            </div>
          ) : step === "schedule" && intake ? (
            <AppointmentSchedule
              intake={intake}
              onBack={() => {
                setError(null);
                setStep("form");
                scrollTop();
              }}
              onBooked={(appointment) => {
                setBooking(appointment);
                setStep("ticket");
                scrollTop();
              }}
            />
          ) : (
            <div>
              <button
                type="button"
                onClick={backToRouter}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 transition hover:text-gray-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Change answers
              </button>

              <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
                    Step 2 of {isAppointment ? 3 : 2}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    {isEmergency
                      ? "Emergency intake"
                      : isGuardian
                        ? "Patient & guardian details"
                        : "Tell us about your visit"}
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Fields marked with <span className="text-red">*</span> are
                    required.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-green-light px-3 py-1 text-xs font-semibold text-soft-green-dark">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Secure form
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">
                  {isGuardian ? (
                    <Users className="h-3.5 w-3.5" />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  {isGuardian ? "Guardian / companion" : "Self"}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    isEmergency
                      ? "bg-red-light text-red-dark"
                      : "bg-medical-blue-light text-medical-blue-dark"
                  }`}
                >
                  {isEmergency ? (
                    <Siren className="h-3.5 w-3.5" />
                  ) : (
                    <ClipboardList className="h-3.5 w-3.5" />
                  )}
                  {purpose ? VISIT_PURPOSE_LABELS[purpose] : ""}
                </span>
              </div>

              {isEmergency && (
                <div className="mt-5 overflow-hidden rounded-2xl border border-red-200 bg-red-light">
                  <div className="flex items-start gap-3 p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red text-white">
                      <Siren className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-red-dark">
                        Emergency? Go straight to ER triage.
                      </p>
                      <p className="mt-1 text-xs leading-5 text-red-dark/80">
                        If the patient has chest pain, difficulty breathing,
                        severe bleeding, or is unconscious, do not wait to
                        finish this form. Staff will assist you at the
                        emergency room.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {!isEmergency && profiles.length > 0 && (
                <div className="mt-6 rounded-2xl border border-medical-blue/20 bg-medical-blue-light/30 p-4">
                  <p className="text-sm font-semibold text-gray-900">
                    Welcome back. Use saved details?
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    Saved only on this device. Your signature, complaint and
                    priority lane are always asked again.
                  </p>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {profiles.map((profile) => {
                      const active = appliedProfile === profile.id;
                      const age = ageFromDob(profile.dob);

                      return (
                        <li
                          key={profile.id}
                          className={`flex items-center overflow-hidden rounded-full border text-sm ${
                            active
                              ? "border-medical-blue bg-medical-blue text-white"
                              : "border-gray-200 bg-white text-gray-800"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => applyProfile(profile)}
                            className="px-3 py-1.5 font-medium"
                          >
                            {profile.fullName}
                            {age !== null ? ` · ${age}y` : ""}
                          </button>
                          <button
                            type="button"
                            aria-label={`Forget ${profile.fullName}`}
                            onClick={() => {
                              setProfiles(deleteProfile(profile.id));
                              if (active) setAppliedProfile(null);
                            }}
                            className={`border-l px-2.5 py-1.5 ${
                              active
                                ? "border-white/30 hover:bg-white/10"
                                : "border-gray-200 text-gray-400 hover:bg-gray-50 hover:text-red-600"
                            }`}
                          >
                            ×
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-xs text-gray-500">
                    Not you or filling for someone else? Just type the details
                    below, or tap × to forget a saved person.
                  </p>
                </div>
              )}

              <form onSubmit={onSubmit} className="mt-6 space-y-7">
                <fieldset
                  disabled={submitting}
                  className="m-0 min-w-0 space-y-7 border-0 p-0"
                >
                  {isGuardian && (
                    <>
                      <section className="space-y-4">
                        <SectionHeading
                          icon={Users}
                          title={
                            isEmergency
                              ? "Guardian / informant"
                              : "Guardian details"
                          }
                          description={
                            isEmergency
                              ? "Who is with the patient right now?"
                              : "The person filling out this form for the patient."
                          }
                        />

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <FieldLabel
                              htmlFor="guardianFullName"
                              required
                            >
                              Full name
                            </FieldLabel>
                            <input
                              id="guardianFullName"
                              type="text"
                              autoComplete="name"
                              placeholder="e.g. Ana Santos"
                              value={form.guardianFullName}
                              onChange={(event) =>
                                update("guardianFullName", event.target.value)
                              }
                              className={inputClass}
                              maxLength={120}
                              required
                            />
                          </div>

                          <div>
                            <FieldLabel
                              htmlFor="guardianRelationship"
                              required
                            >
                              Relationship to patient
                            </FieldLabel>
                            <select
                              id="guardianRelationship"
                              value={form.guardianRelationship}
                              onChange={(event) =>
                                update(
                                  "guardianRelationship",
                                  event.target
                                    .value as GuardianRelationship
                                )
                              }
                              className={inputClass}
                              required
                            >
                              {RELATIONSHIP_OPTIONS.map((option) => (
                                <option
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <FieldLabel
                              htmlFor="guardianContactNumber"
                              required
                            >
                              Contact number
                            </FieldLabel>
                            <input
                              id="guardianContactNumber"
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              placeholder="e.g. 09171234567"
                              value={form.guardianContactNumber}
                              onChange={(event) =>
                                update(
                                  "guardianContactNumber",
                                  sanitizePhone(event.target.value)
                                )
                              }
                              className={inputClass}
                              pattern="(?:\+63|63|0)(?:9[0-9]{9}|[2-8][0-9]{7,9})"
                              title="Philippine contact number, e.g. 09171234567 or 0331234567"
                              minLength={9}
                              maxLength={13}
                              required
                            />
                          </div>

                          {isEmergency && (
                            <div className="sm:col-span-2">
                              <FieldLabel
                                htmlFor="guardianIdType"
                                optional
                              >
                                Valid ID type
                              </FieldLabel>
                              <select
                                id="guardianIdType"
                                value={form.guardianIdType}
                                onChange={(event) =>
                                  update(
                                    "guardianIdType",
                                    event.target.value
                                  )
                                }
                                className={inputClass}
                              >
                                <option value="">Select ID type</option>
                                {ID_TYPE_OPTIONS.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      </section>

                      <div className="h-px bg-gray-100" />
                    </>
                  )}

                  <section className="space-y-4">
                    <SectionHeading
                      icon={User}
                      title="Patient identity"
                      description={
                        isEmergency
                          ? "Fast-track what you know. Staff will complete the rest."
                          : "Use the patient's full legal name."
                      }
                    />

                    {isEmergency && (
                      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-orange/30 bg-orange-light/40 p-3">
                        <input
                          type="checkbox"
                          checked={form.identityUnknown}
                          onChange={(event) =>
                            handleUnknownToggle(event.target.checked)
                          }
                          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-medical-blue focus:ring-medical-blue"
                        />
                        <span>
                          <span className="block text-sm font-semibold text-gray-900">
                            Unknown / unconscious patient
                          </span>
                          <span className="text-xs leading-5 text-gray-500">
                            Check this if the patient cannot be identified
                            right now.
                          </span>
                        </span>
                      </label>
                    )}

                    <div>
                      <FieldLabel
                        htmlFor="fullName"
                        required={!form.identityUnknown}
                      >
                        Patient full name
                      </FieldLabel>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <input
                          id="fullName"
                          type="text"
                          autoComplete="name"
                          placeholder="e.g. Maria Santos"
                          value={form.fullName}
                          onChange={(event) =>
                            update("fullName", event.target.value)
                          }
                          className={`${inputClass} pl-10`}
                          maxLength={120}
                          disabled={form.identityUnknown}
                          required={!form.identityUnknown}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <FieldLabel
                          htmlFor="dob"
                          required={!isEmergency}
                          optional={isEmergency}
                        >
                          Date of birth
                        </FieldLabel>
                        <div className="relative">
                          <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                          <input
                            id="dob"
                            type="date"
                            value={form.dob}
                            onChange={(event) =>
                              handleDobChange(event.target.value)
                            }
                            className={`${inputClass} pl-10`}
                            required={!isEmergency}
                          />
                        </div>
                      </div>

                      <div>
                        <FieldLabel
                          htmlFor="age"
                          required={isEmergency && !form.dob}
                        >
                          {isEmergency ? "Approximate age" : "Age"}
                        </FieldLabel>
                        <input
                          id="age"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]{1,3}"
                          maxLength={3}
                          placeholder="e.g. 34"
                          value={form.age}
                          onChange={(event) => {
                            const digits = sanitizeDigits(event.target.value, 3);
                            update(
                              "age",
                              digits === ""
                                ? ""
                                : String(Math.min(Number(digits), MAX_AGE))
                            );
                          }}
                          className={inputClass}
                          readOnly={Boolean(form.dob)}
                          required={isEmergency && !form.dob}
                        />
                        {form.dob && (
                          <p className="mt-1.5 text-xs text-gray-400">
                            Auto-calculated from date of birth.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <FieldLabel htmlFor="sex" required>
                          Sex
                        </FieldLabel>
                        <select
                          id="sex"
                          value={form.sex}
                          onChange={(event) =>
                            update("sex", event.target.value as Sex)
                          }
                          className={inputClass}
                          required
                        >
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      {!isEmergency && (
                        <div>
                          <FieldLabel htmlFor="civilStatus" required>
                            Civil status
                          </FieldLabel>
                          <select
                            id="civilStatus"
                            value={form.civilStatus}
                            onChange={(event) =>
                              update(
                                "civilStatus",
                                event.target.value as CivilStatus
                              )
                            }
                            className={inputClass}
                            required
                          >
                            {CIVIL_STATUS_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {!isEmergency && (
                      <>
                        <div>
                          <FieldLabel htmlFor="address" required>
                            Home address
                          </FieldLabel>
                          <div className="relative">
                            <MapPin className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400" />
                            <input
                              id="address"
                              type="text"
                              autoComplete="street-address"
                              placeholder="House no., street, barangay, city"
                              value={form.address}
                              onChange={(event) =>
                                update("address", event.target.value)
                              }
                              className={`${inputClass} pl-10`}
                              maxLength={240}
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <FieldLabel
                            htmlFor="contactNumber"
                            required={!isGuardian}
                            optional={isGuardian}
                          >
                            Patient contact number
                          </FieldLabel>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <input
                              id="contactNumber"
                              type="tel"
                              inputMode="tel"
                              autoComplete="tel"
                              placeholder="e.g. 09171234567"
                              value={form.contactNumber}
                              onChange={(event) =>
                                update("contactNumber", sanitizePhone(event.target.value))
                              }
                              className={`${inputClass} pl-10`}
                              pattern="(?:\+63|63|0)(?:9[0-9]{9}|[2-8][0-9]{7,9})"
                              title="Philippine contact number, e.g. 09171234567 or 0331234567"
                              minLength={9}
                              maxLength={13}
                              required={!isGuardian}
                            />
                          </div>
                          {isGuardian && (
                            <p className="mt-1.5 text-xs text-gray-400">
                              Optional for minors or patients without a phone.
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </section>

                  <div className="h-px bg-gray-100" />

                  <section className="space-y-4">
                    <SectionHeading
                      icon={ClipboardList}
                      title="Visit information"
                      description="Tell the care team what is happening."
                    />

                    <div>
                      <FieldLabel htmlFor="chiefComplaint" required>
                        {isEmergency
                          ? "Symptoms / incident"
                          : "Chief complaint"}
                      </FieldLabel>
                      <SymptomPicker
                        value={form.chiefComplaint}
                        onChange={(next) => update("chiefComplaint", next)}
                      />
                      <textarea
                        id="chiefComplaint"
                        rows={3}
                        placeholder={
                          isEmergency
                            ? "Pick above or describe more, e.g. Chest pain since 30 minutes ago"
                            : "Pick above, or type more details, e.g. Fever and cough for three days"
                        }
                        value={form.chiefComplaint}
                        onChange={(event) =>
                          update("chiefComplaint", event.target.value)
                        }
                        className={inputClass}
                        maxLength={500}
                        required
                      />
                    </div>

                    <div>
                      <FieldLabel htmlFor="allergies" optional>
                        Known allergies
                      </FieldLabel>
                      <textarea
                        id="allergies"
                        rows={2}
                        placeholder="e.g. Penicillin, shellfish — or write 'None known'"
                        value={form.allergies}
                        onChange={(event) =>
                          update("allergies", event.target.value)
                        }
                        className={inputClass}
                        maxLength={500}
                      />
                    </div>

                    {purpose !== "diagnostic" && (
                      <>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <FieldLabel htmlFor="symptomDuration" optional>
                              How long have you had these symptoms?
                            </FieldLabel>
                            <input
                              id="symptomDuration"
                              type="text"
                              placeholder="e.g. 3 days, since this morning"
                              value={form.symptomDuration}
                              onChange={(event) =>
                                update("symptomDuration", event.target.value)
                              }
                              className={inputClass}
                              maxLength={200}
                            />
                          </div>
                          <div>
                            <FieldLabel htmlFor="symptomSeverity" optional>
                              How severe is it? (1 = mild, 10 = worst)
                            </FieldLabel>
                            <select
                              id="symptomSeverity"
                              value={form.symptomSeverity}
                              onChange={(event) =>
                                update("symptomSeverity", event.target.value)
                              }
                              className={inputClass}
                            >
                              <option value="">Not sure / skip</option>
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div>
                          <FieldLabel htmlFor="medicalHistory" optional>
                            Medical history / existing conditions
                          </FieldLabel>
                          <textarea
                            id="medicalHistory"
                            rows={2}
                            placeholder="e.g. Hypertension, diabetes, asthma — or write 'None'"
                            value={form.medicalHistory}
                            onChange={(event) =>
                              update("medicalHistory", event.target.value)
                            }
                            className={inputClass}
                            maxLength={1000}
                          />
                        </div>

                        <div>
                          <FieldLabel htmlFor="currentMedications" optional>
                            Current medications
                          </FieldLabel>
                          <textarea
                            id="currentMedications"
                            rows={2}
                            placeholder="e.g. Losartan 50 mg daily — or write 'None'"
                            value={form.currentMedications}
                            onChange={(event) =>
                              update("currentMedications", event.target.value)
                            }
                            className={inputClass}
                            maxLength={1000}
                          />
                        </div>
                      </>
                    )}

                    {purpose === "diagnostic" && (
                      <div>
                        <FieldLabel required>
                          Do you have a doctor&apos;s request slip?
                        </FieldLabel>
                        <div
                          role="radiogroup"
                          aria-label="Doctor's request slip"
                          className="grid gap-3 sm:grid-cols-2"
                        >
                          <ChoiceCard
                            selected={form.hasRequestSlip === "yes"}
                            onSelect={() =>
                              update("hasRequestSlip", "yes")
                            }
                            icon={CheckCircle2}
                            title="Yes, I have a slip"
                            description="A request from my doctor for tests or imaging."
                            tone="green"
                          />
                          <ChoiceCard
                            selected={form.hasRequestSlip === "no"}
                            onSelect={() => update("hasRequestSlip", "no")}
                            icon={AlertCircle}
                            title="No slip yet"
                            description="I will ask the doctor or reception for one."
                            tone="blue"
                          />
                        </div>
                      </div>
                    )}
                  </section>

                  <div className="h-px bg-gray-100" />

                  {isEmergency ? (
                    <section className="space-y-4">
                      <SectionHeading
                        icon={BedDouble}
                        title="Admission & billing"
                        description="Share what you know now; admitting can complete the rest."
                      />

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <FieldLabel htmlFor="philhealthPin" optional>
                            PhilHealth PIN
                          </FieldLabel>
                          <input
                            id="philhealthPin"
                            type="text"
                            inputMode="numeric"
                            placeholder="12-345678901-2"
                            value={form.philhealthPin}
                            onChange={(event) =>
                              update(
                                "philhealthPin",
                                formatPhilhealth(event.target.value)
                              )
                            }
                            className={inputClass}
                            pattern="[0-9]{2}-[0-9]{9}-[0-9]"
                            title="12 digits, e.g. 12-345678901-2"
                            maxLength={14}
                          />
                        </div>

                        <div>
                          <FieldLabel htmlFor="hmoNo" optional>
                            HMO card / number
                          </FieldLabel>
                          <input
                            id="hmoNo"
                            type="text"
                            placeholder="e.g. Maxicare 00012345"
                            value={form.hmoNo}
                            onChange={(event) =>
                              update(
                                "hmoNo",
                                sanitizeMemberNumber(event.target.value)
                              )
                            }
                            className={inputClass}
                            pattern="[A-Za-z0-9][A-Za-z0-9\-/ ]{3,39}"
                            title="Letters, numbers, dashes and slashes only (at least 4 characters)"
                            maxLength={40}
                          />
                        </div>

                        <div>
                          <FieldLabel htmlFor="employerName" optional>
                            Employer name
                          </FieldLabel>
                          <input
                            id="employerName"
                            type="text"
                            placeholder="e.g. ABC Corporation"
                            value={form.employerName}
                            onChange={(event) =>
                              update("employerName", event.target.value)
                            }
                            className={inputClass}
                            maxLength={120}
                          />
                        </div>

                        <div>
                          <FieldLabel htmlFor="roomPreference" optional>
                            Preferred room
                          </FieldLabel>
                          <select
                            id="roomPreference"
                            value={form.roomPreference}
                            onChange={(event) =>
                              update(
                                "roomPreference",
                                event.target.value as RoomPreference | ""
                              )
                            }
                            className={inputClass}
                          >
                            <option value="">No preference</option>
                            {ROOM_OPTIONS.map((option) => (
                              <option
                                key={option.value}
                                value={option.value}
                              >
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {!isGuardian && (
                        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                          <div className="flex items-start gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-medical-blue shadow-sm ring-1 ring-gray-200">
                              <Users className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-gray-900">
                                Informant / guarantor
                              </p>
                              <p className="text-xs leading-5 text-gray-500">
                                Optional. Add a companion we can contact.
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 grid gap-4 sm:grid-cols-2">
                            <div>
                              <FieldLabel
                                htmlFor="informantName"
                                optional
                              >
                                Full name
                              </FieldLabel>
                              <input
                                id="informantName"
                                type="text"
                                placeholder="e.g. Ana Santos"
                                value={form.guardianFullName}
                                onChange={(event) =>
                                  update(
                                    "guardianFullName",
                                    event.target.value
                                  )
                                }
                                className={inputClass}
                                maxLength={120}
                              />
                            </div>

                            <div>
                              <FieldLabel
                                htmlFor="informantRelationship"
                                optional
                              >
                                Relationship
                              </FieldLabel>
                              <select
                                id="informantRelationship"
                                value={form.guardianRelationship}
                                onChange={(event) =>
                                  update(
                                    "guardianRelationship",
                                    event.target
                                      .value as GuardianRelationship
                                  )
                                }
                                className={inputClass}
                              >
                                {RELATIONSHIP_OPTIONS.map((option) => (
                                  <option
                                    key={option.value}
                                    value={option.value}
                                  >
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <FieldLabel
                                htmlFor="informantContact"
                                optional
                              >
                                Contact number
                              </FieldLabel>
                              <input
                                id="informantContact"
                                type="tel"
                                inputMode="tel"
                                placeholder="e.g. 09171234567"
                                value={form.guardianContactNumber}
                                onChange={(event) =>
                                  update(
                                    "guardianContactNumber",
                                    sanitizePhone(event.target.value)
                                  )
                                }
                                className={inputClass}
                                pattern="(?:\+63|63|0)(?:9[0-9]{9}|[2-8][0-9]{7,9})"
                                title="Philippine contact number, e.g. 09171234567 or 0331234567"
                                minLength={9}
                                maxLength={13}
                              />
                            </div>

                            <div>
                              <FieldLabel
                                htmlFor="informantIdType"
                                optional
                              >
                                Valid ID type
                              </FieldLabel>
                              <select
                                id="informantIdType"
                                value={form.guardianIdType}
                                onChange={(event) =>
                                  update(
                                    "guardianIdType",
                                    event.target.value
                                  )
                                }
                                className={inputClass}
                              >
                                <option value="">Select ID type</option>
                                {ID_TYPE_OPTIONS.map((option) => (
                                  <option key={option} value={option}>
                                    {option}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      )}
                    </section>
                  ) : (
                    <>
                      <section className="space-y-4">
                        <SectionHeading
                          icon={CreditCard}
                          title="Priority & billing"
                          description="This helps us route your ticket fairly."
                        />

                        <div>
                          <FieldLabel required>Priority lane</FieldLabel>
                          <div
                            role="radiogroup"
                            aria-label="Priority lane"
                            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                          >
                            {PRIORITY_OPTIONS.map((option) => {
                              const selected =
                                form.priorityLane === option.value;
                              const block = priorityLaneBlock(
                                option.value,
                                computedAge ??
                                  (form.age ? Number(form.age) : undefined),
                                form.sex
                              );

                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  disabled={Boolean(block)}
                                  onClick={() => {
                                    update("priorityLane", option.value);
                                    if (option.value === "regular") {
                                      update("priorityDeclaration", false);
                                    }
                                  }}
                                  className={`rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                    selected
                                      ? "border-medical-blue bg-medical-blue-light/40 ring-1 ring-medical-blue"
                                      : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  <span className="block text-sm font-semibold text-gray-900">
                                    {option.title}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] leading-4 text-gray-500">
                                    {block ?? option.description}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {form.priorityLane !== "regular" && (
                          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                            {LANE_ID_LABELS[form.priorityLane] ? (
                              <div>
                                <FieldLabel htmlFor="priorityIdNumber" required>
                                  {LANE_ID_LABELS[form.priorityLane]}
                                </FieldLabel>
                                <input
                                  id="priorityIdNumber"
                                  type="text"
                                  value={form.priorityIdNumber}
                                  onChange={(event) =>
                                    update("priorityIdNumber", event.target.value)
                                  }
                                  maxLength={60}
                                  autoComplete="off"
                                  className={inputClass}
                                />
                              </div>
                            ) : null}
                            <p className="text-xs leading-5 text-amber-900">
                              Staff will check your{" "}
                              {form.priorityLane === "pregnant"
                                ? "prenatal record or medical certificate"
                                : "physical ID"}{" "}
                              at the counter. Please bring it. Without it you
                              will be moved to the regular queue.
                            </p>
                            <label className="flex items-start gap-2 text-sm text-gray-800">
                              <input
                                type="checkbox"
                                checked={form.priorityDeclaration}
                                onChange={(event) =>
                                  update(
                                    "priorityDeclaration",
                                    event.target.checked
                                  )
                                }
                                className="mt-1 h-4 w-4 rounded border-gray-300"
                              />
                              <span>
                                I confirm this priority lane information is
                                true and I understand it will be verified.
                              </span>
                            </label>
                          </div>
                        )}

                        <div>
                          <FieldLabel required>Payment type</FieldLabel>
                          <div
                            role="radiogroup"
                            aria-label="Payment type"
                            className="grid grid-cols-3 gap-2"
                          >
                            {PAYMENT_OPTIONS.map((option) => {
                              const selected =
                                form.paymentType === option;

                              return (
                                <button
                                  key={option}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  onClick={() =>
                                    update("paymentType", option)
                                  }
                                  className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                                    selected
                                      ? "border-medical-blue bg-medical-blue-light/40 text-medical-blue-dark ring-1 ring-medical-blue"
                                      : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  {PAYMENT_TYPE_LABELS[option]}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {form.paymentType === "hmo" && (
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <FieldLabel
                                htmlFor="hmoProvider"
                                optional
                              >
                                HMO provider
                              </FieldLabel>
                              <input
                                id="hmoProvider"
                                type="text"
                                placeholder="e.g. Maxicare"
                                value={form.hmoProvider}
                                onChange={(event) =>
                                  update(
                                    "hmoProvider",
                                    event.target.value
                                  )
                                }
                                className={inputClass}
                                maxLength={120}
                              />
                            </div>

                            <div>
                              <FieldLabel htmlFor="hmoNo" required>
                                HMO / member number
                              </FieldLabel>
                              <input
                                id="hmoNo"
                                type="text"
                                placeholder="e.g. 00012345"
                                value={form.hmoNo}
                                onChange={(event) =>
                                  update(
                                    "hmoNo",
                                    sanitizeMemberNumber(event.target.value)
                                  )
                                }
                                className={inputClass}
                                pattern="[A-Za-z0-9][A-Za-z0-9\-/ ]{3,39}"
                                title="Letters, numbers, dashes and slashes only (at least 4 characters)"
                                maxLength={40}
                                required
                              />
                            </div>
                          </div>
                        )}

                        {form.paymentType === "philhealth" && (
                          <div>
                            <FieldLabel htmlFor="philhealthPin" required>
                              PhilHealth PIN
                            </FieldLabel>
                            <input
                              id="philhealthPin"
                              type="text"
                              inputMode="numeric"
                              placeholder="12-345678901-2"
                              value={form.philhealthPin}
                              onChange={(event) =>
                                update(
                                  "philhealthPin",
                                  formatPhilhealth(event.target.value)
                                )
                              }
                              className={inputClass}
                              pattern="[0-9]{2}-[0-9]{9}-[0-9]"
                              title="12 digits, e.g. 12-345678901-2"
                              maxLength={14}
                              required
                            />
                          </div>
                        )}
                      </section>

                      <div className="h-px bg-gray-100" />

                      <section className="space-y-4">
                        <SectionHeading
                          icon={Phone}
                          title="Emergency contact"
                          description="Someone we can reach if we cannot contact you."
                        />

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <FieldLabel
                              htmlFor="emergencyContactName"
                              required
                            >
                              Full name
                            </FieldLabel>
                            <input
                              id="emergencyContactName"
                              type="text"
                              placeholder="e.g. Ana Santos"
                              value={form.emergencyContactName}
                              onChange={(event) =>
                                update(
                                  "emergencyContactName",
                                  event.target.value
                                )
                              }
                              className={inputClass}
                              maxLength={120}
                              required
                            />
                          </div>

                          <div>
                            <FieldLabel
                              htmlFor="emergencyContactRelationship"
                              required
                            >
                              Relationship
                            </FieldLabel>
                            <input
                              id="emergencyContactRelationship"
                              type="text"
                              placeholder="e.g. Spouse"
                              value={form.emergencyContactRelationship}
                              onChange={(event) =>
                                update(
                                  "emergencyContactRelationship",
                                  event.target.value
                                )
                              }
                              className={inputClass}
                              maxLength={60}
                              required
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <FieldLabel
                              htmlFor="emergencyContactNumber"
                              required
                            >
                              Contact number
                            </FieldLabel>
                            <input
                              id="emergencyContactNumber"
                              type="tel"
                              inputMode="tel"
                              placeholder="e.g. 09171234567"
                              value={form.emergencyContactNumber}
                              onChange={(event) =>
                                update(
                                  "emergencyContactNumber",
                                  sanitizePhone(event.target.value)
                                )
                              }
                              className={inputClass}
                              pattern="(?:\+63|63|0)(?:9[0-9]{9}|[2-8][0-9]{7,9})"
                              title="Philippine contact number, e.g. 09171234567 or 0331234567"
                              minLength={9}
                              maxLength={13}
                              required
                            />
                          </div>
                        </div>
                      </section>
                    </>
                  )}

                  <div className="h-px bg-gray-100" />

                  <section className="space-y-4">
                    <SectionHeading
                      icon={PenLine}
                      title="Consent & signature"
                      description={
                        isEmergency
                          ? "ER care / admission consent."
                          : isGuardian
                            ? "Signing on behalf of the patient."
                            : "Confirm and sign your intake."
                      }
                    />

                    <div>
                      <FieldLabel
                        required={!isEmergency}
                        optional={isEmergency}
                      >
                        {isGuardian ? "Guardian signature" : "Patient signature"}
                      </FieldLabel>
                      <SignaturePad ref={signatureRef} />
                      {isEmergency && (
                        <p className="mt-1.5 text-xs leading-5 text-orange-dark">
                          If the patient cannot sign, staff will record verbal
                          consent at triage.
                        </p>
                      )}
                      {isGuardian && !isEmergency && (
                        <p className="mt-1.5 text-xs leading-5 text-gray-400">
                          By signing, you confirm you are authorized to provide
                          information for this patient.
                        </p>
                      )}
                    </div>

                    {!isEmergency && (
                      <label className="flex cursor-pointer items-start gap-2 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          checked={rememberDetails}
                          onChange={(event) =>
                            setRememberDetails(event.target.checked)
                          }
                          className="mt-0.5 h-4 w-4 rounded border-gray-300 text-medical-blue focus:ring-medical-blue"
                        />
                        <span>
                          Save these details on this device for next time{" "}
                          <span className="text-gray-400">
                            (untick if this is a shared or public phone)
                          </span>
                        </span>
                      </label>
                    )}

                    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                      <input
                        type="checkbox"
                        checked={form.consentGiven}
                        onChange={(event) =>
                          update("consentGiven", event.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 rounded border-gray-300 text-medical-blue focus:ring-medical-blue"
                        required
                      />
                      <span className="text-xs leading-5 text-gray-600">
                        <span className="font-semibold text-gray-900">
                          {isEmergency
                            ? "Emergency care consent."
                            : "Data privacy consent."}
                        </span>{" "}
                        {isEmergency ? (
                          <>
                            I consent to the patient receiving emergency
                            assessment and treatment, and to AlimaCare
                            collecting and processing these details for this
                            visit in line with the Data Privacy Act of 2012 (RA
                            10173).
                          </>
                        ) : (
                          <>
                            I consent to AlimaCare collecting and processing
                            these details for{" "}
                            {isGuardian ? "the patient's" : "my"} visit, in
                            line with the Data Privacy Act of 2012 (RA 10173).
                            I understand my information is shared only with the
                            care team handling this visit.
                          </>
                        )}
                      </span>
                    </label>
                  </section>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-light px-4 py-3 text-sm text-red-dark"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                </fieldset>

                <div className="space-y-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {isAppointment
                          ? "Preparing your schedule…"
                          : "Submitting your intake…"}
                      </>
                    ) : (
                      <>
                        {isAppointment
                          ? "Continue to schedule"
                          : "Submit intake & get ticket"}
                        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                      </>
                    )}
                  </button>
                  <p className="text-center text-xs leading-5 text-gray-400">
                    By submitting, you confirm that the information above is
                    accurate. Your details are handled confidentially.
                  </p>
                </div>
              </form>
            </div>
          )}
        </section>

        <p className="flex items-start justify-center gap-2 px-2 text-center text-xs leading-5 text-gray-500">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          For life-threatening emergencies, approach the nearest staff member
          immediately.
        </p>
      </div>
    </main>
  );
}
