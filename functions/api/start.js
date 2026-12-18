const ANSWERS = {
  "1-1": [1,2,1,2,1,2,2,1,1,0,1,0,2,1,1],
  "1-2": [["0"],["1"],["1"],["0"],["1"],["2"],["0","1"],["true"],["false"],["2"]]
};
async function hash(value) {
  const bytes = new TextEncoder().encode(value.trim().toUpperCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2,"0")).join("");
}
export async function onRequestPost({ request, env }) {
  try {
    const { exam, code } = await request.json();
    if (!ANSWERS[exam] || typeof code !== "string" || code.length < 6) {
      return Response.json({ error: "بيانات الدخول غير صحيحة." }, { status: 400 });
    }
    const codeHash = await hash(code);
    const record = await env.DB.prepare(
      `SELECT ac.id AS code_id, ac.status, ac.expires_at, e.id AS exam_id,
              e.title, e.total_questions, e.duration_minutes, s.id AS student_id,
              s.student_name
       FROM access_codes ac
       JOIN exams e ON e.id = ac.exam_id
       JOIN students s ON s.id = ac.student_id
       WHERE ac.code_hash = ? AND e.exam_code = ? AND e.is_active = 1`
    ).bind(codeHash, exam).first();
    if (!record) return Response.json({ error: "رمز الدخول أو الاختبار غير صحيح." }, { status: 404 });
    if (record.status !== "unused") return Response.json({ error: "تم استخدام هذا الرمز ولا يمكن بدء محاولة أخرى." }, { status: 409 });
    if (record.expires_at && new Date(record.expires_at).getTime() < Date.now()) {
      return Response.json({ error: "انتهت صلاحية رمز الدخول." }, { status: 410 });
    }
    const duration = Math.min(20, Math.max(1, Number(record.duration_minutes) || 20));
    const inserted = await env.DB.prepare(
      `INSERT INTO attempts (access_code_id, exam_id, student_id, total_questions, status, started_at)
       SELECT ?, ?, ?, ?, 'in_progress', datetime('now')
       WHERE EXISTS (SELECT 1 FROM access_codes WHERE id = ? AND status = 'unused')
       ON CONFLICT(access_code_id) DO NOTHING
       RETURNING id, started_at`
    ).bind(record.code_id, record.exam_id, record.student_id, record.total_questions, record.code_id).first();
    if (!inserted) return Response.json({ error: "تم استخدام هذا الرمز أو بدأت به محاولة مسبقاً." }, { status: 409 });
    await env.DB.prepare("UPDATE access_codes SET status = 'used' WHERE id = ? AND status = 'unused'").bind(record.code_id).run();
    const startMs = new Date(inserted.started_at.replace(" ", "T") + "Z").getTime();
    const deadline = startMs + duration * 60 * 1000;
    return Response.json({
      attemptId: inserted.id, studentName: record.student_name, examTitle: record.title,
      exam: exam, totalQuestions: record.total_questions, durationSeconds: duration * 60,
      deadline: new Date(deadline).toISOString()
    });
  } catch (error) {
    return Response.json({ error: "تعذر بدء الاختبار.", detail: error.message }, { status: 500 });
  }
}
