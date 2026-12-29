"use client";
import Assignment from "@mui/icons-material/AssignmentLateOutlined";
import Check from "@mui/icons-material/CheckCircleRounded";
import Arrow from "@mui/icons-material/ChevronRightRounded";
import Delete from "@mui/icons-material/DeleteOutlineRounded";
import Rate from "@mui/icons-material/FactCheckOutlined";
import People from "@mui/icons-material/GroupsOutlined";
import Circle from "@mui/icons-material/RadioButtonUncheckedRounded";
import Task from "@mui/icons-material/TaskAltRounded";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Tab,
  Tabs,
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
} from "@/components/portal/TaskBits";
import { apiMode } from "@/lib/dataSource";
import { dateTH, demoDate } from "@/mocks/hr";
import {
  type Employee,
  type Evaluation,
  isClosed,
  isOverdue,
  owners,
  type PlanTask,
  phases,
  probationDue,
} from "@/mocks/onboarding";
import {
  type Actor,
  applyAction,
  type Command,
  can,
  canRemove,
  removeTeamTask,
  sentDecision,
  useOnboarding,
  useViewer,
  wasExtended,
} from "@/services/onboarding";
import AddTaskForm from "./AddTaskForm";
import BuddyForm from "./BuddyForm";
import ReviewTab from "./ReviewTab";

const isLate = (t: PlanTask) => isOverdue(t, demoDate);

type Row = {
  person: Employee;
  plan: PlanTask[];
  mine: PlanTask[];
  late: number;
  /** งานที่ผู้รับผิดชอบแจ้งว่าติด */
  stuck: number;
  evaluation?: Evaluation;
  /** ส่งผลตัดสินจากเครื่องอื่น รู้จาก Backend ว่าส่งแล้วแต่ไม่รู้ผล */
  sent: boolean;
};
/** HR ยืนยันการขยายเวลาแล้ว หัวหน้าต้องประเมินรอบถัดไป */
const needsNextRound = (e: Evaluation) =>
  !!e.confirmed && e.result === "extend";
const filters = [
  { label: "ลูกทีมทั้งหมด", icon: People, match: (_r: Row) => true },
  {
    label: "มีงานของคุณค้าง",
    icon: Task,
    match: (r: Row) => r.mine.some((t) => !isClosed(t)),
  },
  {
    label: "ต้องติดตาม",
    icon: Assignment,
    match: (r: Row) => r.late > 0 || r.stuck > 0,
  },
  {
    label: "รอประเมินทดลองงาน",
    icon: Rate,
    match: (r: Row) =>
      r.evaluation
        ? needsNextRound(r.evaluation)
        : !r.sent || wasExtended(r.person),
  },
];

function RowTag({ row }: { row: Row }) {
  const [tone, text] = row.evaluation
    ? row.evaluation.confirmed
      ? needsNextRound(row.evaluation)
        ? [1, "ขยายเวลา รอประเมินรอบถัดไป"]
        : [2, "HR ยืนยันผลประเมินแล้ว"]
      : [1, "ส่งผลแล้ว รอ HR ยืนยัน"]
    : row.sent
      ? wasExtended(row.person)
        ? [1, "ขยายเวลาแล้ว ตรวจรอบประเมิน"]
        : [2, "ส่งผลตัดสินแล้ว"]
      : row.stuck
        ? [0, `งานติด ${row.stuck} งาน`]
        : row.late
          ? [0, `ต้องติดตาม ${row.late} งาน`]
          : [1, "กำลังดำเนินการ"];
  return (
    <span className={s.tag} data-tone={tone}>
      {text}
    </span>
  );
}

