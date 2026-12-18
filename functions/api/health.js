export async function onRequestGet({ env }) {
  try {
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
    ).all();
    return Response.json({
      ok: true,
      database: "connected",
      tables: (result.results || []).map((row) => row.name),
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: "database_unavailable", message: error.message },
      { status: 500 }
    );
  }
}
