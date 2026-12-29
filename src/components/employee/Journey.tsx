"use client";
import Badge from "@mui/icons-material/BadgeOutlined";
import Check from "@mui/icons-material/CheckCircleRounded";
import Checkroom from "@mui/icons-material/CheckroomOutlined";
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
import {
  BlockControls,
  BlockedLine,
  StatusTag,
  Timeline,
} from "@/components/portal/TaskBits";
import { apiMode } from "@/lib/dataSource";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  contactOf,
  type Employee,
  isClosed,
  isOverdue,
  owners,
  type PhaseId,
  type PlanTask,
  phases,
} from "@/mocks/onboarding";
import {
  type Actor,
  applyAction,
  type Command,
  can,
  checkIn,
  timeTH,
  usePeople,
  usePlan,
  usePlanTasks,
  useViewer,
} from "@/services/onboarding";

function waitingText(t: PlanTask) {
  if (t.kind === "self" || isClosed(t)) return null;
  if (t.status === "ready_for_pickup") return "รอคุณยืนยันรับ";
  if (t.status === "issue_reported")
    return `แจ้งปัญหาแล้ว รอ ${owners[t.owner]} แก้ไข`;
  if (t.kind === "handover") return `รอ ${owners[t.owner]} ลงนัดรับ`;
  return `${owners[t.owner]} ดูแล`;
}
const pickupText = (t: PlanTask) =>
  t.handover?.appointmentAt
    ? `นัดรับ ${timeTH(t.handover.appointmentAt)} · ${t.handover.pickupLocation}`
    : "";
/** งานที่รอคนอื่นทำ: บอกว่าติดต่อใครได้ (G3) */
function ContactLine({ task, person }: { task: PlanTask; person: Employee }) {
  if (task.kind === "self" || isClosed(task)) return null;
  const c = contactOf(task, person, !apiMode);
  if (!c) return null;
  return (
    <small className={p.contact}>
      <Phone fontSize="inherit" /> ติดต่อ {c.name}
      {c.note && ` · ${c.note}`}
    </small>
  );
}

