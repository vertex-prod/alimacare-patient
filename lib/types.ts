export type AppointmentStatus =
  | "PENDING_RECEPTION"
  | "APPROVED"
  | "WAITING"
  | "CALLED"
  | "ONGOING"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW"
  | "ARCHIVED";

export type AppointmentBookingStatus =
  | "BOOKED"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export interface AppointmentDoctor {
  id: string;
  fullName: string;
  specialty: string;
  department: string;
  room?: string;
}

export interface AppointmentSlot {
  date: string;
  start: string;
  end: string;
}

export interface AppointmentBooking {
  id: string;
  reference: string;
  fullName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  room?: string;
  date: string;
  time: string;
  status: AppointmentBookingStatus;
  priorityLane?: PriorityLane;
  paymentType?: PaymentType;
  createdAt: string;
}

export interface AppointmentInput {
  doctorId: string;
  date: string;
  time: string;
  intake: CreatePatientInput;
}

export type RespondentRole = "self" | "guardian";

export type VisitPurpose = "consultation" | "diagnostic" | "emergency";

export type PriorityLane =
  | "regular"
  | "senior_citizen"
  | "pwd"
  | "pregnant";

export type PriorityVerification =
  | "not_required"
  | "pending"
  | "verified"
  | "downgraded";

export type PaymentType = "cash" | "hmo" | "philhealth";

export type CivilStatus =
  | "single"
  | "married"
  | "widowed"
  | "separated"
  | "other";

export type GuardianRelationship =
  | "parent"
  | "spouse"
  | "child"
  | "relative"
  | "other";

export type RoomPreference =
  | "ward"
  | "semi_private"
  | "private"
  | "suite";

export interface Patient {
  id: string;
  patientId: string;
  respondentRole: RespondentRole;
  visitPurpose: VisitPurpose;
  fullName: string;
  identityUnknown: boolean;
  dob?: string;
  age: number;
  sex: string;
  civilStatus?: CivilStatus;
  address?: string;
  contactNumber?: string;
  chiefComplaint: string;
  allergies?: string;
  hasRequestSlip?: boolean;
  priorityLane: PriorityLane;
  priorityVerification?: PriorityVerification;
  paymentType: PaymentType;
  hmoProvider?: string;
  hmoNo?: string;
  philhealthPin?: string;
  employerName?: string;
  roomPreference?: RoomPreference;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactNumber?: string;
  guardianFullName?: string;
  guardianRelationship?: GuardianRelationship;
  guardianContactNumber?: string;
  guardianIdType?: string;
  consentGiven: boolean;
  status: AppointmentStatus;
  department?: string;
  queueNumber?: string;
  assignedRoom?: string;
  estimatedWaitMinutes?: number;
  patientsAhead?: number;
  queuePosition?: number;
  completedTime?: string;
  assignedDoctor?: string;
}

export interface CreatePatientInput {
  patientId?: string;
  respondentRole: RespondentRole;
  visitPurpose: VisitPurpose;
  fullName: string;
  identityUnknown?: boolean;
  dob?: string;
  age: number;
  sex: string;
  civilStatus?: CivilStatus;
  address?: string;
  contactNumber?: string;
  chiefComplaint: string;
  allergies?: string;
  symptomDuration?: string;
  symptomSeverity?: number;
  medicalHistory?: string;
  existingConditions?: string;
  currentMedications?: string;
  hasRequestSlip?: boolean;
  priorityLane: PriorityLane;
  priorityIdNumber?: string;
  paymentType: PaymentType;
  hmoProvider?: string;
  hmoNo?: string;
  philhealthPin?: string;
  employerName?: string;
  roomPreference?: RoomPreference;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactNumber?: string;
  guardianFullName?: string;
  guardianRelationship?: GuardianRelationship;
  guardianContactNumber?: string;
  guardianIdType?: string;
  signatureData?: string;
  consentGiven: boolean;
  status?: AppointmentStatus;
  queueNumber?: string;
  assignedDoctor?: string;
  assignedRoom?: string;
  estimatedWaitMinutes?: number;
}

export interface PublicPatient {
  patientId: string;
  fullName: string;
  status: AppointmentStatus;
  visitPurpose?: VisitPurpose;
  department?: string;
  priorityLane?: PriorityLane;
  priorityVerification?: PriorityVerification;
  queueNumber?: string;
  queuePosition?: number;
  assignedRoom?: string;
  estimatedWaitMinutes?: number;
  patientsAhead?: number;
  completedTime?: string;
  assignedDoctor?: string;
  /** Provisional or staff-validated triage level (1 = most urgent). */
  triageLevel?: number;
  /** Patient-sent signal: they arrived, or are running late. */
  presenceSignal?: PresenceSignal;
  /** True once the patient has rated this visit. */
  hasFeedback?: boolean;
  /** Where the wait estimate came from, so the page can say "about". */
  waitIsLearned?: boolean;
  /** Station reception called the patient to (only while at reception). */
  receptionStation?: string;
  /** When reception last called the patient; changes on every re-call. */
  receptionCalledAt?: string;
}

export type PresenceSignal = "ARRIVED" | "RUNNING_LATE" | "READY";
