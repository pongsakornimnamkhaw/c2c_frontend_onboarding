"use client";
import Arrow from "@mui/icons-material/ChevronRightRounded";
import Search from "@mui/icons-material/SearchRounded";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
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
  isClosed,
  isOverdue,
  owners,
  type PlanTask,
  phases,
} from "@/mocks/onboarding";
import {
  type Actor,
  applyAction,
  type Command,
  can,
  timeTH,
  usePeople,
  usePlanTasks,
  useViewer,
} from "@/services/onboarding";

const filters = [
  {
    label: "ต้องดำเนินการ",
    match: (t: PlanTask) => t.status === "todo" || t.status === "in_progress",
  },
  {
    label: "พนักงานแจ้งปัญหา",
    match: (t: PlanTask) => t.status === "issue_reported",
  },
  {
    label: "งานที่ติด",
    match: (t: PlanTask) => !!t.blocked && !isClosed(t),
  },
  {
    label: "รอพนักงานรับ",
    match: (t: PlanTask) => t.status === "ready_for_pickup",
  },
  { label: "เสร็จแล้ว", match: isClosed },
];
const phaseLabel = new Map<string, string>(
  phases.map((ph) => [ph.id, ph.label]),
);
const defaultPlace: Partial<Record<string, string>> = {
  IT: "ห้อง IT ชั้น 4",
  ADMIN: "เคาน์เตอร์ธุรการ ชั้น 1",
};

const asksEmail = (t: PlanTask) => apiMode && t.taskCode === "ACCOUNT_SSO";

/** ปุ่มของทีมตามสถานะ (start → ready_for_pickup สำหรับงานส่งมอบ, start → complete สำหรับงานอื่น) */
const teamCommands = ["start", "ready_for_pickup", "complete"] as const;
const buttonText: Record<(typeof teamCommands)[number], string> = {
  start: "รับงาน",
  ready_for_pickup: "ลงนัดรับของ",
  complete: "ปิดงาน",
};
function actionsFor(task: PlanTask, actor: Actor) {
  return teamCommands.filter((c) => can(task, c, actor));
}

