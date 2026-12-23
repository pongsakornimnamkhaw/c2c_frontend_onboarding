"use client";
import Check from "@mui/icons-material/CheckCircleRounded";
import Lock from "@mui/icons-material/LockClockOutlined";
import s from "@/components/hr/hr.module.css";
import p from "@/components/portal/portal.module.css";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  addDays,
  benefitsFor,
  daysBetween,
  employees,
  probationDays,
  probationDue,
} from "@/mocks/onboarding";
import { useOnboarding, useViewer } from "@/services/onboarding";

export default function Benefits() {
  const { evaluations } = useOnboarding();
  const { employeeId } = useViewer();
  const me = employees.find((e) => e.id === employeeId) ?? employees[0];
  const due = probationDue(me);
  const day = daysBetween(me.start, demoDate) + 1;
  const started = day >= 1;
  const evaluated = evaluations.some((e) => e.employeeId === me.id);
  const list = benefitsFor(me);
  const groups = [
    {
      title: "ใช้ได้ตั้งแต่วันเริ่มงาน",
      from: me.start,
      items: list.filter((b) => b.from === "start"),
    },
    {
      title: "ใช้ได้หลังผ่านทดลองงาน",
      from: addDays(due, 1),
      items: list.filter((b) => b.from === "probation"),
    },
  ];

  // พนักงานเห็นเพียงว่าส่งผลแล้วหรือยัง ผลและคะแนนจะแจ้งผ่าน HR (ตามสิทธิ์การเข้าถึง)
  const status = evaluated
    ? "หัวหน้างานส่งผลประเมินแล้ว รอ HR แจ้งผลอย่างเป็นทางการ"
    : started
      ? `อยู่ระหว่างทดลองงาน วันที่ ${Math.min(day, probationDays)} จาก ${probationDays} วัน`
      : `ยังไม่เริ่มงาน อีก ${1 - day} วัน`;
  const percent = evaluated
    ? 100
    : Math.min(100, Math.max(0, (100 * day) / probationDays));

  return (
    <>
      <h1 className={s.heading}>สวัสดิการและทดลองงาน</h1>
      <section className={p.card} aria-label="สถานะทดลองงาน">
        <h2>สถานะทดลองงาน</h2>
        <p className={p.lead} style={{ margin: "0 0 12px" }}>
          {status}
        </p>
        <span className={p.bar} data-complete={evaluated}>
          <span style={{ width: `${percent}%` }} />
        </span>
        <div className={p.facts} style={{ marginTop: 14 }}>
          <span>เริ่มงาน</span>
          <b>{dateTH(me.start)}</b>
          <span>ครบกำหนดประเมิน</span>
          <b>
            {dateTH(due)} (วันที่ {probationDays})
          </b>
          <span>ผู้ประเมิน</span>
          <b>
            {me.manager.name} · {me.manager.job}
          </b>
        </div>
      </section>

      {groups.map((g) => {
        const open = g.from <= demoDate;
        return (
          <section className={s.panel} key={g.title} style={{ marginTop: 18 }}>
            <div className={s.tools}>
              <h2>
                {g.title} <span>{g.items.length}</span>
              </h2>
              <small className={p.due}>
                {open ? "ใช้สิทธิ์ได้แล้ว" : `เริ่ม ${dateTH(g.from)}`}
              </small>
            </div>
            {g.items.map((b) => (
              <div className={p.check} key={b.id}>
                {open ? <Check color="success" /> : <Lock color="disabled" />}
                <span>
                  <strong>{b.name}</strong>
                  <small>{b.detail}</small>
                </span>
              </div>
            ))}
            {!g.items.length && (
              <div className={s.empty}>ไม่มีสิทธิ์ในกลุ่มนี้สำหรับตำแหน่งของคุณ</div>
            )}
          </section>
        );
      })}
      <p className={p.footnote}>
        แสดงเฉพาะสิทธิ์ของพนักงาน{me.employment} · {me.site}{" "}
        ข้อมูลสวัสดิการเป็นข้อมูลจำลองเพื่อการสาธิต ไม่ใช่นโยบายจริงของบริษัท
      </p>
    </>
  );
}
