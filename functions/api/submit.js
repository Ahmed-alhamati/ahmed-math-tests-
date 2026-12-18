const ANSWERS = {
  "1-1": [1,2,1,2,1,2,2,1,1,0,1,0,2,1,1],
  "1-2": [["0"],["1"],["1"],["0"],["1"],["2"],["0","1"],["true"],["false"],["2"]]
};
function normalize(value) {
  if (Array.isArray(value)) return value.map(String).sort().join(",");
  return String(value);
}
export async function onRequestPost({ request, env }) {
  try {
    const { attemptId, answers } = await request.json();
    if (!Number.isInteger(Number(attemptId)) || !Array.isArray(answers)) {
      return Response.json({ error: "بيانات التسليم غير صحيحة." }, { status: 400 });
    }
    const attempt = await env.DB.prepare(
      `SELECT a.*, e.exam_code, e.duration_minutes, s.student_name, s.student_number
       FROM attempts a JOIN exams e ON e.id=a.exam_id
       JOIN students s ON s.id=a.student_id WHERE a.id=?`
    ).bind(Number(attemptId)).first();
    if (!attempt) return Response.json({ error: "المحاولة غير موجودة." }, { status: 404 });
    if (attempt.status === "submitted") return Response.json({ error: "تم تسليم هذا الاختبار مسبقاً ولا يمكن إعادة التسليم." }, { status: 409 });
    const duration = Math.min(20, Math.max(1, Number(attempt.duration_minutes) || 20));
    const startMs = new Date(attempt.started_at.replace(" ", "T") + "Z").getTime();
    const deadline = startMs + duration * 60 * 1000;
    const expired = Date.now() > deadline;
    const key = ANSWERS[attempt.exam_code];
    if (!key) return Response.json({ error: "مفتاح تصحيح الاختبار غير متاح." }, { status: 500 });
    const score = expired ? 0 : key.reduce((sum, expected, i) =>
      sum + (normalize(answers[i] ?? []) === normalize(expected) ? 1 : 0), 0);
    const saved = await env.DB.prepare(
      `UPDATE attempts SET answers_json=?, score=?, status='submitted', submitted_at=datetime('now')
       WHERE id=? AND status='in_progress' RETURNING id`
    ).bind(JSON.stringify(answers), score, attempt.id).first();
    if (!saved) return Response.json({ error: "تم تسليم هذا الاختبار مسبقاً." }, { status: 409 });
    return Response.json({
      success: true, studentName: attempt.student_name, studentNumber: attempt.student_number,
      examTitle: attempt.exam_code, score, totalQuestions: key.length,
      expired, submittedAt: new Date().toISOString()
    });
  } catch (error) {
    return Response.json({ error: "تعذر حفظ النتيجة.", detail: error.message }, { status: 500 });
  }
}
