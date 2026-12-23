import type { Metadata } from "next";
import Benefits from "@/components/employee/Benefits";

export const metadata: Metadata = { title: "สวัสดิการและทดลองงาน | FirstDay" };
export default function Page() {
  return <Benefits />;
}
