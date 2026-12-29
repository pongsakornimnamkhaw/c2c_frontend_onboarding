"use client";
import { Button, MenuItem, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { Access, Card, Records, useAction } from "@/components/firstDay/Panel";
import type { Client, Ticket } from "@/services/firstDay";

const labels = {
  open: "รอรับเรื่อง",
  in_progress: "กำลังดำเนินการ",
  resolved: "แก้ไขแล้ว",
};
export default function Page() {
  const [filter, setFilter] = useState("all");
  return (
    <Access view="team">
      {(api) => (
        <>
          <Card title="เรื่องขอความช่วยเหลือของฝ่าย">
            <TextField
              select
              label="สถานะ"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <MenuItem value="all">ทุกสถานะ</MenuItem>
              {Object.entries(labels).map(([key, label]) => (
                <MenuItem key={key} value={key}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Card>
          <Records load={api.queue}>
            {(rows, reload) => {
              const visible = rows.filter(
                (row) => filter === "all" || row.status === filter,
              );
              return visible.length
                ? visible.map((row) => (
                    <Request key={row.id} row={row} api={api} reload={reload} />
                  ))
                : "ไม่มีเรื่องในสถานะนี้";
            }}
          </Records>
        </>
      )}
    </Access>
  );
}

function Request({
  row,
  api,
  reload,
}: {
  row: Ticket;
  api: Client;
  reload: () => void;
}) {
  const { busy, run, feedback } = useAction();
  const [note, setNote] = useState("");
  return (
    <Card title={`#${row.id} · ${row.topic}`}>
      <Typography color="primary">
        {row.newHireName} · {row.teamName ?? row.teamId} · {labels[row.status]}
      </Typography>
      <Typography whiteSpace="pre-wrap">{row.detail}</Typography>
      {feedback}
      {row.status === "open" && (
        <Button
          variant="contained"
          disabled={busy}
          onClick={() =>
            run(async () => {
              await api.start(row.id);
              reload();
            })
          }
        >
          รับเรื่อง
        </Button>
      )}
      {row.status === "in_progress" && (
        <>
          <TextField
            multiline
            minRows={2}
            label="วิธีแก้ไขที่จะแจ้งพนักงาน"
            value={note}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            disabled={busy || !note.trim()}
            variant="contained"
            onClick={() =>
              run(async () => {
                await api.resolve(row.id, note.trim());
                reload();
              })
            }
          >
            แจ้งผลและปิดเรื่อง
          </Button>
        </>
      )}
      {row.status === "resolved" && (
        <Typography>{row.resolutionNote}</Typography>
      )}
    </Card>
  );
}
