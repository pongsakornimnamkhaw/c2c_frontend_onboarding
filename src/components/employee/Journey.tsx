"use client";
import Check from "@mui/icons-material/CheckCircleRounded";
import Inventory from "@mui/icons-material/Inventory2Outlined";
import Place from "@mui/icons-material/PlaceOutlined";
import Circle from "@mui/icons-material/RadioButtonUncheckedRounded";
import Clock from "@mui/icons-material/ScheduleRounded";
import Phone from "@mui/icons-material/SupportAgentOutlined";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  TextField,
} from "@mui/material";
import Link from "next/link";
import { useId, useLayoutEffect, useState } from "react";
import { Portrait } from "@/components/hr/HrShell";
import s from "@/components/hr/hr.module.css";
import p from "@/components/portal/portal.module.css";
import { StatusTag, Timeline } from "@/components/portal/TaskBits";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  employees,
  isClosed,
  owners,
  type PhaseId,
  type PlanTask,
  phases,
} from "@/mocks/onboarding";
import {
  type Actor,
  applyAction,
  usePlanTasks,
  useViewer,
} from "@/services/onboarding";

const isLate = (t: PlanTask) => !isClosed(t) && t.due < demoDate;

function waitingText(t: PlanTask) {
  if (t.kind === "self") return null;
  if (isClosed(t)) return null;
  if (t.status === "ready_for_pickup") return "รอคุณยืนยันรับ";
  if (t.status === "issue_reported")
    return `แจ้งปัญหาแล้ว รอ ${owners[t.owner]} แก้ไข`;
  if (t.kind === "handover") return `รอ ${owners[t.owner]} ส่งมอบ`;
  return `${owners[t.owner]} ดูแล`;
}

