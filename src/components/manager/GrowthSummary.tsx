"use client";
// หน้าพัฒนาการ: 4 หัวข้อ × 3 รอบ ก่อนตัดสินผ่านทดลองงาน (TEAM_PLAN งาน G6)
// บอกว่าหัวข้อไหนดีขึ้น เท่าเดิม หรือลดลง และเรื่องที่ตกลงพัฒนาไว้ได้ผลหรือไม่
// ใช้ทั้งหัวหน้า (ReviewTab) และ HR (HireReview) · สิทธิ์การเห็นมาจาก visibleReviews
import p from "@/components/portal/portal.module.css";
import {
  type Checkpoint,
  checkpoints,
  criteria,
  type Evaluation,
  type ProgressReview,
} from "@/mocks/onboarding";
import { useOnboarding, visibleReviews } from "@/services/onboarding";

type Trend = "up" | "same" | "down";
const trendText: Record<Trend, string> = {
  up: "ดีขึ้น",
  same: "เท่าเดิม",
  down: "ลดลง",
};
const trendMark: Record<Trend, string> = { up: "▲", same: "●", down: "▼" };

/** คะแนนของหัวหน้าในแต่ละรอบ · รอบตัดสินผลใช้คะแนนจากผลประเมินทดลองงาน */
function managerScore(
  reviews: ProgressReview[],
  evaluation: Evaluation | undefined,
  round: Checkpoint,
  name: string,
) {
  if (round === "final" && evaluation)
    return evaluation.criteria.find((c) => c.name === name)?.score;
  return reviews
    .find((r) => r.checkpoint === round && r.reviewer === "manager")
    ?.criteria.find((c) => c.name === name)?.score;
}
const selfScore = (
  reviews: ProgressReview[],
  round: Checkpoint,
  name: string,
) =>
  reviews
    .find((r) => r.checkpoint === round && r.reviewer === "self")
    ?.criteria.find((c) => c.name === name)?.score;

function trendOf(values: (number | undefined)[]): Trend | null {
  const known = values.filter((v): v is number => v !== undefined);
  if (known.length < 2) return null;
  const [before, after] = known.slice(-2);
  return after > before ? "up" : after < before ? "down" : "same";
}

export default function GrowthSummary({
  employeeId,
  viewer,
}: {
  employeeId: string;
  viewer: "manager" | "hr";
}) {
  const { reviews, evaluations } = useOnboarding();
  const seen = visibleReviews(reviews, evaluations, employeeId, viewer);
  const evaluation = evaluations
    .filter((e) => e.employeeId === employeeId)
    .at(-1);
  if (!seen.length && !evaluation?.criteria.some((c) => c.score))
    return (
      <p className={p.lead}>
        ยังไม่มีผลประเมินระหว่างทาง จะเห็นพัฒนาการหลังประเมินรอบวันที่ 45
      </p>
    );

  const rows = criteria.map((name) => {
    const values = checkpoints.map((c) =>
      managerScore(seen, evaluation, c.id, name),
    );
    return { name, values, trend: trendOf(values) };
  });
  const count = (t: Trend) => rows.filter((r) => r.trend === t).length;
  // เรื่องที่ตกลงพัฒนาในรอบหนึ่ง เทียบคะแนนหัวข้อนั้นกับรอบถัดไป
  const focus = checkpoints.flatMap((c, i) =>
    (
      seen.find((r) => r.checkpoint === c.id && r.reviewer === "manager")
        ?.focus ?? []
    ).map((f) => {
      const next = checkpoints[i + 1];
      const before = managerScore(seen, evaluation, c.id, f.criterion);
      const after = next
        ? managerScore(seen, evaluation, next.id, f.criterion)
        : undefined;
      return { ...f, from: c.label, next: next?.label, before, after };
    }),
  );

  return (
    <section className={p.growth} aria-label="พัฒนาการระหว่างทดลองงาน">
      <h3>พัฒนาการระหว่างทดลองงาน</h3>
      {rows.some((r) => r.trend) && (
        <p className={p.lead} style={{ margin: "0 0 8px" }}>
          เทียบ 2 รอบล่าสุดที่หัวหน้าให้คะแนน: ดีขึ้น <b>{count("up")}</b> หัวข้อ · เท่าเดิม{" "}
          <b>{count("same")}</b> · ลดลง <b>{count("down")}</b>
        </p>
      )}
      <div className={p.tableWrap}>
        <table>
          <thead>
            <tr>
              <th scope="col">หัวข้อ</th>
              {checkpoints.map((c) => (
                <th scope="col" key={c.id}>
                  {c.label}
                </th>
              ))}
              <th scope="col">แนวโน้ม</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                {checkpoints.map((c, i) => {
                  const own = selfScore(seen, c.id, r.name);
                  return (
                    <td key={c.id}>
                      {r.values[i] ? <b>{r.values[i]}/5</b> : "–"}
                      {own !== undefined && <small>ตัวเอง {own}/5</small>}
                    </td>
                  );
                })}
                <td>
                  {r.trend ? (
                    <span className={p.trend} data-trend={r.trend}>
                      {trendMark[r.trend]} {trendText[r.trend]}
                    </span>
                  ) : (
                    <small>ยังเทียบไม่ได้</small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={p.footnote}>
        ตัวเลขหนาคือคะแนนจากหัวหน้า “ตัวเอง” คือคะแนนที่พนักงานให้ตัวเอง
        {viewer === "manager" && " (เห็นได้หลังหัวหน้าส่งรอบนั้นแล้ว)"}
      </p>
      {focus.length > 0 && (
        <>
          <h3>เรื่องที่ตกลงพัฒนาไว้</h3>
          {focus.map((f) => {
            const result =
              f.after === undefined || f.before === undefined
                ? `รอผล${f.next ?? "รอบถัดไป"}`
                : f.after > f.before
                  ? `ได้ผล: ${f.before} → ${f.after}`
                  : f.after === f.before
                    ? `ยังเท่าเดิม: ${f.before} → ${f.after}`
                    : `ลดลง: ${f.before} → ${f.after}`;
            return (
              <div className={p.check} key={f.from + f.criterion + f.action}>
                <span>
                  <strong>
                    {f.criterion} · ตกลงไว้{f.from}
                  </strong>
                  <small>
                    {f.action}
                    {f.helper && ` · ผู้ช่วย ${f.helper}`}
                  </small>
                </span>
                <span
                  className={p.trend}
                  data-trend={
                    f.after === undefined || f.before === undefined
                      ? undefined
                      : f.after > f.before
                        ? "up"
                        : f.after === f.before
                          ? "same"
                          : "down"
                  }
                >
                  {result}
                </span>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
