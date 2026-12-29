"use client";
// ต่อ Backend จริง (c2c_backend_onboarding) ใช้เมื่อ NEXT_PUBLIC_DATA_SOURCE=api
// แปลงข้อมูลจาก endpoint ให้เป็นโครงเดียวกับข้อมูลจำลอง หน้าเว็บจึงใช้ชุดเดียวกันทั้งสองโหมด
//
// ตัวตนผู้ใช้
// - พนักงานใหม่ที่เข้าผ่านลิงก์ในอีเมล: cookie onboarding_session (หน้า /welcome)
// - พนักงานบริษัทเมื่อเปิด SSO: cookie เดียวกัน ออกให้หลังผ่าน Authentik (/api/auth/login)
// - มุมมองสาธิตเมื่อไม่เปิด SSO: header X-Dev-User ซึ่ง Backend รับเฉพาะ Development
import { ssoMode } from "@/lib/dataSource";
import { type Hire, type HireTask, statuses } from "@/mocks/hr";
import {
  addDays,
  type Benefit,
  type Blocked,
  blockedText,
  type Employee,
  type Employment,
  type Evaluation,
  type Handover,
  type HistoryAction,
  isClosed,
  isReady,
  type Manager,
  type Owner,
  owners,
  type People,
  type PhaseId,
  type PlanInfo,
  type PlanTask,
  type ProgressReview,
  probationDays,
  supportStaff,
  type TaskDocument,
  type TaskKind,
  type TaskStatus,
} from "@/mocks/onboarding";

export type View = "employee" | "manager" | "team" | "hr";
export type Viewer = {
  employeeId: string;
  managerId: string;
  supportId: string;
};
export type Snapshot = {
  tasks: PlanTask[];
  plans: PlanInfo[];
  evaluations: Evaluation[];
  reviews: ProgressReview[];
  people: People;
  hires: Hire[];
  benefits: Benefit[];
  /** เข้าผ่านลิงก์ในอีเมล จึงสลับเป็นคนอื่นไม่ได้ */
  signedIn: boolean;
};

const hrEmail = "hr.demo@example.com";
const teamEmail = (team: string) => `${team.toLowerCase()}.demo@example.com`;

// ---------- เรียก API ----------

export class ApiError extends Error {}
/** ข้อความเมื่อยังไม่เข้าระบบหรือ session หมดอายุ (DataGate ใช้แสดงปุ่มเข้าสู่ระบบ) */
export const needSignIn = "กรุณาเข้าสู่ระบบ";

type Problem = { detail?: string; errors?: Record<string, string[]> };
const offline = "เชื่อมต่อ Backend ไม่ได้ กรุณาลองใหม่";
/** ข้อความตามรหัสสถานะ ใช้เมื่อ ProblemDetails ไม่มี errors หรือ detail */
const statusText: Record<number, string> = {
  400: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
  401: needSignIn,
  403: "ไม่มีสิทธิ์ทำรายการนี้",
  404: "ไม่พบข้อมูลที่ต้องการ อาจถูกลบหรือเปลี่ยนไปแล้ว",
  409: "ทำรายการนี้ไม่ได้ เพราะข้อมูลมีการเปลี่ยนแปลงหรือทำไปแล้ว",
  422: "ทำรายการนี้ไม่ได้ตามเงื่อนไขของระบบ",
};
export type RequestOptions = {
  /** อีเมลที่ส่งใน X-Dev-User ตอนสาธิต ได้จาก devUser() · ไม่ใส่ = ใช้ session (ลิงก์ในอีเมลหรือ SSO) */
  as?: string;
  method?: string;
  /** object ส่งเป็น JSON · FormData ส่งเป็นไฟล์ · ไม่ใส่ = GET */
  body?: unknown;
};
/**
 * เรียก Backend ผ่าน `/api/<path>` ใช้ได้จากไฟล์อื่น เช่น services/assistant.ts
 * ไม่สำเร็จจะ throw ApiError ที่มีข้อความภาษาไทยพร้อมแสดง: errors → detail → ข้อความตามรหัส (401 = needSignIn)
 * ใช้เฉพาะเมื่อ apiMode เป็นจริง โหมดข้อมูลจำลองให้ใช้ข้อมูลในไฟล์ของตัวเอง
 */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { as, body } = options;
  const form = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: options.method ?? (body === undefined ? "GET" : "POST"),
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        ...(as && !ssoMode ? { "X-Dev-User": as } : {}),
        ...(body !== undefined && !form
          ? { "Content-Type": "application/json" }
          : {}),
      },
      ...(body === undefined
        ? {}
        : { body: form ? body : JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(offline);
  }
  const text = await response.text();
  const data = parse(text);
  if (response.ok) return data as T;
  const problem = data as Problem | null;
  const field = Object.values(problem?.errors ?? {})[0]?.[0];
  throw new ApiError(
    field ?? problem?.detail ?? statusText[response.status] ?? offline,
  );
}
function parse(text: string): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}
const post = (path: string, as: string | undefined, body: unknown = {}) =>
  request<unknown>(path, { as, body });

