export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return Response.json({ error: "غير مصرح." }, { status: 401 });
  try {
    const [stages, grades, terms, subjects, groups, books, units, lessons, materials] = await Promise.all([
      env.DB.prepare("SELECT * FROM education_stages WHERE is_active=1 ORDER BY sort_order,id").all(),
      env.DB.prepare("SELECT g.*,s.name AS stage_name FROM grade_levels g JOIN education_stages s ON s.id=g.stage_id WHERE g.is_active=1 ORDER BY s.sort_order,g.sort_order,g.id").all(),
      env.DB.prepare("SELECT * FROM academic_terms WHERE is_active=1 ORDER BY id DESC").all(),
      env.DB.prepare("SELECT * FROM subjects WHERE is_active=1 ORDER BY name").all(),
      env.DB.prepare("SELECT g.*,gl.name AS grade_name FROM student_groups g LEFT JOIN grade_levels gl ON gl.id=g.grade_level_id WHERE g.is_active=1 ORDER BY g.name").all(),
      env.DB.prepare("SELECT b.*,s.name AS subject_name,g.name AS grade_name,t.name AS term_name FROM books b JOIN subjects s ON s.id=b.subject_id LEFT JOIN grade_levels g ON g.id=b.grade_level_id LEFT JOIN academic_terms t ON t.id=b.academic_term_id WHERE b.is_active=1 ORDER BY b.created_at DESC").all(),
      env.DB.prepare("SELECT u.*,b.title AS book_title FROM book_units u JOIN books b ON b.id=u.book_id ORDER BY b.title,u.sort_order,u.id").all(),
      env.DB.prepare("SELECT l.*,u.title AS unit_title,b.title AS book_title FROM lessons l JOIN book_units u ON u.id=l.unit_id JOIN books b ON b.id=u.book_id ORDER BY b.title,u.sort_order,l.sort_order,l.id").all(),
      env.DB.prepare("SELECT m.*,l.title AS lesson_title FROM lesson_materials m JOIN lessons l ON l.id=m.lesson_id ORDER BY m.updated_at DESC").all()
    ]);
    const data = x => x.results || [];
    return Response.json({ success:true, stages:data(stages), grades:data(grades), terms:data(terms), subjects:data(subjects), groups:data(groups), books:data(books), units:data(units), lessons:data(lessons), materials:data(materials) });
  } catch (error) {
    return Response.json({ error:"تعذر تحميل المكتبة.", detail:error.message }, { status:500 });
  }
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return Response.json({ error:"غير مصرح." }, { status:401 });
  try {
    const body = await request.json();
    const name = value => String(value ?? "").trim();
    let result;
    switch (body.type) {
      case "stage":
        if (!name(body.name)) break;
        result = await env.DB.prepare("INSERT INTO education_stages(name) VALUES (?) RETURNING id").bind(name(body.name)).first();
        break;
      case "grade":
        if (!Number(body.stage_id) || !name(body.name)) break;
        result = await env.DB.prepare("INSERT INTO grade_levels(stage_id,name) VALUES (?,?) RETURNING id").bind(Number(body.stage_id),name(body.name)).first();
        break;
      case "term":
        if (!name(body.name)) break;
        result = await env.DB.prepare("INSERT INTO academic_terms(name,starts_on,ends_on) VALUES (?,?,?) RETURNING id").bind(name(body.name),name(body.starts_on)||null,name(body.ends_on)||null).first();
        break;
      case "subject":
        if (!name(body.name)) break;
        result = await env.DB.prepare("INSERT INTO subjects(name,code) VALUES (?,?) RETURNING id").bind(name(body.name),name(body.code)||null).first();
        break;
      case "group":
        if (!name(body.name)) break;
        result = await env.DB.prepare("INSERT INTO student_groups(name,grade_level_id,academic_term_id,notes) VALUES (?,?,?,?) RETURNING id").bind(name(body.name),Number(body.grade_level_id)||null,Number(body.academic_term_id)||null,name(body.notes)||null).first();
        break;
      case "book":
        if (!name(body.title) || !Number(body.subject_id)) break;
        result = await env.DB.prepare("INSERT INTO books(title,subject_id,grade_level_id,academic_term_id,publisher,edition,original_filename,source_url,notes) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id")
          .bind(name(body.title),Number(body.subject_id),Number(body.grade_level_id)||null,Number(body.academic_term_id)||null,name(body.publisher)||null,name(body.edition)||null,name(body.original_filename)||null,name(body.source_url)||null,name(body.notes)||null).first();
        break;
      case "unit":
        if (!Number(body.book_id) || !name(body.title)) break;
        result = await env.DB.prepare("INSERT INTO book_units(book_id,unit_number,title,sort_order) VALUES (?,?,?,?) RETURNING id").bind(Number(body.book_id),name(body.unit_number)||null,name(body.title),Number(body.sort_order)||0).first();
        break;
      case "lesson":
        if (!Number(body.unit_id) || !name(body.title)) break;
        result = await env.DB.prepare("INSERT INTO lessons(unit_id,lesson_number,title,sort_order) VALUES (?,?,?,?) RETURNING id").bind(Number(body.unit_id),name(body.lesson_number)||null,name(body.title),Number(body.sort_order)||0).first();
        break;
      case "material":
        if (!Number(body.lesson_id) || !name(body.content) || !["summary","explanation","example","exercise","teacher_note"].includes(body.material_type)) break;
        result = await env.DB.prepare("INSERT INTO lesson_materials(lesson_id,material_type,title,content,approval_status) VALUES (?,?,?,?, 'draft') RETURNING id")
          .bind(Number(body.lesson_id),body.material_type,name(body.title)||null,name(body.content)).first();
        break;
      default:
        return Response.json({ error:"نوع العملية غير معروف." }, { status:400 });
    }
    if (!result) return Response.json({ error:"تحقق من الحقول المطلوبة." }, { status:400 });
    return Response.json({ success:true, id:result.id, approval_status:body.type==="material"?"draft":undefined });
  } catch (error) {
    return Response.json({ error:"تعذر حفظ البيانات.", detail:error.message }, { status:500 });
  }
}

export async function onRequestPatch({ request, env }) {
  if (!authorized(request, env)) return Response.json({ error:"غير مصرح." }, { status:401 });
  try {
    const body = await request.json();
    if (body.type !== "material" || !Number(body.id) || !["approved","archived","draft"].includes(body.approval_status)) {
      return Response.json({ error:"بيانات الاعتماد غير صحيحة." }, { status:400 });
    }
    const result = await env.DB.prepare("UPDATE lesson_materials SET approval_status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(body.approval_status,Number(body.id)).run();
    if (!result.meta?.changes) return Response.json({ error:"المحتوى غير موجود." }, { status:404 });
    return Response.json({ success:true });
  } catch (error) {
    return Response.json({ error:"تعذر تحديث الاعتماد.", detail:error.message }, { status:500 });
  }
}

function authorized(request, env) {
  return Boolean(env.ADMIN_SECRET) && request.headers.get("x-admin-key") === env.ADMIN_SECRET;
}
