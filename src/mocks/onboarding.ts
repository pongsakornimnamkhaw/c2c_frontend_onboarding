// ข้อมูลจำลองแผน Onboarding รายคน ใช้ร่วมกันระหว่างหน้าพนักงาน หัวหน้า ฝ่ายสนับสนุน และ HR
// โครงข้อมูล ชื่อสถานะ และแม่แบบงานอิงจาก Backend (c2c_backend_onboarding)
// - สถานะ/ช่วง/ผู้รับงาน: src/Onboarding.Domain/Enums/Enums.cs
// - แม่แบบพนักงานประจำ: Seed/Reference/PermanentTemplate.cs
// รหัสและชื่อพนักงานตรงกับ src/mocks/hr.ts · วันที่อ้างอิงใช้ demoDate (21 ธ.ค. 2569)

/** ตรงกับ OnboardingStage ของ Backend */
export const phases = [
  { id: "pre_boarding", label: "เอกสารและสัญญา" },
  { id: "pre_start", label: "เตรียมความพร้อม" },
  { id: "first_day", label: "วันแรก" },
  { id: "first_month", label: "เดือนแรก" },
  { id: "probation", label: "ทดลองงาน" },
] as const;
export type PhaseId = (typeof phases)[number]["id"];

/**
 * ผู้รับงาน: รหัสทีมตรงกับ teams.code ของ Backend (IT, ADMIN, PAYROLL, SAFETY, TRAINING, HR)
 * ส่วน Manager / Buddy / Employee / System ตรงกับ AssigneeType (manager, buddy, new_hire, system)
 */
export const owners = {
  HR: "HR",
  IT: "IT",
  ADMIN: "ธุรการ",
  PAYROLL: "Payroll",
  SAFETY: "จป. ความปลอดภัย",
  TRAINING: "ฝ่ายฝึกอบรม",
  Manager: "หัวหน้างาน",
  Buddy: "พี่เลี้ยง (Buddy)",
  Employee: "พนักงานใหม่",
  System: "ระบบ",
} as const;
export type Owner = keyof typeof owners;
/** ทีมที่รับงานผ่านหน้า /team (GET /api/tasks?scope=team) */
export const supportTeams = [
  "IT",
  "ADMIN",
  "PAYROLL",
  "SAFETY",
  "TRAINING",
  "HR",
] as const;
export type SupportTeam = (typeof supportTeams)[number];

/** ตรงกับ PlanTaskStatus ของ Backend */
export type TaskStatus =
  | "todo"
  | "in_progress"
  | "ready_for_pickup"
  | "received"
  | "issue_reported"
  | "done"
  | "skipped";

/**
 * ตรงกับ taskKind ที่ Backend คำนวณให้
 * - handover  ทีมเตรียมของแล้วลงนัด พนักงานยืนยันรับหรือแจ้งปัญหา
 * - self      พนักงานใหม่ทำเอง
 * - action    งานอื่นของทีม หัวหน้า พี่เลี้ยง หรือระบบ
 */
export type TaskKind = "action" | "handover" | "self";

/** ชื่อ action ในประวัติ ตรงกับ audit_logs ของ Backend (TaskQueries.HistoryActions) */
export type HistoryAction =
  | "task_started"
  | "task_completed"
  | "task_skipped"
  | "handover_scheduled"
  | "handover_received"
  | "issue_reported"
  | "document_uploaded"
  | "document_approved"
  | "document_rejected"
  | "plan_task_added"
  | "plan_task_updated"
  | "task_blocked"
  | "task_unblocked";
export type TaskEvent = {
  at: string;
  by: string;
  action: HistoryAction;
  note?: string;
};
export type Handover = {
  appointmentAt: string | null;
  pickupLocation: string | null;
  issueNote: string | null;
};
/**
 * งานติด: เก็บแยกจากสถานะ งานจึงติดได้ทั้งตอนยังไม่เริ่มและกำลังทำ (TEAM_PLAN ข้อ 5)
 * ตรงกับช่อง blocked ที่ทุก API คืนงาน: { reason, waitingOnTeamName, at }
 */
