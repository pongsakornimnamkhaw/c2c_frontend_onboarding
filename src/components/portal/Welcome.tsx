"use client";
// หน้าแรกและหน้าเข้าระบบ
// พนักงานบริษัทเข้าด้วย SSO (GET /api/auth/login) เมื่อเปิด NEXT_PUBLIC_AUTH=sso
// พนักงานใหม่ยังไม่มีอีเมลบริษัท จึงเข้าด้วยลิงก์ใช้ครั้งเดียวที่ส่งไปอีเมลส่วนตัว (POST /api/auth/magic-link/*)
import { Alert, Button, TextField } from "@mui/material";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiMode, ssoMode } from "@/lib/dataSource";
import {
  loadMe,
  requestMagicLink,
  verifyMagicLink,
  viewsOf,
} from "@/services/api";
import p from "./portal.module.css";
import { homeOf } from "./ViewSwitcher";

const messageOf = (e: unknown) =>
  e instanceof Error ? e.message : "เกิดข้อผิดพลาด กรุณาลองใหม่";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className={p.entry}>
      <div className={p.entryCard}>
        <Image
          src="/firstday/supalai.svg"
          alt="Supalai"
          width={128}
          height={30}
          priority
        />
        {children}
        <Button component={Link} href="/help">
          ช่วยเหลือการเข้าใช้งาน
        </Button>
      </div>
    </main>
  );
}

const noPage = "บัญชีนี้ยังไม่มีงานในระบบ Onboarding กรุณาติดต่อฝ่ายบุคคล";
/** ค่าที่ Backend ส่งกลับมาใน ?sso= เมื่อเข้าไม่สำเร็จ */
const ssoErrors: Record<string, string> = {
  failed: "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่",
  "no-access": noPage,
};
function CompanyLogin() {
  const router = useRouter();
  const [error, setError] = useState("");
  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get("sso");
    if (reason) setError(ssoErrors[reason] ?? ssoErrors.failed);
    // เข้าระบบอยู่แล้ว หรือเพิ่งกลับมาจาก Authentik ให้ไปหน้าของตัวเอง
    loadMe().then(
      (me) => {
        const [view] = viewsOf(me);
        if (view) router.replace(homeOf(view));
        else setError(noPage);
      },
      () => {},
    );
  }, [router]);
  return (
    <div className={p.form}>
      <h2>พนักงานบริษัท</h2>
      {error && <Alert severity="error">{error}</Alert>}
      {/* ลิงก์ธรรมดา ไม่ใช่ next/link เพราะต้องออกจากเว็บไป Authentik */}
      <Button
        href={`/api/auth/login${error === noPage ? "?switchAccount=true" : ""}`}
        variant="contained"
      >
        {error === noPage ? "เข้าสู่ระบบด้วยบัญชีอื่น" : "เข้าสู่ระบบด้วยบัญชีบริษัท"}
      </Button>
    </div>
  );
}

function DemoViews() {
  return (
    <>
      <h2>เลือกมุมมองสำหรับสาธิต</h2>
      <div className={p.entryLinks}>
        {[
          ["/hr/dashboard", "HR"],
          ["/team", "ฝ่ายสนับสนุน"],
          ["/manager", "หัวหน้างาน"],
          ["/employee", "พนักงานใหม่"],
        ].map(([href, label]) => (
          <Button key={href} component={Link} href={href} variant="outlined">
            {label}
          </Button>
        ))}
      </div>
      <p className={p.footnote}>
        ระบบจริงจะให้พนักงานบริษัทเข้าด้วยบัญชีเดียวกับระบบอื่น (SSO)
        และเห็นเฉพาะหน้าที่ตัวเองมีสิทธิ์
      </p>
    </>
  );
}

export function Home() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Frame>
      <h1>FirstDay</h1>
      <p className={p.lead}>
        ดูแลพนักงานใหม่ตั้งแต่ตอบรับเข้าทำงานจนผ่านทดลองงาน ให้วันแรกพร้อมทุกอย่าง
      </p>
      {ssoMode && <CompanyLogin />}
      {apiMode && (
        <form
          className={p.form}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              await requestMagicLink(email.trim());
              setSent(true);
            } catch (reason) {
              setError(messageOf(reason));
            }
            setBusy(false);
          }}
        >
          <h2>พนักงานใหม่</h2>
          {sent ? (
            <Alert severity="success">
              ถ้าอีเมลนี้อยู่ในระบบ ลิงก์เข้าใช้งานจะไปถึงภายในไม่กี่นาที
              ลิงก์ใช้ได้ครั้งเดียวและหมดอายุใน 15 นาที
            </Alert>
          ) : (
            <>
              <TextField
                required
                type="email"
                label="อีเมลส่วนตัวที่ให้ไว้ตอนสมัครงาน"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {error && <Alert severity="error">{error}</Alert>}
              <Button type="submit" variant="contained" disabled={busy}>
                ส่งลิงก์เข้าใช้งาน
              </Button>
            </>
          )}
        </form>
      )}
      {!ssoMode && <DemoViews />}
    </Frame>
  );
}

/** ให้กดเข้าเอง ไม่ใช้ลิงก์ทันทีที่เปิดหน้า เพราะโปรแกรมตรวจอีเมลอาจเปิดลิงก์ก่อนเจ้าของ */
export function VerifyLink({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Frame>
      <h1>ยินดีต้อนรับสู่ศุภาลัย</h1>
      <p className={p.lead}>
        กดเข้าใช้งานเพื่อส่งเอกสาร ดูนัดวันแรก และติดตามสิ่งที่ทีมกำลังเตรียมให้คุณ
      </p>
      {error && <Alert severity="error">{error}</Alert>}
      {error ? (
        <Button component={Link} href="/" variant="outlined">
          ขอลิงก์ใหม่
        </Button>
      ) : (
        <Button
          variant="contained"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await verifyMagicLink(token);
              // แทนที่ในประวัติ ไม่ให้โทเคนค้างในแถบที่อยู่
              router.replace("/employee");
            } catch (reason) {
              setError(messageOf(reason));
              setBusy(false);
            }
          }}
        >
          เข้าใช้งาน
        </Button>
      )}
    </Frame>
  );
}
