// ตัวจำลอง Manpower สำหรับการสาธิตเท่านั้น ยิง event แบบเดียวกับที่ระบบจริงจะส่ง
// เปิดใช้เมื่อตั้ง MANPOWER_DEMO_API_KEY ฝั่ง server (ค่าเดียวกับ Integrations__InboundApiKey ของ Backend)
// กุญแจไม่ถูกส่งไปเบราว์เซอร์ · ระบบจริงให้ Manpower เรียก POST /api/integrations/manpower/events เอง
const text = (value: unknown, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export async function POST(request: Request) {
  const key = process.env.MANPOWER_DEMO_API_KEY;
  if (!key)
    return Response.json(
      { detail: "ยังไม่ได้เปิดตัวจำลอง Manpower ในเครื่องนี้" },
      { status: 404 },
    );
  // form ข้ามเว็บส่ง application/json ไม่ได้ จึงกันการสั่งจากเว็บอื่น
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return Response.json({ detail: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 415 });

  const input = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const [firstNameTh = "", ...rest] = text(input?.name).split(/\s+/);
  const lastNameTh = rest.join(" ");
  const personalEmail = text(input?.email);
  const startDate = text(input?.start, 10);
  if (!firstNameTh || !lastNameTh)
    return Response.json({ detail: "กรุณาใส่ชื่อและนามสกุล" }, { status: 400 });
  if (!personalEmail.includes("@") || !/^\d{4}-\d{2}-\d{2}$/.test(startDate))
    return Response.json(
      { detail: "กรุณาตรวจสอบอีเมลและวันเริ่มงาน" },
      { status: 400 },
    );

  const id = crypto.randomUUID();
  const site = input?.location === "site";
  const backend = process.env.BACKEND_URL ?? "http://localhost:5253";
  try {
    const response = await fetch(
      `${backend}/api/integrations/manpower/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": key },
        body: JSON.stringify({
          eventId: `demo-${id}`,
          eventType: "new_hire.accepted",
          occurredAt: new Date().toISOString(),
          employee: {
            manpowerEmployeeId: `MP-${id.slice(0, 6).toUpperCase()}`,
            firstNameTh,
            lastNameTh,
            personalEmail,
            employmentType: "permanent",
            startDate,
            department: text(input?.department),
            position: text(input?.job),
            workLocation: site ? "site" : "office",
            managerEmail: text(input?.managerEmail),
            managerName: text(input?.managerName),
            scopeId: site ? "SITE-A" : "HQ",
          },
        }),
      },
    );
    return new Response(await response.text(), {
      status: response.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return Response.json(
      { detail: "เชื่อมต่อ Backend ไม่ได้ กรุณาลองใหม่" },
      { status: 502 },
    );
  }
}