// ---------- ผู้ใช้ที่เข้าระบบอยู่ (โหมด SSO) ----------

export type Me = {
  email: string;
  hrScopes: string[];
  isTemplateAdmin: boolean;
  teams: string[];
  isManager: boolean;
  newHireId: number | null;
};
let me: Promise<Me> | null = null;
/** ถามครั้งเดียวต่อการเปิดหน้า ถ้าไม่สำเร็จครั้งหน้าถามใหม่ */
export function loadMe(): Promise<Me> {
  me ??= request<Me>("auth/me").catch((e) => {
    me = null;
    throw e;
  });
  return me;
}
/** Backend ยังไม่ส่งชื่อจริงมาใน /api/auth/me จึงใช้ส่วนหน้าของอีเมล */
export const userName = (user: Me) => user.email.split("@")[0];
/** ผู้ดูแลแม่แบบที่ไม่ได้เป็น HR: เปิดได้เฉพาะ FAQ และแม่แบบงาน ไม่เห็นข้อมูลพนักงาน */
export const onlyTemplateAdmin = (user: Me | null) =>
  !!user?.isTemplateAdmin && !user.hrScopes.length;
/** มุมมองที่ผู้ใช้เปิดได้ ตัวแรกคือหน้าแรกหลังเข้าระบบ */
export const viewsOf = (user: Me): View[] => [
  ...(user.hrScopes.length ? (["hr"] as const) : []),
  ...(user.isManager ? (["manager"] as const) : []),
  ...(user.teams.length ? (["team"] as const) : []),
  ...(user.newHireId !== null ? (["employee"] as const) : []),
  ...(onlyTemplateAdmin(user) ? (["hr"] as const) : []),
];

// ---------- โครงข้อมูลที่ Backend ส่งมา (เฉพาะส่วนที่ใช้) ----------

type AssigneeType = "new_hire" | "manager" | "buddy" | "team" | "system";
type TaskDto = {
  id: number;
  taskCode: string;
  title: string;
  description?: string | null;
  stage: PhaseId;
  taskKind?: TaskKind;
  requiresHandover?: boolean;
  assigneeType: AssigneeType;
  assigneeTeamCode: string | null;
  isMandatory: boolean;
  isBlocking?: boolean;
  allowManagerEdit?: boolean;
  dueDate: string;
  status: TaskStatus;
  requiresUpload?: boolean;
  handover?: Handover | null;
  documents?: DocumentDto[];
  history?: HistoryDto[];
  /** TEAM_PLAN ข้อ 4: ทุก API ที่คืนงานเพิ่มช่องนี้ */
  blocked?: BlockedDto | null;
  contact?: { name: string; note: string | null } | null;
};
type BlockedDto = {
  reason: string;
  waitingOnTeamName: string | null;
  at: string;
};
type DocumentDto = {
  id: number;
  planTaskId?: number;
  fileName: string;
  status: TaskDocument["status"];
  rejectReason: string | null;
};
type HistoryDto = {
  at: string;
  by: string;
  action: HistoryAction;
  note: string | null;
};
type EmployeeDto = {
  fullNameTh: string;
  position: string | null;
  department: string | null;
  workLocation: string | null;
  startDate: string;
};
type MyPlanDto = {
  planId: number;
  status: string;
  checkedInAt: string | null;
  pdpaAcceptedAt: string | null;
  probationDueDate: string | null;
  employee: EmployeeDto;
  manager: { name: string | null; email: string | null };
  buddy: { name: string | null; position: string | null };
  firstDayInfo: {
    arrivalTime: string | null;
    location: string | null;
    dressCode: string | null;
    contactNote: string | null;
  } | null;
  tasks: TaskDto[];
};
type PlanDto = {
  id: number;
  status: string;
  checkedInAt: string | null;
  probationDueDate: string | null;
  employee: {
    manpowerEmployeeId: string;
    firstNameTh: string;
    lastNameTh: string;
    department: string | null;
    position: string | null;
    workLocation: string | null;
    startDate: string;
    employmentType: Employment;
  };
  manager: { name: string | null; email: string | null };
  buddy: { name: string | null; position: string | null };
  tasks: TaskDto[];
};
type HireDto = EmployeeDto & {
  newHireId: number;
  planId: number;
  manpowerEmployeeId: string;
  planStatus: string;
  readiness: "ready" | "preparing" | "needs_attention";
  tasks: {
    id: number;
    title: string;
    teamCode: string | null;
    assigneeType: AssigneeType;
    dueDate: string;
    status: TaskStatus;
    /** TEAM_PLAN งาน G2: hr/new-hires ส่งงานที่ติดมาด้วย */
    blocked?: BlockedDto | null;
  }[];
};
type HireDetailDto = {
  summary: HireDto;
  personalEmail: string | null;
  checkedInAt: string | null;
  pdpaAcceptedAt: string | null;
  documents: (DocumentDto & { planTaskId: number })[];
  evaluations: {
    id: number;
    round: number;
    managerResult: Evaluation["result"];
    criteria: string;
    extendDays: number | null;
    managerComment: string | null;
    submittedBy: string | null;
    hrConfirmedBy: string | null;
  }[];
};
type TaskItemDto = TaskDto & { planId: number; employee: EmployeeDto };

