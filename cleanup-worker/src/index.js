const RETENTION_DAYS = 7;

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(cleanExpiredActivity(env.DB));
  }
};

async function cleanExpiredActivity(DB) {
  // Keep the student profile permanently. Only remove old exam activity and access codes.
  const staleStudents = await DB.prepare(`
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

  const ids = (staleStudents.results || []).map(row => row.id);
  if (!ids.length) {
    console.log("Cleanup complete: no expired student activity.");
    return { deletedAttempts: 0, deletedAccessCodes: 0, preservedStudents: 0 };
  }

  const statements = [];
  for (const id of ids) {
    const safeToClean = `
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
      DB.prepare(`
        DELETE FROM attempts
        WHERE student_id = ? AND ${safeToClean}
      `).bind(id, id, id),
      DB.prepare(`
        DELETE FROM access_codes
        WHERE student_id = ? AND ${safeToClean}
      `).bind(id, id, id)
    );
  }

  const results = await DB.batch(statements);
  let deletedAttempts = 0;
  let deletedAccessCodes = 0;
  for (let i = 0; i < results.length; i += 2) {
    deletedAttempts += results[i]?.meta?.changes || 0;
    deletedAccessCodes += results[i + 1]?.meta?.changes || 0;
  }

  const summary = {
    deletedAttempts,
    deletedAccessCodes,
    preservedStudents: ids.length
  };
  console.log("Cleanup complete:", JSON.stringify(summary));
  return summary;
}
