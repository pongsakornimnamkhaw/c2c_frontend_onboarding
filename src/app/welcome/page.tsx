import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyLink } from "@/components/portal/Welcome";

export const metadata: Metadata = {
  title: "เข้าใช้งาน | FirstDay",
  referrer: "no-referrer",
};
type Props = { searchParams: Promise<{ token?: string | string[] }> };
async function Token({ searchParams }: Props) {
  const { token } = await searchParams;
  return <VerifyLink token={typeof token === "string" ? token : ""} />;
}
export default function Page(props: Props) {
  return (
    <Suspense>
      <Token {...props} />
    </Suspense>
  );
}