export type Blocked = {
  reason: string;
  /** ทีมที่ต้องรอ ไม่มีค่าเมื่อไม่ได้ระบุ หรือ Backend ส่งมาแค่ชื่อ */
  waitingOn: Owner | null;
  /** ชื่อทีมที่ Backend ส่งมา ใช้แทน waitingOn เมื่อไม่รู้รหัสทีม */
  waitingOnName?: string;
  at: string;
  by?: string;
};
export type DocStatus = "uploaded" | "approved" | "rejected";
export type TaskDocument = {
  id: string;
  fileName: string;
  status: DocStatus;
  rejectReason?: string;
  size?: number;
  at?: string;
};
export type PlanTask = {
  id: string;
  employeeId: string;
  taskCode: string;
  title: string;
  detail?: string;
  phase: PhaseId;
  owner: Owner;
  kind: TaskKind;
  mandatory: boolean;
  /** งานที่ขวางวันแรก HR ใช้นับความพร้อม */
  blocking?: boolean;
  due: string;
  status: TaskStatus;
  history: TaskEvent[];
  handover?: Handover;
  /** งานอัปโหลดเอกสาร 1 งานต่อเอกสาร 1 ชนิด จบเมื่อ HR อนุมัติ */
  requiresUpload?: boolean;
  documents?: TaskDocument[];
  /** หัวหน้าแก้ไข/ลบได้ (งานเสริมที่หัวหน้าเพิ่มเอง) */
  allowManagerEdit?: boolean;
  /** มีค่าเมื่อหัวหน้างานเพิ่มงานเอง */
  createdBy?: string;
  /** ผู้รับผิดชอบแจ้งว่างานติด จบงานแล้วค่านี้หายเอง */
  blocked?: Blocked | null;
  /** ช่องทางติดต่อผู้รับผิดชอบ (contact ที่ทุก API คืนงาน) ไม่มีค่าใช้ของทีมแทน */
  contact?: Contact | null;
};
/** ตรงกับ teams.contact_name / contact_note ของ Backend */
export type Contact = { name: string; note: string };
/** ผู้ติดต่อของแต่ละทีม (ข้อมูลจำลอง เบอร์และชื่อไม่ใช่ของจริง) */
export const teamContacts: Partial<Record<Owner, Contact>> = {
  HR: { name: "มิน ใจงาม", note: "HR · 02-000-0000 ต่อ 101" },
  IT: { name: "สมพงษ์ รักดี", note: "IT Helpdesk · ต่อ 401 หรือห้อง IT ชั้น 4" },
  ADMIN: { name: "วิไล ศรีงาม", note: "ธุรการ · ต่อ 120 หรือเคาน์เตอร์ชั้น 1" },
  PAYROLL: { name: "ศิริพร มั่นคง", note: "Payroll · ต่อ 230" },
  SAFETY: { name: "ประเสริฐ ปลอดภัย", note: "จป. · 08-0000-0000" },
  TRAINING: { name: "นภา ใฝ่รู้", note: "ฝ่ายฝึกอบรม · ต่อ 150" },
};
/** ข้อความเดียวกันทุกหน้า: "ติด: เหตุผล · รอ IT" */
export function blockedText(task: { blocked?: Blocked | null }) {
  const b = task.blocked;
  if (!b) return "";
  const waiting = b.waitingOnName ?? (b.waitingOn ? owners[b.waitingOn] : "");
  return `ติด: ${b.reason}${waiting ? ` · รอ ${waiting}` : ""}`;
}
/** งานจบแล้ว ไม่ต้องติดตามต่อ (TaskQueries.IsOpen ของ Backend) */
export const isClosed = (t: Pick<PlanTask, "status">) =>
  t.status === "done" || t.status === "received" || t.status === "skipped";
/** เกินกำหนด: ยังไม่จบ ไม่ใช่งานที่ลงนัดรับแล้ว และเลยวันครบกำหนด (DashboardQueries.IsOverdue) */
export const isOverdue = (t: Pick<PlanTask, "status" | "due">, today: string) =>
  !isClosed(t) && t.status !== "ready_for_pickup" && t.due < today;
/** พร้อมสำหรับวันแรก: งานส่งมอบลงนัดหรือรับแล้ว งานอื่นเสร็จแล้ว (DashboardQueries.IsReady) */
export const isReady = (t: Pick<PlanTask, "status" | "kind">) =>
  t.kind === "handover"
    ? t.status === "ready_for_pickup" || t.status === "received"
    : t.status === "done";

export type Person = { name: string; job?: string; photo: number };
export type Manager = Person & { id: string };
/** ตรงกับ EmploymentType ของ Backend */
export type Employment = "permanent" | "contract" | "daily" | "intern";
export const employmentLabel: Record<Employment, string> = {
  permanent: "ประจำ",
  contract: "สัญญาจ้าง",
  daily: "รายวัน",
  intern: "นักศึกษาฝึกงาน",
};
export type Employee = Person & {
  id: string;
  /** รหัสที่แสดงให้ผู้ใช้เห็น ถ้าไม่มีใช้ id */
  code?: string;
  site: string;
  department: string;
  employment?: Employment;
  start: string;
  /** วันครบกำหนดประเมินจาก Backend (รวมวันที่ขยายแล้ว) */
  probationDue?: string;
  manager: Manager;
  buddy: Person;
  /** ไม่มีค่าเมื่อ HR ยังไม่ตั้งข้อมูลวันแรกของสถานที่นี้ */
  firstDay?: {
    time: string;
    place: string;
    dressCode?: string;
    contact: string;
  };
};