// ---------- แปลงข้อมูล ----------

const siteName: Record<string, string> = {
  office: "สำนักงานใหญ่",
  site: "ไซต์โครงการ",
};
const siteOf = (e: { workLocation: string | null }) =>
  siteName[e.workLocation ?? ""] ?? e.workLocation ?? "ยังไม่ระบุสถานที่";
/** ภาพประกอบสมมติ Backend ไม่มีรูปพนักงาน */
const photoOf = (seed: number) => (seed * 3) % 9;

/** ชื่อที่รู้จากข้อมูลที่โหลดแล้ว ใช้แสดงประวัติแทนอีเมล */
const names = new Map<string, string>(
  supportStaff.map((x) => [
    teamEmail(x.team),
    `${x.name.split(" ")[0]} (${owners[x.team]})`,
  ]),
);
const nameOf = (email: string) => names.get(email.toLowerCase()) ?? email;

function ownerOf(type: AssigneeType, team: string | null): Owner {
  if (type === "new_hire") return "Employee";
  if (type === "manager") return "Manager";
  if (type === "buddy") return "Buddy";
  if (type === "team" && team && team in owners) return team as Owner;
  return type === "team" ? "HR" : "System";
}
const documentOf = (d: DocumentDto): TaskDocument => ({
  id: String(d.id),
  fileName: d.fileName,
  status: d.status,
  ...(d.rejectReason ? { rejectReason: d.rejectReason } : {}),
});
function taskOf(planId: number, t: TaskDto): PlanTask {
  const owner = ownerOf(t.assigneeType, t.assigneeTeamCode);
  const added = t.taskCode.startsWith("TEAM_");
  return {
    id: String(t.id),
    employeeId: String(planId),
    taskCode: t.taskCode,
    title: t.title,
    ...(t.description ? { detail: t.description } : {}),
    phase: t.stage,
    owner,
    kind:
      t.taskKind ??
      (t.requiresHandover
        ? "handover"
        : owner === "Employee"
          ? "self"
          : "action"),
    mandatory: t.isMandatory,
    blocking: t.isBlocking,
    due: t.dueDate,
    status: t.status,
    history: (t.history ?? []).map((h) => ({
      at: h.at,
      by: nameOf(h.by),
      action: h.action,
      ...(h.note ? { note: h.note } : {}),
    })),
    ...(t.handover ? { handover: t.handover } : {}),
    requiresUpload: t.requiresUpload,
    documents: t.documents?.map(documentOf),
    allowManagerEdit: t.allowManagerEdit,
    ...(added ? { createdBy: owners.Manager } : {}),
    ...(t.blocked ? { blocked: blockedOf(t.blocked) } : {}),
    ...(t.contact
      ? { contact: { name: t.contact.name, note: t.contact.note ?? "" } }
      : {}),
  };
}
const blockedOf = (b: BlockedDto): Blocked => ({
  reason: b.reason,
  waitingOn: null,
  ...(b.waitingOnTeamName ? { waitingOnName: b.waitingOnTeamName } : {}),
  at: b.at,
});
const noManager: Manager = { id: "", name: "ยังไม่ระบุ", photo: 4 };
const managerOf = (m: MyPlanDto["manager"]): Manager =>
  m.email
    ? {
        id: m.email.toLowerCase(),
        name: m.name ?? m.email,
        photo: 4,
      }
    : noManager;
function planEmployee(p: PlanDto): Employee {
  const e = p.employee;
  return {
    id: String(p.id),
    code: e.manpowerEmployeeId,
    name: `${e.firstNameTh} ${e.lastNameTh}`,
    job: e.position ?? "",
    photo: photoOf(p.id),
    site: siteOf(e),
    department: e.department ?? "",
    employment: e.employmentType,
    start: e.startDate,
    ...(p.probationDueDate ? { probationDue: p.probationDueDate } : {}),
    manager: managerOf(p.manager),
    buddy: {
      name: p.buddy.name ?? "ยังไม่ระบุ",
      job: p.buddy.position ?? undefined,
      photo: 0,
    },
  };
}
const planInfo = (p: {
  planId: number;
  status: string;
  checkedInAt: string | null;
  pdpaAcceptedAt?: string | null;
}): PlanInfo => ({
  employeeId: String(p.planId),
  checkedInAt: p.checkedInAt,
  pdpaAcceptedAt: p.pdpaAcceptedAt ?? null,
  closed: p.status === "completed",
});

// ---------- สมุดรายชื่อสำหรับสลับมุมมองตอนสาธิต ----------

