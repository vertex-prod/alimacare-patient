import type { Metadata } from "next";

import { IntakeFlow } from "@/components/patient/IntakeFlow";

export const metadata: Metadata = {
  title: "Book an appointment — AlimaCare",
  description:
    "Complete the same intake as a walk-in, then choose a doctor, date, and time.",
};

export default function AppointmentPage() {
  return <IntakeFlow mode="appointment" />;
}