export default function TeamBoard() {
  const { tasks, evaluations, reviews, people } = useOnboarding();
  const { employees, managers } = people;
  const { managerId } = useViewer();
  const [filter, setFilter] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const [removing, setRemoving] = useState<{
    id: string;
    reason: string;
  } | null>(null);
  const titleId = useId();
  useLayoutEffect(() => () => setOpenId(null), []);

  const manager = managers.find((m) => m.id === managerId) ?? managers[0];
  const actor: Actor = {
    role: "owner",
    team: "Manager",
    managerId: manager.id,
    name: `${manager.name} (หัวหน้างาน)`,
  };
  const rows: Row[] = employees
    .filter((e) => e.manager.id === manager.id)
    .map((person) => {
      const plan = tasks.filter((t) => t.employeeId === person.id);
      return {
        person,
        plan,
        mine: plan.filter((t) => t.owner === "Manager"),
        late: plan.filter(isLate).length,
        stuck: plan.filter((t) => t.blocked && !isClosed(t)).length,
        evaluation: evaluations
          .filter((e) => e.employeeId === person.id)
          .at(-1),
        sent: !!sentDecision(reviews, person.id),
      };
    });
  const shown = rows.filter(filters[filter].match);
  const open = rows.find((r) => r.person.id === openId);

  function close() {
    setOpenId(null);
    setNotice(null);
    setRemoving(null);
  }
  function show(id: string, nextTab = 0) {
    setOpenId(id);
    setTab(nextTab);
    setNotice(null);
  }
  async function report(work: Promise<string | null>, ok: string) {
    const message = await work;
    setNotice(message ? { text: message, ok: false } : { text: ok, ok: true });
    return !message;
  }
  const commandText: Partial<Record<Command, string>> = {
    start: "เริ่มทำ",
    complete: "ทำเสร็จแล้ว",
    skip: "ข้ามงาน",
  };

  return (
    <>
      <section className={s.hero}>
        <div className={s.eyebrow}>FIRSTDAY &nbsp; / &nbsp; MANAGER</div>
        <h1>ทีมของคุณ{manager.name.split(" ")[0]}</h1>
        <p>
          ลูกทีมใหม่ <b>{rows.length} คน</b> · งานของคุณที่ยังค้าง{" "}
          <b>
            {rows.flatMap((r) => r.mine).filter((t) => !isClosed(t)).length} งาน
          </b>
        </p>
      </section>
      <div className={s.cards}>
        {filters.map(({ label, icon: Icon, match }, i) => (
          <button
            type="button"
            className={s.card}
            key={label}
            aria-pressed={i === filter}
            onClick={() => setFilter(i === filter ? 0 : i)}
          >
            <span className={s.symbol}>
              <Icon />
            </span>
            <span>
              {label}
              <strong>
                {rows.filter(match).length}
                <small>คน</small>
              </strong>
            </span>
          </button>
        ))}
      </div>

      <section className={s.panel}>
        <div className={s.tools}>
          <h2>
            {filters[filter].label} <span>{shown.length}</span>
          </h2>
        </div>
        <div className={s.columns}>
          <span>ชื่อและตำแหน่ง</span>
          <span>วันเริ่มงาน</span>
          <span>งานที่เสร็จ</span>
          <span>สถานะ</span>
        </div>
        {shown.map((r) => {
          const n = r.plan.filter(isClosed).length;
          return (
            <button
              type="button"
              key={r.person.id}
              className={s.row}
              onClick={() => show(r.person.id)}
            >
              <span className={s.person}>
                <Portrait index={r.person.photo} />
                <span>
                  <strong>{r.person.name}</strong>
                  <small>{r.person.job}</small>
                </span>
              </span>
              <span className={s.start}>
                {dateTH(r.person.start)}
                <small>{r.person.site}</small>
              </span>
              <span className={s.progress}>
                <span>
                  <span style={{ width: `${(100 * n) / r.plan.length}%` }} />
                </span>
                {n}/{r.plan.length}
              </span>
              <RowTag row={r} />
              <Arrow fontSize="small" />
            </button>
          );
        })}
        {!shown.length && (
          <div className={s.empty}>
            ไม่มีลูกทีมในกลุ่มนี้{" "}
            <Button onClick={() => setFilter(0)}>แสดงทั้งหมด</Button>
          </div>
        )}
      </section>

      <Dialog
        open={!!open}
        onClose={close}
        fullWidth
        maxWidth="md"
        aria-labelledby={titleId}
      >
        {open && (
          <>
            <DialogTitle id={titleId}>
              {open.person.name} · {open.person.job}
              <small className={p.subtitle}>
                เริ่มงาน {dateTH(open.person.start)} · {open.person.site} ·
                ครบกำหนดประเมิน {dateTH(probationDue(open.person, evaluations))}
              </small>
            </DialogTitle>
            <Tabs
              value={tab}
              onChange={(_, v: number) => {
                setTab(v);
                setNotice(null);
              }}
              variant="scrollable"
              allowScrollButtonsMobile
              className={p.dialogTabs}
            >
              <Tab label="แผนงาน" />
              <Tab label="เพิ่มงานทีม" />
              <Tab label="ประเมิน" />
            </Tabs>
            <DialogContent>
              {notice && (
                <Alert
                  severity={notice.ok ? "success" : "error"}
                  onClose={() => setNotice(null)}
                  sx={{ mb: 2 }}
                >
                  {notice.text}
                </Alert>
              )}
              {tab === 0 && apiMode && (
                <BuddyForm
                  key={open.person.id}
                  person={open.person}
                  actor={actor}
                />
              )}
              {tab === 0 &&
                phases.map((ph) => {
                  const list = open.plan
                    .filter((t) => t.phase === ph.id)
                    .sort((a, b) => a.due.localeCompare(b.due));
                  if (!list.length) return null;
                  return (
                    <div key={ph.id} className={p.group}>
                      <h3>{ph.label}</h3>
                      {list.map((t) => (
                        <div className={p.check} key={t.id}>
                          {isClosed(t) ? (
                            <Check color="success" />
                          ) : (
                            <Circle color={isLate(t) ? "error" : "disabled"} />
                          )}
                          <span>
                            <strong>{t.title}</strong>
                            <span
                              className={p.badge}
                              data-tone={t.mandatory ? "req" : ""}
                            >
                              {t.mandatory ? "งานบังคับ" : "งานเพิ่มเติม"}
                            </span>
                            <small>
                              {owners[t.owner]} ·{" "}
                              <span className={isLate(t) ? s.red : ""}>
                                {isLate(t) ? "เกินกำหนด " : "ครบกำหนด "}
                                {dateTH(t.due)}
                              </span>
                              {t.detail ? ` · ${t.detail}` : ""}
                            </small>
                            <BlockedLine task={t} />
                          </span>
                          <StatusTag task={t} />
                          <BlockControls
                            task={t}
                            actor={actor}
                            onResult={(message) =>
                              setNotice(
                                message
                                  ? { text: message, ok: false }
                                  : {
                                      text: t.blocked
                                        ? `บันทึกว่า “${t.title}” แก้ได้แล้ว`
                                        : `แจ้งว่า “${t.title}” ติดแล้ว HR จะเห็นทันที`,
                                      ok: true,
                                    },
                              )
                            }
                          />
                          {(["start", "complete", "skip"] as const)
                            .filter((c) => can(t, c, actor))
                            .map((c) => (
                              <Button
                                key={c}
                                size="small"
                                variant={
                                  c === "complete" ? "contained" : "outlined"
                                }
                                onClick={() =>
                                  report(
                                    applyAction(t.id, c, actor),
                                    `${commandText[c]} “${t.title}” แล้ว`,
                                  )
                                }
                              >
                                {commandText[c]}
                              </Button>
                            ))}
                          {canRemove(t) && (
                            <IconButton
                              size="small"
                              aria-label={`ลบงาน ${t.title}`}
                              onClick={() =>
                                setRemoving({ id: t.id, reason: "" })
                              }
                            >
                              <Delete fontSize="small" />
                            </IconButton>
                          )}
                          {removing?.id === t.id && (
                            <div className={p.inlineForm}>
                              <TextField
                                autoFocus
                                size="small"
                                fullWidth
                                required
                                label="เหตุผลที่ลบงาน"
                                value={removing.reason}
                                onChange={(e) =>
                                  setRemoving({
                                    id: t.id,
                                    reason: e.target.value,
                                  })
                                }
                              />
                              <Button
                                size="small"
                                onClick={() => setRemoving(null)}
                              >
                                ยกเลิก
                              </Button>
                              <Button
                                size="small"
                                color="error"
                                variant="contained"
                                disabled={!removing.reason.trim()}
                                onClick={async () => {
                                  if (
                                    await report(
                                      removeTeamTask(
                                        t.id,
                                        removing.reason,
                                        actor,
                                      ),
                                      `ลบงาน “${t.title}” แล้ว`,
                                    )
                                  )
                                    setRemoving(null);
                                }}
                              >
                                ลบงาน
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              {tab === 1 && (
                <AddTaskForm
                  person={open.person}
                  actor={actor}
                  onDone={(title) => {
                    setTab(0);
                    setNotice({
                      text: `เพิ่มงาน “${title}” แล้ว พนักงานจะเห็นใน Checklist ทันที`,
                      ok: true,
                    });
                  }}
                />
              )}
              {tab === 2 && (
                <ReviewTab
                  key={open.person.id}
                  person={open.person}
                  actor={actor}
                  evaluation={open.evaluation}
                />
              )}
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={close}>ปิด</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
