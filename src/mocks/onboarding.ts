// ข้อมูลจำลองแผน Onboarding รายคน ใช้ร่วมกันระหว่างหน้าพนักงาน หัวหน้า และฝ่ายสนับสนุน
// รหัสและชื่อพนักงานตรงกับ src/mocks/hr.ts เพื่อให้รวมข้อมูลกับฝั่ง HR ได้ภายหลัง
// วันที่อ้างอิงใช้ demoDate (21 ธ.ค. 2569) จาก src/mocks/hr.ts

/** ค่า id ตรงกับ OnboardingStage ของ Backend (docs/FRONTEND_CONTRACT_ALIGNMENT.md ข้อ 5) */
export const phases = [
  { id: "pre_boarding", label: "เอกสารและสัญญา" },
  { id: "pre_start", label: "เตรียมความพร้อม" },
  { id: "first_day", label: "วันแรก" },
  { id: "first_month", label: "เดือนแรก" },
  { id: "probation", label: "ทดลองงาน" },
] as const;
export type PhaseId = (typeof phases)[number]["id"];

/** ผู้รับผิดชอบงาน ฝ่ายสนับสนุนคือ IT, GA, Payroll และ Safety */
export const owners = {
  HR: "HR",
  IT: "IT",
  GA: "ธุรการ (GA)",
  Payroll: "Payroll",
  Safety: "จป. ความปลอดภัย",
  Manager: "หัวหน้างาน",
  Employee: "พนักงานใหม่",
} as const;
export type Owner = keyof typeof owners;
export const supportTeams = ["IT", "GA", "Payroll", "Safety"] as const;
export type SupportTeam = (typeof supportTeams)[number];

/**
 * ค่าตรงกับ PlanTaskStatus ของ Backend (docs/FRONTEND_CONTRACT_ALIGNMENT.md ข้อ 1)
 * - todo              ยังไม่เริ่ม
 * - in_progress       ฝ่ายที่รับผิดชอบกำลังดำเนินการ
 * - ready_for_pickup  ของพร้อมแล้ว รอพนักงานยืนยันรับ (เฉพาะงาน handover)
 * - received          พนักงานยืนยันรับแล้ว (จบงาน handover)
 * - issue_reported    พนักงานแจ้งว่าของไม่ครบหรือมีปัญหา รอฝ่ายแก้ไข (เฉพาะงาน handover)
 * - done              เสร็จแล้ว (งาน action และ self)
 * - skipped           ข้ามงาน (เฉพาะงานที่ไม่บังคับ หรือแผนถูกยกเลิก)
 */
export type TaskStatus =
  | "todo"
  | "in_progress"
  | "ready_for_pickup"
  | "received"
  | "issue_reported"
  | "done"
  | "skipped";

/**
 * - action    ฝ่ายที่รับผิดชอบทำแล้วปิดงานเอง
 * - handover  ฝ่ายส่งมอบของ แล้วพนักงานต้องกดยืนยันรับจึงจะปิดงานได้
 * - self      พนักงานใหม่ทำเองและปิดงานเอง
 */
export type TaskKind = "action" | "handover" | "self";

export type TaskEvent = {
  at: string;
  by: string;
  action:
    | "start"
    | "ready_for_pickup"
    | "receive"
    | "report_issue"
    | "complete";
  note?: string;
};
export type PlanTask = {
  id: string;
  employeeId: string;
  title: string;
  detail?: string;
  phase: PhaseId;
  owner: Owner;
  kind: TaskKind;
  mandatory: boolean;
  due: string;
  status: TaskStatus;
  history: TaskEvent[];
  /** หน้าที่ใช้ทำงานนี้ เช่น งานส่งเอกสารไปที่หน้าอัปโหลด */
  link?: string;
  /** มีค่าเมื่อหัวหน้างานเพิ่มงานเอง (งานเพิ่มเติม ไม่ใช่งานบังคับ) */
  createdBy?: string;
};
/** งานจบแล้ว ไม่ต้องติดตามต่อ */
export const isClosed = (t: Pick<PlanTask, "status">) =>
  t.status === "done" || t.status === "received" || t.status === "skipped";
