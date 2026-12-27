import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { VerifyLink } from "@/components/portal/Welcome";

export const metadata: Metadata = {
  title: "เข้าใช้งาน | FirstDay",
  referrer: "no-referrer",
};
type Props = { searchParams: Promise<{ token?: string | string[] }> };
async function Token({ searchParams }: Props) {
  const { token } = await searchParams;
  // อีเมลเตือนลิงก์มาที่นี่โดยไม่มีโทเคน ให้ไปหน้าขอลิงก์เข้าใช้งาน
  if (typeof token !== "string" || !token) redirect("/");
  return <VerifyLink token={token} />;
}
export default function Page(props: Props) {
  return (
    <Suspense>
      <Token {...props} />
    </Suspense>
  );
}
