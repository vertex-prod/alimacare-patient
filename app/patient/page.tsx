import type { Metadata } from "next";

import { IntakeFlow } from "@/components/patient/IntakeFlow";

export const metadata: Metadata = {
  title: "Walk-in intake — AlimaCare",
  description:
    "Register for today's hospital visit with the AlimaCare walk-in intake form.",
};

export default function PatientPage() {
  return <IntakeFlow mode="walk_in" />;
}