export default function TeamQueue() {
  const tasks = usePlanTasks();
  const { employees, supportStaff } = usePeople();
  const people = new Map(employees.map((e) => [e.id, e]));
  // ทีมมาจากผู้ใช้ (ตอนนี้เลือกจากมุมขวาบน เมื่อต่อ API จะมาจาก GET /api/auth/me → teams)
  const { supportId } = useViewer();
  const staff = supportStaff.find((x) => x.id === supportId) ?? supportStaff[0];
  const team = staff.team;
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [appointment, setAppointment] = useState("");
  const [place, setPlace] = useState("");
  // IT ระบุอีเมลบริษัทตอนปิดงานเปิดบัญชีได้ (POST /api/tasks/{id}/complete)
  const [closing, setClosing] = useState(false);
  const [companyEmail, setCompanyEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  // ปิด dialog เมื่อ Activity ซ่อนหน้านี้ระหว่างเปลี่ยนหน้า
  useLayoutEffect(() => () => setOpenId(null), []);

  // เปลี่ยนผู้ใช้แล้วล้างตัวกรองและคำค้นของคนก่อน
  const [viewedTeam, setViewedTeam] = useState(team);
  if (viewedTeam !== team) {
    setViewedTeam(team);
    setFilter(0);
    setQuery("");
    setOpenId(null);
  }
  const actor: Actor = {
    role: "owner",
    team,
    name: `${staff.name} (${owners[team]})`,
  };
  const mine = tasks.filter((t) => t.owner === team);
  const q = query.trim().toLowerCase();
  const rows = mine.filter(
    (t) =>
      filters[filter].match(t) &&
      `${t.title} ${people.get(t.employeeId)?.name} ${t.employeeId}`
        .toLowerCase()
        .includes(q),
  );
  const open = tasks.find((t) => t.id === openId) ?? null;
  const openPerson = open ? people.get(open.employeeId) : undefined;

  function close() {
    setOpenId(null);
    setScheduling(false);
    setClosing(false);
    setError("");
  }
  function startScheduling(task: PlanTask) {
    const person = people.get(task.employeeId);
    setAppointment(
      task.handover?.appointmentAt?.slice(0, 16) ??
        `${person?.start ?? demoDate}T10:00`,
    );
    setPlace(task.handover?.pickupLocation ?? defaultPlace[team] ?? "");
    setError("");
    setOpenId(task.id);
    setScheduling(true);
  }
  async function run(task: PlanTask, command: Command) {
    if (command === "ready_for_pickup" && !scheduling)
      return startScheduling(task);
    if (command === "complete" && asksEmail(task) && !closing) {
      setCompanyEmail("");
      setError("");
      setOpenId(task.id);
      return setClosing(true);
    }
    setBusy(true);
    const message = await applyAction(task.id, command, actor, {
      // datetime-local ไม่มีโซนเวลา ระบุเป็นเวลาไทย
      appointmentAt: appointment ? `${appointment}:00+07:00` : undefined,
      pickupLocation: place,
      ...(closing && companyEmail.trim()
        ? { companyEmail: companyEmail.trim() }
        : {}),
    });
    setBusy(false);
    if (message) {
      setOpenId(task.id);
      setError(message);
      return;
    }
    close();
  }

  return (
    <>
      <h1 className={s.heading}>
        {owners[team].startsWith("ฝ่าย")
          ? `งานของ${owners[team]}`
          : `งานของฝ่าย ${owners[team]}`}
      </h1>
      <p className={p.lead}>
        แสดงเฉพาะงานที่มอบหมายให้ฝ่ายของคุณ กด “รับงาน” ก่อนเริ่มทำ
        งานส่งมอบต้องลงวันเวลาและจุดนัดรับ แล้วพนักงานจะยืนยันรับเองเมื่อได้ของจริง
        ถ้างานเดินต่อไม่ได้ กด “ติดปัญหา” แล้วบอกว่ารอใคร HR จะเห็นทันที
      </p>
      <section className={s.panel}>
        <div className={s.tools}>
          <fieldset className={p.chips} aria-label="กรองตามสถานะ">
            {filters.map((f, i) => (
              <button
                type="button"
                key={f.label}
                aria-pressed={i === filter}
                onClick={() => setFilter(i)}
              >
                {f.label} <span>{mine.filter(f.match).length}</span>
              </button>
            ))}
          </fieldset>
          <label className={s.search}>
            <Search fontSize="small" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหางาน ชื่อ หรือรหัสพนักงาน"
              aria-label="ค้นหางาน"
            />
          </label>
        </div>
        {rows.map((t) => {
          const person = people.get(t.employeeId);
          const actions = actionsFor(t, actor);
          const late = isOverdue(t, demoDate);
          return (
            <div className={p.task} key={t.id}>
              <button
                type="button"
                className={p.taskMain}
                onClick={() => setOpenId(t.id)}
              >
                {person && <Portrait index={person.photo} />}
                <span>
                  <strong>{t.title}</strong>
                  <small>
                    {person?.name} · {person?.site} · เริ่มงาน{" "}
                    {person && dateTH(person.start)}
                  </small>
                  {t.status === "ready_for_pickup" &&
                    t.handover?.appointmentAt && (
                      <small>
                        นัดรับ {timeTH(t.handover.appointmentAt)} ·{" "}
                        {t.handover.pickupLocation}
                      </small>
                    )}
                  {t.status === "issue_reported" && t.handover?.issueNote && (
                    <small className={s.red}>
                      พนักงานแจ้งว่า “{t.handover.issueNote}”
                    </small>
                  )}
                  <BlockedLine task={t} />
                </span>
              </button>
              <span className={late ? s.red : p.due}>
                {late ? "เกินกำหนด · " : "ครบกำหนด "}
                {dateTH(t.due)}
              </span>
              <StatusTag task={t} />
              <span className={p.actions}>
                {actions.map((a) => (
                  <Button
                    key={a}
                    size="small"
                    disabled={busy}
                    variant={a === "start" ? "outlined" : "contained"}
                    onClick={() => run(t, a)}
                  >
                    {t.status === "issue_reported"
                      ? a === "ready_for_pickup"
                        ? "นัดรับใหม่"
                        : "เริ่มแก้ไข"
                      : buttonText[a]}
                  </Button>
                ))}
                <BlockControls
                  task={t}
                  actor={actor}
                  onResult={(message) => {
                    if (!message) return;
                    setOpenId(t.id);
                    setError(message);
                  }}
                />
                {!actions.length && !t.blocked && (
                  <Button
                    size="small"
                    endIcon={<Arrow />}
                    onClick={() => setOpenId(t.id)}
                  >
                    ดูประวัติ
                  </Button>
                )}
              </span>
            </div>
          );
        })}
        {!rows.length && (
          <div className={s.empty}>
            {q ? "ไม่พบงานที่ตรงกับคำค้น" : "ไม่มีงานในสถานะนี้"}
          </div>
        )}
      </section>

      <Dialog
        open={!!open}
        onClose={close}
        fullWidth
        maxWidth="sm"
        aria-labelledby={titleId}
      >
        {open && (
          <>
            <DialogTitle id={titleId}>
              {scheduling ? `ลงนัดรับของ · ${open.title}` : open.title}
            </DialogTitle>
            <DialogContent>
              <div className={p.facts}>
                <span>พนักงาน</span>
                <b>
                  {openPerson?.name}
                  {!apiMode && ` · ${open.employeeId}`}
                </b>
                <span>ช่วง</span>
                <b>{phaseLabel.get(open.phase)}</b>
                <span>ครบกำหนด</span>
                <b className={isOverdue(open, demoDate) ? s.red : ""}>
                  {dateTH(open.due)}
                </b>
                <span>สถานะ</span>
                <b>
                  <StatusTag task={open} />
                </b>
              </div>
              {open.detail && <p className={p.lead}>{open.detail}</p>}
              <BlockedLine task={open} />
              {scheduling ? (
                <div className={p.form}>
                  <TextField
                    required
                    type="datetime-local"
                    label="วันเวลานัดรับ"
                    value={appointment}
                    onChange={(e) => setAppointment(e.target.value)}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                  <TextField
                    required
                    label="จุดรับของ"
                    placeholder="เช่น ห้อง IT ชั้น 4"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    helperText="พนักงานจะเห็นวันเวลาและจุดรับนี้ และยืนยันรับได้หลังรายงานตัว"
                  />
                </div>
              ) : closing ? (
                <div className={p.form}>
                  <TextField
                    type="email"
                    label="อีเมลบริษัทที่เปิดให้ (ไม่บังคับ)"
                    placeholder="เช่น name@company.com"
                    value={companyEmail}
                    onChange={(e) => setCompanyEmail(e.target.value)}
                  />
                </div>
              ) : (
                // GET /api/tasks ไม่ส่งประวัติมาให้ฝ่ายสนับสนุน
                !apiMode && <Timeline task={open} />
              )}
              {error && <Alert severity="error">{error}</Alert>}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={close}>
                {scheduling || closing ? "ยกเลิก" : "ปิด"}
              </Button>
              {scheduling ? (
                <Button
                  variant="contained"
                  disabled={busy || !appointment || !place.trim()}
                  onClick={() => run(open, "ready_for_pickup")}
                >
                  บันทึกนัดรับ
                </Button>
              ) : (
                actionsFor(open, actor).map((a) => (
                  <Button
                    key={a}
                    disabled={busy}
                    variant={a === "start" ? "outlined" : "contained"}
                    onClick={() => run(open, a)}
                  >
                    {buttonText[a]}
                  </Button>
                ))
              )}
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
