"use client";
// แม่แบบที่ Backend ใช้สร้างแผนจริง (GET /api/hr/templates) หน้านี้อ่านอย่างเดียว
import { Alert, CircularProgress } from "@mui/material";
import { useEffect, useState } from "react";
import p from "@/components/portal/portal.module.css";
import { employmentLabel, owners, phases } from "@/mocks/onboarding";
import { type LiveTemplate, loadTemplates } from "@/services/api";
import s from "./hr.module.css";

const offsetText = (days: number) =>
  days === 0
    ? "วันเริ่มงาน"
    : days < 0
      ? `ก่อนเริ่มงาน ${-days} วัน`
      : `วันที่ ${days + 1}`;

export default function LiveTemplates() {
  const [rows, setRows] = useState<LiveTemplate[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    loadTemplates().then(setRows, (e: Error) => setError(e.message));
  }, []);
  return (
    <>
      <h1 className={s.heading}>แม่แบบงาน</h1>
      <p className={p.lead}>
        เมื่อ Manpower ส่งพนักงานใหม่เข้ามา ระบบใช้แม่แบบนี้สร้างงานให้ทุกฝ่าย
        พร้อมคำนวณวันครบกำหนดจากวันเริ่มงาน
      </p>
      {error && <Alert severity="error">{error}</Alert>}
      {!rows && !error && (
        <output className={p.loading}>
          <CircularProgress size={22} /> กำลังโหลดแม่แบบ
        </output>
      )}
      {rows
        ?.filter((t) => t.isActive)
        .map((t) => (
          <section className={s.panel} key={t.id}>
            <div className={s.tools}>
              <h2>
                {t.name} <span>{t.tasks.length}</span>
              </h2>
              <small>
                พนักงาน{employmentLabel[t.employmentType]} · ฉบับที่ {t.version}
                {t.hasProbation && ` · ทดลองงาน ${t.probationDays} วัน`}
              </small>
            </div>
            <div style={{ padding: "0 22px 22px" }}>
              {phases.map((ph) => (
                <div key={ph.id} className={p.group}>
                  <h3>{ph.label}</h3>
                  {t.tasks
                    .filter((x) => x.stage === ph.id)
                    .map((x) => (
                      <div className={p.check} key={x.id}>
                        <span>
                          <strong>{x.title}</strong>
                          {x.isBlocking && (
                            <span className={p.badge} data-tone="req">
                              ต้องพร้อมก่อนวันแรก
                            </span>
                          )}
                          {x.siteOnly && (
                            <span className={p.badge}>เฉพาะไซต์</span>
                          )}
                          {!x.isMandatory && (
                            <span className={p.badge}>ไม่บังคับ</span>
                          )}
                          <small>{owners[x.owner]}</small>
                        </span>
                        <small className={p.due}>
                          {offsetText(x.offsetDays)}
                        </small>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </section>
        ))}
    </>
  );
}
