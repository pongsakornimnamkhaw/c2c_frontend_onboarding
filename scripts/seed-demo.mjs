// เติมสวัสดิการและข้อมูลวันแรกตัวอย่างลง Backend ในเครื่อง สำหรับสาธิตเท่านั้น (ไม่ใช่นโยบายจริงของบริษัท)
// รัน: node scripts/seed-demo.mjs · รันซ้ำได้ ไม่เพิ่มรายการซ้ำ
const backend = process.env.BACKEND_URL ?? "http://localhost:5253";
const headers = {
  "Content-Type": "application/json",
  "X-Dev-User": "hr.demo@example.com",
};
async function call(path, body) {
  const response = await fetch(`${backend}/api/hr/${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.json();
}

const benefits = [
  ["ประกันสังคม", 0, "Payroll ลงทะเบียนให้ภายในเดือนแรก"],
  ["ประกันสุขภาพกลุ่ม", 0, "ค่ารักษาผู้ป่วยในและผู้ป่วยนอกตามแผนของบริษัท"],
  ["เครื่องแบบพนักงาน", 0, "รับที่ฝ่ายธุรการในวันแรก"],
  ["ลาพักร้อน", 119, "เริ่มสะสมสิทธิ์หลังผ่านทดลองงาน"],
  ["กองทุนสำรองเลี้ยงชีพ", 119, "บริษัทสมทบตามอายุงาน"],
  ["ส่วนลดซื้อที่อยู่อาศัยสำหรับพนักงาน", 365, "ตามเงื่อนไขของแต่ละโครงการ"],
];
const existing = await call("benefits");
for (const [name, eligibleAfterDays, description] of benefits)
  if (
    !existing.some((b) => b.name === name && b.employmentType === "permanent")
  )
    await call("benefits", {
      name,
      eligibleAfterDays,
      description,
      employmentType: "permanent",
    });

const infos = await call("first-day-info");
if (infos.length && !infos.some((i) => i.workLocation === "site"))
  await call("first-day-info", {
    templateId: infos[0].templateId,
    workLocation: "site",
    arrivalTime: "08:00:00",
    location: "สำนักงานสนามไซต์โครงการ A ประตู 1",
    dressCode: "รองเท้าหุ้มส้น กางเกงขายาว",
    contactNote: "ติดต่อฝ่าย HR ประจำไซต์",
  });
console.log("เติมข้อมูลสาธิตแล้ว");
