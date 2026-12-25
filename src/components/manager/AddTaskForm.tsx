"use client";
import {
  Alert,
  Button,
  FormControl,
  FormControlLabel,
  FormLabel,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material";
import { useId, useState } from "react";
import p from "@/components/portal/portal.module.css";
import { addDays, type Employee, phases } from "@/mocks/onboarding";
import { type Actor, addTeamTask, type NewTask } from "@/services/onboarding";

/** ฟอร์มเพิ่มงานเฉพาะทีม งานที่เพิ่มเป็นงานเพิ่มเติม งานบังคับในแผนยังคงอยู่ครบ */
export default function AddTaskForm({
  person,
  actor,
  onDone,
}: {
  person: Employee;
  actor: Actor;
  onDone: (title: string) => void;
}) {
  const kindId = useId();
  const empty: NewTask = {
    title: "",
    detail: "",
    phase: "first_month",
    due: addDays(person.start, 6),
    kind: "self",
  };
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const set = (patch: Partial<NewTask>) => setForm({ ...form, ...patch });

  return (
    <form
      className={p.form}
      onSubmit={async (e) => {
        e.preventDefault();
        const message = await addTeamTask(person.id, form, actor);
        if (message) return setError(message);
        setError("");
        setForm(empty);
        onDone(form.title.trim());
      }}
    >
      <p className={p.lead} style={{ margin: 0 }}>
        เพิ่มงานเฉพาะทีมให้ {person.name} งานที่เพิ่มจะเป็น “งานเพิ่มเติม”
        ส่วนงานบังคับจากแม่แบบของ HR ยังอยู่ครบและลบไม่ได้
      </p>
      <TextField
        required
        label="ชื่องาน"
        placeholder="เช่น ติดตั้งเครื่องมือพัฒนาของทีม"
        value={form.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <TextField
        label="รายละเอียด (ไม่บังคับ)"
        multiline
        minRows={2}
        value={form.detail}
        onChange={(e) => set({ detail: e.target.value })}
      />
      <div className={p.formRow}>
        <TextField
          select
          label="ช่วง"
          value={form.phase}
          onChange={(e) => set({ phase: e.target.value as NewTask["phase"] })}
        >
          {phases.map((ph) => (
            <MenuItem key={ph.id} value={ph.id}>
              {ph.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          required
          type="date"
          label="วันครบกำหนด"
          value={form.due}
          onChange={(e) => set({ due: e.target.value })}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </div>
      <FormControl>
        <FormLabel id={kindId}>ใครเป็นผู้ทำงานนี้</FormLabel>
        <RadioGroup
          row
          aria-labelledby={kindId}
          value={form.kind}
          onChange={(e) => set({ kind: e.target.value as NewTask["kind"] })}
        >
          <FormControlLabel
            value="self"
            control={<Radio />}
            label="พนักงานทำเอง"
          />
          <FormControlLabel
            value="action"
            control={<Radio />}
            label="หัวหน้างานทำ"
          />
        </RadioGroup>
      </FormControl>
      {error && <Alert severity="error">{error}</Alert>}
      <div>
        <Button type="submit" variant="contained">
          เพิ่มงาน
        </Button>
      </div>
    </form>
  );
}