type Entry = { employee: Employee; email: string | null; newHireId: number };
/** เก็บไว้ตลอดการเปิดหน้า แผนที่ปิดแล้วจึงยังสลับไปดูได้ */
const directory = new Map<string, Entry>();

async function loadDirectory(): Promise<HireDto[]> {
  const hires = await request<HireDto[]>("hr/new-hires", { as: hrEmail });
  await Promise.all(
    hires
      .filter((h) => !directory.has(String(h.planId)))
      .map(async (h) => {
        const [plan, detail] = await Promise.all([
          request<PlanDto>(`plans/${h.planId}`, { as: hrEmail }),
          request<HireDetailDto>(`hr/new-hires/${h.newHireId}`, {
            as: hrEmail,
          }),
        ]);
        const employee = planEmployee(plan);
        const email = detail.personalEmail;
        if (email) names.set(email.toLowerCase(), employee.name);
        if (employee.manager.id)
          names.set(employee.manager.id, `${employee.manager.name}`);
        directory.set(String(h.planId), {
          employee,
          email,
          newHireId: h.newHireId,
        });
      }),
  );
  return hires;
}
function peopleOf(own: Employee[] = []): People {
  const known = new Map(
    [...directory].map(([id, entry]) => [id, entry.employee]),
  );
  for (const e of own) known.set(e.id, { ...known.get(e.id), ...e });
  // โหลดพร้อมกันหลายคน จึงเรียงตามรหัสแผนให้ลำดับคงที่
  const employees = [...known.values()].sort(
    (a, b) => Number(a.id) - Number(b.id),
  );
  const managers = [
    ...new Map(
      employees.filter((e) => e.manager.id).map((e) => [e.manager.id, e]),
    ).values(),
  ].map((e, i) => ({ ...e.manager, photo: [4, 8, 2][i % 3] }));
  return { employees, managers, supportStaff };
}

// ---------- โหลดข้อมูลของแต่ละมุมมอง ----------

// cookie เป็น HttpOnly อ่านจากเบราว์เซอร์ไม่ได้ จึงจำไว้ว่าเคยเข้าผ่านลิงก์ แล้วให้ Backend ยืนยันอีกครั้ง
const sessionKey = "firstday.signed-in";
/** null = ยังไม่ตรวจ, true = มี session จากลิงก์ในอีเมล */
let session: boolean | null = null;
function setSession(value: boolean) {
  session = value;
  if (value) localStorage.setItem(sessionKey, "1");
  else localStorage.removeItem(sessionKey);
}
async function hasSession() {
  if (ssoMode) return true;
  if (session === null) {
    if (!localStorage.getItem(sessionKey)) session = false;
    else
      setSession(
        await request<{ newHireId: number | null }>("auth/me")
          .then((me) => me.newHireId !== null)
          .catch(() => false),
      );
  }
  return session === true;
}

const empty: Omit<Snapshot, "people"> = {
  tasks: [],
  plans: [],
  evaluations: [],
  reviews: [],
  hires: [],
  benefits: [],
  signedIn: ssoMode,
};

async function loadEmployee(viewer: Viewer): Promise<Snapshot> {
  const signedIn = await hasSession();
  let as: string | undefined;
  if (!signedIn) {
    await loadDirectory();
    const entries = [...directory.entries()].filter(([, e]) => e.email);
    const entry =
      entries.find(([id]) => id === viewer.employeeId) ?? entries[0];
    if (!entry) throw new ApiError("ยังไม่มีพนักงานใหม่ในระบบ");
    as = entry[1].email ?? undefined;
  }
  const [plan, benefits, mine] = await Promise.all([
    request<MyPlanDto>("me/plan", { as }),
    request<Benefit[]>("me/benefits", { as }),
    // สัญญายังไม่มี GET ของพนักงาน เสนอ GET /api/me/progress-reviews · ยังไม่มีให้คืนรายการว่าง
    request<ProgressDto[]>("me/progress-reviews", { as }).catch(
      () => [] as ProgressDto[],
    ),
  ]);
  const id = String(plan.planId);
  const info = plan.firstDayInfo;
  const me: Employee = {
    id,
    name: plan.employee.fullNameTh,
    job: plan.employee.position ?? "",
    photo: photoOf(plan.planId),
    site: siteOf(plan.employee),
    department: plan.employee.department ?? "",
    start: plan.employee.startDate,
    ...(plan.probationDueDate ? { probationDue: plan.probationDueDate } : {}),
    manager: managerOf(plan.manager),
    buddy: {
      name: plan.buddy.name ?? "หัวหน้างานกำลังเลือกให้",
      job: plan.buddy.position ?? undefined,
      photo: 0,
    },
    ...(info
      ? {
          firstDay: {
            time: info.arrivalTime ? `${info.arrivalTime} น.` : "รอ HR แจ้ง",
            place: info.location ?? "รอ HR แจ้ง",
            dressCode: info.dressCode ?? undefined,
            contact: info.contactNote ?? "ฝ่ายทรัพยากรบุคคล",
          },
        }
      : {}),
  };
  if (me.manager.id) names.set(me.manager.id, me.manager.name);
  return {
    ...empty,
    signedIn,
    benefits: benefits.map((b) => ({ ...b, description: b.description ?? "" })),
    tasks: plan.tasks.map((t) => taskOf(plan.planId, t)),
    plans: [planInfo(plan)],
    reviews: mine.map((r) => reviewOf(id, { ...r, reviewer: "self" })),
    // แสดงคนที่เลือกเป็นคนแรก หน้าเว็บใช้คนแรกเมื่อยังไม่เคยเลือก
    people: signedIn
      ? { employees: [me], managers: [], supportStaff }
      : first(peopleOf([me]), id),
  };
}
const first = (people: People, id: string): People => ({
  ...people,
  employees: [...people.employees].sort(
    (a, b) => Number(b.id === id) - Number(a.id === id),
  ),
});

