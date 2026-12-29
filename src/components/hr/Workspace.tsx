"use client";
import Assignment from "@mui/icons-material/AssignmentLateOutlined";
import Check from "@mui/icons-material/CheckCircleOutlineRounded";
import Arrow from "@mui/icons-material/ChevronRightRounded";
import Calendar from "@mui/icons-material/EventAvailableOutlined";
import People from "@mui/icons-material/GroupsOutlined";
import Clock from "@mui/icons-material/ScheduleRounded";
import Search from "@mui/icons-material/SearchRounded";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import Link from "next/link";
import { useState } from "react";
import p from "@/components/portal/portal.module.css";
import { apiMode, ssoMode } from "@/lib/dataSource";
import {
  closedLabel,
  dateTH,
  demoDate,
  getStatus,
  getTaskLabel,
  type Hire,
  isTaskOverdue,
  statuses,
  weekEnd,
} from "@/mocks/hr";
import { useHires } from "@/services/hr";
import { useOpenHire } from "@/services/onboarding";
import HireReview from "./HireReview";
import { Portrait } from "./HrShell";
import s from "./hr.module.css";
import ManpowerDemo from "./ManpowerDemo";

const stats = [
  { label: "พนักงานใหม่ทั้งหมด", icon: People, match: (_h: Hire) => true },
  {
    label: "เริ่มงานสัปดาห์นี้",
    icon: Calendar,
    match: (h: Hire) => h.start >= demoDate && h.start <= weekEnd,
  },
  {
    label: "พร้อมเริ่มงาน",
    icon: Check,
    match: (h: Hire) => getStatus(h) === statuses[2],
  },
  {
    label: "ต้องติดตาม",
    icon: Assignment,
    match: (h: Hire) => getStatus(h) === statuses[0],
  },
];
function Person({ person }: { person: Hire }) {
  return (
    <span className={s.person}>
      <Portrait index={person.photo} />
      <span>
        <strong>{person.name}</strong>
        <small>{person.job}</small>
      </span>
    </span>
  );
}
function Status({ person }: { person: Hire }) {
  const label = getStatus(person);
  const tone = label === closedLabel ? 2 : statuses.indexOf(label);
  return (
    <span className={s.tag} data-tone={tone}>
      {label}
    </span>
  );
}
export default function Workspace({
  view,
}: {
  view: "dashboard" | "employees" | "tasks";
}) {
  const dashboard = view === "dashboard";
  const tasks = view === "tasks";
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** ฝ่ายที่เลือกในหน้า "ติดตามงาน" (null = ทุกฝ่าย) */
  const [team, setTeam] = useState<string | null>(null);
  const hires = useHires();
  useOpenHire(selectedId);
  const selected = hires.find((h) => h.id === selectedId) ?? null;
  // งานที่ติดขึ้นก่อน แล้วเรียงตามวันครบกำหนด
  const pending = hires
    .flatMap((person) =>
      person.tasks.filter((t) => !t.done).map((t) => ({ ...t, person })),
    )
    .sort(
      (a, b) =>
        Number(!!b.blocked) - Number(!!a.blocked) || a.due.localeCompare(b.due),
    );
  // ฝ่ายที่มีงานติดหรือเกินกำหนด เรียงจากมากไปน้อย
  const byTeam = [...new Set(pending.map((t) => t.team))]
    .map((name) => {
      const list = pending.filter((t) => t.team === name);
      return {
        name,
        stuck: list.filter((t) => t.blocked).length,
        late: list.filter((t) => isTaskOverdue(t)).length,
      };
    })
    .filter((x) => x.stuck || x.late)
    .sort((a, b) => b.stuck + b.late - (a.stuck + a.late));
  const matches = (h: Hire, extra = "") =>
    [h.name, h.job, h.site, h.code ?? h.id, extra]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  const people = hires.filter((h) => stats[filter].match(h) && matches(h));
  const jobs = pending.filter(
    (t) =>
      (!team || t.team === team) && matches(t.person, `${t.title} ${t.team}`),
  );
  const late = pending.filter((t) => isTaskOverdue(t)).length;
  const stuck = pending.filter((t) => t.blocked).length;
  const startSoon = hires.filter(stats[1].match).length;
  return (
    <>
      {dashboard ? (
        <>
          <section className={s.hero}>
            <div className={s.eyebrow}>
              FIRSTDAY &nbsp; / &nbsp; HR DASHBOARD
            </div>
            <h1>สวัสดี{!ssoMode && " คุณมิน"}</h1>
            <p>
              สัปดาห์นี้มีพนักงานใหม่เริ่มงาน <b>{startSoon} คน</b> มีงานเกินกำหนด{" "}
              <b>{late} งาน</b> และงานที่แจ้งว่าติด <b>{stuck} งาน</b>
            </p>
            <Button
              component={Link}
              href="/hr/tasks"
              variant="contained"
              endIcon={<Arrow />}
            >
              ดูงานที่ต้องติดตาม
            </Button>
          </section>
          <div className={s.cards}>
            {stats.map(({ label, icon: Icon, match }, i) => (
              <button
                type="button"
                className={s.card}
                key={label}
                aria-pressed={i === filter}
                onClick={() => {
                  setFilter(i === filter ? 0 : i);
                  setQuery("");
                }}
              >
                <span className={s.symbol}>
                  <Icon />
                </span>
                <span>
                  {label}
                  <strong>
                    {hires.filter(match).length}
                    <small>คน</small>
                  </strong>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className={s.tools} style={{ padding: 0, marginBottom: 20 }}>
          <h1 className={s.heading}>{tasks ? "ติดตามงาน" : "พนักงานใหม่"}</h1>
          {apiMode && !tasks && <ManpowerDemo />}
        </div>
      )}
      <section className={s.panel}>
        <div className={s.tools}>
          <h2>
            {tasks
              ? "งานที่ยังไม่เสร็จ"
              : filter
                ? stats[filter].label
                : "รายชื่อพนักงานใหม่"}{" "}
            <span>{tasks ? jobs.length : people.length}</span>
          </h2>
          <label className={s.search}>
            <Search fontSize="small" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tasks ? "ค้นหางาน ชื่อ หรือฝ่าย" : "ค้นหาชื่อ ตำแหน่ง หรือสถานที่"
              }
              aria-label="ค้นหา"
            />
          </label>
        </div>
        {tasks && byTeam.length > 0 && (
          <fieldset
            className={p.chips}
            aria-label="งานติดและงานเกินกำหนด แยกตามฝ่าย"
            style={{ padding: "0 20px 14px" }}
          >
            <button
              type="button"
              aria-pressed={!team}
              onClick={() => setTeam(null)}
            >
              ทุกฝ่าย <span>{pending.length}</span>
            </button>
            {byTeam.map((x) => (
              <button
                type="button"
                key={x.name}
                aria-pressed={team === x.name}
                onClick={() => setTeam(team === x.name ? null : x.name)}
              >
                {x.name}
                {x.stuck > 0 && ` · ติด ${x.stuck}`}
                {x.late > 0 && ` · เกินกำหนด ${x.late}`}
              </button>
            ))}
          </fieldset>
        )}
        {tasks ? (
          <div>
            {jobs.map((t) => (
              <button
                type="button"
                className={s.job}
                key={t.person.id + (t.id ?? t.title)}
                onClick={() => setSelectedId(t.person.id)}
              >
                <span>
                  <strong>{t.title}</strong>
                  <small>
                    {t.person.name} · {t.team}
                    {t.note ? ` · ${t.note}` : ""}
                  </small>
                  {t.blocked && (
                    <small className={p.blocked}>{t.blocked}</small>
                  )}
                </span>
                <span className={isTaskOverdue(t) ? s.red : ""}>
                  {isTaskOverdue(t) ? "เกินกำหนด · " : ""}
                  {dateTH(t.due)}
                </span>
                <Arrow />
              </button>
            ))}
          </div>
        ) : (
          <>
            <div className={s.columns}>
              <span>ชื่อและตำแหน่ง</span>
              <span>วันเริ่มงาน</span>
              <span>งานที่เสร็จ</span>
              <span>ความพร้อม</span>
            </div>
            {people.map((h) => {
              const n = h.tasks.filter((t) => t.done).length;
              return (
                <button
                  type="button"
                  key={h.id}
                  className={s.row}
                  onClick={() => setSelectedId(h.id)}
                >
                  <Person person={h} />
                  <span className={s.start}>
                    {dateTH(h.start)}
                    <small>{h.site}</small>
                  </span>
                  <span className={s.progress}>
                    <span>
                      <span
                        style={{ width: `${(100 * n) / h.tasks.length}%` }}
                      />
                    </span>
                    {n}/{h.tasks.length}
                  </span>
                  <Status person={h} />
                  <Arrow fontSize="small" />
                </button>
              );
            })}
          </>
        )}
        {(tasks ? !jobs.length : !people.length) && (
          <div className={s.empty}>
            ไม่พบรายการที่ตรงกับคำค้น{" "}
            <Button
              onClick={() => {
                setQuery("");
                setFilter(0);
                setTeam(null);
              }}
            >
              แสดงทั้งหมด
            </Button>
          </div>
        )}
      </section>
      <Dialog
        fullWidth
        maxWidth="sm"
        open={!!selected}
        onClose={() => setSelectedId(null)}
        aria-labelledby="personTitle"
      >
        {selected && (
          <>
            <DialogTitle id="personTitle">
              {selected.name} · {selected.code ?? selected.id}
            </DialogTitle>
            <DialogContent>
              <p>
                {selected.job} · {selected.site}
              </p>
              <p>เริ่มงาน {dateTH(selected.start)}</p>
              <HireReview
                key={selected.id}
                employeeId={selected.id}
                name={selected.name}
              />
              <br />
              {selected.tasks.map((t) => (
                <div className={s.detail} key={t.id ?? t.title}>
                  {t.done ? (
                    <Check color="success" />
                  ) : (
                    <Clock color={isTaskOverdue(t) ? "error" : "action"} />
                  )}
                  <span>
                    <strong>{t.title}</strong>
                    <small>
                      {t.team} · ครบกำหนด {dateTH(t.due)}
                    </small>
                    {t.blocked && !t.done && (
                      <small className={p.blocked}>{t.blocked}</small>
                    )}
                  </span>
                  <span
                    className={
                      t.issue || t.blocked || isTaskOverdue(t) ? s.red : ""
                    }
                  >
                    {getTaskLabel(t)}
                    {t.note && getTaskLabel(t) !== t.note ? ` · ${t.note}` : ""}
                  </span>
                </div>
              ))}
            </DialogContent>
          </>
        )}
        <DialogActions>
          <Button onClick={() => setSelectedId(null)}>ปิด</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