export const managers: Manager[] = [
  { id: "MGR01", name: "กิตติ ศรีสุข", job: "Engineering Manager", photo: 4 },
  { id: "MGR02", name: "สมชาย ใจดี", job: "ผู้จัดการโครงการ", photo: 8 },
];
export type People = {
  employees: Employee[];
  managers: Manager[];
  supportStaff: SupportStaff[];
};
/** เจ้าหน้าที่ของแต่ละทีม เห็นและทำได้เฉพาะงานของทีมตัวเอง */
export type SupportStaff = Person & { id: string; team: SupportTeam };
export const supportStaff: SupportStaff[] = [
  { id: "SUP01", name: "สมพงษ์ รักดี", job: "IT Support", photo: 5, team: "IT" },
  {
    id: "SUP02",
    name: "วิไล ศรีงาม",
    job: "เจ้าหน้าที่ธุรการ",
    photo: 6,
    team: "ADMIN",
  },
  {
    id: "SUP03",
    name: "ศิริพร มั่นคง",
    job: "เจ้าหน้าที่ Payroll",
    photo: 7,
    team: "PAYROLL",
  },
  {
    id: "SUP04",
    name: "ประเสริฐ ปลอดภัย",
    job: "เจ้าหน้าที่ความปลอดภัย",
    photo: 2,
    team: "SAFETY",
  },
  { id: "SUP05", name: "มิน ใจงาม", job: "HR Officer", photo: 1, team: "HR" },
  {
    id: "SUP06",
    name: "นภา ใฝ่รู้",
    job: "เจ้าหน้าที่ฝึกอบรม",
    photo: 7,
    team: "TRAINING",
  },
];

const hq = {
  site: "สำนักงานใหญ่",
  place: "ล็อบบี้ อาคารศุภาลัย แกรนด์ ทาวเวอร์ ชั้น 1 (จุดลงทะเบียน HR)",
};
export const isSite = (e: Employee) => e.site !== hq.site;

/**
 * คนที่พนักงานติดต่อเรื่องงานนี้ได้ (TEAM_PLAN งาน G3)
 * ใช้ contact จาก Backend ก่อน ถ้าไม่มีใช้หัวหน้า พี่เลี้ยง หรือผู้ติดต่อของทีม
 * งานที่พนักงานทำเองหรือระบบทำให้คืน null
 * demoTeams = false (ต่อ Backend) จะไม่ใช้ผู้ติดต่อจำลองของทีม
 */