/** ผลประเมินที่หัวหน้าส่งในเบราว์เซอร์นี้ เพราะ Backend ยังไม่มี endpoint ให้หัวหน้าอ่านผลย้อนหลัง */
const submittedKey = "firstday.submitted-evaluations";
type Submitted = Record<string, Evaluation & { due?: string }>;
const readSubmitted = () =>
  (parse(sessionStorage.getItem(submittedKey) ?? "") ?? {}) as Submitted;
/** แผนของลูกทีมที่เคยเห็น แผนที่ปิดแล้วจะไม่อยู่ใน /api/tasks */
const managed = new Map<string, Set<number>>();

async function demoManager(viewer: Viewer): Promise<Manager> {
  await loadDirectory();
  const { managers } = peopleOf();
  const manager =
    managers.find((m) => m.id === viewer.managerId) ?? managers[0];
  if (!manager) throw new ApiError("ยังไม่มีหัวหน้างานในระบบ");
  return manager;
}
async function loadManager(viewer: Viewer): Promise<Snapshot> {
  // หัวหน้าที่เข้าด้วย SSO อ่านรายชื่อทั้งบริษัทของ HR ไม่ได้ ใช้ตัวตนของตัวเองแทน
  const signedIn = ssoMode ? (await loadMe()).email : null;
  const demo = signedIn ? null : await demoManager(viewer);
  const as = demo?.id ?? signedIn ?? "";
  const mine = await request<TaskItemDto[]>("tasks?scope=mine", { as });
  const ids = managed.get(as) ?? new Set<number>();
  managed.set(as, ids);
  for (const t of mine) if (t.assigneeType === "manager") ids.add(t.planId);
  const plans = await Promise.all(
    [...ids].map((id) => request<PlanDto>(`plans/${id}`, { as })),
  );
  const employees = plans.map(planEmployee);
  const manager = demo ??
    employees.find((e) => e.manager.id === as)?.manager ?? {
      ...noManager,
      id: as,
      name: as,
    };
  const tasks = plans.flatMap((p) => p.tasks.map((t) => taskOf(p.id, t)));
  const reviews = (
    await Promise.all(plans.map((p) => loadProgress(String(p.id), as)))
  ).flat();
  const submitted = readSubmitted();
  const evaluations = plans.flatMap((p) => {
    const sent = submitted[String(p.id)];
    if (!sent) return [];
    const { due, ...evaluation } = sent;
    const confirmed =
      evaluation.result === "extend"
        ? p.probationDueDate !== due
        : p.tasks.every((t) => t.stage !== "probation" || isClosed(t));
    return [{ ...evaluation, confirmed }];
  });
  const all = peopleOf(employees);
  // หัวหน้าเห็นเฉพาะแผนที่ Backend อนุญาต
  const visible = new Set(employees.map((e) => e.id));
  return {
    ...empty,
    tasks,
    evaluations,
    reviews,
    plans: plans.map((p) => planInfo({ ...p, planId: p.id })),
    people: {
      ...all,
      employees: all.employees.filter((e) => visible.has(e.id)),
      managers: [manager, ...all.managers.filter((m) => m.id !== manager.id)],
    },
  };
}

/** โหมด SSO: เฉพาะทีมของผู้ใช้ และใช้ชื่อบัญชีแทนชื่อสมมติ */
async function myTeams() {
  if (!ssoMode) return supportStaff;
  const me = await loadMe();
  return supportStaff
    .filter((x) => me.teams.includes(x.team))
    .map((x) => ({ ...x, name: userName(me) }));
}
async function loadTeam(viewer: Viewer): Promise<Snapshot> {
  const teams = await myTeams();
  const staff = teams.find((x) => x.id === viewer.supportId) ?? teams[0];
  if (!staff) throw new ApiError("ทีมของบัญชีนี้ยังไม่มีหน้ารับงาน");
  const items = await request<TaskItemDto[]>("tasks?scope=team", {
    as: teamEmail(staff.team),
  });
  const employees = new Map<string, Employee>();
  for (const { planId, employee: e } of items)
    employees.set(String(planId), {
      id: String(planId),
      name: e.fullNameTh,
      job: e.position ?? "",
      photo: photoOf(planId),
      site: siteOf(e),
      department: e.department ?? "",
      start: e.startDate,
      manager: noManager,
      buddy: noManager,
    });
  return {
    ...empty,
    tasks: items.map((t) => taskOf(t.planId, t)),
    people: {
      employees: [...employees.values()],
      managers: [],
      supportStaff: teams,
    },
  };
}

