"use client";
import Check from "@mui/icons-material/CheckCircleRounded";
import Upload from "@mui/icons-material/CloudUploadOutlined";
import ErrorIcon from "@mui/icons-material/ErrorOutlineRounded";
import Pending from "@mui/icons-material/HourglassTopRounded";
import Circle from "@mui/icons-material/RadioButtonUncheckedRounded";
import { Alert, Button } from "@mui/material";
import { useState } from "react";
import s from "@/components/hr/hr.module.css";
import p from "@/components/portal/portal.module.css";
import {
  type DocStatus,
  type EmployeeDocument,
  employees,
} from "@/mocks/onboarding";
import {
  type Actor,
  docRules,
  submitDocument,
  timeTH,
  useOnboarding,
  useViewer,
} from "@/services/onboarding";

const docLabel: Record<DocStatus, string> = {
  missing: "ยังไม่ส่ง",
  submitted: "รอ HR ตรวจ",
  approved: "ตรวจผ่าน",
  rejected: "ต้องส่งใหม่",
};
const icons = {
  missing: <Circle color="disabled" />,
  submitted: <Pending sx={{ color: "#34589a" }} />,
  approved: <Check color="success" />,
  rejected: <ErrorIcon color="error" />,
};
const sizeText = (n: number) =>
  n >= 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;

function DocRow({
  doc,
  actor,
  onResult,
}: {
  doc: EmployeeDocument;
  actor: Actor;
  onResult: (message: string, ok: boolean) => void;
}) {
  const canUpload = doc.status === "missing" || doc.status === "rejected";
  return (
    <div className={p.check}>
      {icons[doc.status]}
      <span>
        <strong>{doc.label}</strong>
        <span className={p.badge} data-tone={doc.required ? "req" : ""}>
          {doc.required ? "บังคับ" : "ไม่บังคับ"}
        </span>
        <small>
          {doc.hint ? `${doc.hint} · ` : ""}
          {doc.file
            ? `${doc.file.name} (${sizeText(doc.file.size)}) · ส่งเมื่อ ${timeTH(doc.file.at)}`
            : "PDF, JPG หรือ PNG ไม่เกิน 5 MB"}
        </small>
        {doc.status === "rejected" && doc.review?.note && (
          <small className={s.red}>
            เหตุผลที่ตีกลับ: {doc.review.note} ({doc.review.by})
          </small>
        )}
        {doc.status === "approved" && doc.review && (
          <small>
            ตรวจโดย {doc.review.by} · {timeTH(doc.review.at)}
          </small>
        )}
      </span>
      <span className={`${s.tag} ${p.status}`} data-status={doc.status}>
        {docLabel[doc.status]}
      </span>
      {canUpload && (
        <Button
          component="label"
          variant={doc.status === "rejected" ? "contained" : "outlined"}
          startIcon={<Upload />}
        >
          {doc.status === "rejected" ? "อัปโหลดใหม่" : "อัปโหลด"}
          <input
            hidden
            type="file"
            accept={docRules.accept}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              const message = submitDocument(doc.id, file, actor);
              onResult(message ?? `ส่ง "${doc.label}" แล้ว รอ HR ตรวจ`, !message);
            }}
          />
        </Button>
      )}
    </div>
  );
}

export default function Documents() {
  const { documents } = useOnboarding();
  const { employeeId } = useViewer();
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(
    null,
  );
  const me = employees.find((e) => e.id === employeeId) ?? employees[0];
  const actor: Actor = { role: "employee", employeeId: me.id, name: me.name };
  const mine = documents.filter((d) => d.employeeId === me.id);
  const required = mine.filter((d) => d.required);
  const sent = required.filter(
    (d) => d.status === "submitted" || d.status === "approved",
  ).length;
  const rejected = mine.filter((d) => d.status === "rejected").length;

  return (
    <>
      <h1 className={s.heading}>เอกสารของฉัน</h1>
      <p className={p.lead}>
        ส่งเอกสารบังคับแล้ว{" "}
        <b>
          {sent}/{required.length}
        </b>{" "}
        รายการ เมื่อส่งครบ งาน “ส่งเอกสารเริ่มงาน” ใน Checklist จะเสร็จเองโดยอัตโนมัติ
      </p>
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
            รายการเอกสาร <span>{mine.length}</span>
          </h2>
        </div>
        {mine.map((d) => (
          <DocRow
            key={d.id}
            doc={d}
            actor={actor}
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
