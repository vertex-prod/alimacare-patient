import type { Metadata } from "next";
import { Suspense } from "react";

import { ManageAppointment } from "@/components/patient/ManageAppointment";

export const metadata: Metadata = {
  title: "Manage your appointment — AlimaCare",
  description: "Look up, reschedule or cancel a booked appointment.",
};

// searchParams is runtime data, so it is read inside a Suspense boundary and
// the rest of the page can still be prerendered.
async function ManageWithReference({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;

  return <ManageAppointment initialReference={ref ?? ""} />;
}

export default function ManageAppointmentPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ManageWithReference searchParams={searchParams} />
    </Suspense>
  );
}
