const RETENTION_DAYS = 7;

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(cleanExpiredStudents(env.DB));
  }
};

async function cleanExpiredStudents(DB) {
  const expired = await DB.prepare(`
    SELECT s.id
    FROM students s
    WHERE COALESCE(s.last_activity_at, s.created_at) <= datetime('now', ?)
      AND NOT EXISTS (
        SELECT 1 FROM attempts a
        WHERE a.student_id = s.id
          AND a.status = 'in_progress'
          AND a.started_at > datetime('now', '-25 minutes')
      )
  `).bind(`-${RETENTION_DAYS} days`).all();

  const ids = (expired.results || []).map(row => row.id);
  if (!ids.length) return { deletedStudents: 0 };

  const statements = [];
  for (const id of ids) {
    const eligible = `
      EXISTS (
        SELECT 1 FROM students s
        WHERE s.id = ?
          AND COALESCE(s.last_activity_at, s.created_at) <= datetime('now', '-7 days')
      )
      AND NOT EXISTS (
        SELECT 1 FROM attempts a
        WHERE a.student_id = ?
          AND a.status = 'in_progress'
          AND a.started_at > datetime('now', '-25 minutes')
      )
    `;
    statements.push(
      DB.prepare(`DELETE FROM attempts WHERE student_id = ? AND ${eligible}`).bind(id, id, id),
      DB.prepare(`DELETE FROM access_codes WHERE student_id = ? AND ${eligible}`).bind(id, id, id),
      DB.prepare(`DELETE FROM students WHERE id = ? AND ${eligible}`).bind(id, id, id)
    );
  }

  await DB.batch(statements);
  return { deletedStudents: ids.length };
}
