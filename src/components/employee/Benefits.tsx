"use client";
import Check from "@mui/icons-material/CheckCircleRounded";
import Lock from "@mui/icons-material/LockClockOutlined";
import { useState } from "react";
import s from "@/components/hr/hr.module.css";
import p from "@/components/portal/portal.module.css";
import ReviewForm from "@/components/portal/ReviewForm";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  type Checkpoint,
  checkpoints,
  daysBetween,
  employmentLabel,
  probationDue,
  probationLength,
} from "@/mocks/onboarding";
import {
  type Actor,
  checkpointDue,
  submitSelfReview,
  useBenefits,
  useOnboarding,
  usePlan,
  useViewer,
  visibleReviews,
} from "@/services/onboarding";

export default function Benefits() {
  const { evaluations, reviews, people } = useOnboarding();
  const { employees } = people;
  const { employeeId } = useViewer();
  const me = employees.find((e) => e.id === employeeId) ?? employees[0];
  const due = probationDue(me, evaluations);
  const total = probationLength(me, due);
  const plan = usePlan(me.id);
  const day = daysBetween(me.start, demoDate) + 1;
  const started = day >= 1;
  const latest = evaluations.filter((e) => e.employeeId === me.id).at(-1);
  // ขยายเวลาแล้ว = ทดลองงานต่อจนถึงวันครบกำหนดใหม่
  const extended = !!latest?.confirmed && latest.result === "extend";
  const decided = plan.closed || (!!latest && !extended);
  // GET /api/me/benefits: แสดงเฉพาะสิทธิ์ที่มีกฎรองรับตามประเภทการจ้าง
  const list = useBenefits(me.id);
  // ประเมินตัวเอง (G5): เห็นเฉพาะคำตอบของตัวเอง
  const actor: Actor = { role: "employee", employeeId: me.id, name: me.name };
  const mine = visibleReviews(reviews, evaluations, me.id, "employee");
  const sent = (c: Checkpoint) => mine.find((r) => r.checkpoint === c);
  const [picked, setPicked] = useState<Checkpoint | null>(null);
  // สลับคนที่สาธิตแล้วกลับไปรอบที่ยังไม่ส่ง
  const [pickedFor, setPickedFor] = useState(me.id);
  if (pickedFor !== me.id) {
    setPickedFor(me.id);
    setPicked(null);
  }
  const round = picked ?? checkpoints.find((c) => !sent(c.id))?.id ?? "final";
  const groups = [
    { title: "ใช้สิทธิ์ได้แล้ว", items: list.filter((b) => b.eligible) },
    { title: "สิทธิ์ที่จะได้รับ", items: list.filter((b) => !b.eligible) },
  ];

  // พนักงานเห็นเพียงความคืบหน้า ผลและคะแนนจะแจ้งผ่าน HR หลังยืนยัน (ตามสิทธิ์การเข้าถึง)
  const status = decided
    ? plan.closed || latest?.confirmed
      ? "HR ยืนยันผลประเมินแล้ว ติดต่อ HR เพื่อรับแจ้งผลอย่างเป็นทางการ"
      : "หัวหน้างานส่งผลประเมินแล้ว รอ HR ยืนยัน"
    : started
      ? `อยู่ระหว่างทดลองงาน ${extended ? " (ขยายเวลา)" : ""} วันที่ ${Math.min(day, total)} จาก ${total} วัน`
      : `ยังไม่เริ่มงาน อีก ${1 - day} วัน`;
  const percent = decided
    ? 100
    : Math.min(100, Math.max(0, (100 * day) / total));

  return (
    <>
      <h1 className={s.heading}>สวัสดิการและทดลองงาน</h1>
      <section className={p.card} aria-label="สถานะทดลองงาน">
        <h2>สถานะทดลองงาน</h2>
        <p className={p.lead} style={{ margin: "0 0 12px" }}>
          {status}
        </p>
        <span className={p.bar} data-complete={decided}>
          <span style={{ width: `${percent}%` }} />
        </span>
        <div className={p.facts} style={{ marginTop: 14 }}>
          <span>เริ่มงาน</span>
          <b>{dateTH(me.start)}</b>
          <span>ครบกำหนดประเมิน</span>
          <b>
            {dateTH(due)} (วันที่ {total})
          </b>
          <span>ผู้ประเมิน</span>
          <b>
            {me.manager.name}
            {me.manager.job && ` · ${me.manager.job}`}
          </b>
        </div>
      </section>

      <section
        className={p.card}
        aria-label="ประเมินตัวเอง"
        style={{ marginTop: 18 }}
      >
        <h2>ประเมินตัวเอง</h2>
        <p className={p.lead} style={{ margin: "0 0 12px" }}>
          ให้คะแนนตัวเอง 4 หัวข้อในแต่ละรอบ เพื่อคุยกับหัวหน้าว่าเห็นตรงกันไหม
        </p>
        <fieldset className={p.chips} aria-label="รอบประเมินตัวเอง">
          {checkpoints.map((c) => (
            <button
              type="button"
              key={c.id}
              aria-pressed={round === c.id}
              onClick={() => setPicked(c.id)}
            >
              {c.label} <span>{sent(c.id) ? "ส่งแล้ว" : "ยังไม่ส่ง"}</span>
            </button>
          ))}
        </fieldset>
        <ReviewForm
          key={`${me.id}-${round}`}
          mode="self"
          checkpoint={round}
          due={checkpointDue(me, round, evaluations)}
          review={sent(round)}
          onSubmit={(input) => submitSelfReview(round, input, actor)}
        />
      </section>

      {groups.map((g) => (
        <section className={s.panel} key={g.title} style={{ marginTop: 18 }}>
          <div className={s.tools}>
            <h2>
              {g.title} <span>{g.items.length}</span>
            </h2>
          </div>
          {g.items.map((b) => (
            <div className={p.check} key={b.name}>
              {b.eligible ? (
                <Check color="success" />
              ) : (
                <Lock color="disabled" />
              )}
              <span>
                <strong>{b.name}</strong>
                <small>{b.description}</small>
              </span>
              <small className={p.due}>
                {b.eligible ? "ใช้ได้ตั้งแต่ " : "เริ่ม "}
                {dateTH(b.eligibleFrom)}
                {b.eligibleAfterDays > 0 &&
                  ` (หลังเริ่มงาน ${b.eligibleAfterDays} วัน)`}
              </small>
            </div>
          ))}
          {!g.items.length && <div className={s.empty}>ไม่มีรายการในกลุ่มนี้</div>}
        </section>
      ))}
      <p className={p.footnote}>
        แสดงเฉพาะสิทธิ์ของพนักงาน
        {me.employment
          ? employmentLabel[me.employment]
          : "ตามประเภทการจ้างของคุณ"}{" "}
        ข้อมูลสวัสดิการเป็นข้อมูลจำลองเพื่อการสาธิต ไม่ใช่นโยบายจริงของบริษัท
      </p>
    </>
  );
}