export default function Journey() {
  const tasks = usePlanTasks();
  const { employees } = usePeople();
  const { employeeId } = useViewer();
  const [phase, setPhase] = useState<PhaseId | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [received, setReceived] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  useLayoutEffect(() => () => setConfirmId(null), []);

  const me = employees.find((e) => e.id === employeeId) ?? employees[0];
  const plan = usePlan(me.id);
  const actor: Actor = { role: "employee", employeeId: me.id, name: me.name };
  const mine = tasks.filter((t) => t.employeeId === me.id);
  const done = mine.filter(isClosed).length;
  /** ยังไม่ถึงวันเริ่มงาน Backend ไม่รับรายงานตัว · ข้อมูลจำลองใช้วันที่คงที่ จึงไม่ล็อก */
  const early = apiMode && demoDate < me.start;
  const toConfirm = mine.filter((t) => t.status === "ready_for_pickup");
  const byPhase = phases.map((ph) => {
    const list = mine.filter((t) => t.phase === ph.id);
    return { ...ph, list, done: list.filter(isClosed).length };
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
  const confirming = mine.find((t) => t.id === confirmId) ?? null;

  function close() {
    setConfirmId(null);
    setReceived(false);
    setReporting(false);
    setReason("");
    setError("");
  }
  async function act(task: PlanTask, command: Command, note?: string) {
    setBusy(true);
    const message = await applyAction(task.id, command, actor, {
      reason: note,
    });
    setBusy(false);
    if (message) return setError(message);
    close();
  }
  function openHandover(t: PlanTask, report: boolean) {
    setError("");
    setReporting(report);
    setConfirmId(t.id);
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
            {done}/{mine.length} งาน
          </b>
        </p>
        {plan.closed && (
          <p>
            <b>ขั้นตอนเริ่มงานครบแล้ว</b> มีคำถามเพิ่มเติมติดต่อ HR ได้เสมอ
          </p>
        )}
        <Button component={Link} href="/employee/documents" variant="contained">
          ไปที่เอกสารของฉัน
        </Button>
      </section>

      <section
        className={plan.checkedInAt ? p.checkedIn : p.attention}
        aria-labelledby={`${titleId}-checkin`}
      >
        <h2 id={`${titleId}-checkin`}>
          <Badge fontSize="small" /> รายงานตัววันแรก
        </h2>
        {plan.checkedInAt ? (
          <p>รายงานตัวแล้วเมื่อ {timeTH(plan.checkedInAt)}</p>
        ) : (
          <div className={p.check}>
            <span>
              <strong>กดเมื่อมาถึงจุดนัดพบในวันแรก</strong>
              <small>
                {early
                  ? `รายงานตัวได้ในวันที่ ${dateTH(me.start)}`
                  : "ต้องรายงานตัวก่อน จึงจะยืนยันรับอุปกรณ์หรือแจ้งปัญหาได้"}
              </small>
            </span>
            <Button
              variant="contained"
              disabled={busy || early}
              onClick={async () => {
                setBusy(true);
                setError("");
                const message = await checkIn(actor);
                setBusy(false);
                if (message) setError(message);
              }}
            >
              รายงานตัว
            </Button>
          </div>
        )}
      </section>

      <div className={p.welcome}>
        <section className={p.card} aria-labelledby={`${titleId}-day1`}>
          <h2 id={`${titleId}-day1`}>วันแรกของคุณ</h2>
          <div className={p.facts}>
            <span>
              <Clock fontSize="small" /> เวลา
            </span>
            <b>
              {dateTH(me.start)}
              {me.firstDay && ` · ${me.firstDay.time}`}
            </b>
            <span>
              <Place fontSize="small" /> จุดนัดพบ
            </span>
            <b>{me.firstDay?.place ?? "HR จะแจ้งให้ทราบ"}</b>
            {me.firstDay?.dressCode && (
              <>
                <span>
                  <Checkroom fontSize="small" /> การแต่งกาย
                </span>
                <b>{me.firstDay.dressCode}</b>
              </>
            )}
            <span>
              <Phone fontSize="small" /> ติดต่อ
            </span>
            <b>{me.firstDay?.contact ?? "ฝ่ายทรัพยากรบุคคล"}</b>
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
                    {x.role}
                    {x.job && ` · ${x.job}`}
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
            <Inventory fontSize="small" /> ของที่รอคุณรับ {toConfirm.length} รายการ
          </h2>
          <p>
            {plan.checkedInAt
              ? "ตรวจของจริงก่อน แล้วกดยืนยันรับ หรือแจ้งปัญหาถ้าของไม่ครบ"
              : "รายงานตัวก่อน แล้วจึงยืนยันรับหรือแจ้งปัญหาได้"}
          </p>
          {toConfirm.map((t) => (
            <div className={p.check} key={t.id}>
              <span>
                <strong>{t.title}</strong>
                <small>
                  {owners[t.owner]} · {pickupText(t)}
                </small>
                <ContactLine task={t} person={me} />
              </span>
              <Button
                color="error"
                disabled={!can(t, "report_issue", actor, plan)}
                onClick={() => openHandover(t, true)}
              >
                แจ้งปัญหา
              </Button>
              <Button
                variant="contained"
                disabled={!can(t, "receive", actor, plan)}
                onClick={() => openHandover(t, false)}
              >
                ยืนยันรับ
              </Button>
            </div>
          ))}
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
        {shown.map((t) => {
          const late = isOverdue(t, demoDate);
          return (
            <div className={p.check} key={t.id}>
              {isClosed(t) ? (
                <Check color="success" />
              ) : (
                <Circle color={late ? "error" : "disabled"} />
              )}
              <span>
                <strong>{t.title}</strong>
                {t.createdBy && <span className={p.badge}>งานเพิ่มจากหัวหน้า</span>}
                {!t.mandatory && <span className={p.badge}>ไม่บังคับ</span>}
                <small>
                  {t.detail ? `${t.detail} · ` : ""}
                  <span className={late ? s.red : ""}>
                    {late ? "เกินกำหนด " : "ครบกำหนด "}
                    {dateTH(t.due)}
                  </span>
                  {waitingText(t) ? ` · ${waitingText(t)}` : ""}
                </small>
                {t.status === "ready_for_pickup" && (
                  <small>{pickupText(t)}</small>
                )}
                {t.status === "issue_reported" && t.handover?.issueNote && (
                  <small className={s.red}>
                    ปัญหาที่แจ้ง: {t.handover.issueNote}
                  </small>
                )}
                <BlockedLine task={t} />
                <ContactLine task={t} person={me} />
              </span>
              <StatusTag task={t} />
              {/* งานเอกสารมีหน้าของตัวเอง ไม่ใส่ปุ่มซ้ำทุกแถว */}
              {!t.requiresUpload && (
                <BlockControls
                  task={t}
                  actor={actor}
                  size="medium"
                  onResult={(message) => setError(message ?? "")}
                />
              )}
              {t.requiresUpload && !isClosed(t) && (
                <Button
                  component={Link}
                  href="/employee/documents"
                  variant="outlined"
                >
                  ไปที่เอกสาร
                </Button>
              )}
              {can(t, "start", actor, plan) && (
                <Button
                  variant="outlined"
                  disabled={busy}
                  onClick={() => act(t, "start")}
                >
                  เริ่มทำ
                </Button>
              )}
              {can(t, "complete", actor, plan) && (
                <Button
                  variant="contained"
                  disabled={busy}
                  onClick={() => act(t, "complete")}
                >
                  ทำเสร็จแล้ว
                </Button>
              )}
              {t.status === "ready_for_pickup" && (
                <Button
                  variant="contained"
                  disabled={!can(t, "receive", actor, plan)}
                  onClick={() => openHandover(t, false)}
                >
                  ยืนยันรับ
                </Button>
              )}
            </div>
          );
        })}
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
              <p className={p.lead} style={{ margin: "0 0 8px" }}>
                {pickupText(confirming)}
              </p>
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
                    disabled={!reason.trim() || busy}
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
                    disabled={!received || busy}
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
