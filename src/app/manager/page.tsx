import type { Metadata } from "next";
import TeamBoard from "@/components/manager/TeamBoard";

export const metadata: Metadata = { title: "ทีมของฉัน | FirstDay" };
export default function Page() {
  return <TeamBoard />;
}
