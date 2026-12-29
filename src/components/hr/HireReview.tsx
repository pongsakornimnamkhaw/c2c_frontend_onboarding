"use client";
// งานที่ HR ต้องตัดสินใจของพนักงานหนึ่งคน: ตรวจเอกสาร และยืนยันผลทดลองงาน
// กฎอยู่ใน services/onboarding.ts (reviewDocument, confirmEvaluation) หน้านี้แสดงผลและเรียกใช้เท่านั้น
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import { useId, useRef, useState } from "react";
import GrowthSummary from "@/components/manager/GrowthSummary";
import p from "@/components/portal/portal.module.css";
import { apiMode } from "@/lib/dataSource";
import { type Evaluation, resultLabel } from "@/mocks/onboarding";
import {
  confirmEvaluation,
  openDocument,
  reviewDocument,
  timeTH,
  useOnboarding,
  whenTH,
} from "@/services/onboarding";
import s from "./hr.module.css";

const reviewer = "มิน (HR)";
const resultText = (e: Evaluation) =>
  `${resultLabel[e.result]}${e.extendDays ? ` ${e.extendDays} วัน` : ""}`;

export default function HireReview({
  employeeId,
  name,
}: {
  employeeId: string;
  name: string;
}) {
  const { tasks, evaluations } = useOnboarding();
  const [rejecting, setRejecting] = useState<{
    id: string;
    reason: string;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const titleId = useId();

  const plan = tasks.filter((t) => t.employeeId === employeeId);
  // พนักงานตัวอย่างบางคนยังไม่มีแผน จึงไม่มีเอกสารหรือผลประเมินให้ตรวจ
  if (!plan.length) return null;
  const docs = plan.flatMap((t) => {
    const last = t.documents?.at(-1);
    return t.requiresUpload ? [{ task: t, last }] : [];
  });
  const waiting = docs.filter((d) => d.last?.status === "uploaded");
  const approved = docs.filter((d) => d.last?.status === "approved").length;
  const evaluation = evaluations
    .filter((e) => e.employeeId === employeeId)
    .at(-1);

  async function run(work: () => Promise<string | null>, ok: string) {
    // กันกดซ้ำก่อนที่ปุ่มจะถูกปิดใช้งาน
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    const message = await work();
    running.current = false;
    setBusy(false);
    setNotice(message ? { text: message, ok: false } : { text: ok, ok: true });
    return !message;
  }

  return (
    <>
      {notice && (
        <Alert
          severity={notice.ok ? "success" : "error"}
          onClose={() => setNotice(null)}
          sx={{ mt: 2 }}
        >
          {notice.text}
        </Alert>
      )}
      <section className={p.group} aria-labelledby={`${titleId}-docs`}>
        <h3 id={`${titleId}-docs`}>
          เอกสารรอตรวจ {waiting.length} รายการ · ผ่านแล้ว {approved}/{docs.length}
        </h3>
        {waiting.map(({ task, last }) => (
          <div className={p.check} key={task.id}>
            <span>
              <strong>{task.title.replace("อัปโหลด", "")}</strong>
              <small style={{ overflowWrap: "anywhere" }}>
                {last?.fileName}
                {last?.at ? ` · ส่งเมื่อ ${timeTH(last.at)}` : ""}
              </small>
            </span>
            {apiMode && last && (
              <Button
                size="small"
                onClick={async () => {
                  const message = await openDocument(last.id);
                  if (message) setNotice({ text: message, ok: false });
                }}
              >
                เปิดไฟล์
              </Button>
            )}
            <Button
              size="small"
              color="error"
              disabled={busy}
              onClick={() => setRejecting({ id: task.id, reason: "" })}
            >
              ขอให้ส่งใหม่
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={busy}
              onClick={async () => {
                if (
                  await run(
                    () => reviewDocument(task.id, true, reviewer),
                    `อนุมัติ “${last?.fileName}” แล้ว`,
                  )
                )
                  setRejecting(null);
              }}
            >
              อนุมัติ
            </Button>
            {rejecting?.id === task.id && (
              <div className={p.inlineForm}>
                <TextField
                  autoFocus
                  required
                  fullWidth
                  size="small"
                  label="เหตุผลที่ให้ส่งใหม่"
                  value={rejecting.reason}
                  onChange={(e) =>
                    setRejecting({ id: task.id, reason: e.target.value })
                  }
                />
                <Button size="small" onClick={() => setRejecting(null)}>
                  ยกเลิก
                </Button>
                <Button
                  size="small"
                  color="error"
                  variant="contained"
                  disabled={busy || !rejecting.reason.trim()}
                  onClick={async () => {
                    if (
                      await run(
                        () =>
                          reviewDocument(
                            task.id,
                            false,
                            reviewer,
                            rejecting.reason,
                          ),
                        `ขอให้ส่ง “${last?.fileName}” ใหม่แล้ว`,
                      )
                    )
                      setRejecting(null);
                  }}
                >
                  ส่งกลับ
                </Button>
              </div>
            )}
          </div>
        ))}
        {docs
          .filter((d) => d.last?.status === "rejected")
          .map(({ task, last }) => (
            <div className={p.check} key={task.id}>
              <span>
                <strong>{task.title.replace("อัปโหลด", "")}</strong>
                <small>รอพนักงานส่งใหม่ · {last?.rejectReason}</small>
              </span>
            </div>
          ))}
      </section>

      <section className={p.group} aria-labelledby={`${titleId}-probation`}>
        <h3 id={`${titleId}-probation`}>ผลทดลองงาน</h3>
        <GrowthSummary employeeId={employeeId} viewer="hr" />
        {!evaluation ? (
          <p className={p.lead} style={{ margin: 0 }}>
            รอหัวหน้างานส่งผลประเมิน
          </p>
        ) : (
          <>
            <div className={p.facts}>
              {evaluation.criteria.map((c) => (
                <Fact
                  key={c.name}
                  label={c.name}
                  value={`${c.score ? `${c.score}/5` : "ไม่ได้ให้คะแนน"}${c.comment ? ` · ${c.comment}` : ""}`}
                />
              ))}
              <Fact label="ผลจากหัวหน้า" value={resultText(evaluation)} />
              <Fact label="ความเห็น" value={evaluation.comment || "-"} />
              <Fact
                label="ผู้ประเมิน"
                value={`${evaluation.by}${evaluation.at ? ` · ${timeTH(evaluation.at)}` : ""}`}
              />
            </div>
            {evaluation.confirmed ? (
              <Alert severity="success">
                HR ยืนยันผลแล้ว{whenTH(evaluation.confirmedAt)}
                {evaluation.result === "extend" && " · รอหัวหน้าประเมินรอบถัดไป"}
              </Alert>
            ) : (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() => setConfirming(true)}
              >
                ยืนยันผลทดลองงาน
              </Button>
            )}
          </>
        )}
      </section>

      <Dialog
        open={confirming && !!evaluation && !evaluation.confirmed}
        onClose={() => setConfirming(false)}
        aria-labelledby={`${titleId}-confirm`}
      >
        <DialogTitle id={`${titleId}-confirm`}>ยืนยันผลทดลองงาน?</DialogTitle>
        <DialogContent>
          {name}: <b>{evaluation && resultText(evaluation)}</b>
          <br />
          <span className={s.red}>ยืนยันแล้วแก้ไขไม่ได้</span>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>ยกเลิก</Button>
          <Button
            variant="contained"
            disabled={busy || !!evaluation?.confirmed}
            onClick={async () => {
              await run(
                () => confirmEvaluation(employeeId),
                "ยืนยันผลทดลองงานแล้ว",
              );
              setConfirming(false);
            }}
          >
            ยืนยันผล
          </Button>
        </DialogActions>
      </Dialog>
    </>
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
