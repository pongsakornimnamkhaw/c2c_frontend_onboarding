import type { Metadata } from "next";
import Documents from "@/components/employee/Documents";

export const metadata: Metadata = { title: "เอกสารของฉัน | FirstDay" };
export default function Page() {
  return <Documents />;
}