const readinessLabel = {
  needs_attention: statuses[0],
  preparing: statuses[1],
  ready: statuses[2],
} as const;
function hireOf(h: HireDto): Hire {
  return {
    id: String(h.planId),
    code: h.manpowerEmployeeId,
    name: h.fullNameTh,
    job: h.position ?? "",
    photo: photoOf(h.planId),
    site: siteOf(h),
    start: h.startDate,
    readiness: readinessLabel[h.readiness],
    closed: h.planStatus === "completed",
    tasks: h.tasks
      .filter((t) => t.status !== "skipped")
      .map((t): HireTask => {
        const owner = ownerOf(t.assigneeType, t.teamCode);
        const upload = owner === "Employee" && t.title.startsWith("อัปโหลด");
        const kind = t.status === "ready_for_pickup" ? "handover" : "action";
        return {
          id: String(t.id),
          title: t.title,
          team: owners[owner],
          due: t.dueDate,
          done: isClosed(t),
          ready: isClosed(t) || isReady({ status: t.status, kind }),
          issue: t.status === "issue_reported",
          note:
            t.status === "ready_for_pickup"
              ? "พร้อมรับ รอพนักงานยืนยัน"
              : t.status === "issue_reported"
                ? "มีปัญหา"
                : t.status === "in_progress"
                  ? upload
                    ? "ส่งแล้ว อยู่ระหว่างตรวจ"
                    : "กำลังดำเนินการ"
                  : undefined,
          ...(t.blocked && !isClosed(t)
            ? { blocked: blockedText({ blocked: blockedOf(t.blocked) }) }
            : {}),
        };
      }),
  };
}

/** พนักงานที่ HR เปิดดูอยู่ โหลดเอกสารและผลประเมินเฉพาะคนนี้ */
let openHireId: string | null = null;
export const setOpenHire = (id: string | null) => {
  openHireId = id;
};
/** รหัสผลประเมินที่รอ HR ยืนยัน แยกตามแผน */
const pendingEvaluation = new Map<string, number>();

function evaluationOf(
  planId: string,
  e: HireDetailDto["evaluations"][number],
): Evaluation {
  const criteria = parse(e.criteria);
  return {
    employeeId: planId,
    round: e.round,
    criteria: Array.isArray(criteria) ? criteria : [],
    result: e.managerResult,
    ...(e.extendDays ? { extendDays: e.extendDays } : {}),
    ...(e.managerComment ? { comment: e.managerComment } : {}),
    by: nameOf(e.submittedBy ?? ""),
    confirmed: e.hrConfirmedBy !== null,
  };
}
async function loadHr(): Promise<Snapshot> {
  // ผู้ดูแลแม่แบบอ่านรายชื่อพนักงานไม่ได้ หน้า FAQ และแม่แบบงานโหลดข้อมูลของตัวเอง
  if (ssoMode && onlyTemplateAdmin(await loadMe()))
    return { ...empty, hires: [], people: peopleOf([]) };
  const list = await loadDirectory();
  // แผนที่ปิดแล้วหายจากรายชื่อของ Backend แต่ยังเปิดดูผลได้ด้วยรหัสเดิม
  const active = new Set(list.map((h) => String(h.planId)));
  const closed = await Promise.all(
    [...directory]
      .filter(([id]) => !active.has(id))
      .map(([, entry]) =>
        request<HireDetailDto>(`hr/new-hires/${entry.newHireId}`, {
          as: hrEmail,
        }).then((d) => d.summary),
      ),
  );
  const hires = [
    ...list,
    ...closed.filter((h) => h.planStatus === "completed"),
  ].map(hireOf);
  const entry = openHireId ? directory.get(openHireId) : undefined;
  if (!openHireId || !entry) return { ...empty, hires, people: peopleOf() };

  const planId = openHireId;
  const [plan, detail, reviews] = await Promise.all([
    request<PlanDto>(`plans/${planId}`, { as: hrEmail }),
    request<HireDetailDto>(`hr/new-hires/${entry.newHireId}`, { as: hrEmail }),
    loadProgress(planId, hrEmail),
  ]);
  const pending = detail.evaluations.find((e) => e.hrConfirmedBy === null);
  if (pending) pendingEvaluation.set(planId, pending.id);
  else pendingEvaluation.delete(planId);
  return {
    ...empty,
    hires,
    people: peopleOf([planEmployee(plan)]),
    tasks: plan.tasks.map((t) =>
      taskOf(plan.id, {
        ...t,
        documents: detail.documents.filter((d) => d.planTaskId === t.id),
      }),
    ),
    plans: [
      planInfo({
        planId: plan.id,
        status: plan.status,
        checkedInAt: detail.checkedInAt,
        pdpaAcceptedAt: detail.pdpaAcceptedAt,
      }),
    ],
    evaluations: detail.evaluations.map((e) => evaluationOf(planId, e)),
    reviews,
  };
}

