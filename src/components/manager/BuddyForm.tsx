"use client";
import { Alert, Button, TextField } from "@mui/material";
import { useState } from "react";
import p from "@/components/portal/portal.module.css";
import type { Employee } from "@/mocks/onboarding";
import { type Actor, setBuddy } from "@/services/onboarding";

/** หัวหน้าระบุพี่เลี้ยง พนักงานใหม่จะเห็นชื่อในหน้าเส้นทางเริ่มงาน */
export default function BuddyForm({
  person,
  actor,
}: {
  person: Employee;
  actor: Actor;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", position: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!editing)
    return (
      <div className={p.check}>
        <span>
          <strong>พี่เลี้ยง (Buddy): {person.buddy.name}</strong>
          <small>
            {person.buddy.job ?? "เลือกคนในทีมที่จะพาทัวร์และตอบคำถามในช่วงแรก"}
          </small>
        </span>
        <Button size="small" onClick={() => setEditing(true)}>
          ระบุพี่เลี้ยง
        </Button>
      </div>
    );
  return (
    <form
      className={p.form}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const message = await setBuddy(person.id, form, actor);
        setBusy(false);
        setError(message ?? "");
        if (!message) setEditing(false);
      }}
    >
      <div className={p.formRow}>
        <TextField
          required
          size="small"
          label="ชื่อพี่เลี้ยง"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <TextField
          required
          size="small"
          type="email"
          label="อีเมลบริษัท"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </div>
      <TextField
        size="small"
        label="ตำแหน่ง (ไม่บังคับ)"
        value={form.position}
        onChange={(e) => setForm({ ...form, position: e.target.value })}
      />
      {error && <Alert severity="error">{error}</Alert>}
      <div>
        <Button onClick={() => setEditing(false)}>ยกเลิก</Button>
        <Button type="submit" variant="contained" disabled={busy}>
          บันทึกพี่เลี้ยง
        </Button>
      </div>
    </form>
  );
}
