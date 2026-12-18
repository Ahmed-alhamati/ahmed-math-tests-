export async function onRequestGet({ request, env }) {
  const secret = request.headers.get("x-admin-key");
  if (!env.ADMIN_SECRET || secret !== env.ADMIN_SECRET) {
    return Response.json({ error: "غير مصرح." }, { status: 401 });
  }
  try {
    const rows = await env.DB.prepare(
      `SELECT s.student_name, s.student_number, e.title AS exam_title,
              a.score, a.total_questions, a.status, a.started_at, a.submitted_at
       FROM attempts a
       JOIN students s ON s.id = a.student_id
       JOIN exams e ON e.id = a.exam_id
       ORDER BY a.started_at DESC
       LIMIT 500`
    ).all();
    return Response.json({ success: true, results: rows.results || [] });
  } catch (error) {
    return Response.json({ error: "تعذر جلب النتائج.", detail: error.message }, { status: 500 });
  }
}