// ---------- ประเมินระหว่างทาง (สัญญาเสนอใน TEAM_PLAN ข้อ 4 ยังไม่มีใน Backend) ----------

type ProgressDto = {
  checkpoint: ProgressReview["checkpoint"];
  /** ชื่อช่องยังไม่ตกลง รับทั้ง reviewer และ reviewerType */
  reviewer?: ProgressReview["reviewer"];
  reviewerType?: ProgressReview["reviewer"];
  criteria: ProgressReview["criteria"] | string;
  focus?: ProgressReview["focus"] | string | null;
  submittedBy?: string | null;
  submittedAt?: string | null;
};
const listOf = <T>(value: T[] | string | null | undefined): T[] => {
  const data = typeof value === "string" ? parse(value) : value;
  return Array.isArray(data) ? (data as T[]) : [];
};
function reviewOf(planId: string, r: ProgressDto): ProgressReview {
  const focus = listOf(r.focus);
  return {
    employeeId: planId,
    checkpoint: r.checkpoint,
    reviewer: r.reviewer ?? r.reviewerType ?? "manager",
    criteria: listOf(r.criteria),
    ...(focus.length ? { focus } : {}),
    by: nameOf(r.submittedBy ?? ""),
    at: r.submittedAt ?? "",
  };
}
/** GET /api/plans/{id}/progress · Backend ยังไม่มี endpoint นี้ จึงคืนรายการว่างแทนการทำให้ทั้งหน้าพัง */
const loadProgress = (planId: string, as: string | undefined) =>
  request<ProgressDto[]>(`plans/${planId}/progress`, { as })
    .then((list) => list.map((r) => reviewOf(planId, r)))
    .catch(() => [] as ProgressReview[]);

export function loadView(view: View, viewer: Viewer): Promise<Snapshot> {
  if (view === "employee") return loadEmployee(viewer);
  if (view === "manager") return loadManager(viewer);
  if (view === "team") return loadTeam(viewer);
  return loadHr();
}

// ---------- คำสั่ง ----------

export type Sender =
  | { role: "employee"; employeeId: string }
  | { role: "owner"; team: Owner; managerId?: string }
  | { role: "hr" };
/**
 * ผู้ใช้ที่ส่งใน X-Dev-User หรือ undefined เมื่อใช้ session จากลิงก์ในอีเมล
 * ใช้คู่กับ request() เช่น `request(path, { as: devUser({ role: "hr" }) })`
 */
export function devUser(sender: Sender): string | undefined {
  if (sender.role === "hr") return hrEmail;
  if (sender.role === "employee")
    return session
      ? undefined
      : (directory.get(sender.employeeId)?.email ?? undefined);
  return sender.team === "Manager" ? sender.managerId : teamEmail(sender.team);
}

