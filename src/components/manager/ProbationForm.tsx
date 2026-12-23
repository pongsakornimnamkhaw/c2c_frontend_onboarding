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
import { dateTH, demoDate } from "@/mocks/hr";
import {
  criteria,
  daysBetween,
  type Employee,
  type Evaluation,
  type ProbationResult,
  probationDue,
  resultLabel,
} from "@/mocks/onboarding";
import {
  type Actor,
  type EvaluationInput,
  submitEvaluation,
  timeTH,
} from "@/services/onboarding";

const scoreText = ["", "ต้องปรับปรุงมาก", "ต้องปรับปรุง", "ตามคาดหวัง", "ดี", "ดีมาก"];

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
  const [form, setForm] = useState<EvaluationInput>({
    scores: {},
    result: "",
    comment: "",
  });
  const [error, setError] = useState("");
  const due = probationDue(person);
  const left = daysBetween(demoDate, due);

  if (evaluation)
    return (
      <div className={p.form}>
        <Alert severity="success">
          ส่งผลประเมินแล้วเมื่อ {timeTH(evaluation.at)} โดย {evaluation.by}{" "}
          ผลจะส่งต่อให้ HR และ Manpower
        </Alert>
        <div className={p.facts}>
          {criteria.map((c) => (
            <FragmentRow
              key={c.id}
              label={c.label}
              value={`${evaluation.scores[c.id]}/5 · ${scoreText[evaluation.scores[c.id]]}`}
            />
          ))}
          <FragmentRow
            label="ผลการประเมิน"
            value={resultLabel[evaluation.result]}
          />
          <FragmentRow label="ความเห็น" value={evaluation.comment || "-"} />
        </div>
      </div>
    );

  return (
    <form
      className={p.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm("ส่งผลประเมินแล้วจะแก้ไขไม่ได้ ยืนยันการส่ง?")) return;
        const message = submitEvaluation(person.id, form, actor);
        setError(message ?? "");
      }}
    >
      <Alert severity={left < 0 ? "warning" : "info"}>
        ครบกำหนดประเมิน {dateTH(due)} (วันที่ 119){" "}
        {left >= 0 ? `อีก ${left} วัน` : `เลยกำหนด ${-left} วัน`} ·
        ระบบสาธิตเปิดให้ประเมินก่อนกำหนดได้
      </Alert>
      {criteria.map((c) => (
        <div className={p.score} key={c.id}>
          <span id={`${id}-${c.id}`}>{c.label}</span>
          <Rating
            name={`${id}-${c.id}`}
            value={form.scores[c.id] ?? null}
            onChange={(_, v) =>
              setForm({
                ...form,
                scores: { ...form.scores, [c.id]: v ?? undefined },
              })
            }
            getLabelText={(v) => `${v} คะแนน ${scoreText[v]}`}
          />
          <small>{scoreText[form.scores[c.id] ?? 0]}</small>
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
          {(Object.keys(resultLabel) as ProbationResult[]).map((r) => (
            <FormControlLabel
              key={r}
              value={r}
              control={<Radio />}
              label={resultLabel[r]}
            />
          ))}
        </RadioGroup>
      </FormControl>
      <TextField
        label={
          form.result && form.result !== "pass"
            ? "เหตุผลและสิ่งที่ต้องพัฒนา (บังคับ)"
            : "ความเห็นเพิ่มเติม"
        }
        multiline
        minRows={3}
        value={form.comment}
        onChange={(e) => setForm({ ...form, comment: e.target.value })}
      />
      {error && <Alert severity="error">{error}</Alert>}
      <div>
        <Button type="submit" variant="contained">
          ส่งผลประเมิน
        </Button>
      </div>
    </form>
  );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span>{label}</span>
      <b>{value}</b>
    </>
  );
}
