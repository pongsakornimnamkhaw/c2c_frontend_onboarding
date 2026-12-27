"use client";
import Check from "@mui/icons-material/CheckCircleRounded";
import Upload from "@mui/icons-material/CloudUploadOutlined";
import ErrorIcon from "@mui/icons-material/ErrorOutlineRounded";
import Pending from "@mui/icons-material/HourglassTopRounded";
import Circle from "@mui/icons-material/RadioButtonUncheckedRounded";
import Shield from "@mui/icons-material/ShieldOutlined";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
} from "@mui/material";
import Image from "next/image";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import s from "@/components/hr/hr.module.css";
import p from "@/components/portal/portal.module.css";
import { apiMode } from "@/lib/dataSource";
import { dateTH, demoDate } from "@/mocks/hr";
import { isOverdue, type PlanTask } from "@/mocks/onboarding";
import {
  type Actor,
  acceptPdpa,
  canUpload,
  checkFile,
  docRules,
  timeTH,
  uploadDocument,
  usePeople,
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
  const titleId = useId();
  const input = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  // ไฟล์ที่เลือกแล้วแต่ยังไม่ส่ง จะบันทึกเมื่อกดยืนยันเท่านั้น
  const [picked, setPicked] = useState<{ file: File; image?: string } | null>(
    null,
  );
  const [error, setError] = useState("");
  const image = picked?.image;
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );
  // ปิด dialog เมื่อ Activity ซ่อนหน้านี้ระหว่างเปลี่ยนหน้า
  useLayoutEffect(() => () => setPicked(null), []);

  function choose(file: File) {
    const message = checkFile(file);
    if (message) {
      // เลือกไฟล์ใหม่จากในกล่องแล้วไม่ผ่าน ให้คงไฟล์เดิมไว้และแจ้งในกล่อง
      if (picked) setError(message);
      else onResult(message, false);
      return;
    }
    setError("");
    setPicked({
      file,
      ...(file.type.startsWith("image/")
        ? { image: URL.createObjectURL(file) }
        : {}),
    });
  }
  function close() {
    setPicked(null);
    setError("");
  }
  async function send() {
    if (!picked || sending.current) return;
    sending.current = true;
    const message = await uploadDocument(task.id, picked.file, actor);
    sending.current = false;
    close();
    onResult(message ?? `ส่ง “${task.title}” แล้ว รอ HR ตรวจ`, !message);
  }

  return (
    <div className={p.check}>
      {icons[view]}
      <span>
        <strong>{task.title}</strong>
        <span className={p.badge} data-tone={task.mandatory ? "req" : ""}>
          {task.mandatory ? "บังคับ" : "ไม่บังคับ"}
        </span>
        <small style={{ overflowWrap: "anywhere" }}>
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
        <>
          <Button
            disabled={locked}
            variant={view === "rejected" ? "contained" : "outlined"}
            startIcon={<Upload />}
            onClick={() => input.current?.click()}
          >
            {view === "rejected" ? "อัปโหลดใหม่" : "อัปโหลด"}
          </Button>
          <input
            ref={input}
            hidden
            type="file"
            accept={docRules.accept}
            onChange={(e) => {
              const file = e.target.files?.[0];
              // ล้างค่าเพื่อให้เลือกไฟล์เดิมซ้ำได้
              e.target.value = "";
              if (file) choose(file);
            }}
          />
        </>
      )}
      <Dialog
        open={!!picked}
        onClose={close}
        fullWidth
        maxWidth="xs"
        aria-labelledby={titleId}
      >
        {picked && (
          <>
            <DialogTitle id={titleId}>ตรวจไฟล์ก่อนส่ง</DialogTitle>
            <DialogContent>
              <div className={p.facts}>
                <span>เอกสาร</span>
                <b>{task.title.replace("อัปโหลด", "")}</b>
                <span>ไฟล์</span>
                <b style={{ overflowWrap: "anywhere" }}>
                  {picked.file.name}
                  {sizeText(picked.file.size)}
                </b>
                {view === "rejected" && last?.rejectReason && (
                  <>
                    <span>HR ขอให้แก้</span>
                    <b className={s.red}>{last.rejectReason}</b>
                  </>
                )}
              </div>
              {picked.image && (
                <Image
                  unoptimized
                  src={picked.image}
                  alt={`ตัวอย่าง ${picked.file.name}`}
                  width={400}
                  height={260}
                  style={{ width: "100%", height: 260, objectFit: "contain" }}
                />
              )}
              {error && <Alert severity="error">{error}</Alert>}
            </DialogContent>
            <DialogActions sx={{ p: 2, flexWrap: "wrap", gap: 1 }}>
              <Button onClick={close}>ยกเลิก</Button>
              <Button onClick={() => input.current?.click()}>เลือกไฟล์ใหม่</Button>
              <Button variant="contained" onClick={send}>
                ยืนยันส่งเอกสาร
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </div>
  );
}

export default function Documents() {
  const tasks = usePlanTasks();
  const { employees } = usePeople();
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
        {apiMode
          ? "ไฟล์เปิดดูได้เฉพาะคุณและ HR ที่ดูแล · ระบบอยู่ระหว่างสาธิต กรุณาใช้ไฟล์ตัวอย่างที่ไม่มีข้อมูลส่วนตัว"
          : "ระบบสาธิตบันทึกเฉพาะชื่อและขนาดไฟล์ ไม่ได้อัปโหลดไฟล์จริง กรุณาใช้ไฟล์ตัวอย่างที่ไม่มีข้อมูลส่วนตัว"}
      </p>
    </>
  );
}
