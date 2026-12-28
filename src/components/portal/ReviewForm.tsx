"use client";
// แบบประเมินระหว่างทาง ใช้ร่วมกัน 2 แบบ (TEAM_PLAN งาน G4, G5)
// - manager: หัวหน้าประเมินรอบวันที่ 45/90 ต้องมีคะแนนและตัวอย่างงานจริงทุกหัวข้อ และตกลงเรื่องที่ต้องพัฒนาได้
// - self: พนักงานประเมินตัวเอง ให้คะแนนครบ ตัวอย่างงานไม่บังคับ
// กติกาอยู่ใน services/onboarding.ts หน้านี้แสดงผลและเรียกใช้เท่านั้น
import Add from "@mui/icons-material/AddRounded";
import Close from "@mui/icons-material/CloseRounded";
import {
  Alert,
  Button,
  IconButton,
  MenuItem,
  Rating,
  TextField,
} from "@mui/material";
import { useId, useRef, useState } from "react";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  type Checkpoint,
  checkpoints,
  criteria,
  daysBetween,
  type Focus,
  type ProgressReview,
} from "@/mocks/onboarding";
import { type ReviewInput, timeTH } from "@/services/onboarding";
import p from "./portal.module.css";

export const scoreText = [
  "",
  "ต้องปรับปรุงมาก",
  "ต้องปรับปรุง",
  "ตามคาดหวัง",
  "ดี",
  "ดีมาก",
];
const blank = (): ReviewInput => ({
  criteria: criteria.map((name) => ({ name })),
  focus: [],
});
const blankFocus = (): Focus => ({
  criterion: criteria[0],
  action: "",
  helper: "",
});
export const checkpointLabel = (c: Checkpoint) =>
  checkpoints.find((x) => x.id === c)?.label ?? c;

/** ผลประเมินที่ส่งแล้ว (อ่านอย่างเดียว) */
export function ReviewView({ review }: { review: ProgressReview }) {
  return (
    <div className={p.form}>
      <Alert severity="success">
        {review.reviewer === "self" ? "ประเมินตัวเอง" : "หัวหน้าประเมิน"}
        {checkpointLabel(review.checkpoint)} โดย {review.by}
        {review.at && ` · ${timeTH(review.at)}`}
      </Alert>
      <div className={p.facts}>
        {review.criteria.map((c) => (
          <Fact
            key={c.name}
            label={c.name}
            value={`${c.score}/5 · ${scoreText[c.score] ?? ""}${c.evidence ? ` · ${c.evidence}` : ""}`}
          />
        ))}
        {review.focus?.map((f) => (
          <Fact
            key={f.criterion + f.action}
            label={`พัฒนาต่อ: ${f.criterion}`}
            value={`${f.action}${f.helper ? ` · ผู้ช่วย ${f.helper}` : ""}`}
          />
        ))}
      </div>
    </div>
  );
}

