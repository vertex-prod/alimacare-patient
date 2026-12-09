"use client";

import { TurnAlertBanner, useTurnAlert } from "@/components/patient/TurnAlert";
import { TicketActions } from "@/components/patient/TicketActions";
import { FeedbackCard } from "@/components/patient/FeedbackCard";
import { StatusSkeleton } from "@/components/patient/StatusSkeleton";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import { Hourglass, CheckCircle, ArrowLeft } from "lucide-react";
import { departmentLabel } from "@/lib/intake-labels";
import type { AppointmentStatus, PublicPatient } from "@/lib/types";

const TERMINAL_STATUSES: AppointmentStatus[] = [
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "ARCHIVED",
];

export function PatientStatusClient({ patientId }: { patientId: string }) {
  const router = useRouter();
  const { t } = useI18n();

  const [patient, setPatient] = useState<PublicPatient | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let interval: ReturnType<typeof setInterval> | undefined;

    const fetchPatient = async () => {
      try {
        const response = await fetch(`/api/patient/${patientId}`, {
          cache: "no-store",
        });

        if (response.status === 404) {
          if (!cancelled) {
            setNotFound(true);
            setLoading(false);
            if (interval) {
              clearInterval(interval);
              interval = undefined;
            }
          }
          return;
        }

        if (!response.ok) {
          throw new Error("Could not load your status.");
        }

        const data = (await response.json()) as PublicPatient;
        if (cancelled) return;

        setPatient(data);
        setNotFound(false);
        setError(null);
        setLoading(false);

        if (TERMINAL_STATUSES.includes(data.status) && interval) {
          clearInterval(interval);
          interval = undefined;
        }
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Could not load your status right now."
        );
        setLoading(false);
      }
    };

    fetchPatient();
    interval = setInterval(fetchPatient, 5_000);

    return () => {
      cancelled = true;
      if (interval) clearInterval(interval);
    };
  }, [patientId, reloadKey]);

  const turnAlert = useTurnAlert(
    patient?.status,
    patient?.patientsAhead,
    patientId,
    { station: patient?.receptionStation, calledAt: patient?.receptionCalledAt }
  );

  if (loading) {
    return <StatusSkeleton label={t("loading")} />;
  }

  if (notFound) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4">
        <Card className="p-6 text-center">
          <p className="text-red-600">{t("notFound")}</p>
          <Button onClick={() => router.push("/patient")} className="mt-4">
            {t("goRegistration")}
          </Button>
        </Card>
      </main>
    );
  }

  if (!patient) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-4">
        <Card className="p-6 text-center">
          <p className="text-red-600">
            {error ?? t("loadFailed")}
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <Button onClick={() => setReloadKey((key) => key + 1)}>
              {t("tryAgain")}
            </Button>
            <Button onClick={() => router.push("/patient")} variant="outline">
              {t("goRegistration")}
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  const currentStatus = t(`st_${patient.status}` as MessageKey);
  const hasQueue = Boolean(patient.queueNumber);
  const positionLabel =
    patient.queuePosition === 0
      ? t("nowServing")
      : patient.queuePosition !== undefined
        ? String(patient.queuePosition)
        : "—";

  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <Card className="p-6">
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">
              {patient.fullName}
            </h2>
            <p className="text-sm text-gray-500">
              {t("patientId")}: {patient.patientId}
            </p>
          </div>

          {error && (
            <p className="mb-4 rounded-lg bg-orange-light px-3 py-2 text-sm text-orange-dark">
              {error} {t("retrying")}
            </p>
          )}

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">{t("status")}</span>
              <StatusBadge status={patient.status} />
            </div>

            {patient.visitPurpose && (
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium text-gray-700">
                  {t("visitType")}
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {t(`visit_${patient.visitPurpose}` as MessageKey)}
                </span>
              </div>
            )}

            {patient.department && (
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-sm font-medium text-gray-700">
                  {t("department")}
                </span>
                <span className="text-sm font-semibold text-gray-900">
                  {departmentLabel(patient.department)}
                </span>
              </div>
            )}

            <div className="p-3 bg-medical-blue-light/30 rounded-lg text-center">
              <p className="text-medical-blue-dark font-medium">
                {currentStatus}
              </p>
            </div>

            {patient.status === "PENDING_RECEPTION" &&
              (patient.receptionStation ? (
                <div className="rounded-2xl border-2 border-medical-blue bg-medical-blue-light/40 p-5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wide text-medical-blue-dark">
                    {t("stationTitle")}
                  </p>
                  <p className="mt-1 text-3xl font-bold tracking-tight text-medical-blue-dark">
                    {patient.receptionStation}
                  </p>
                  <p className="mt-2 text-sm text-gray-600">
                    {t("stationBody")}
                  </p>
                </div>
              ) : (
                <div className="text-center py-4">
                  <Hourglass className="w-8 h-8 text-orange-500 mx-auto mb-2" />
                  <p className="text-sm text-gray-600">{t("reviewing")}</p>
                </div>
              ))}

            {hasQueue && (
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-blue-50 rounded-lg text-center">
                  <p className="text-xs text-gray-600">{t("ticketNumber")}</p>
                  <p className="text-2xl font-bold text-medical-blue">
                    {patient.queueNumber}
                  </p>
                </div>
                <div className="p-3 bg-green-50 rounded-lg text-center">
                  <p className="text-xs text-gray-600">{t("position")}</p>
                  <p className="text-2xl font-bold text-green-700">
                    {positionLabel}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg text-center">
                  <p className="text-xs text-gray-600">{t("peopleAhead")}</p>
                  <p className="text-lg font-bold text-gray-900">
                    {patient.patientsAhead ?? "—"}
                  </p>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg text-center">
                  <p className="text-xs text-gray-600">{t("estWait")}</p>
                  <p className="text-lg font-bold text-gray-900">
                    {patient.estimatedWaitMinutes !== undefined
                      ? t("minutes", { n: patient.estimatedWaitMinutes })
                      : "—"}
                  </p>
                </div>
              </div>
            )}

            {hasQueue && patient.assignedRoom && (
              <div className="p-3 bg-green-50 rounded-lg text-center">
                <p className="text-xs text-gray-600">{t("room")}</p>
                <p className="text-lg font-bold text-green-700">
                  {patient.assignedRoom}
                </p>
              </div>
            )}

            {!TERMINAL_STATUSES.includes(patient.status) && (
              <TurnAlertBanner {...turnAlert} />
            )}

            {patient.status === "CALLED" && (
              <div className="p-3 bg-green-100 rounded-lg text-center">
                <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-1" />
                <p className="text-green-800 font-medium">
                  {t("proceedToRoom", { room: patient.assignedRoom ?? "—" })}
                </p>
              </div>
            )}

            {patient.status === "ONGOING" && (
              <div className="p-3 bg-medical-blue-light/50 rounded-lg text-center">
                <p className="text-medical-blue-dark font-medium">
                  {t("st_ONGOING")}
                </p>
              </div>
            )}

            {patient.status === "CANCELLED" && (
              <p className="rounded-xl bg-gray-50 p-3 text-center text-sm text-gray-600">
                {t("cancelledMsg")}
              </p>
            )}

            <TicketActions
              patientId={patientId}
              status={patient.status}
              presenceSignal={patient.presenceSignal}
              isNext={patient.patientsAhead === 0}
              onChanged={() => setReloadKey((key) => key + 1)}
            />

            {patient.status === "COMPLETED" && (
              <FeedbackCard
                patientId={patientId}
                alreadySent={Boolean(patient.hasFeedback)}
              />
            )}

            {patient.assignedDoctor && (
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-600">{t("assignedDoctor")}</p>
                <p className="text-sm font-medium text-gray-900">
                  {patient.assignedDoctor}
                </p>
              </div>
            )}

            {patient.completedTime && (
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-600">{t("completedAt")}</p>
                <p className="text-sm font-medium text-gray-900">
                  {new Date(patient.completedTime).toLocaleString()}
                </p>
              </div>
            )}
          </div>

          <div className="mt-6 flex gap-3">
            <Button
              onClick={() => router.push("/patient")}
              variant="outline"
              className="flex-1"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t("backToRegistration")}
            </Button>
          </div>
        </Card>
      </div>
    </main>
  );
}
