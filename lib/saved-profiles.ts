// Patient details remembered in THIS browser only (localStorage). Nothing here
// is sent to a server. Only stable identity/contact/billing details are kept:
// never the signature, consent, complaint, allergies or priority lane.

const KEY = "alimacare:saved-profiles";
const MAX_PROFILES = 6;

export interface SavedProfile {
  id: string;
  fullName: string;
  dob: string;
  sex: "Male" | "Female" | "Other";
  civilStatus: string;
  address: string;
  contactNumber: string;
  emergencyContactName: string;
  emergencyContactRelationship: string;
  emergencyContactNumber: string;
  paymentType: string;
  hmoProvider: string;
  hmoNo: string;
  philhealthPin: string;
  guardianFullName: string;
  guardianRelationship: string;
  guardianContactNumber: string;
  savedAt: number;
}

function isProfile(value: unknown): value is SavedProfile {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.fullName === "string" &&
    typeof p.dob === "string"
  );
}

export function loadProfiles(): SavedProfile[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isProfile).sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

function write(profiles: SavedProfile[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profiles));
  } catch {
    // Storage full or blocked: the feature quietly does nothing.
  }
}

/** Adds or updates a profile (same name + date of birth = same person). */
export function saveProfile(
  data: Omit<SavedProfile, "id" | "savedAt">
): SavedProfile[] {
  const key = `${data.fullName.trim().toLowerCase()}|${data.dob}`;
  const existing = loadProfiles();
  const match = existing.find(
    (p) => `${p.fullName.trim().toLowerCase()}|${p.dob}` === key
  );
  const profile: SavedProfile = {
    ...data,
    id: match?.id ?? crypto.randomUUID(),
    savedAt: Date.now(),
  };
  const next = [profile, ...existing.filter((p) => p.id !== profile.id)].slice(
    0,
    MAX_PROFILES
  );
  write(next);
  return next;
}

export function deleteProfile(id: string): SavedProfile[] {
  const next = loadProfiles().filter((p) => p.id !== id);
  write(next);
  return next;
}

export function clearProfiles() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
