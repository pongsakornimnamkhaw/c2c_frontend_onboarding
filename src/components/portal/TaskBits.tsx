"use client";
import s from "@/components/hr/hr.module.css";
import type { PlanTask } from "@/mocks/onboarding";
import { actionLabel, statusLabel, timeTH } from "@/services/onboarding";
import p from "./portal.module.css";

export function StatusTag({ task }: { task: PlanTask }) {
  return (
    <span className={`${s.tag} ${p.status}`} data-status={task.status}>
      {statusLabel[task.status]}
    </span>
  );
}

export function Timeline({ task }: { task: PlanTask }) {
  if (!task.history.length) return <p className={p.lead}>ยังไม่มีการอัปเดตสถานะ</p>;
  return (
    <ol className={p.timeline} aria-label="ประวัติการอัปเดต">
      {task.history.map((h) => (
        <li key={`${h.at}-${h.action}`}>
          <strong>{actionLabel[h.action]}</strong>
          <small>
            {h.by} · {timeTH(h.at)}
          </small>
          {h.note && <q>{h.note}</q>}
        </li>
      ))}
    </ol>
  );
}
