"use client";
// หน้าแรกและหน้าเข้าระบบของพนักงานใหม่
// พนักงานใหม่ยังไม่มีอีเมลบริษัท จึงเข้าด้วยลิงก์ใช้ครั้งเดียวที่ส่งไปอีเมลส่วนตัว (POST /api/auth/magic-link/*)
import { Alert, Button, TextField } from "@mui/material";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiMode } from "@/lib/dataSource";
import { requestMagicLink, verifyMagicLink } from "@/services/api";
import p from "./portal.module.css";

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
      </div>
    </main>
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
    </Frame>
  );
}

/** ให้กดเข้าเอง ไม่ใช้ลิงก์ทันทีที่เปิดหน้า เพราะโปรแกรมตรวจอีเมลอาจเปิดลิงก์ก่อนเจ้าของ */
export function VerifyLink({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState(
    token ? "" : "ลิงก์ไม่สมบูรณ์ กรุณาเปิดจากอีเมลอีกครั้ง",
  );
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
