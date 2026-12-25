// ข้อมูลจำลอง ณ วันที่ 21 ธันวาคม 2569 ใช้วันที่คงที่เพื่อให้ทุกคนทดสอบผลลัพธ์เดียวกัน
export const demoDate = "2026-12-21";
export const dateLabel = "21 ธันวาคม 2569";
export const weekEnd = "2026-12-27";
export const statuses = ["ต้องติดตาม", "กำลังเตรียม", "พร้อมเริ่มงาน"] as const;

type Task = {
  title: string;
  team: string;
  due: string;
  done: boolean;
  /** ความคืบหน้าของงานที่ยังไม่เสร็จ เช่น รอพนักงานยืนยันรับ */
  note?: string;
  /** พนักงานแจ้งว่าของไม่ครบหรือมีปัญหา */
  issue?: boolean;
};
export type Hire = {
  id: string;
  name: string;
  job: string;
  photo: number;
  site: string;
  start: string;
  tasks: Task[];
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
];
export function getStatus(h: Hire) {
  if (h.tasks.every((t) => t.done)) return statuses[2];
  return h.tasks.some((t) => !t.done && (t.issue || t.due < demoDate))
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
