"use client";
// จำลองให้ Manpower ส่งพนักงานใหม่เข้ามา (โหมด api) แผนและงานของทุกฝ่ายจะถูกสร้างโดย Backend
import Add from "@mui/icons-material/PersonAddAltOutlined";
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
import { useId, useState } from "react";
import p from "@/components/portal/portal.module.css";
import { today } from "@/lib/dataSource";
import { addDays } from "@/mocks/onboarding";
import { refresh, usePeople } from "@/services/onboarding";

const blank = () => ({
  name: "",
  email: "",
  job: "",
  department: "",
  location: "office",
  start: addDays(today, 21),
  managerId: "",
});

export default function ManpowerDemo() {
  const { managers } = usePeople();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const set = (patch: Partial<ReturnType<typeof blank>>) =>
    setForm({ ...form, ...patch });
  const manager = managers.find((m) => m.id === form.managerId) ?? managers[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/demo/manpower", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        managerEmail: manager?.id,
        managerName: manager?.name,
      }),
    }).catch(() => null);
    const result = (await response?.json().catch(() => null)) as {
      planStatus?: string;
      detail?: string;
    } | null;
    if (!response?.ok) {
      setBusy(false);
      return setError(result?.detail ?? "ส่งข้อมูลไม่สำเร็จ กรุณาลองใหม่");
    }
    await refresh();
    setBusy(false);
    setOpen(false);
    setDone(
      result?.planStatus === "active"
        ? `รับ ${form.name.trim()} จาก Manpower แล้ว ระบบสร้างแผนและส่งงานให้ทุกฝ่ายอัตโนมัติ`
        : `รับ ${form.name.trim()} จาก Manpower แล้ว แต่ยังไม่มีแม่แบบที่ตรงกัน HR ต้องตรวจแผน`,
    );
    setForm(blank());
  }

  return (
    <>
      <Button
        variant="contained"
        startIcon={<Add />}
        onClick={() => {
          setDone("");
          setError("");
          setOpen(true);
        }}
      >
        จำลองรับคนจาก Manpower
      </Button>
      {done && (
        <Alert
          severity="success"
          onClose={() => setDone("")}
          sx={{ flexBasis: "100%" }}
        >
          {done}
        </Alert>
      )}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby={titleId}
      >
        <form onSubmit={submit}>
          <DialogTitle id={titleId}>จำลองข้อมูลที่ Manpower ส่งมา</DialogTitle>
          <DialogContent>
            <div className={p.form}>
              <p className={p.lead} style={{ margin: 0 }}>
                เมื่อต่อระบบจริง HR ไม่ต้องกรอกส่วนนี้ Manpower จะส่งมาเองเมื่อรับพนักงานเข้า
              </p>
              <TextField
                required
                label="ชื่อและนามสกุล"
                value={form.name}
                onChange={(e) => set({ name: e.target.value })}
              />
              <TextField
                required
                type="email"
                label="อีเมลส่วนตัว"
                value={form.email}
                onChange={(e) => set({ email: e.target.value })}
                helperText="ใช้รับลิงก์เข้าระบบก่อนวันเริ่มงาน"
              />
              <div className={p.formRow}>
                <TextField
                  required
                  label="ตำแหน่ง"
                  value={form.job}
                  onChange={(e) => set({ job: e.target.value })}
                />
                <TextField
                  required
                  label="แผนก"
                  value={form.department}
                  onChange={(e) => set({ department: e.target.value })}
                />
              </div>
              <div className={p.formRow}>
                <TextField
                  select
                  label="สถานที่ทำงาน"
                  value={form.location}
                  onChange={(e) => set({ location: e.target.value })}
                >
                  <MenuItem value="office">สำนักงานใหญ่</MenuItem>
                  <MenuItem value="site">ไซต์โครงการ</MenuItem>
                </TextField>
                <TextField
                  required
                  type="date"
                  label="วันเริ่มงาน"
                  value={form.start}
                  onChange={(e) => set({ start: e.target.value })}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </div>
              <TextField
                select
                label="หัวหน้างาน"
                value={manager?.id ?? ""}
                onChange={(e) => set({ managerId: e.target.value })}
              >
                {managers.map((m) => (
                  <MenuItem key={m.id} value={m.id}>
                    {m.name}
                  </MenuItem>
                ))}
              </TextField>
              {error && <Alert severity="error">{error}</Alert>}
            </div>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" variant="contained" disabled={busy}>
              ส่งเข้าระบบ
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}
