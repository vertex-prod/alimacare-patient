import { NextResponse, after } from "next/server";
import { notifyQueueChanges } from "@/lib/push";
import {
  archivePatient,
  getPatientById,
  updatePatientDetails,
} from "@/lib/patient-repo";
import { errorResponse, readJsonBody } from "@/lib/errors";
import { parsePatientPatch, parseUuid } from "@/lib/validation";
import { requireRoles } from "@/lib/api-auth";
import type { PublicPatient } from "@/lib/types";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * The status page is public, so it only receives the fields it displays.
 * Contact details and other PHI stay behind authenticated staff endpoints.
 */
function toPublicPatient(patient: PublicPatient): PublicPatient {
  return {
    patientId: patient.patientId,
    fullName: patient.fullName,
    status: patient.status,
    visitPurpose: patient.visitPurpose,
    department: patient.department,
    priorityLane: patient.priorityLane,
    priorityVerification: patient.priorityVerification,
    queueNumber: patient.queueNumber,
    queuePosition: patient.queuePosition,
    assignedDoctor: patient.assignedDoctor,
    assignedRoom: patient.assignedRoom,
    patientsAhead: patient.patientsAhead,
    estimatedWaitMinutes: patient.estimatedWaitMinutes,
    completedTime: patient.completedTime,
    presenceSignal: patient.presenceSignal,
    hasFeedback: patient.hasFeedback,
    waitIsLearned: patient.waitIsLearned,
    receptionStation: patient.receptionStation,
    receptionCalledAt: patient.receptionCalledAt,
  };
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id: rawId } = await params;
    const id = parseUuid(rawId, "patient");
    const patient = await getPatientById(id);

    if (!patient) {
      return NextResponse.json({ error: "Patient not found." }, { status: 404 });
    }

    return NextResponse.json(toPublicPatient(patient), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireRoles(["ADMIN", "RECEPTION"]);
    if (!auth.ok) return auth.response;

    const { id: rawId } = await params;
    const id = parseUuid(rawId, "patient");
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    const patch = parsePatientPatch(body);

    if (patch.disposition) {
      await archivePatient(auth.staff.db, id, patch.disposition);
    } else if (patch.details) {
      await updatePatientDetails(auth.staff.db, id, patch.details);
    }
    after(() => notifyQueueChanges());

    const patient = await getPatientById(id);
    if (!patient) {
      return NextResponse.json({ error: "Patient not found." }, { status: 404 });
    }

    return NextResponse.json(patient, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const auth = await requireRoles(["ADMIN", "RECEPTION"]);
    if (!auth.ok) return auth.response;

    const { id: rawId } = await params;
    const id = parseUuid(rawId, "patient");
    await archivePatient(auth.staff.db, id, "ARCHIVED");
    after(() => notifyQueueChanges());

    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
