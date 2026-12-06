import type { Metadata } from "next";

import { AppointmentBooking } from "@/components/patient/AppointmentBooking";

export const metadata: Metadata = {
  title: "Book an appointment — AlimaCare",
  description:
    "Choose a doctor and book an open appointment slot at AlimaCare.",
};

export default function AppointmentPage() {
  return <AppointmentBooking />;
}
