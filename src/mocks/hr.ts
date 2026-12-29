// ข้อมูลจำลอง ณ วันที่ 21 ธันวาคม 2569 ใช้วันที่คงที่เพื่อให้ทุกคนทดสอบผลลัพธ์เดียวกัน
// เมื่อต่อ Backend จริงจะเป็นวันที่ปัจจุบัน (src/lib/dataSource.ts)
import { today } from "@/lib/dataSource";

export const demoDate = today;
export const dateLabel = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "long",
  timeZone: "Asia/Bangkok",
}).format(new Date(`${today}T00:00:00+07:00`));
/** วันอาทิตย์ของสัปดาห์นี้ */
export const weekEnd = (() => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
})();
export const statuses = ["ต้องติดตาม", "กำลังเตรียม", "พร้อมเริ่มงาน"] as const;

/** HR ยืนยันผลทดลองงานและงานบังคับครบแล้ว */
export const closedLabel = "จบขั้นตอนแล้ว";

export type HireTask = {
  id?: string;
  title: string;
  team: string;
  due: string;
  done: boolean;
  /** ทีมเตรียมเสร็จแล้ว แต่พนักงานยังไม่ยืนยันรับ (นับว่าพร้อม แต่ยังไม่นับว่าเสร็จ) */
  ready?: boolean;
  /** ความคืบหน้าของงานที่ยังไม่เสร็จ เช่น รอพนักงานยืนยันรับ */
  note?: string;
  /** พนักงานแจ้งว่าของไม่ครบหรือมีปัญหา */
  issue?: boolean;
  /** ผู้รับผิดชอบแจ้งว่างานติด ข้อความ "ติด: เหตุผล · รอ …" */
  blocked?: string;
};
export type Hire = {
  id: string;
  name: string;
  job: string;
  photo: number;
  site: string;
  start: string;
  tasks: HireTask[];
  /** รหัสที่แสดงให้ผู้ใช้เห็น ถ้าไม่มีใช้ id */
  code?: string;
  /** ความพร้อมที่ Backend คำนวณให้ (DashboardQueries.ReadinessOf) */
  readiness?: (typeof statuses)[number];
  /** HR ยืนยันผลและงานบังคับครบ แผนปิดแล้ว */
  closed?: boolean;
};
const baseTasks = [
  ["ตรวจเอกสาร", "HR"],
  ["เตรียมโน้ตบุ๊ก", "IT"],
  ["สร้างอีเมลบริษัท", "IT"],
  ["ทำบัตรพนักงาน", "ธุรการ"],
];
const siteTasks = [
  ["เตรียมอุปกรณ์ PPE", "ธุรการ"],
  ["นัดอบรมความปลอดภัย", "จป."],
];
function hire(
  id: string,
  name: string,
  job: string,
  photo: number,
  start: string,
  due: string[],
  complete: number,
  site = "สำนักงานใหญ่",
): Hire {
  const steps =
    site === "สำนักงานใหญ่" ? baseTasks : [...baseTasks, ...siteTasks];
  return {
    id,
    name,
    job,
    photo,
    start,
    site,
    tasks: steps.map(([title, team], i) => ({
      title,
      team,
      done: i < complete,
      due: due[i],
    })),
  };
}
const soon = [
  "2026-12-17",
  "2026-12-20",
  "2026-12-21",
  "2026-12-21",
  "2026-12-21",
  "2026-12-21",
];
const later = [
  "2026-12-21",
  "2026-12-22",
  "2026-12-23",
  "2026-12-23",
  "2026-12-23",
  "2026-12-23",
];
const next = [
  "2026-12-23",
  "2026-12-24",
  "2026-12-25",
  "2026-12-25",
  "2026-12-25",
  "2026-12-25",
];
export const hires: Hire[] = [
  hire(
    "EMP001",
    "มะปราง ตัวอย่าง",
    "Frontend Developer",
    3,
    "2026-12-22",
    soon,
    1,
  ),
  hire(
    "EMP002",
    "ต้น วรินทร",
    "Frontend Developer",
    0,
    "2026-12-22",
    soon,
    4,
    "ไซต์โครงการ A",
  ),
  hire("EMP003", "พิมพ์ชนก รุ่งเรือง", "เจ้าหน้าที่การตลาด", 5, "2026-12-23", soon, 4),
  hire(
    "EMP004",
    "ธนภัทร แสงทอง",
    "วิศวกรโครงการ",
    2,
    "2026-12-24",
    later,
    2,
    "ไซต์โครงการ B",
  ),
  hire("EMP005", "อรทัย สุขใจ", "เจ้าหน้าที่บัญชี", 7, "2026-12-24", later, 4),
  hire("EMP006", "ภาคิน อินทร์ทอง", "นักวิเคราะห์ระบบ", 6, "2026-12-28", next, 2),
  // เริ่มงานแล้ว 3 เดือน ใช้สาธิตประเมินรอบ 45/90 (งานจริงมาจาก src/mocks/onboarding.ts)
  hire("EMP007", "วรรณา ศรีสว่าง", "เจ้าหน้าที่จัดซื้อ", 5, "2026-09-02", soon, 4),
];
export function isTaskReady(t: HireTask): boolean {
  return !t.issue && (t.done || t.ready === true);
}

export function isTaskOverdue(t: HireTask): boolean {
  return !isTaskReady(t) && t.due < demoDate;
}

export function getTaskLabel(t: HireTask): string {
  if (t.issue) return "มีปัญหา";
  if (t.done) return "เสร็จแล้ว";
  if (t.blocked) return "งานติด";
  if (isTaskReady(t)) return "พร้อมรับ รอพนักงานยืนยัน";
  return isTaskOverdue(t) ? "เกินกำหนด" : "รอดำเนินการ";
}

export function getStatus(h: Hire) {
  if (h.closed) return closedLabel;
  if (h.readiness) return h.readiness;
  // งานที่ติดทำให้คนนั้นขึ้น "ต้องติดตาม" เสมอ (TEAM_PLAN งาน B2)
  if (h.tasks.some((t) => t.blocked && !t.done)) return statuses[0];
  if (h.tasks.every(isTaskReady)) return statuses[2];

  return h.tasks.some((t) => t.issue || isTaskOverdue(t))
    ? statuses[0]
    : statuses[1];
}
export function dateTH(iso: string) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date(`${iso}T00:00:00+07:00`));
}
export type Template = { id: string; name: string; items: string[] };
export const samples: Template[] = [
  {
    id: "office",
    name: "พนักงานประจำ • สำนักงานใหญ่",
    items: baseTasks.map((t) => t[0]),
  },
  {
    id: "site",
    name: "พนักงานประจำ • ไซต์โครงการ",
    items: [...baseTasks, ...siteTasks].map((t) => t[0]),
  },
];