export default function ReviewForm({
  mode,
  checkpoint,
  due,
  review,
  onSubmit,
}: {
  mode: "manager" | "self";
  checkpoint: Checkpoint;
  /** วันครบกำหนดของรอบนี้ */
  due: string;
  /** ผลที่ส่งไปแล้ว ถ้ามีจะแสดงแบบอ่านอย่างเดียว */
  review?: ProgressReview;
  onSubmit: (input: ReviewInput) => Promise<string | null>;
}) {
  const id = useId();
  const [form, setForm] = useState<ReviewInput>(blank);
  // key ของแต่ละแถว "เรื่องที่ต้องพัฒนา" ให้ลบแถวกลางแล้วช่องไม่สลับกัน
  const [focusKeys, setFocusKeys] = useState<number[]>([]);
  const nextKey = useRef(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const manager = mode === "manager";
  const opens = daysBetween(demoDate, due) - 14;
  const left = daysBetween(demoDate, due);

  if (review) return <ReviewView review={review} />;
  if (opens > 0)
    return (
      <Alert severity="info">
        {checkpointLabel(checkpoint)} ครบกำหนด {dateTH(due)} · เปิดให้ประเมินอีก{" "}
        {opens} วัน
      </Alert>
    );

  const setScore = (i: number, patch: Partial<ReviewInput["criteria"][0]>) =>
    setForm({
      ...form,
      criteria: form.criteria.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    });
  const setFocus = (i: number, patch: Partial<Focus>) =>
    setForm({
      ...form,
      focus: form.focus.map((f, j) => (j === i ? { ...f, ...patch } : f)),
    });
  const complete = form.criteria.every(
    (c) => c.score && (!manager || c.evidence?.trim()),
  );

  return (
    <form
      className={p.form}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!window.confirm("ส่งแล้วแก้ไขไม่ได้ ยืนยันการส่ง?")) return;
        setBusy(true);
        const message = await onSubmit(form);
        setBusy(false);
        setError(message ?? "");
        if (!message) {
          setForm(blank());
          setFocusKeys([]);
        }
      }}
    >
      <Alert severity={left < 0 ? "warning" : "info"}>
        {checkpointLabel(checkpoint)} · ครบกำหนด {dateTH(due)}{" "}
        {left >= 0 ? `อีก ${left} วัน` : `เลยกำหนด ${-left} วัน`}
        {manager
          ? " · ให้คะแนนและยกตัวอย่างงานจริงทุกหัวข้อ"
          : " · หัวหน้าจะเห็นคำตอบนี้หลังส่งผลประเมินรอบเดียวกันของตัวเองแล้ว และ HR เห็นได้ คำตอบนี้ไม่ใช่ผลตัดสินผ่านทดลองงาน"}
      </Alert>
      {form.criteria.map((c, i) => (
        <div className={p.scoreBlock} key={c.name}>
          <div className={p.score}>
            <span id={`${id}-${i}`}>{c.name}</span>
            <Rating
              name={`${id}-${i}`}
              value={c.score ?? null}
              onChange={(_, v) => setScore(i, { score: v ?? undefined })}
              getLabelText={(v) => `${v} คะแนน ${scoreText[v]}`}
            />
            <small>{c.score ? scoreText[c.score] : "ต้องให้คะแนน"}</small>
          </div>
          <TextField
            size="small"
            fullWidth
            required={manager}
            placeholder={
              manager
                ? "ตัวอย่างงานจริงที่เห็น เช่น ส่งงานอะไร ผลเป็นอย่างไร"
                : "ตัวอย่างงานที่ทำ (ไม่บังคับ)"
            }
            value={c.evidence ?? ""}
            onChange={(e) => setScore(i, { evidence: e.target.value })}
            slotProps={{ htmlInput: { "aria-labelledby": `${id}-${i}` } }}
          />
        </div>
      ))}
      {manager && (
        <fieldset className={p.focus}>
          <legend>เรื่องที่ตกลงพัฒนาต่อ (ไม่บังคับ)</legend>
          {form.focus.map((f, i) => (
            <div className={p.focusRow} key={focusKeys[i]}>
              <TextField
                select
                size="small"
                label="หัวข้อ"
                value={f.criterion}
                onChange={(e) => setFocus(i, { criterion: e.target.value })}
              >
                {criteria.map((name) => (
                  <MenuItem key={name} value={name}>
                    {name}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                label="จะทำอะไร"
                value={f.action}
                onChange={(e) => setFocus(i, { action: e.target.value })}
              />
              <TextField
                size="small"
                label="ใครช่วย"
                value={f.helper}
                onChange={(e) => setFocus(i, { helper: e.target.value })}
              />
              <IconButton
                aria-label="ลบเรื่องนี้"
                onClick={() => {
                  setForm({
                    ...form,
                    focus: form.focus.filter((_, j) => j !== i),
                  });
                  setFocusKeys(focusKeys.filter((_, j) => j !== i));
                }}
              >
                <Close fontSize="small" />
              </IconButton>
            </div>
          ))}
          {form.focus.length < 3 && (
            <div>
              <Button
                size="small"
                startIcon={<Add />}
                onClick={() => {
                  setForm({ ...form, focus: [...form.focus, blankFocus()] });
                  nextKey.current += 1;
                  setFocusKeys([...focusKeys, nextKey.current]);
                }}
              >
                เพิ่มเรื่องที่ต้องพัฒนา
              </Button>
            </div>
          )}
        </fieldset>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <div>
        <Button type="submit" variant="contained" disabled={busy || !complete}>
          {manager ? "ส่งผลประเมินรอบนี้" : "ส่งแบบประเมินตัวเอง"}
        </Button>
      </div>
    </form>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span>{label}</span>
      <b>{value}</b>
    </>
  );
}
