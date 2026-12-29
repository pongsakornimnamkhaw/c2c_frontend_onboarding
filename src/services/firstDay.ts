import { request } from "./api";

export type Answer = {
  kind: "answer" | "unknown";
  text: string;
  source: string;
  suggestedTeamId: number | null;
  isSampleData: boolean;
};
export type Faq = {
  id: number;
  question: string;
  answer: string;
  keywords: string;
  teamId: number | null;
  isPublished: boolean;
  isSampleData: boolean;
};
export type Ticket = {
  id: number;
  teamId: number;
  teamName?: string;
  topic: string;
  detail: string;
  status: "open" | "in_progress" | "resolved";
  newHireName: string;
  resolutionNote: string | null;
};
export const moments = ["day1", "day7", "day30", "day45", "day90"] as const;
export type Pulse = {
  moment: (typeof moments)[number];
  mood: number;
  comment?: string;
  wantsContact: boolean;
  newHireName?: string;
  department?: string;
  newHireId?: number;
};

export function firstDay(as?: string) {
  const list = async <T>(path: string) => {
    const rows = await request<T[]>(path, { as });
    if (!Array.isArray(rows)) throw new Error("รูปแบบข้อมูลจากระบบไม่ถูกต้อง");
    return rows;
  };
  const post = (path: string, body?: unknown) =>
    request(path, { as, method: "POST", body });
  return {
    ask: (question: string) =>
      request<Answer>("me/assistant/ask", { as, body: { question } }),
    faqs: () => list<Faq>("hr/faqs"),
    save: (id: number | undefined, body: Omit<Faq, "id">) =>
      id === undefined
        ? post("hr/faqs", body)
        : request(`hr/faqs/${id}`, { as, method: "PUT", body }),
    remove: (id: number) => request(`hr/faqs/${id}`, { as, method: "DELETE" }),
    teams: () => list<{ id: number; name: string }>("hr/teams"),
    mine: () => list<Ticket>("me/support-requests"),
    submit: (body: Pick<Ticket, "teamId" | "topic" | "detail">) =>
      request<Ticket>("me/support-requests", { as, body }),
    queue: () => list<Ticket>("support-requests"),
    start: (id: number) => post(`support-requests/${id}/start`),
    resolve: (id: number, note: string) =>
      post(`support-requests/${id}/resolve`, { note }),
    history: () => list<Pulse>("me/pulse"),
    respond: (body: Pulse) => post("me/pulse", body),
    dashboard: () => list<Pulse>("hr/pulse"),
  };
}
export type Client = ReturnType<typeof firstDay>;
