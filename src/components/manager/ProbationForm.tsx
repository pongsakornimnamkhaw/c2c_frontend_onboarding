"use client";
import {
  Alert,
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Rating,
  TextField,
} from "@mui/material";
import { useId, useState } from "react";
import p from "@/components/portal/portal.module.css";
import { ReviewView } from "@/components/portal/ReviewForm";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  type Criterion,
  criteria,
  daysBetween,
  type Employee,
  type Evaluation,
  type ProbationResult,
  probationDue,
  probationLength,
  resultLabel,
} from "@/mocks/onboarding";
import {
  type Actor,
  type EvaluationInput,
  sentDecision,
  submitEvaluation,
  useOnboarding,
  wasExtended,
  whenTH,
} from "@/services/onboarding";

const scoreText = ["", "ต้องปรับปรุงมาก", "ต้องปรับปรุง", "ตามคาดหวัง", "ดี", "ดีมาก"];
const blank = (): EvaluationInput => ({
  criteria: criteria.map((name): Criterion => ({ name })),
  result: "",
  comment: "",
});

/** แบบประเมินตาม POST /api/plans/{id}/probation: ให้คะแนนครบ 4 หัวข้อ แล้วรอ HR ยืนยัน */
export default function ProbationForm({
  person,
  actor,
  evaluation,
}: {
  person: Employee;
  actor: Actor;
  evaluation?: Evaluation;
}) {
  const id = useId();
  const [form, setForm] = useState<EvaluationInput>(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { evaluations, reviews } = useOnboarding();
  const due = probationDue(person, evaluations);
  const left = daysBetween(demoDate, due);
  // ส่งรอบใหม่ได้เมื่อ HR ยืนยันผล "ขยายเวลา" แล้วเท่านั้น
  const canResubmit = !!evaluation?.confirmed && evaluation.result === "extend";

  // ส่งจากเครื่องอื่น: รู้จาก Backend ว่าส่งแล้ว แต่ไม่รู้ผลที่เลือก
  const sent = evaluation ? undefined : sentDecision(reviews, person.id);
  const extended = wasExtended(person);

  const setCriterion = (i: number, patch: Partial<Criterion>) =>
    setForm({
      ...form,
      criteria: form.criteria.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    });

  if (evaluation && !canResubmit)
    return (
      <div className={p.form}>
        <Alert severity={evaluation.confirmed ? "success" : "info"}>
          ส่งผลประเมินรอบที่ {evaluation.round}
          {whenTH(evaluation.at)} โดย {evaluation.by} ·{" "}
          {evaluation.confirmed
            ? `HR ยืนยันแล้ว${whenTH(evaluation.confirmedAt)}`
            : "รอ HR ยืนยันผล แล้วระบบจะส่งต่อให้ Manpower"}
        </Alert>
        <div className={p.facts}>
          {evaluation.criteria.map((c) => (
            <Row
              key={c.name}
              label={c.name}
              value={`${c.score ? `${c.score}/5 · ${scoreText[c.score]}` : "ไม่ได้ให้คะแนน"}${c.comment ? ` · ${c.comment}` : ""}`}
            />
          ))}
          <Row
            label="ผลการประเมิน"
            value={`${resultLabel[evaluation.result]}${evaluation.extendDays ? ` ${evaluation.extendDays} วัน` : ""}`}
          />
          <Row label="ความเห็น" value={evaluation.comment || "-"} />
        </div>
      </div>
    );

  if (sent && !extended)
    return (
      <div className={p.form}>
        <ReviewView review={sent} />
        <Alert severity="info">
          ส่งผลตัดสินแล้ว จึงส่งซ้ำไม่ได้ · หน้านี้ยังไม่แสดงผลที่เลือกและการยืนยันของ HR
          เมื่อส่งจากเครื่องอื่น สอบถามได้ที่ HR
        </Alert>
      </div>
    );

  return (
    <form
      className={p.form}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!window.confirm("ส่งผลประเมินแล้วจะแก้ไขไม่ได้ ยืนยันการส่ง?")) return;
        setBusy(true);
        const message = await submitEvaluation(person.id, form, actor);
        setBusy(false);
        setError(message ?? "");
        if (!message) setForm(blank());
      }}
    >
      <Alert severity={left < 0 ? "warning" : "info"}>
        {canResubmit && "HR ยืนยันการขยายเวลาแล้ว ประเมินรอบถัดไปได้ · "}
        {sent &&
          `ขยายเวลาแล้ว ส่งผลล่าสุด${whenTH(sent.at)} ถ้าผลนั้นยังรอ HR ยืนยัน ระบบจะไม่รับผลซ้ำ · `}
        ครบกำหนดประเมิน {dateTH(due)} (วันที่ {probationLength(person, due)}){" "}
        {left >= 0 ? `อีก ${left} วัน` : `เลยกำหนด ${-left} วัน`} ·
        ระบบสาธิตเปิดให้ประเมินก่อนกำหนดได้
      </Alert>
      {form.criteria.map((c, i) => (
        <div className={p.scoreBlock} key={c.name}>
          <div className={p.score}>
            <span id={`${id}-${i}`}>{c.name}</span>
            <Rating
              name={`${id}-${i}`}
              value={c.score ?? null}
              onChange={(_, v) => setCriterion(i, { score: v ?? undefined })}
              getLabelText={(v) => `${v} คะแนน ${scoreText[v]}`}
            />
            <small>{c.score ? scoreText[c.score] : "ต้องให้คะแนน"}</small>
          </div>
          <TextField
            size="small"
            fullWidth
            placeholder="ความเห็นหัวข้อนี้ (ไม่บังคับ)"
            value={c.comment ?? ""}
            onChange={(e) => setCriterion(i, { comment: e.target.value })}
            slotProps={{ htmlInput: { "aria-labelledby": `${id}-${i}` } }}
          />
        </div>
      ))}
      <FormControl>
        <FormLabel id={`${id}-result`}>ผลการประเมิน</FormLabel>
        <RadioGroup
          aria-labelledby={`${id}-result`}
          value={form.result}
          onChange={(e) =>
            setForm({ ...form, result: e.target.value as ProbationResult })
          }
        >
          {(["pass", "extend", "fail"] as const).map((r) => (
            <FormControlLabel
              key={r}
              value={r}
              control={<Radio />}
              label={resultLabel[r]}
            />
          ))}
        </RadioGroup>
      </FormControl>
      {form.result === "extend" && (
        <TextField
          required
          type="number"
          label="ขยายเวลา (วัน)"
          value={form.extendDays ?? ""}
          onChange={(e) =>
            setForm({
              ...form,
              extendDays: e.target.value ? Number(e.target.value) : undefined,
            })
          }
          slotProps={{ htmlInput: { min: 1 } }}
        />
      )}
      <TextField
        label="ความเห็นโดยรวม (ไม่บังคับ)"
        multiline
        minRows={3}
        value={form.comment}
        onChange={(e) => setForm({ ...form, comment: e.target.value })}
      />
      {error && <Alert severity="error">{error}</Alert>}
      <div>
        <Button
          type="submit"
          variant="contained"
          disabled={busy || form.criteria.some((c) => !c.score)}
        >
          ส่งผลประเมิน
        </Button>
      </div>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span>{label}</span>
      <b>{value}</b>
    </>
  );
}