export type Person = { name: string; job: string; photo: number };
export type Manager = Person & { id: string };
export type Employment = "ประจำ" | "สัญญาจ้าง";
export type Employee = Person & {
  id: string;
  site: string;
  department: string;
  employment: Employment;
  start: string;
  manager: Manager;
  buddy: Person;
  firstDay: { time: string; place: string; contact: string };
};

export const managers: Manager[] = [
  { id: "MGR01", name: "กิตติ ศรีสุข", job: "Engineering Manager", photo: 4 },
  { id: "MGR02", name: "สมชาย ใจดี", job: "ผู้จัดการโครงการ", photo: 8 },
];
/** เจ้าหน้าที่ฝ่ายสนับสนุน แต่ละคนเห็นและแก้ได้เฉพาะงานของฝ่ายตัวเอง (ตาม README) */
export type SupportStaff = Person & { id: string; team: SupportTeam };
export const supportStaff: SupportStaff[] = [
  { id: "SUP01", name: "สมพงษ์ รักดี", job: "IT Support", photo: 5, team: "IT" },
  { id: "SUP02", name: "วิไล ศรีงาม", job: "เจ้าหน้าที่ธุรการ", photo: 1, team: "GA" },
  {
    id: "SUP03",
    name: "ศิริพร มั่นคง",
    job: "เจ้าหน้าที่ Payroll",
    photo: 7,
    team: "Payroll",
  },
  {
    id: "SUP04",
    name: "ประเสริฐ ปลอดภัย",
    job: "เจ้าหน้าที่ความปลอดภัย",
    photo: 2,
    team: "Safety",
  },
];
const hq = {
  site: "สำนักงานใหญ่",
  place: "ล็อบบี้ อาคารศุภาลัย แกรนด์ ทาวเวอร์ ชั้น 1 (จุดลงทะเบียน HR)",
};
export const isSite = (e: Employee) => e.site !== hq.site;
export const employees: Employee[] = [
  {
    id: "EMP001",
    name: "มะปราง ตัวอย่าง",
    job: "Frontend Developer",
    photo: 3,
    site: hq.site,
    department: "Digital Product",
    employment: "ประจำ",
    start: "2026-12-22",
    manager: managers[0],
    buddy: { name: "ต้น วรินทร", job: "Frontend Developer", photo: 0 },
    firstDay: {
      time: "08:30 น.",
      place: hq.place,
      contact: "มิน (HR) 02-000-0000",
    },
  },
  {
    id: "EMP002",
    name: "ต้น วรินทร",
    job: "Frontend Developer",
    photo: 0,
    site: "ไซต์โครงการ A",
    department: "Digital Product",
    employment: "สัญญาจ้าง",
    start: "2026-12-22",
    manager: managers[0],
    buddy: { name: "ภาคิน อินทร์ทอง", job: "นักวิเคราะห์ระบบ", photo: 6 },
    firstDay: {
      time: "08:00 น.",
      place: "สำนักงานสนามไซต์โครงการ A อาคารชั่วคราว ชั้น 1",
      contact: "มิน (HR) 02-000-0000",
    },
  },
  {
    id: "EMP004",
    name: "ธนภัทร แสงทอง",
    job: "วิศวกรโครงการ",
    photo: 2,
    site: "ไซต์โครงการ B",
    department: "วิศวกรรมโครงการ",
    employment: "ประจำ",
    start: "2026-12-24",
    manager: managers[1],
    buddy: { name: "อรทัย สุขใจ", job: "เจ้าหน้าที่บัญชี", photo: 7 },
    firstDay: {
      time: "08:00 น.",
      place: "สำนักงานสนามไซต์โครงการ B ประตู 2",
      contact: "มิน (HR) 02-000-0000",
    },
  },
];

