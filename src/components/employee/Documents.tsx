"use client";
import Check from "@mui/icons-material/CheckCircleRounded";
import Upload from "@mui/icons-material/CloudUploadOutlined";
import ErrorIcon from "@mui/icons-material/ErrorOutlineRounded";
import Pending from "@mui/icons-material/HourglassTopRounded";
import Circle from "@mui/icons-material/RadioButtonUncheckedRounded";
import Shield from "@mui/icons-material/ShieldOutlined";
import { Alert, Button, Checkbox, FormControlLabel } from "@mui/material";
import { useState } from "react";
import s from "@/components/hr/hr.module.css";
import p from "@/components/portal/portal.module.css";
import { dateTH, demoDate } from "@/mocks/hr";
import { employees, isOverdue, type PlanTask } from "@/mocks/onboarding";
import {
  type Actor,
  acceptPdpa,
  canUpload,
  docRules,
  timeTH,
  uploadDocument,
  usePlan,
  usePlanTasks,
  useViewer,
} from "@/services/onboarding";

/** สถานะที่แสดง: จากเอกสารฉบับล่าสุดของงาน (uploaded / approved / rejected) */
type View = "missing" | "uploaded" | "approved" | "rejected";
const labels: Record<View, string> = {
  missing: "ยังไม่ส่ง",
  uploaded: "รอ HR ตรวจ",
  approved: "ตรวจผ่าน",
  rejected: "ต้องส่งใหม่",
};
const icons: Record<View, React.ReactNode> = {
  missing: <Circle color="disabled" />,
  uploaded: <Pending sx={{ color: "#34589a" }} />,
  approved: <Check color="success" />,
  rejected: <ErrorIcon color="error" />,
};
const viewOf = (t: PlanTask): View => t.documents?.at(-1)?.status ?? "missing";
const sizeText = (n?: number) =>
  !n
    ? ""
    : n >= 1024 * 1024
      ? ` (${(n / 1024 / 1024).toFixed(1)} MB)`
      : ` (${Math.max(1, Math.round(n / 1024))} KB)`;

function DocRow({
  task,
  actor,
  locked,
  onResult,
}: {
  task: PlanTask;
  actor: Actor;
  locked: boolean;
  onResult: (message: string, ok: boolean) => void;
}) {
  const view = viewOf(task);
  const last = task.documents?.at(-1);
  const late = isOverdue(task, demoDate);
  return (
    <div className={p.check}>
      {icons[view]}
      <span>
        <strong>{task.title}</strong>
        <span className={p.badge} data-tone={task.mandatory ? "req" : ""}>
          {task.mandatory ? "บังคับ" : "ไม่บังคับ"}
        </span>
        <small>
          {last
            ? `${last.fileName}${sizeText(last.size)}${last.at ? ` · ส่งเมื่อ ${timeTH(last.at)}` : ""}`
            : "PDF, JPG หรือ PNG ไม่เกิน 10 MB"}{" "}
          ·{" "}
          <span className={late ? s.red : ""}>
            {late ? "เกินกำหนด " : "ครบกำหนด "}
            {dateTH(task.due)}
          </span>
        </small>
        {view === "rejected" && last?.rejectReason && (
          <small className={s.red}>เหตุผลที่ตีกลับ: {last.rejectReason}</small>
        )}
      </span>
      <span className={`${s.tag} ${p.status}`} data-status={view}>
        {labels[view]}
      </span>
      {canUpload(task) && (
        <Button
          component="label"
          disabled={locked}
          variant={view === "rejected" ? "contained" : "outlined"}
          startIcon={<Upload />}
        >
          {view === "rejected" ? "อัปโหลดใหม่" : "อัปโหลด"}
          <input
            hidden
            type="file"
            accept={docRules.accept}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const message = await uploadDocument(task.id, file, actor);
              onResult(
                message ?? `ส่ง “${task.title}” แล้ว รอ HR ตรวจ`,
                !message,
              );
            }}
          />
        </Button>
      )}
    </div>
  );
}

export default function Documents() {
  const tasks = usePlanTasks();
  const { employeeId } = useViewer();
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const me = employees.find((e) => e.id === employeeId) ?? employees[0];
  const plan = usePlan(me.id);
  const actor: Actor = { role: "employee", employeeId: me.id, name: me.name };
  const docs = tasks.filter((t) => t.employeeId === me.id && t.requiresUpload);
  const approved = docs.filter((t) => viewOf(t) === "approved").length;
  const rejected = docs.filter((t) => viewOf(t) === "rejected").length;
  const locked = !plan.pdpaAcceptedAt;

  return (
    <>
      <h1 className={s.heading}>เอกสารของฉัน</h1>
      <p className={p.lead}>
        HR ตรวจผ่านแล้ว{" "}
        <b>
          {approved}/{docs.length}
        </b>{" "}
        รายการ เอกสารแต่ละรายการเป็นงานหนึ่งงานใน Checklist และจะเสร็จเมื่อ HR อนุมัติ
      </p>

      {locked && (
        <section className={p.attention} aria-label="ความยินยอม PDPA">
          <h2>
            <Shield fontSize="small" /> ความยินยอมในการเก็บข้อมูลส่วนบุคคล
          </h2>
          <p>
            บริษัทเก็บเอกสารเหล่านี้เพื่อใช้ในการจ้างงานและสวัสดิการเท่านั้น
            ต้องยอมรับก่อนอัปโหลดเอกสาร
          </p>
          <FormControlLabel
            control={
              <Checkbox
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
            }
            label="ฉันอ่านและยอมรับการเก็บข้อมูลส่วนบุคคล (PDPA)"
          />
          <div>
            <Button
              variant="contained"
              disabled={!consent}
              onClick={async () => {
                const message = await acceptPdpa(actor);
                if (message) setNotice({ text: message, ok: false });
              }}
            >
              ยอมรับ
            </Button>
          </div>
        </section>
      )}
      {rejected > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          มีเอกสาร {rejected} รายการที่ HR ตีกลับ กรุณาอ่านเหตุผลแล้วอัปโหลดใหม่
        </Alert>
      )}
      {notice && (
        <Alert
          severity={notice.ok ? "success" : "error"}
          onClose={() => setNotice(null)}
          sx={{ mb: 2 }}
        >
          {notice.text}
        </Alert>
      )}
      <section className={s.panel}>
        <div className={s.tools}>
          <h2>
            รายการเอกสาร <span>{docs.length}</span>
          </h2>
        </div>
        {docs.map((t) => (
          <DocRow
            key={t.id}
            task={t}
            actor={actor}
            locked={locked}
            onResult={(text, ok) => setNotice({ text, ok })}
          />
        ))}
      </section>
      <p className={p.footnote}>
        ระบบสาธิตบันทึกเฉพาะชื่อและขนาดไฟล์ ไม่ได้อัปโหลดไฟล์จริง
        กรุณาใช้ไฟล์ตัวอย่างที่ไม่มีข้อมูลส่วนตัว
      </p>
    </>
  );
}
