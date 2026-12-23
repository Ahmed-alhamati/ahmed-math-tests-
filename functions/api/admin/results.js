export async function onRequestGet({ request, env }) {
  const secret = request.headers.get("x-admin-key");
  if (!env.ADMIN_SECRET || secret !== env.ADMIN_SECRET) {
    return Response.json({ error: "غير مصرح." }, { status: 401 });
  }
  try {
    const url = new URL(request.url);
    const studentNumber = url.searchParams.get("studentNumber");
    const attemptId = url.searchParams.get("attemptId");
    const subject = url.searchParams.get("subject");
    const examCodes = url.searchParams.getAll("examCode").filter(code => /^[a-zA-Z0-9-]{1,80}$/.test(code)).slice(0, 20);
    let sql = `SELECT a.id AS attempt_id, s.student_name, s.student_number,
                      e.title AS exam_title, e.exam_code,
                      a.score, a.total_questions, a.status,
                      a.started_at, a.submitted_at, a.answers_json
               FROM attempts a
               JOIN students s ON s.id = a.student_id
               JOIN exams e ON e.id = a.exam_id`;
    const conditions = [];
    const values = [];
    if (studentNumber && ["0102", "0103"].includes(studentNumber)) {
      conditions.push("s.student_number = ?");
      values.push(studentNumber);
    }
    if (subject && ["math", "biology", "physics", "chemistry", "english"].includes(subject)) {
      if (subject === "math" && studentNumber === "0102") {
        conditions.push("e.exam_code LIKE 'ali-math-%'");
      } else if (subject === "math") {
        conditions.push("(e.exam_code NOT LIKE 'biology-%' AND e.exam_code NOT LIKE 'physics-%' AND e.exam_code NOT LIKE 'chemistry-%' AND e.exam_code NOT LIKE 'english-%' AND e.exam_code NOT LIKE 'ali-math-%')");
      } else {
        conditions.push("e.exam_code LIKE ?");
        values.push(subject + "-%");
      }
    }
    if (examCodes.length) {
      conditions.push("e.exam_code IN (" + examCodes.map(() => "?").join(",") + ")");
      values.push(...examCodes);
    }
    if (attemptId && /^\d+$/.test(attemptId)) {
      conditions.push("a.id = ?");
      values.push(Number(attemptId));
    }
    if (conditions.length) sql += " WHERE " + conditions.join(" AND ");
    sql += " ORDER BY a.started_at DESC LIMIT 500";
    const rows = await env.DB.prepare(sql).bind(...values).all();
    const results = (rows.results || []).map(row => {
      let answers = [];
      try {
        const saved = JSON.parse(row.answers_json || "{}");
        answers = Array.isArray(saved.answers) ? saved.answers : [];
      } catch (_) {}
      const { answers_json, ...safe } = row;
      return { ...safe, answers };
    });
    return Response.json({ success: true, results });
  } catch (error) {
    return Response.json({ error: "تعذر جلب النتائج.", detail: error.message }, { status: 500 });
  }
}
