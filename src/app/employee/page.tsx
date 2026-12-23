import type { Metadata } from "next";
import Journey from "@/components/employee/Journey";

export const metadata: Metadata = { title: "เส้นทางเริ่มงาน | FirstDay" };
export default function Page() {
  return <Journey />;
}
