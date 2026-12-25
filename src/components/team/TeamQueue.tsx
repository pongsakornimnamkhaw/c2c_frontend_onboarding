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
import { StatusTag, Timeline } from "@/components/portal/TaskBits";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  employees,
  isClosed,
  owners,
  type PlanTask,
  phases,
  supportStaff,
} from "@/mocks/onboarding";
import {
  type Action,
  type Actor,
  applyAction,
  nextStatus,
  usePlanTasks,
  useViewer,
} from "@/services/onboarding";

const filters = [
  {
    label: "ต้องดำเนินการ",
    match: (t: PlanTask) => !isClosed(t) && t.status !== "ready_for_pickup",
  },
  {
    label: "รอพนักงานยืนยัน",
    match: (t: PlanTask) => t.status === "ready_for_pickup",
  },
  { label: "เสร็จแล้ว", match: isClosed },
];
const people = new Map(employees.map((e) => [e.id, e]));
const phaseLabel = new Map<string, string>(
  phases.map((ph) => [ph.id, ph.label]),
);
const isLate = (t: PlanTask) => !isClosed(t) && t.due < demoDate;

/** ปุ่มที่ฝ่ายกดได้ตามสถานะปัจจุบัน */
function actionsFor(task: PlanTask, actor: Actor): Action[] {
  return (["start", "ready_for_pickup", "complete"] as const).filter(
    (a) => nextStatus(task, a, actor) !== null,
  );
}
const buttonText: Record<Action, string> = {
  start: "รับงาน",
  ready_for_pickup: "บันทึกส่งมอบ",
  complete: "ปิดงาน",
  receive: "ยืนยันรับ",
  report_issue: "แจ้งปัญหา",
};

export default function TeamQueue() {
  const tasks = usePlanTasks();
  // ฝ่ายมาจากผู้ใช้ (ตอนนี้เลือกจากมุมขวาบน เมื่อมีระบบล็อกอินจะมาจากบทบาทของผู้ใช้)
  const { supportId } = useViewer();
  const staff = supportStaff.find((x) => x.id === supportId) ?? supportStaff[0];
  const team = staff.team;
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [handover, setHandover] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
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
    setHandover(false);
    setNote("");
    setError("");
  }
  function run(task: PlanTask, action: Action) {
    if (action === "ready_for_pickup" && !handover) {
      setOpenId(task.id);
      setHandover(true);
      return;
    }
    const message = applyAction(task.id, action, actor, note);
    if (message) {
      setOpenId(task.id);
      setError(message);
      return;
    }
    close();
  }

  return (
    <>
      <h1 className={s.heading}>งานของฝ่าย {owners[team]}</h1>
      <p className={p.lead}>
        แสดงเฉพาะงานที่มอบหมายให้ฝ่ายของคุณ อัปเดตสถานะเมื่อเริ่มงานหรือส่งมอบของ
        งานส่งมอบจะปิดได้เมื่อพนักงานกดยืนยันรับเท่านั้น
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
                  {t.status === "issue_reported" && (
                    <small>
                      <span className={s.red}>
                        พนักงานแจ้งว่า “{t.history.at(-1)?.note}”
                      </span>
                    </small>
                  )}
                </span>
              </button>
              <span className={isLate(t) ? s.red : p.due}>
                {isLate(t) ? "เกินกำหนด · " : "ครบกำหนด "}
                {dateTH(t.due)}
              </span>
              <StatusTag task={t} />
              <span className={p.actions}>
                {actions.map((a) => (
                  <Button
                    key={a}
                    size="small"
                    variant={a === "start" ? "outlined" : "contained"}
                    onClick={() => run(t, a)}
                  >
                    {buttonText[a]}
                  </Button>
                ))}
                {!actions.length && (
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
              {handover ? `บันทึกส่งมอบ · ${open.title}` : open.title}
            </DialogTitle>
            <DialogContent>
              <div className={p.facts}>
                <span>พนักงาน</span>
                <b>
                  {openPerson?.name} · {open.employeeId}
                </b>
                <span>ช่วง</span>
                <b>{phaseLabel.get(open.phase)}</b>
                <span>ครบกำหนด</span>
                <b className={isLate(open) ? s.red : ""}>{dateTH(open.due)}</b>
                <span>สถานะ</span>
                <b>
                  <StatusTag task={open} />
                </b>
              </div>
              {open.detail && <p className={p.lead}>{open.detail}</p>}
              {handover ? (
                <TextField
                  autoFocus
                  fullWidth
                  multiline
                  minRows={2}
                  margin="normal"
                  label="บันทึกการส่งมอบ (ไม่บังคับ)"
                  placeholder="เช่น หมายเลขเครื่อง จุดรับของ หรือชื่อผู้รับ"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  helperText="พนักงานจะเห็นข้อความนี้ตอนกดยืนยันรับ"
                />
              ) : (
                <Timeline task={open} />
              )}
              {error && <Alert severity="error">{error}</Alert>}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={close}>{handover ? "ยกเลิก" : "ปิด"}</Button>
              {handover ? (
                <Button
                  variant="contained"
                  onClick={() => run(open, "ready_for_pickup")}
                >
                  ยืนยันว่าส่งมอบแล้ว
                </Button>
              ) : (
                actionsFor(open, actor).map((a) => (
                  <Button
                    key={a}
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