export default function Journey() {
  const tasks = usePlanTasks();
  const { employeeId } = useViewer();
  const [phase, setPhase] = useState<PhaseId | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [received, setReceived] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const titleId = useId();
  useLayoutEffect(() => () => setConfirmId(null), []);

  const me = employees.find((e) => e.id === employeeId) ?? employees[0];
  const actor: Actor = { role: "employee", employeeId: me.id, name: me.name };
  const plan = tasks.filter((t) => t.employeeId === me.id);
  const done = plan.filter(isClosed).length;
  const toConfirm = plan.filter((t) => t.status === "ready_for_pickup");
  const byPhase = phases.map((ph) => {
    const list = plan.filter((t) => t.phase === ph.id);
    return {
      ...ph,
      list,
      done: list.filter(isClosed).length,
    };
  });
  // เปลี่ยนคนที่สาธิตแล้วให้กลับไปเลือกช่วงอัตโนมัติ
  const [phaseOwner, setPhaseOwner] = useState(me.id);
  if (phaseOwner !== me.id) {
    setPhaseOwner(me.id);
    setPhase(null);
  }
  const active =
    phase ?? byPhase.find((ph) => ph.done < ph.list.length)?.id ?? phases[0].id;
  const shown = byPhase.find((ph) => ph.id === active)?.list ?? [];
  const confirming = plan.find((t) => t.id === confirmId) ?? null;

  function close() {
    setConfirmId(null);
    setReceived(false);
    setReporting(false);
    setReason("");
    setError("");
  }
  function act(
    task: PlanTask,
    action: "receive" | "report_issue" | "complete",
    note?: string,
  ) {
    const message = applyAction(task.id, action, actor, note);
    if (message) return setError(message);
    close();
  }

  return (
    <>
      <section className={s.hero}>
        <div className={s.eyebrow}>FIRSTDAY &nbsp; / &nbsp; MY ONBOARDING</div>
        <h1>ยินดีต้อนรับ คุณ{me.name.split(" ")[0]}</h1>
        <p>
          เริ่มงาน <b>{dateTH(me.start)}</b> ตำแหน่ง {me.job} · {me.site}
          <br />
          ทำเสร็จแล้ว{" "}
          <b>
            {done}/{plan.length} งาน
          </b>
        </p>
        <Button component={Link} href="/employee/documents" variant="contained">
          ไปที่เอกสารของฉัน
        </Button>
      </section>

      <div className={p.welcome}>
        <section className={p.card} aria-labelledby={`${titleId}-day1`}>
          <h2 id={`${titleId}-day1`}>วันแรกของคุณ</h2>
          <div className={p.facts}>
            <span>
              <Clock fontSize="small" /> เวลา
            </span>
            <b>
              {dateTH(me.start)} · {me.firstDay.time}
            </b>
            <span>
              <Place fontSize="small" /> จุดนัดพบ
            </span>
            <b>{me.firstDay.place}</b>
            <span>
              <Phone fontSize="small" /> ติดต่อ
            </span>
            <b>{me.firstDay.contact}</b>
          </div>
        </section>
        <section className={p.card} aria-labelledby={`${titleId}-people`}>
          <h2 id={`${titleId}-people`}>คนที่จะดูแลคุณ</h2>
          <div className={p.people}>
            {[
              { role: "หัวหน้างาน", ...me.manager },
              { role: "พี่เลี้ยง (Buddy)", ...me.buddy },
            ].map((x) => (
              <span key={x.role}>
                <Portrait index={x.photo} />
                <span>
                  <strong>{x.name}</strong>
                  <small>
                    {x.role} · {x.job}
                  </small>
                </span>
              </span>
            ))}
          </div>
        </section>
      </div>

      {toConfirm.length > 0 && (
        <section className={p.attention} aria-labelledby={`${titleId}-confirm`}>
          <h2 id={`${titleId}-confirm`}>
            <Inventory fontSize="small" /> รอคุณยืนยันรับ {toConfirm.length} รายการ
          </h2>
          <p>กดยืนยันเมื่อได้รับของจริงแล้วเท่านั้น</p>
          {toConfirm.map((t) => {
            const last = t.history.findLast(
              (h) => h.action === "ready_for_pickup",
            );
            return (
              <div className={p.check} key={t.id}>
                <span>
                  <strong>{t.title}</strong>
                  <small>
                    ส่งมอบโดย {last?.by ?? owners[t.owner]}
                    {last?.note ? ` · ${last.note}` : ""}
                  </small>
                </span>
                <Button
                  color="error"
                  onClick={() => {
                    setReporting(true);
                    setConfirmId(t.id);
                  }}
                >
                  แจ้งปัญหา
                </Button>
                <Button variant="contained" onClick={() => setConfirmId(t.id)}>
                  ยืนยันรับ
                </Button>
              </div>
            );
          })}
        </section>
      )}

      <ol className={p.journey} aria-label="ช่วงของการเริ่มงาน">
        {byPhase.map((ph, i) => (
          <li key={ph.id}>
            <button
              type="button"
              aria-pressed={ph.id === active}
              onClick={() => setPhase(ph.id)}
            >
              <small>ช่วงที่ {i + 1}</small>
              <strong>{ph.label}</strong>
              <small>
                {ph.done}/{ph.list.length} งาน
              </small>
              <span
                className={p.bar}
                data-complete={ph.list.length > 0 && ph.done === ph.list.length}
              >
                <span
                  style={{
                    width: `${ph.list.length ? (100 * ph.done) / ph.list.length : 0}%`,
                  }}
                />
              </span>
            </button>
          </li>
        ))}
      </ol>

      <section className={s.panel}>
        <div className={s.tools}>
          <h2>
            Checklist · {phases.find((ph) => ph.id === active)?.label}{" "}
            <span>{shown.length}</span>
          </h2>
        </div>
        {shown.map((t) => (
          <div className={p.check} key={t.id}>
            {isClosed(t) ? (
              <Check color="success" />
            ) : (
              <Circle color={isLate(t) ? "error" : "disabled"} />
            )}
            <span>
              <strong>{t.title}</strong>
              {t.createdBy && <span className={p.badge}>งานเพิ่มจากหัวหน้า</span>}
              <small>
                {t.detail ? `${t.detail} · ` : ""}
                <span className={isLate(t) ? s.red : ""}>
                  {isLate(t) ? "เกินกำหนด " : "ครบกำหนด "}
                  {dateTH(t.due)}
                </span>
                {waitingText(t) ? ` · ${waitingText(t)}` : ""}
              </small>
            </span>
            <StatusTag task={t} />
            {t.link && !isClosed(t) && (
              <Button component={Link} href={t.link} variant="outlined">
                อัปโหลดเอกสาร
              </Button>
            )}
            {!t.link && t.kind === "self" && !isClosed(t) && (
              <Button variant="outlined" onClick={() => act(t, "complete")}>
                ทำเสร็จแล้ว
              </Button>
            )}
            {t.status === "ready_for_pickup" && (
              <Button variant="contained" onClick={() => setConfirmId(t.id)}>
                ยืนยันรับ
              </Button>
            )}
          </div>
        ))}
        {!shown.length && <div className={s.empty}>ไม่มีงานในช่วงนี้</div>}
        {error && !confirming && (
          <Alert severity="error" onClose={() => setError("")}>
            {error}
          </Alert>
        )}
      </section>

      <Dialog
        open={!!confirming}
        onClose={close}
        fullWidth
        maxWidth="xs"
        aria-labelledby={titleId}
      >
        {confirming && (
          <>
            <DialogTitle id={titleId}>
              {reporting ? "แจ้งปัญหา" : "ยืนยันรับ"} · {confirming.title}
            </DialogTitle>
            <DialogContent>
              <Timeline task={confirming} />
              {reporting ? (
                <TextField
                  autoFocus
                  required
                  fullWidth
                  multiline
                  minRows={2}
                  margin="normal"
                  label="พบปัญหาอะไร"
                  placeholder="เช่น ไม่มีสายชาร์จ หรือเปิดเครื่องไม่ติด"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  helperText={`${owners[confirming.owner]} และ HR จะเห็นว่างานนี้มีปัญหา`}
                />
              ) : (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={received}
                      onChange={(e) => setReceived(e.target.checked)}
                    />
                  }
                  label="ฉันได้รับของครบและอยู่ในสภาพพร้อมใช้งาน"
                />
              )}
              {error && <Alert severity="error">{error}</Alert>}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              {reporting ? (
                <>
                  <Button onClick={close}>ยกเลิก</Button>
                  <Button
                    variant="contained"
                    color="error"
                    disabled={!reason.trim()}
                    onClick={() => act(confirming, "report_issue", reason)}
                  >
                    ส่งแจ้งปัญหา
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={close}>ยังไม่ได้รับ</Button>
                  <Button color="error" onClick={() => setReporting(true)}>
                    แจ้งปัญหา
                  </Button>
                  <Button
                    variant="contained"
                    disabled={!received}
                    onClick={() => act(confirming, "receive")}
                  >
                    ยืนยันรับ
                  </Button>
                </>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
