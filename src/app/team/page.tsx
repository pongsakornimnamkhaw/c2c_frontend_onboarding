import type { Metadata } from "next";
import TeamQueue from "@/components/team/TeamQueue";

export const metadata: Metadata = { title: "งานที่ได้รับมอบหมาย | FirstDay" };
export default function Page() {
  return <TeamQueue />;
}