export function contactOf(
  task: PlanTask,
  e?: Employee,
  demoTeams = true,
): Contact | null {
  if (task.contact) return task.contact;
  if (task.owner === "Manager" && e?.manager.id)
    return {
      name: e.manager.name,
      note: `หัวหน้างาน${e.manager.job ? ` · ${e.manager.job}` : ""}`,
    };
  if (task.owner === "Buddy" && e && e.buddy.name !== "ยังไม่ระบุ")
    return {
      name: e.buddy.name,
      note: `พี่เลี้ยง${e.buddy.job ? ` · ${e.buddy.job}` : ""}`,
    };
  return demoTeams ? (teamContacts[task.owner] ?? null) : null;
}
export const employees: Employee[] = [
  {
    id: "EMP001",
    name: "มะปราง ตัวอย่าง",
    job: "Frontend Developer",
    photo: 3,
    site: hq.site,
    department: "Digital Product",
    employment: "permanent",
    start: "2026-12-22",
    manager: managers[0],
    buddy: { name: "ต้น วรินทร", job: "Frontend Developer", photo: 0 },
    firstDay: {
      time: "08:30 น.",
      place: hq.place,
      dressCode: "ชุดสุภาพ (Smart Casual)",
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
    employment: "contract",
    start: "2026-12-22",
    manager: managers[0],
    buddy: { name: "ภาคิน อินทร์ทอง", job: "นักวิเคราะห์ระบบ", photo: 6 },
    firstDay: {
      time: "08:00 น.",
      place: "สำนักงานสนามไซต์โครงการ A อาคารชั่วคราว ชั้น 1",
      dressCode: "รองเท้าหุ้มส้น กางเกงขายาว",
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
    employment: "permanent",
    start: "2026-12-24",
    manager: managers[1],
    buddy: { name: "อรทัย สุขใจ", job: "เจ้าหน้าที่บัญชี", photo: 7 },
    firstDay: {
      time: "08:00 น.",
      place: "สำนักงานสนามไซต์โครงการ B ประตู 2",
      dressCode: "รองเท้าหุ้มส้น กางเกงขายาว",
      contact: "มิน (HR) 02-000-0000",
    },
  },
  // ผ่านรอบประเมินวันที่ 45 และ 90 แล้ว ใช้สาธิตหน้าพัฒนาการ (TEAM_PLAN เรื่องที่ 2)
  {
    id: "EMP007",
    name: "วรรณา ศรีสว่าง",
    job: "เจ้าหน้าที่จัดซื้อ",
    photo: 5,
    site: hq.site,
    department: "จัดซื้อ",
    employment: "permanent",
    start: "2026-09-02",
    manager: managers[0],
    buddy: { name: "ต้น วรินทร", job: "Frontend Developer", photo: 0 },
    firstDay: {
      time: "08:30 น.",
      place: hq.place,
      dressCode: "ชุดสุภาพ (Smart Casual)",
      contact: "มิน (HR) 02-000-0000",
    },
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

// ---------- แม่แบบงาน (ตาม PermanentTemplate.cs) ----------

type Step = {
  code: string;
  title: string;
  detail?: string;
  phase: PhaseId;
  /** จำนวนวันนับจากวันเริ่มงาน ค่าลบคือก่อนเริ่มงาน */
  offset: number;
  owner: Owner;
  mandatory?: boolean;
  blocking?: boolean;
  handover?: boolean;
  upload?: boolean;
  siteOnly?: boolean;
};
const documentTypes: [string, string][] = [
  ["ID_CARD", "บัตรประชาชน"],
  ["HOUSE_REGISTRATION", "ทะเบียนบ้าน"],
  ["EDUCATION_CERTIFICATE", "วุฒิการศึกษา"],
  ["BANK_BOOK", "สมุดบัญชี"],
  ["MEDICAL_CERTIFICATE", "ใบรับรองแพทย์"],
  ["PHOTO", "รูปถ่าย"],
  ["TAX_DEDUCTION", "เอกสารลดหย่อนภาษี"],
];
const steps: Step[] = [
  ...documentTypes.map(
    ([code, name]): Step => ({
      code: `DOC_${code}`,
      title: `อัปโหลด${name}`,
      detail: "ไฟล์ PDF, JPG หรือ PNG ไม่เกิน 10 MB · งานจบเมื่อ HR อนุมัติ",
      phase: "pre_boarding",
      offset: -14,
      owner: "Employee",
      upload: true,
    }),
  ),
  {
    code: "CONTRACT_REVIEW",
    title: "ส่งสัญญาจ้างให้ตรวจ",
    phase: "pre_boarding",
    offset: -14,
    owner: "HR",
  },
  {
    code: "BUDDY_SELECT",
    title: "เลือก Buddy",
    phase: "pre_boarding",
    offset: -10,
    owner: "Manager",
    mandatory: false,
  },
  {
    code: "ACCOUNT_SSO",
    title: "เปิดอีเมลบริษัทและบัญชี SSO",
    phase: "pre_start",
    offset: -5,
    owner: "IT",
    blocking: true,
  },
  {
    code: "IT_NOTEBOOK",
    title: "รับโน้ตบุ๊กและอุปกรณ์",
    detail: "ตรวจสอบตัวเครื่องและสายชาร์จก่อนยืนยันรับ",
    phase: "first_day",
    offset: -5,
    owner: "IT",
    blocking: true,
    handover: true,
  },
  {
    code: "EMPLOYEE_BADGE",
    title: "รับบัตรพนักงานและสิทธิ์เข้าออก",
    phase: "first_day",
    offset: -5,
    owner: "ADMIN",
    blocking: true,
    handover: true,
  },
  {
    code: "PAYROLL_REGISTER",
    title: "ลงทะเบียนเงินเดือนและประกันสังคม",
    phase: "pre_start",
    offset: -3,
    owner: "PAYROLL",
  },
  {
    code: "PPE",
    title: "รับอุปกรณ์ป้องกันส่วนบุคคล (PPE)",
    detail: "หมวกนิรภัย รองเท้าเซฟตี้ และเสื้อสะท้อนแสง",
    phase: "first_day",
    offset: -3,
    owner: "ADMIN",
    blocking: true,
    handover: true,
    siteOnly: true,
  },
  {
    code: "DAY1_READINESS",
    title: "ตรวจงานที่ขัดขวางวันแรกและยืนยันนัด",
    phase: "pre_start",
    offset: -1,
    owner: "HR",
  },
  {
    code: "DAY1_CHECK_IN",
    title: "รายงานตัวและยืนยันรับของตามรายการที่มีนัด",
    phase: "first_day",
    offset: 0,
    owner: "Employee",
  },
  // TEAM_PLAN ข้อ 7: งานใหม่ในแม่แบบ ฝ่ายฝึกอบรมรับงานผ่านหน้า /team (งาน G7)
  {
    code: "ORIENTATION",
    title: "ปฐมนิเทศพนักงานใหม่",
    detail: "แนะนำบริษัท ระเบียบ และสวัสดิการ ห้องอบรมชั้น 3",
    phase: "first_day",
    offset: 0,
    owner: "TRAINING",
  },
  {
    code: "SAFETY_TRAINING",
    title: "บันทึกการอบรมความปลอดภัย",
    phase: "first_day",
    offset: 0,
    owner: "SAFETY",
    siteOnly: true,
  },
  {
    code: "BUDDY_WELCOME",
    title: "ต้อนรับ พาทัวร์ แนะนำทีม",
    phase: "first_day",
    offset: 0,
    owner: "Buddy",
    mandatory: false,
  },
  ...[1, 2, 3, 4].map(
    (week): Step => ({
      code: `TRAINING_WEEK_${week}`,
      title: `อบรมสัปดาห์ที่ ${week}`,
      phase: "first_month",
      offset: week * 7,
      owner: "Employee",
    }),
  ),
  {
    code: "PROBATION_OPEN",
    title: "เปิดประเมินทดลองงานและแจ้งหัวหน้า",
    phase: "probation",
    offset: 111,
    owner: "System",
  },
  {
    code: "PROBATION_DUE",
    title: "ครบกำหนดประเมินทดลองงาน",
    phase: "probation",
    offset: 118,
    owner: "HR",
  },
];

// ---------- สถานะตั้งต้นสำหรับสาธิต ----------
// มะปราง: งานเกินกำหนด (ตรงกับ HR Dashboard) เอกสารรอตรวจ 1 ถูกตีกลับ 1 ยังไม่ส่ง 1
// ต้น: ของพร้อมรับครบ ต้องรายงานตัวก่อนจึงยืนยันรับได้ · ธนภัทร: กำลังเตรียม ยังรอ PPE

const seedAt = "2026-12-21T09:00:00+07:00";
type Seed = TaskStatus | "uploaded" | "rejected";
const allDocs = (status: Seed) =>
  Object.fromEntries(documentTypes.map(([c]) => [`DOC_${c}`, status]));
const progress: Record<string, Record<string, Seed>> = {
  EMP001: {
    ...allDocs("done"),
    DOC_HOUSE_REGISTRATION: "uploaded",
    DOC_EDUCATION_CERTIFICATE: "rejected",
    DOC_TAX_DEDUCTION: "todo",
    CONTRACT_REVIEW: "done",
    BUDDY_SELECT: "done",
    PAYROLL_REGISTER: "done",
    ACCOUNT_SSO: "in_progress",
    EMPLOYEE_BADGE: "in_progress",
  },
  EMP002: {
    ...allDocs("done"),
    CONTRACT_REVIEW: "done",
    BUDDY_SELECT: "done",
    ACCOUNT_SSO: "done",
    PAYROLL_REGISTER: "done",
    IT_NOTEBOOK: "ready_for_pickup",
    EMPLOYEE_BADGE: "ready_for_pickup",
    PPE: "ready_for_pickup",
  },
  EMP004: {
    ...allDocs("done"),
    CONTRACT_REVIEW: "done",
    BUDDY_SELECT: "done",
    ACCOUNT_SSO: "done",
    IT_NOTEBOOK: "ready_for_pickup",
    EMPLOYEE_BADGE: "ready_for_pickup",
  },
  // วรรณาเริ่มงานมา 3 เดือนกว่า งานทุกช่วงจบแล้ว เหลือแค่ช่วงทดลองงาน
  EMP007: Object.fromEntries(
    steps
      .filter((s) => s.phase !== "probation")
      .map((s) => [s.code, s.handover ? "received" : "done"]),
  ),
};

/** งานที่ติดอยู่ตอนเริ่มสาธิต ให้ HR และหัวหน้าเห็นตัวอย่าง (งานเปิดบัญชีของมะปรางเว้นไว้ให้ IT กดเองตอนเดโม) */
const blockedSeed: Record<string, Record<string, Omit<Blocked, "at">>> = {
  EMP004: {
    PAYROLL_REGISTER: {
      reason: "ยังไม่ได้สัญญาจ้างฉบับลงนาม ใช้เปิดบัญชีเงินเดือนไม่ได้",
      waitingOn: "HR",
      by: "ศิริพร (Payroll)",
    },
  },
};

function seedTask(e: Employee, step: Step): PlanTask {
  const seed = progress[e.id]?.[step.code] ?? "todo";
  const status: TaskStatus =
    seed === "uploaded" || seed === "rejected" ? "in_progress" : seed;
  const by = step.owner === "Employee" ? e.name : owners[step.owner];
  const history: TaskEvent[] = [];
  const fileName = `${step.code.slice(4).toLowerCase()}.pdf`;
  let documents: TaskDocument[] | undefined;
  if (step.upload) {
    documents = [];
    if (seed !== "todo") {
      const doc: TaskDocument = {
        id: `${e.id}-${step.code}-1`,
        fileName,
        size: 420_000,
        at: seedAt,
        status:
          seed === "done"
            ? "approved"
            : seed === "rejected"
              ? "rejected"
              : "uploaded",
        ...(seed === "rejected"
          ? { rejectReason: "ไฟล์ไม่ชัด อ่านชื่อสถาบันไม่ได้ กรุณาสแกนใหม่" }
          : {}),
      };
      documents.push(doc);
      history.push({ at: seedAt, by: e.name, action: "document_uploaded" });
      if (doc.status === "approved")
        history.push({
          at: seedAt,
          by: "มิน (HR)",
          action: "document_approved",
        });
      if (doc.status === "rejected")
        history.push({
          at: seedAt,
          by: "มิน (HR)",
          action: "document_rejected",
          note: doc.rejectReason,
        });
    }
  } else if (status !== "todo") {
    history.push({ at: seedAt, by, action: "task_started" });
    if (status === "done")
      history.push({ at: seedAt, by, action: "task_completed" });
  }
  const handover: Handover | undefined = step.handover
    ? status === "ready_for_pickup"
      ? {
          appointmentAt: `${e.start}T${step.owner === "IT" ? "10:00" : "10:30"}:00+07:00`,
          pickupLocation:
            step.owner === "IT" ? "ห้อง IT ชั้น 4" : "เคาน์เตอร์ธุรการ ชั้น 1",
          issueNote: null,
        }
      : { appointmentAt: null, pickupLocation: null, issueNote: null }
    : undefined;
  if (status === "ready_for_pickup")
    history.push({
      at: seedAt,
      by,
      action: "handover_scheduled",
      note: `นัดรับ ${handover?.pickupLocation}`,
    });
  const stuck = blockedSeed[e.id]?.[step.code];
  if (stuck)
    history.push({
      at: seedAt,
      by: stuck.by ?? by,
      action: "task_blocked",
      note: stuck.reason,
    });
  return {
    id: `${e.id}-${step.code}`,
    employeeId: e.id,
    taskCode: step.code,
    title: step.title,
    ...(step.detail ? { detail: step.detail } : {}),
    phase: step.phase,
    owner: step.owner,
    kind: step.handover
      ? "handover"
      : step.owner === "Employee"
        ? "self"
        : "action",
    mandatory: step.mandatory ?? true,
    ...(step.blocking ? { blocking: true } : {}),
    due: addDays(e.start, step.offset),
    status,
    history,
    ...(handover ? { handover } : {}),
    ...(step.upload ? { requiresUpload: true, documents } : {}),
    ...(stuck ? { blocked: { ...stuck, at: seedAt } } : {}),
  };
}

export function buildPlan(e: Employee): PlanTask[] {
  return steps
    .filter((s) => !s.siteOnly || isSite(e))
    .map((s) => seedTask(e, s))
    .sort((a, b) => a.due.localeCompare(b.due));
}
export const seedTasks: PlanTask[] = employees.flatMap(buildPlan);

/** สถานะระดับแผน (onboarding_plans) */
export type PlanInfo = {
  employeeId: string;
  /** ต้องรายงานตัวก่อนยืนยันรับหรือแจ้งปัญหา */
  checkedInAt: string | null;
  /** ต้องยอมรับ PDPA ก่อนอัปโหลดเอกสาร */
  pdpaAcceptedAt: string | null;
  /** แผนปิดแล้ว (งานบังคับครบและ HR ยืนยันผลทดลองงาน) */
  closed?: boolean;
};
export const seedPlans: PlanInfo[] = employees.map((e) => ({
  employeeId: e.id,
  checkedInAt: e.start < "2026-12-01" ? `${e.start}T08:20:00+07:00` : null,
  pdpaAcceptedAt: seedAt,
}));

// ---------- สวัสดิการ (ข้อมูลจำลอง ไม่ใช่นโยบายจริงของบริษัท) ----------
// Backend ใช้ benefit_rules แยกตามประเภทการจ้าง และนับสิทธิ์จาก eligibleAfterDays

export type BenefitRule = {
  name: string;
  description: string;
  employment: Employment[];
  eligibleAfterDays: number;
};
export const benefitRules: BenefitRule[] = [
  {
    name: "ประกันสังคม",
    description: "Payroll ลงทะเบียนให้ภายในเดือนแรก",
    employment: ["permanent", "contract", "daily"],
    eligibleAfterDays: 0,
  },
  {
    name: "ประกันสุขภาพกลุ่ม",
    description: "ค่ารักษาผู้ป่วยในและผู้ป่วยนอกตามแผนของบริษัท",
    employment: ["permanent"],
    eligibleAfterDays: 0,
  },
  {
    name: "เครื่องแบบพนักงาน",
    description: "รับที่ฝ่ายธุรการในวันแรก",
    employment: ["permanent", "contract"],
    eligibleAfterDays: 0,
  },
  {
    name: "ลาพักร้อน",
    description: "เริ่มสะสมสิทธิ์หลังผ่านทดลองงาน",
    employment: ["permanent", "contract"],
    eligibleAfterDays: 119,
  },
  {
    name: "กองทุนสำรองเลี้ยงชีพ",
    description: "บริษัทสมทบตามอายุงาน",
    employment: ["permanent"],
    eligibleAfterDays: 119,
  },
  {
    name: "ส่วนลดซื้อที่อยู่อาศัยสำหรับพนักงาน",
    description: "ตามเงื่อนไขของแต่ละโครงการ",
    employment: ["permanent"],
    eligibleAfterDays: 365,
  },
];
/** โครงเดียวกับ BenefitDto ของ GET /api/me/benefits */
export type Benefit = {
  name: string;
  description: string;
  eligibleAfterDays: number;
  eligibleFrom: string;
  eligible: boolean;
};
export const benefitsFor = (e: Employee, today: string): Benefit[] =>
  benefitRules
    .filter((r) => !!e.employment && r.employment.includes(e.employment))
    .map((r) => {
      const eligibleFrom = addDays(e.start, r.eligibleAfterDays);
      return {
        name: r.name,
        description: r.description,
        eligibleAfterDays: r.eligibleAfterDays,
        eligibleFrom,
        eligible: eligibleFrom <= today,
      };
    });

// ---------- ประเมินทดลองงาน ----------

export const probationDays = 119;
/**
 * วันครบกำหนดประเมิน (DueDateCalculator.ProbationDueDate: วันเริ่มงานนับเป็นวันที่ 1)
 * รวมวันที่ขยายจากผลประเมินที่ HR ยืนยันแล้ว (ProbationService.ConfirmAsync)
 */
export const probationDue = (e: Employee, evaluations: Evaluation[]) =>
  e.probationDue ??
  addDays(
    e.start,
    probationDays -
      1 +
      evaluations
        .filter((x) => x.employeeId === e.id && x.confirmed)
        .reduce((days, x) => days + (x.extendDays ?? 0), 0),
  );
/** จำนวนวันทดลองงานทั้งหมด รวมวันที่ขยาย */
export const probationLength = (e: Employee, due: string) =>
  daysBetween(e.start, due) + 1;
/** หัวข้อประเมิน 4 ข้อ (ProbationService.CriteriaCount) */
export const criteria = [
  "คุณภาพของงาน",
  "การเรียนรู้และปรับตัว",
  "การทำงานร่วมกับทีม",
  "ความรับผิดชอบและวินัย",
] as const;
export type ProbationResult = "pass" | "fail" | "extend";
export const resultLabel: Record<ProbationResult, string> = {
  pass: "ผ่านทดลองงาน",
  extend: "ขยายเวลาทดลองงาน",
  fail: "ไม่ผ่านทดลองงาน",
};
export type Criterion = { name: string; score?: number; comment?: string };
export type Evaluation = {
  employeeId: string;
  round: number;
  criteria: Criterion[];
  result: ProbationResult;
  extendDays?: number;
  comment?: string;
  by: string;
  /** Backend ยังไม่ส่งเวลาของผลประเมิน จึงไม่มีค่าเมื่อต่อ API */
  at?: string;
  /** HR ยืนยันผลแล้ว (POST /api/plans/{id}/probation/{evalId}/confirm) */
  confirmed?: boolean;
  confirmedAt?: string;
};

// ---------- ประเมินระหว่างทาง วันที่ 45 / 90 (TEAM_PLAN งาน B4, G4–G6) ----------

/** รอบประเมิน · final คือรอบตัดสินผ่านทดลองงาน (หัวหน้าใช้ POST /api/plans/{id}/probation เดิม) */
export type Checkpoint = "day45" | "day90" | "final";
export const checkpoints: { id: Checkpoint; label: string; day: number }[] = [
  { id: "day45", label: "รอบวันที่ 45", day: 45 },
  { id: "day90", label: "รอบวันที่ 90", day: 90 },
  { id: "final", label: "รอบตัดสินผล", day: probationDays },
];
/** คะแนน 1–5 ต่อหัวข้อ พร้อมตัวอย่างงานจริง (หัวหน้าต้องใส่ พนักงานไม่บังคับ) */
export type ReviewScore = { name: string; score: number; evidence?: string };
/** เรื่องที่ตกลงพัฒนาต่อ: หัวข้อ ทำอะไร ใครช่วย */
export type Focus = { criterion: string; action: string; helper: string };
export type ProgressReview = {
  employeeId: string;
  checkpoint: Checkpoint;
  /** manager = หัวหน้าประเมิน · self = พนักงานประเมินตัวเอง */
  reviewer: "manager" | "self";
  criteria: ReviewScore[];
  focus?: Focus[];
  by: string;
  at: string;
};

const scores = (values: number[], evidence: string[] = []): ReviewScore[] =>
  criteria.map((name, i) => ({
    name,
    score: values[i],
    ...(evidence[i] ? { evidence: evidence[i] } : {}),
  }));
const wanna = "วรรณา ศรีสว่าง";
const kitti = `${managers[0].name} (หัวหน้างาน)`;
/** วรรณาผ่านรอบ 45 และ 90 แล้ว: 2 หัวข้อดีขึ้น 1 เท่าเดิม 1 ลดลง */
export const seedReviews: ProgressReview[] = [
  {
    employeeId: "EMP007",
    checkpoint: "day45",
    reviewer: "self",
    criteria: scores([3, 3, 4, 5]),
    by: wanna,
    at: "2026-10-14T16:10:00+07:00",
  },
  {
    employeeId: "EMP007",
    checkpoint: "day45",
    reviewer: "manager",
    criteria: scores(
      [3, 2, 4, 4],
      [
        "ใบขอซื้อถูกต้อง แต่ต้องแก้ราคากลาง 3 ใบจาก 12 ใบ",
        "ยังต้องถามขั้นตอนอนุมัติในระบบ ERP เกือบทุกครั้ง",
        "ประสานผู้ขายและทีมไซต์ได้ดี ตอบกลับภายในวัน",
        "ส่งรายงานประจำสัปดาห์ตรงเวลาทุกครั้ง",
      ],
    ),
    focus: [
      {
        criterion: "การเรียนรู้และปรับตัว",
        action: "เรียนขั้นตอนอนุมัติในระบบ ERP ให้ทำได้เองภายในเดือนที่ 3",
        helper: "พี่เลี้ยง (Buddy) สอนสัปดาห์ละ 1 ครั้ง",
      },
    ],
    by: kitti,
    at: "2026-10-16T10:30:00+07:00",
  },
  {
    employeeId: "EMP007",
    checkpoint: "day90",
    reviewer: "self",
    criteria: scores([4, 4, 4, 4]),
    by: wanna,
    at: "2026-11-27T15:00:00+07:00",
  },
  {
    employeeId: "EMP007",
    checkpoint: "day90",
    reviewer: "manager",
    criteria: scores(
      [4, 4, 4, 3],
      [
        "ใบขอซื้อเดือนนี้ไม่ต้องแก้เลย 15 ใบ",
        "อนุมัติในระบบ ERP ได้เองแล้ว สอนน้องอีกคนได้",
        "ยังประสานงานได้ดีเหมือนเดิม",
        "ส่งรายงานช้า 2 ครั้งช่วงปิดงบ",
      ],
    ),
    focus: [
      {
        criterion: "ความรับผิดชอบและวินัย",
        action: "วางแผนงานช่วงปิดงบล่วงหน้า และแจ้งก่อนถ้าจะส่งช้า",
        helper: "หัวหน้างานคุยสั้นทุกวันจันทร์",
      },
    ],
    by: kitti,
    at: "2026-11-30T11:00:00+07:00",
  },
];
