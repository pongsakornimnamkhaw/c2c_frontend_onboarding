"use client";
import {
  Alert,
  Box,
  Button,
  Chip,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Access, Card, Records, useAction } from "@/components/firstDay/Panel";
import type { Answer, Client } from "@/services/firstDay";

export default function Page() {
  return <Access view="employee">{(api) => <Help api={api} />}</Access>;
}

type Turn = { id: number; question: string; reply?: Answer };

/** ชุดคำถามตัวอย่าง จัดตามแหล่งที่ผู้ช่วยตอบได้ (AssistantService ของ Backend) */
const promptGroups = [
  {
    title: "วันแรก",
    prompts: ["วันแรกต้องไปที่ไหน", "ต้องไปถึงกี่โมง", "แต่งกายยังไง"],
  },
  {
    title: "งานของฉัน",
    prompts: ["ตอนนี้มีงานค้างอะไรบ้าง", "อีเมลบริษัทเปิดให้หรือยัง", "โน้ตบุ๊กได้เมื่อไหร่"],
  },
  {
    title: "สวัสดิการ",
    prompts: ["สวัสดิการมีอะไรบ้าง", "ประกันเริ่มใช้ได้เมื่อไหร่"],
  },
  {
    title: "คำถามทั่วไป",
    prompts: ["ไม่สบายไปหาหมอ บริษัทช่วยจ่ายไหม", "ลืมรหัสผ่าน wifi"],
  },
];
const prompts = promptGroups.flatMap((g) => g.prompts);

/** ที่มาของคำตอบ (source จาก POST /api/me/assistant/ask) เป็นคำที่พนักงานอ่านเข้าใจ */
const sourceText: Record<string, string> = {
  faq: "คำถามที่พบบ่อย",
  "faq+my_plan": "คำถามที่พบบ่อยและแผนงานของคุณ",
  my_plan: "แผนงานของคุณ",
  benefits: "สวัสดิการ",
  first_day_info: "ข้อมูลวันแรก",
  faq_ai: "คำถามที่พบบ่อย (AI ช่วยเลือก)",
};

/** ฟองข้อความ: ของผู้ใช้ชิดขวา สีหลัก · ของผู้ช่วยชิดซ้าย พื้นขาว */
function Bubble({ mine, children }: { mine?: boolean; children: ReactNode }) {
  return (
    <Typography
      component="div"
      sx={{
        alignSelf: mine ? "flex-end" : "flex-start",
        maxWidth: "85%",
        px: 1.75,
        py: 1.25,
        borderRadius: 3,
        borderBottomRightRadius: mine ? 4 : undefined,
        borderBottomLeftRadius: mine ? undefined : 4,
        bgcolor: mine ? "primary.main" : "background.paper",
        color: mine ? "primary.contrastText" : "text.primary",
        border: mine ? 0 : 1,
        borderColor: "divider",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      }}
    >
      {children}
    </Typography>
  );
}

