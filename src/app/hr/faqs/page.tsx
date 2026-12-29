"use client";
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useState } from "react";
import { Access, Card, Records, useAction } from "@/components/firstDay/Panel";
import type { Client, Faq } from "@/services/firstDay";
export default function Page() {
  return (
    <Access view="hr" templateAdmin>
      {(api) => (
        <Records load={api.faqs}>
          {(rows, reload) => <Editor api={api} rows={rows} reload={reload} />}
        </Records>
      )}
    </Access>
  );
}
function Editor({
  api,
  rows,
  reload,
}: {
  api: Client;
  rows: Faq[];
  reload: () => void;
}) {
  const [edit, setEdit] = useState<Faq>();
  const [remove, setRemove] = useState<Faq>();
  const { busy, run, feedback } = useAction();
  const [query, setQuery] = useState("");
  const filtered = rows.filter((row) =>
    [row.question, row.answer, row.keywords]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Card title="จัดการคำถามที่พบบ่อย">
        <Button
          variant="contained"
          onClick={() =>
            setEdit({
              id: 0,
              question: "",
              answer: "",
              keywords: "",
              teamId: null,
              isPublished: false,
              isSampleData: false,
            })
          }
        >
          เพิ่มคำถาม
        </Button>
        <TextField
          label="ค้นหาคำถาม คำตอบ หรือคำสำคัญ"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {edit && (
          <Stack spacing={2}>
            {(["question", "answer", "keywords"] as const).map((key) => (
              <TextField
                key={key}
                label={
                  {
                    question: "คำถาม",
                    answer: "คำตอบ",
                    keywords: "คำสำคัญ คั่นด้วยจุลภาค",
                  }[key]
                }
                multiline={key === "answer"}
                slotProps={{
                  htmlInput: { maxLength: key === "answer" ? 4000 : 500 },
                }}
                value={edit[key] ?? ""}
                onChange={(e) => setEdit({ ...edit, [key]: e.target.value })}
              />
            ))}
            <Records load={api.teams}>
              {(teams) => (
                <TextField
                  select
                  label="ฝ่ายที่แนะนำ"
                  value={edit.teamId ?? ""}
                  onChange={(e) =>
                    setEdit({ ...edit, teamId: Number(e.target.value) || null })
                  }
                >
                  <MenuItem value="">ไม่ระบุ</MenuItem>
                  {teams.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            </Records>
            <FormControlLabel
              label="เผยแพร่ให้ผู้ช่วยใช้ตอบ"
              control={
                <Checkbox
                  checked={edit.isPublished}
                  onChange={(e) =>
                    setEdit({ ...edit, isPublished: e.target.checked })
                  }
                />
              }
            />
            <FormControlLabel
              label="ข้อมูลจำลอง"
              control={
                <Checkbox
                  checked={edit.isSampleData}
                  onChange={(e) =>
                    setEdit({ ...edit, isSampleData: e.target.checked })
                  }
                />
              }
            />
            <Button
              disabled={busy || !edit.question.trim() || !edit.answer.trim()}
              variant="contained"
              onClick={() =>
                run(async () => {
                  const {
                    id,
                    question,
                    answer,
                    keywords,
                    teamId,
                    isPublished,
                    isSampleData,
                  } = edit;
                  await api.save(id || undefined, {
                    question: question.trim(),
                    answer: answer.trim(),
                    keywords,
                    teamId,
                    isPublished,
                    isSampleData,
                  });
                  reload();
                })
              }
            >
              บันทึก
            </Button>
            <Button disabled={busy} onClick={() => setEdit(undefined)}>
              ยกเลิก
            </Button>
          </Stack>
        )}
        {feedback}
        {!filtered.length && "ไม่พบคำถาม"}
      </Card>
      {filtered.map((row) => (
        <Card key={row.id} title={row.question}>
          <Typography>
            {row.isPublished ? "เผยแพร่แล้ว" : "ฉบับร่าง"}{" "}
            {row.isSampleData && "· ข้อมูลจำลอง"}
          </Typography>
          <Typography whiteSpace="pre-wrap">{row.answer}</Typography>
          <Typography color="text.secondary">{row.keywords}</Typography>
          <Stack direction="row">
            <Button
              disabled={busy}
              onClick={() => {
                setEdit(row);
                window.scrollTo(0, 0);
              }}
            >
              แก้ไข
            </Button>
            <Button
              color="error"
              disabled={busy}
              onClick={() => setRemove(row)}
            >
              ลบ
            </Button>
          </Stack>
        </Card>
      ))}
      <Dialog open={!!remove} onClose={() => setRemove(undefined)}>
        <DialogTitle>ลบคำถาม “{remove?.question}” ใช่ไหม</DialogTitle>
        <DialogActions>
          <Button onClick={() => setRemove(undefined)}>ยกเลิก</Button>
          <Button
            color="error"
            disabled={busy}
            onClick={() => {
              if (remove) {
                setRemove(undefined);
                run(async () => {
                  await api.remove(remove.id);
                  reload();
                });
              }
            }}
          >
            ยืนยันการลบ
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
