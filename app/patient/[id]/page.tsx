import { Suspense } from "react";
import { PatientStatusClient } from "@/components/patient/PatientStatusClient";
import { StatusSkeleton } from "@/components/patient/StatusSkeleton";

async function PatientStatusLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PatientStatusClient patientId={id} />;
}

export default function PatientStatusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // With Cache Components, `params` must be awaited inside a Suspense
  // boundary so the rest of the route can prerender.
  return (
    <Suspense fallback={<StatusSkeleton />}>
      <PatientStatusLoader params={params} />
    </Suspense>
  );
}