function Help({ api }: { api: Client }) {
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState<Turn[]>([]);
  const [team, setTeam] = useState("");
  const [topic, setTopic] = useState("");
  const [detail, setDetail] = useState("");
  const [revision, setRevision] = useState(0);
  const form = useRef<HTMLDivElement>(null);
  const ask = useAction();
  const send = useAction();
  const log = useRef<HTMLDivElement>(null);
  const next = useRef(0);
  // เลื่อนลงล่างสุดทุกครั้งที่มีข้อความใหม่ เหมือนหน้าต่างแชตทั่วไป
  // biome-ignore lint/correctness/useExhaustiveDependencies: เลื่อนตามบทสนทนาที่เปลี่ยน
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [chat]);
  function submit(text: string) {
    const value = text.trim();
    if (!value || ask.busy) return;
    const id = ++next.current;
    setChat((previous) => [...previous, { id, question: value }]);
    setQuestion("");
    ask.run(async () => {
      try {
        const reply = await api.ask(value);
        if (!reply?.text) throw new Error("ไม่ได้รับคำตอบจากระบบ");
        setChat((previous) =>
          previous.map((t) => (t.id === id ? { ...t, reply } : t)),
        );
      } catch (e) {
        // ถามไม่สำเร็จ เอาคำถามออกแล้วคืนข้อความในช่องให้ส่งใหม่ได้
        setChat((previous) => previous.filter((t) => t.id !== id));
        setQuestion(value);
        throw e;
      }
    });
  }
  return (
    <>
      <Card title="ถามผู้ช่วย FirstDay">
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            height: { xs: "70vh", sm: 520 },
            border: 1,
            borderColor: "divider",
            borderRadius: 3,
            overflow: "hidden",
            bgcolor: "background.default",
          }}
        >
          <Stack
            ref={log}
            role="log"
            aria-live="polite"
            aria-label="บทสนทนากับผู้ช่วย"
            spacing={2}
            sx={{ flex: 1, overflowY: "auto", p: 2 }}
          >
            {!chat.length && (
              <Stack
                spacing={2}
                sx={{ m: "auto", width: "100%", maxWidth: 560 }}
              >
                <Typography color="text.secondary" textAlign="center">
                  มีข้อสงสัยเรื่องงานวันแรก เอกสาร หรือสวัสดิการ
                  เลือกคำถามด้านล่างหรือพิมพ์ถามได้เลย
                </Typography>
                {promptGroups.map((group) => (
                  <Stack key={group.title} spacing={0.75}>
                    <Typography variant="caption" color="text.secondary">
                      {group.title}
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      useFlexGap
                      flexWrap="wrap"
                    >
                      {group.prompts.map((prompt) => (
                        <Chip
                          key={prompt}
                          variant="outlined"
                          clickable
                          disabled={ask.busy}
                          label={prompt}
                          onClick={() => submit(prompt)}
                        />
                      ))}
                    </Stack>
                  </Stack>
                ))}
              </Stack>
            )}
            {chat.map(({ id, question, reply }) => (
              <Stack key={id} spacing={1}>
                <Bubble mine>{question}</Bubble>
                {reply ? (
                  <Stack spacing={0.75} alignItems="flex-start">
                    <Bubble>{reply.text}</Bubble>
                    <Stack
                      direction="row"
                      spacing={1}
                      useFlexGap
                      flexWrap="wrap"
                      alignItems="center"
                      sx={{ pl: 0.5 }}
                    >
                      {reply.isSampleData && (
                        <Chip size="small" label="ข้อมูลจำลอง" />
                      )}
                      {reply.kind === "answer" && sourceText[reply.source] && (
                        <Typography variant="caption" color="text.secondary">
                          ที่มา · {sourceText[reply.source]}
                        </Typography>
                      )}
                      {reply.suggestedTeamId != null && (
                        <Button
                          size="small"
                          disabled={send.busy}
                          onClick={() => {
                            setTopic(
                              question
                                .slice(0, 200)
                                .replace(/[\uD800-\uDBFF]$/, ""),
                            );
                            setTeam(String(reply.suggestedTeamId ?? ""));
                            form.current?.scrollIntoView({ block: "center" });
                          }}
                        >
                          ส่งต่อให้ฝ่ายดูแล
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                ) : (
                  <Bubble>
                    <Typography component="span" color="text.secondary">
                      ผู้ช่วยกำลังพิมพ์…
                    </Typography>
                  </Bubble>
                )}
              </Stack>
            ))}
          </Stack>
          {ask.feedback}
          {chat.length > 0 && (
            <Stack
              direction="row"
              spacing={1}
              aria-label="คำถามแนะนำ"
              sx={{
                px: 1.5,
                pt: 1,
                overflowX: "auto",
                borderTop: 1,
                borderColor: "divider",
                bgcolor: "background.paper",
                scrollbarWidth: "thin",
              }}
            >
              {prompts.map((prompt) => (
                <Chip
                  key={prompt}
                  size="small"
                  variant="outlined"
                  clickable
                  disabled={ask.busy}
                  label={prompt}
                  onClick={() => submit(prompt)}
                  sx={{ flexShrink: 0 }}
                />
              ))}
            </Stack>
          )}
          <Box
            component="form"
            onSubmit={(event) => {
              event.preventDefault();
              submit(question);
            }}
            sx={{
              display: "flex",
              gap: 1,
              alignItems: "flex-end",
              p: 1.5,
              borderTop: chat.length ? 0 : 1,
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <TextField
              fullWidth
              multiline
              maxRows={4}
              size="small"
              placeholder="พิมพ์คำถามของคุณ"
              value={question}
              slotProps={{
                htmlInput: { maxLength: 500, "aria-label": "คำถามของคุณ" },
              }}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  submit(question);
                }
              }}
            />
            <Button
              variant="contained"
              type="submit"
              disabled={ask.busy || !question.trim()}
            >
              ถาม
            </Button>
          </Box>
        </Box>
      </Card>
      <div ref={form}>
        <Card title="ส่งเรื่องขอความช่วยเหลือ">
          <Alert severity="info">
            {team
              ? "ผู้ช่วยเลือกฝ่ายจากหัวข้อแล้ว ชื่อฝ่ายจะแสดงหลังส่งเรื่อง หากต้องการฝ่ายอื่น ให้ใส่ชื่อฝ่ายในหัวข้อ"
              : "ผู้ช่วยจะเลือกฝ่ายจากหัวข้อ หากรู้ว่าต้องการฝ่ายไหน ใส่ชื่อฝ่ายในหัวข้อได้"}
          </Alert>
          <TextField
            label="หัวข้อ"
            disabled={send.busy}
            value={topic}
            slotProps={{ htmlInput: { maxLength: 200 } }}
            onChange={(e) => {
              setTopic(e.target.value);
              setTeam("");
            }}
          />
          <TextField
            multiline
            minRows={3}
            label="รายละเอียด"
            disabled={send.busy}
            value={detail}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            onChange={(e) => setDetail(e.target.value)}
          />
          {send.feedback}
          <Button
            variant="contained"
            disabled={send.busy || !topic.trim() || !detail.trim()}
            onClick={() =>
              send.run(async () => {
                if (!team) {
                  const suggestion = await api.ask(topic.trim());
                  if (!suggestion.suggestedTeamId)
                    throw new Error("ยังหาฝ่ายที่รับเรื่องไม่ได้ กรุณาระบุชื่อฝ่ายในหัวข้อ");
                  setTeam(String(suggestion.suggestedTeamId));
                  return;
                }
                const sent = await api.submit({
                  teamId: Number(team),
                  topic: topic.trim(),
                  detail: detail.trim(),
                });
                setTopic("");
                setTeam("");
                setDetail("");
                setRevision((v) => v + 1);
                return `ส่งเรื่องให้${sent?.teamName ?? "ฝ่ายที่ดูแล"}แล้ว`;
              })
            }
          >
            {team ? "ยืนยันส่งเรื่อง" : "ตรวจสอบฝ่ายที่รับเรื่อง"}
          </Button>
        </Card>
      </div>
      <Card title="เรื่องของฉัน">
        <Records key={revision} load={api.mine}>
          {(rows) =>
            rows.length
              ? rows.map((row) => (
                  <Alert
                    key={row.id}
                    severity={row.status === "resolved" ? "success" : "info"}
                  >
                    <strong>{row.topic}</strong> · {row.teamName ?? row.teamId}{" "}
                    ·{" "}
                    {
                      {
                        open: "รอรับเรื่อง",
                        in_progress: "กำลังดำเนินการ",
                        resolved: "แก้ไขแล้ว",
                      }[row.status]
                    }
                    <Typography>{row.detail}</Typography>
                    {row.resolutionNote}
                  </Alert>
                ))
              : "ยังไม่มีเรื่องที่ส่ง"
          }
        </Records>
      </Card>
    </>
  );
}
