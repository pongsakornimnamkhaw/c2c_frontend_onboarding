"use client";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material";
import { useId, useLayoutEffect, useState } from "react";
import s from "@/components/hr/hr.module.css";
import {
  type Owner,
  owners,
  type PlanTask,
  supportTeams,
} from "@/mocks/onboarding";
import {
  type Actor,
  actionLabel,
  blockedText,
  blockTask,
  canBlock,
  canUnblock,
  statusLabel,
  timeTH,
  unblockTask,
} from "@/services/onboarding";
import p from "./portal.module.css";

export function StatusTag({ task }: { task: PlanTask }) {
  return (
    <span className={`${s.tag} ${p.status}`} data-status={task.status}>
      {statusLabel[task.status]}
    </span>
  );
}

/** บรรทัด "ติด: เหตุผล · รอ …" ใช้ข้อความเดียวกันทุกหน้า */
export function BlockedLine({ task }: { task: PlanTask }) {
  if (!task.blocked) return null;
  return (
    <small className={p.blocked}>
      {blockedText(task)}
      {task.blocked.at && ` · แจ้งเมื่อ ${timeTH(task.blocked.at)}`}
    </small>
  );
}

/**
 * ปุ่ม "ติดปัญหา" / "แก้ได้แล้ว" สำหรับผู้รับผิดชอบงาน
 * เปิดกล่องให้ใส่เหตุผลและทีมที่ต้องรอ แล้วเรียก blockTask
 */
export function BlockControls({
  task,
  actor,
  size = "small",
  onResult,
}: {
  task: PlanTask;
  actor: Actor;
  size?: "small" | "medium";
  onResult?: (message: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [waitingOn, setWaitingOn] = useState<Owner | "">("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  // ปิดกล่องเมื่อ Activity ซ่อนหน้านี้ระหว่างเปลี่ยนหน้า
  useLayoutEffect(() => () => setOpen(false), []);

  function close() {
    setOpen(false);
    setReason("");
    setWaitingOn("");
    setError("");
  }
  async function run(work: () => Promise<string | null>) {
    setBusy(true);
    const message = await work();
    setBusy(false);
    onResult?.(message);
    return message;
  }

  if (canUnblock(task, actor))
    return (
      <Button
        size={size}
        variant="outlined"
        disabled={busy}
        onClick={() => run(() => unblockTask(task.id, actor))}
      >
        แก้ได้แล้ว
      </Button>
    );
  if (!canBlock(task, actor)) return null;
  return (
    <>
      <Button
        size={size}
        color="warning"
        onClick={() => setOpen(true)}
        aria-label={`แจ้งว่างาน ${task.title} ติดปัญหา`}
      >
        ติดปัญหา
      </Button>
      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="xs"
        aria-labelledby={titleId}
      >
        <DialogTitle id={titleId}>งานติด · {task.title}</DialogTitle>
        <DialogContent>
          <div className={p.form}>
            <TextField
              autoFocus
              required
              multiline
              minRows={2}
              label="ติดเพราะอะไร"
              placeholder="เช่น ยังไม่ได้ชื่อภาษาอังกฤษสำหรับตั้งอีเมล"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <TextField
              select
              label="รอฝ่ายไหน (ไม่บังคับ)"
              value={waitingOn}
              onChange={(e) => setWaitingOn(e.target.value as Owner | "")}
              helperText="HR และหัวหน้าจะเห็นทันทีว่างานนี้ติดและรอใคร"
            >
              <MenuItem value="">ไม่ระบุ</MenuItem>
              {supportTeams.map((t) => (
                <MenuItem key={t} value={t}>
                  {owners[t]}
                </MenuItem>
              ))}
            </TextField>
            {error && <Alert severity="error">{error}</Alert>}
          </div>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={close}>ยกเลิก</Button>
          <Button
            variant="contained"
            color="warning"
            disabled={busy || !reason.trim()}
            onClick={async () => {
              const message = await run(() =>
                blockTask(
                  task.id,
                  { reason, waitingOn: waitingOn || null },
                  actor,
                ),
              );
              if (message) setError(message);
              else close();
            }}
          >
            แจ้งว่างานติด
          </Button>
        </DialogActions>
      </Dialog>
    </>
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
