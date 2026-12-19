async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2,"0")).join("");
}
function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, b => chars[b % chars.length]).join("");
}
const EXAMS = {
  "1-1": { title: "خصائص الأعداد الحقيقية (1-1)", total: 15 },
  "1-2": { title: "العلاقات والدوال (1-2)", total: 10 },
  "diagnostic-1-2": { title: "الاختبار التشخيصي – الفصلان الأول والثاني", total: 20 }
};
export async function onRequestPost({ request, env }) {
  try {
    const secret = request.headers.get("x-admin-key");
    if (!env.ADMIN_SECRET || secret !== env.ADMIN_SECRET) {
      return Response.json({ error: "غير مصرح." }, { status: 401 });
    }
    const { exam, students, reissueUsed = false } = await request.json();
    if (!EXAMS[exam] || !Array.isArray(students) || !students.length || students.length > 100) {
      return Response.json({ error: "حدد اختباراً وقائمة طلاب صحيحة (حتى 100 طالب)." }, { status: 400 });
    }
    const info = EXAMS[exam];
    await env.DB.prepare(
      "INSERT INTO exams (exam_code,title,total_questions,duration_minutes,is_active) VALUES (?,?,?,20,1) ON CONFLICT(exam_code) DO UPDATE SET title=excluded.title,total_questions=excluded.total_questions,is_active=1"
    ).bind(exam, info.title, info.total).run();
    const examRow = await env.DB.prepare("SELECT id FROM exams WHERE exam_code=?").bind(exam).first();
    const issued = [];
    for (const student of students) {
      const name = String(student.name || "").trim();
      const number = String(student.number || "").trim();
      if (!name || !number) continue;
      await env.DB.prepare(
        "INSERT INTO students (student_name,student_number,last_activity_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(student_number) DO UPDATE SET student_name=excluded.student_name,last_activity_at=CURRENT_TIMESTAMP"
      ).bind(name, number).run();
      const studentRow = await env.DB.prepare("SELECT id FROM students WHERE student_number=?").bind(number).first();
      const existing = await env.DB.prepare(
        "SELECT id,status FROM access_codes WHERE exam_id=? AND student_id=? ORDER BY id DESC LIMIT 1"
      ).bind(examRow.id, studentRow.id).first();
      if (existing && (existing.status === "unused" || !reissueUsed)) {
        issued.push({ name, number, status: existing.status, code: null, note: existing.status === "unused" ? "يوجد رمز غير مستخدم لهذا الطالب؛ لم يُنشأ رمز مكرر." : "يوجد رمز سابق مستخدم؛ فعّل خيار إعادة إصدار الرمز لإنشاء بديل." });
        continue;
      }
      const code = makeCode();
      const codeHash = await hash(code);
      await env.DB.prepare(
        "INSERT INTO access_codes (exam_id,student_id,code_hash,status) VALUES (?,?,?,'unused')"
      ).bind(examRow.id, studentRow.id, codeHash).run();
      issued.push({ name, number, status: "unused", code });
    }
    return Response.json({ success: true, exam, durationMinutes: 20, issued });
  } catch (error) {
    return Response.json({ error: "تعذر إصدار الرموز.", detail: error.message }, { status: 500 });
  }
}
