const ALLOWED = {
  "0102": { name: "علي محمد علي الحماطي", stage: "middle-1" },
  "0103": { name: "صدام حسين علي الحماطي", stage: "secondary-2" }
};
function authorized(request, env) {
  return !!env.ADMIN_SECRET && request.headers.get("x-admin-key") === env.ADMIN_SECRET;
}
export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return Response.json({ error: "غير مصرح." }, { status: 401 });
  try {
    const rows = await env.DB.prepare(
      `SELECT s.student_name AS name, s.student_number AS number, p.stage
       FROM students s LEFT JOIN student_profiles p ON p.student_number=s.student_number
       WHERE s.student_number IN ('0102','0103') ORDER BY s.student_number`
    ).all();
    const byNumber = new Map((rows.results || []).map(x => [x.number, x]));
    return Response.json({ students: Object.entries(ALLOWED).map(([number, fallback]) => ({
      number, name: byNumber.get(number)?.name || fallback.name,
      stage: byNumber.get(number)?.stage || fallback.stage
    })) });
  } catch (e) {
    return Response.json({ error: "تعذر تحميل الطلاب. تأكد من تطبيق ترحيل قاعدة البيانات.", detail: e.message }, { status: 500 });
  }
}
export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return Response.json({ error: "غير مصرح." }, { status: 401 });
  try {
    const { number, name, stage } = await request.json();
    if (!ALLOWED[number] || !String(name || "").trim() || !["middle-1","secondary-2"].includes(stage) || ALLOWED[number].stage !== stage) {
      return Response.json({ error: "بيانات الطالب أو المرحلة غير صحيحة." }, { status: 400 });
    }
    await env.DB.prepare(
      "INSERT INTO students (student_name,student_number,last_activity_at) VALUES (?,?,CURRENT_TIMESTAMP) ON CONFLICT(student_number) DO UPDATE SET student_name=excluded.student_name,last_activity_at=CURRENT_TIMESTAMP"
    ).bind(String(name).trim(), number).run();
    await env.DB.prepare(
      "INSERT INTO student_profiles (student_number,stage) VALUES (?,?) ON CONFLICT(student_number) DO UPDATE SET stage=excluded.stage,updated_at=CURRENT_TIMESTAMP"
    ).bind(number, stage).run();
    return Response.json({ success: true, number, name: String(name).trim(), stage });
  } catch (e) {
    return Response.json({ error: "تعذر حفظ الطالب. تأكد من تطبيق ترحيل قاعدة البيانات.", detail: e.message }, { status: 500 });
  }
}