type Step = {
  key: string;
  title: string;
  detail?: string;
  phase: PhaseId;
  owner: Owner;
  kind: TaskKind;
  /** จำนวนวันนับจากวันเริ่มงาน ค่าลบคือก่อนเริ่มงาน */
  offset: number;
  mandatory?: boolean;
  link?: string;
};
const officeSteps: Step[] = [
  {
    key: "docs",
    title: "ส่งเอกสารเริ่มงาน",
    detail: "อัปโหลดเอกสารบังคับให้ครบ งานนี้จะเสร็จเองเมื่อส่งครบ",
    phase: "pre_boarding",
    owner: "Employee",
    kind: "self",
    offset: -5,
    link: "/employee/documents",
  },
  {
    key: "review",
    title: "ตรวจเอกสาร",
    phase: "pre_boarding",
    owner: "HR",
    kind: "action",
    offset: -3,
  },
  {
    key: "payroll",
    title: "ตั้งค่าบัญชีรับเงินเดือน",
    phase: "pre_boarding",
    owner: "Payroll",
    kind: "action",
    offset: -2,
  },
  {
    key: "laptop",
    title: "เตรียมโน้ตบุ๊ก",
    detail: "ติดตั้งโปรแกรมมาตรฐานและบัญชีผู้ใช้ให้พร้อมใช้งาน",
    phase: "pre_start",
    owner: "IT",
    kind: "handover",
    offset: -2,
  },
  {
    key: "email",
    title: "สร้างอีเมลบริษัท",
    phase: "pre_start",
    owner: "IT",
    kind: "action",
    offset: -1,
  },
  {
    key: "card",
    title: "ทำบัตรพนักงาน",
    phase: "pre_start",
    owner: "GA",
    kind: "handover",
    offset: -1,
  },
  {
    key: "orientation",
    title: "รายงานตัวและปฐมนิเทศ",
    phase: "first_day",
    owner: "HR",
    kind: "action",
    offset: 0,
  },
  {
    key: "meet",
    title: "พบหัวหน้างานและพี่เลี้ยง",
    phase: "first_day",
    owner: "Manager",
    kind: "action",
    offset: 0,
  },
  {
    key: "handbook",
    title: "อ่านคู่มือพนักงานและนโยบายบริษัท",
    phase: "first_month",
    owner: "Employee",
    kind: "self",
    offset: 4,
  },
  {
    key: "goals",
    title: "ตั้งเป้าหมาย 90 วันกับหัวหน้างาน",
    phase: "first_month",
    owner: "Manager",
    kind: "action",
    offset: 6,
  },
  {
    key: "benefits",
    title: "ลงทะเบียนประกันสังคมและสวัสดิการ",
    phase: "first_month",
    owner: "Payroll",
    kind: "action",
    offset: 14,
  },
  {
    key: "checkin",
    title: "ติดตามผลการทำงานเดือนแรก",
    phase: "first_month",
    owner: "Manager",
    kind: "action",
    offset: 29,
  },
  {
    key: "probation",
    title: "ประเมินผลทดลองงาน",
    detail: "หัวหน้างานส่งผลประเมินภายในวันที่ 119 นับจากวันเริ่มงาน",
    phase: "probation",
    owner: "Manager",
    kind: "action",
    offset: 119,
  },
];
const siteSteps: Step[] = [
  {
    key: "ppe",
    title: "เตรียมอุปกรณ์ PPE",
    detail: "หมวกนิรภัย รองเท้าเซฟตี้ และเสื้อสะท้อนแสง",
    phase: "pre_start",
    owner: "GA",
    kind: "handover",
    offset: -1,
  },
  {
    key: "safety",
    title: "อบรมความปลอดภัยในไซต์งาน",
    phase: "first_day",
    owner: "Safety",
    kind: "action",
    offset: 0,
  },
];

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
/** จำนวนวันจาก from ถึง to (to - from) */
export function daysBetween(from: string, to: string) {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

const seedAt = "2026-12-21T09:00:00+07:00";
/** สถานะเริ่มต้นของแต่ละงาน ใช้ key ของ Step */
const progress: Record<string, Partial<Record<string, TaskStatus>>> = {
  EMP001: {
    docs: "done",
    review: "done",
    payroll: "done",
    email: "in_progress",
  },
  EMP002: {
    docs: "done",
    review: "done",
    payroll: "done",
    laptop: "ready_for_pickup",
    email: "done",
    card: "in_progress",
  },
  EMP004: {},
};

function eventsFor(status: TaskStatus, owner: Owner): TaskEvent[] {
  const by = owners[owner];
  if (status === "in_progress") return [{ at: seedAt, by, action: "start" }];
  if (status === "ready_for_pickup")
    return [
      { at: seedAt, by, action: "ready_for_pickup", note: "รับที่โต๊ะ IT ชั้น 5" },
    ];
  if (status === "done") return [{ at: seedAt, by, action: "complete" }];
  return [];
}

export function buildPlan(e: Employee): PlanTask[] {
  const steps =
    e.site === hq.site ? officeSteps : [...officeSteps, ...siteSteps];
  return steps
    .map((step) => {
      const status = progress[e.id]?.[step.key] ?? "todo";
      return {
        id: `${e.id}-${step.key}`,
        employeeId: e.id,
        title: step.title,
        detail: step.detail,
        phase: step.phase,
        owner: step.owner,
        kind: step.kind,
        mandatory: step.mandatory ?? true,
        due: addDays(e.start, step.offset),
        status,
        history: eventsFor(status, step.owner),
        ...(step.link ? { link: step.link } : {}),
      };
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}

export const seedTasks: PlanTask[] = employees.flatMap(buildPlan);

// ---------- เอกสาร ----------

/**
 * - missing    ยังไม่ส่ง
 * - submitted  ส่งแล้ว รอ HR ตรวจ
 * - approved   HR ตรวจผ่าน
 * - rejected   HR ตีกลับ ต้องส่งใหม่ (ดูเหตุผลใน review.note)
 */
export type DocStatus = "missing" | "submitted" | "approved" | "rejected";
export type EmployeeDocument = {
  id: string;
  employeeId: string;
  label: string;
  hint?: string;
  required: boolean;
  status: DocStatus;
  file?: { name: string; size: number; at: string };
  review?: { by: string; at: string; note?: string };
};
const docTypes = [
  { key: "id_card", label: "สำเนาบัตรประชาชน", hint: "ลงนามรับรองสำเนาถูกต้อง" },
  { key: "house", label: "สำเนาทะเบียนบ้าน" },
  { key: "education", label: "สำเนาวุฒิการศึกษา", hint: "วุฒิสูงสุด" },
  { key: "bank", label: "หน้าสมุดบัญชีธนาคาร", hint: "บัญชีที่ใช้รับเงินเดือน" },
  {
    key: "medical",
    label: "ใบรับรองแพทย์",
    hint: "บังคับสำหรับพนักงานไซต์โครงการ",
    siteOnly: true,
  },
];
const docSeed: Record<string, Partial<Record<string, DocStatus>>> = {
  EMP001: {
    id_card: "approved",
    house: "approved",
    education: "approved",
    bank: "approved",
  },
  EMP002: {
    id_card: "approved",
    house: "approved",
    education: "approved",
    bank: "approved",
    medical: "approved",
  },
  EMP004: { id_card: "approved", house: "submitted", education: "rejected" },
};
export const seedDocuments: EmployeeDocument[] = employees.flatMap((e) =>
  docTypes.map((d) => {
    const status = docSeed[e.id]?.[d.key] ?? "missing";
    return {
      id: `${e.id}-${d.key}`,
      employeeId: e.id,
      label: d.label,
      hint: d.hint,
      required: d.siteOnly ? isSite(e) : true,
      status,
      ...(status !== "missing"
        ? { file: { name: `${d.key}.pdf`, size: 420_000, at: seedAt } }
        : {}),
      ...(status === "approved"
        ? { review: { by: "มิน (HR)", at: seedAt } }
        : {}),
      ...(status === "rejected"
        ? {
            review: {
              by: "มิน (HR)",
              at: seedAt,
              note: "ไฟล์ไม่ชัด อ่านชื่อสถาบันไม่ได้ กรุณาสแกนใหม่",
            },
          }
        : {}),
    };
  }),
);

// ---------- สวัสดิการ (ข้อมูลจำลอง ไม่ใช่นโยบายจริงของบริษัท) ----------

export type Benefit = {
  id: string;
  name: string;
  detail: string;
  /** start = ใช้ได้ตั้งแต่วันเริ่มงาน, probation = หลังผ่านทดลองงาน */
  from: "start" | "probation";
  employment?: Employment[];
  siteOnly?: boolean;
};
export const benefits: Benefit[] = [
  {
    id: "sso",
    name: "ประกันสังคม",
    detail: "Payroll ลงทะเบียนให้ภายในเดือนแรก",
    from: "start",
  },
  {
    id: "health",
    name: "ประกันสุขภาพกลุ่ม",
    detail: "ค่ารักษาผู้ป่วยในและผู้ป่วยนอกตามแผนของบริษัท",
    from: "start",
    employment: ["ประจำ"],
  },
  {
    id: "uniform",
    name: "เครื่องแบบพนักงาน",
    detail: "รับที่ฝ่ายธุรการในวันแรก",
    from: "start",
  },
  {
    id: "site",
    name: "เบี้ยเลี้ยงปฏิบัติงานไซต์",
    detail: "จ่ายตามจำนวนวันที่ปฏิบัติงานที่ไซต์โครงการ",
    from: "start",
    siteOnly: true,
  },
  {
    id: "leave",
    name: "ลาพักร้อน",
    detail: "เริ่มสะสมสิทธิ์หลังผ่านทดลองงาน",
    from: "probation",
  },
  {
    id: "pvd",
    name: "กองทุนสำรองเลี้ยงชีพ",
    detail: "บริษัทสมทบตามอายุงาน",
    from: "probation",
    employment: ["ประจำ"],
  },
  {
    id: "home",
    name: "ส่วนลดซื้อที่อยู่อาศัยสำหรับพนักงาน",
    detail: "ตามเงื่อนไขของแต่ละโครงการ",
    from: "probation",
    employment: ["ประจำ"],
  },
];
export const benefitsFor = (e: Employee) =>
  benefits.filter(
    (b) =>
      (!b.employment || b.employment.includes(e.employment)) &&
      (!b.siteOnly || isSite(e)),
  );

// ---------- ประเมินทดลองงาน ----------

export const probationDays = 119;
export const probationDue = (e: Employee) => addDays(e.start, probationDays);
export const criteria = [
  { id: "quality", label: "คุณภาพของงาน" },
  { id: "learning", label: "การเรียนรู้และปรับตัว" },
  { id: "teamwork", label: "การทำงานร่วมกับทีม" },
  { id: "discipline", label: "ความรับผิดชอบและวินัย" },
] as const;
export type CriterionId = (typeof criteria)[number]["id"];
export type ProbationResult = "pass" | "extend" | "fail";
export const resultLabel: Record<ProbationResult, string> = {
  pass: "ผ่านทดลองงาน",
  extend: "ขยายเวลาทดลองงาน",
  fail: "ไม่ผ่านทดลองงาน",
};
export type Evaluation = {
  employeeId: string;
  scores: Record<CriterionId, number>;
  result: ProbationResult;
  comment: string;
  by: string;
  at: string;
};