const commandPath = {
  start: (id: string) => `tasks/${id}/start`,
  complete: (id: string) => `tasks/${id}/complete`,
  skip: (id: string) => `tasks/${id}/skip`,
  ready_for_pickup: (id: string) => `tasks/${id}/ready-for-pickup`,
  receive: (id: string) => `me/tasks/${id}/receive`,
  report_issue: (id: string) => `me/tasks/${id}/report-issue`,
};
export const send = {
  task: (
    id: string,
    command: keyof typeof commandPath,
    sender: Sender,
    body: Record<string, unknown>,
  ) => post(commandPath[command](id), devUser(sender), body),
  /**
   * แจ้งงานติด · สัญญาเสนอ waitingOnTeamId แต่หน้าเว็บรู้แค่รหัสทีม (assigneeTeamCode)
   * จึงส่ง waitingOnTeamCode ไปด้วย ต้องตกลงกับ BE-B ว่าจะใช้ช่องไหน
   */
  block: (
    id: string,
    reason: string,
    waitingOn: Owner | null,
    sender: Sender,
  ) =>
    post(`tasks/${id}/block`, devUser(sender), {
      reason,
      ...(waitingOn ? { waitingOnTeamCode: waitingOn } : {}),
    }),
  unblock: (id: string, sender: Sender) =>
    post(`tasks/${id}/unblock`, devUser(sender)),
  checkIn: (sender: Sender) => post("me/check-in", devUser(sender)),
  acceptPdpa: (sender: Sender) => post("me/pdpa-accept", devUser(sender)),
  upload: (taskId: string, file: File, sender: Sender) => {
    const form = new FormData();
    form.set("taskId", taskId);
    form.set("file", file);
    return post("me/documents", devUser(sender), form);
  },
  review: (documentId: string, approve: boolean, reason?: string) =>
    post(`documents/${documentId}/review`, hrEmail, {
      decision: approve ? "approved" : "rejected",
      reason,
    }),
  addTask: (
    planId: string,
    task: {
      title: string;
      description?: string;
      stage: PhaseId;
      assigneeType: "new_hire" | "manager";
      dueDate: string;
    },
    sender: Sender,
  ) =>
    post(`plans/${planId}/tasks`, devUser(sender), {
      ...task,
      taskCode: `TEAM_${Date.now()}`,
      isMandatory: false,
      isBlocking: false,
      allowManagerEdit: true,
      requiresHandover: false,
      requiresUpload: false,
    }),
  removeTask: (
    planId: string,
    taskId: string,
    reason: string,
    sender: Sender,
  ) =>
    request<unknown>(
      `plans/${planId}/tasks/${taskId}?reason=${encodeURIComponent(reason)}`,
      { method: "DELETE", as: devUser(sender) },
    ),
  buddy: (
    planId: string,
    buddy: { buddyName: string; buddyEmail: string; buddyPosition: string },
    sender: Sender,
  ) =>
    request<unknown>(`plans/${planId}`, {
      method: "PATCH",
      as: devUser(sender),
      body: buddy,
    }),
  evaluate: async (evaluation: Evaluation, start: string, sender: Sender) => {
    const { employeeId, criteria, result, extendDays, comment } = evaluation;
    const due = await request<PlanDto>(`plans/${employeeId}`, {
      as: devUser(sender),
    }).then((p) => p.probationDueDate ?? addDays(start, probationDays - 1));
    const saved = (await post(
      `plans/${employeeId}/probation`,
      devUser(sender),
      { criteria, result, extendDays, comment },
    )) as { round?: number } | null;
    const round = saved?.round ?? evaluation.round;
    sessionStorage.setItem(
      submittedKey,
      JSON.stringify({
        ...readSubmitted(),
        [employeeId]: { ...evaluation, round, due },
      }),
    );
  },
  /** POST /api/plans/{id}/progress-reviews (หัวหน้า รอบ day45 / day90) */
  progressReview: (
    planId: string,
    review: Pick<ProgressReview, "checkpoint" | "criteria"> & {
      focus: NonNullable<ProgressReview["focus"]>;
    },
    sender: Sender,
  ) => post(`plans/${planId}/progress-reviews`, devUser(sender), review),
  /** POST /api/me/progress-reviews (พนักงานประเมินตัวเอง ไม่มี focus) */
  selfReview: (
    review: Pick<ProgressReview, "checkpoint" | "criteria">,
    sender: Sender,
  ) => post("me/progress-reviews", devUser(sender), review),
  confirmEvaluation: (planId: string) => {
    const id = pendingEvaluation.get(planId);
    if (!id) throw new ApiError("ไม่พบผลประเมินของแผนนี้");
    return post(`plans/${planId}/probation/${id}/confirm`, hrEmail);
  },
  /** ลิงก์เปิดไฟล์ อายุ 5 นาที */
  documentUrl: (documentId: string) =>
    request<{ url: string }>(`documents/${documentId}/download-url`, {
      as: hrEmail,
    }).then((x) => x.url),
};

// ---------- เข้าสู่ระบบด้วยลิงก์ในอีเมล ----------

export const requestMagicLink = (email: string) =>
  post("auth/magic-link/request", undefined, { email });
export async function verifyMagicLink(token: string) {
  await post("auth/magic-link/verify", undefined, { token });
  setSession(true);
}
export async function logout() {
  await post("auth/logout", undefined);
  setSession(false);
}

// ---------- แม่แบบงาน ----------

export type TemplateDto = {
  id: number;
  name: string;
  employmentType: Employment;
  version: number;
  isActive: boolean;
  hasProbation: boolean;
  probationDays: number | null;
  tasks: {
    id: number;
    title: string;
    stage: PhaseId;
    assigneeType: AssigneeType;
    assigneeTeamId: number | null;
    offsetDays: number;
    isMandatory: boolean;
    isBlocking: boolean;
    requiresHandover: boolean;
    rules: { workLocation: string | null }[];
  }[];
};
export async function loadTemplates() {
  const [templates, teams] = await Promise.all([
    request<TemplateDto[]>("hr/templates", { as: hrEmail }),
    request<{ id: number; code: string }[]>("hr/teams", { as: hrEmail }),
  ]);
  const code = new Map(teams.map((t) => [t.id, t.code]));
  return templates.map((t) => ({
    ...t,
    tasks: t.tasks.map((x) => ({
      ...x,
      owner: ownerOf(
        x.assigneeType,
        x.assigneeTeamId ? (code.get(x.assigneeTeamId) ?? null) : null,
      ),
      siteOnly: x.rules.some((r) => r.workLocation === "site"),
    })),
  }));
}
export type LiveTemplate = Awaited<ReturnType<typeof loadTemplates>>[number];
