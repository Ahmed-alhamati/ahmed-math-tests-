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
  "ali-math-1-1": { title: "الخطوات الأربع لحل المسألة (رياضيات أول متوسط 1-1)", total: 13, duration: 20 },
  "ali-math-1-2": { title: "القوى والأسس (رياضيات أول متوسط 1-2)", total: 13, duration: 20 },
  "ali-math-1-3": { title: "ترتيب العمليات (رياضيات أول متوسط 1-3)", total: 13, duration: 20 },
  "ali-math-1-5": { title: "الجبر: المتغيرات والعبارات الجبرية (رياضيات أول متوسط 1-5)", total: 13, duration: 20 },
  "ali-math-1-6": { title: "الجبر: المعادلات (رياضيات أول متوسط 1-6)", total: 13, duration: 20 },
  "ali-math-1-7": { title: "الجبر: الخصائص (رياضيات أول متوسط 1-7)", total: 13, duration: 20 },
  "ali-math-1-8": { title: "الجبر: المعادلات والدوال (رياضيات أول متوسط 1-8)", total: 13, duration: 20 },
  "ali-math-2-1": { title: "الأعداد الصحيحة والقيمة المطلقة (رياضيات أول متوسط 2-1)", total: 15, duration: 20 },
  "ali-math-2-2": { title: "مقارنة الأعداد الصحيحة وترتيبها (رياضيات أول متوسط 2-2)", total: 15, duration: 20 },
  "ali-math-2-3": { title: "المستوى الإحداثي (رياضيات أول متوسط 2-3)", total: 15, duration: 20 },
  "ali-math-2-4": { title: "جمع الأعداد الصحيحة (رياضيات أول متوسط 2-4)", total: 15, duration: 20 },
  "ali-math-2-5": { title: "طرح الأعداد الصحيحة (رياضيات أول متوسط 2-5)", total: 15, duration: 20 },
  "ali-math-2-6": { title: "ضرب الأعداد الصحيحة (رياضيات أول متوسط 2-6)", total: 15, duration: 20 },
  "ali-math-2-8": { title: "قسمة الأعداد الصحيحة (رياضيات أول متوسط 2-8)", total: 15, duration: 20 },
  "1-1": { title: "خصائص الأعداد الحقيقية (1-1)", total: 15 },
  "biology-1-1": { title: "خصائص شوكيات الجلد (الأحياء 1-1)", total: 20, duration: 20 },
  "biology-1-2": { title: "اللافقاريات الحبلية (الأحياء 1-2)", total: 20, duration: 20 },
  "biology-chapter-1-final": { title: "الاختبار الشامل للفصل الأول - الأحياء", total: 40, duration: 20 },
  "biology-2-1": { title: "الأسماك (الأحياء 2-1)", total: 20, duration: 20 },
  "biology-2-2": { title: "البرمائيات (الأحياء 2-2)", total: 20, duration: 20 },
  "biology-chapter-2-final": { title: "الاختبار الشامل للفصل الثاني - الأحياء", total: 40, duration: 20 },
  "1-2": { title: "العلاقات والدوال (1-2)", total: 10 },
  "diagnostic-1-2": { title: "الاختبار التشخيصي – الفصلان الأول والثاني", total: 20 },
  "1-3": { title: "دوال خاصة (1-3)", total: 8, duration: 20 },
  "1-4": { title: "تمثيل المتباينات بيانياً (1-4)", total: 8, duration: 20 },
  "1-5": { title: "حل أنظمة المتباينات الخطية بيانياً (1-5)", total: 8, duration: 20 },
  "1-6": { title: "البرمجة الخطية والحل الأمثل (1-6)", total: 8, duration: 20 },
  "2-1": { title: "مقدمة في المصفوفات (2-1)", total: 8, duration: 20 },
  "2-2": { title: "العمليات على المصفوفات (2-2)", total: 8, duration: 20 },
  "2-3": { title: "ضرب المصفوفات (2-3)", total: 8, duration: 20 },
  "2-4": { title: "المحددات وقاعدة كرامر (2-4)", total: 8, duration: 20 },
  "2-5": { title: "النظير الضربي للمصفوفة وأنظمة المعادلات (2-5)", total: 8, duration: 20 },
  "midterm-1": { title: "اختبار منتصف الفصل الأول", total: 10, duration: 20 },
  "midterm-2": { title: "اختبار منتصف الفصل الثاني", total: 10, duration: 20 },
  "chapter-1-final": { title: "الاختبار الشامل للفصل الأول", total: 11, duration: 20 },
  "chapter-2-final": { title: "الاختبار الشامل للفصل الثاني", total: 11, duration: 20 }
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
    if (["ali-math-1-1","ali-math-1-2","ali-math-1-3","ali-math-1-5","ali-math-1-6","ali-math-1-7","ali-math-1-8"].includes(exam) && students.some(s => String(s.number || "").trim() !== "0102")) {
      return Response.json({ error: "اختبارات هذا المسار مخصصة لعلي (0102) – الصف الأول المتوسط فقط." }, { status: 403 });
    }
    const info = EXAMS[exam];
    await env.DB.prepare(
      "INSERT INTO exams (exam_code,title,total_questions,duration_minutes,is_active) VALUES (?,?,?,?,1) ON CONFLICT(exam_code) DO UPDATE SET title=excluded.title,total_questions=excluded.total_questions,duration_minutes=excluded.duration_minutes,is_active=1"
    ).bind(exam, info.title, info.total, 20).run();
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
      if (existing && !reissueUsed) {
        issued.push({ name, number, status: existing.status, code: null, note: existing.status === "unused" ? "يوجد رمز غير مستخدم لهذا الطالب؛ استخدم خيار إعادة إصدار الرمز إذا تعذر العثور عليه." : "يوجد رمز سابق مستخدم؛ فعّل خيار إعادة إصدار الرمز لإنشاء بديل." });
        continue;
      }
      if (existing && reissueUsed && existing.status === "unused") {
        await env.DB.prepare("UPDATE access_codes SET status='revoked' WHERE id=? AND status='unused'").bind(existing.id).run();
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
