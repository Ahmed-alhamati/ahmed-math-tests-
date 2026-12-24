const ANSWERS = {
  "ali-math-2-1":[1,2,1,2,1,1,3,2,2,0,1,0,2,2,1],
  "ali-math-1-1": [1,2,3,0,2,1,2,2,1,3,1,0,1],
  "ali-math-1-2": [2,1,0,3,1,2,0,2,1,0,1,2,3],
  "ali-math-1-3": [0,1,0,2,1,0,0,1,1,1,1,2,0],
  "ali-math-1-5": [1,1,1,1,0,1,2,2,0,1,0,1,0],
  "ali-math-1-6": [1,2,1,1,2,1,2,2,2,1,1,1,2],
  "ali-math-1-7": [1,2,0,1,2,1,2,0,1,1,0,3,2],
  "ali-math-2-2":[1,1,0,1,2,1,1,1,1,0,2,2,1,0,1],
  "ali-math-2-3":[0,1,1,0,1,0,1,2,3,1,0,3,1,0,0],
  "ali-math-1-8": [1,2,2,2,0,1,1,2,1,1,2,2,0],
  "1-1": [1,2,1,2,1,2,2,1,1,0,1,0,2,1,1],
  "biology-1-1":[1,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1],
  "biology-1-2":[0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1],
  "biology-chapter-1-final":[0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1],
  "biology-chapter-2-final":[3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2],
  "biology-2-2":[3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2],
  "biology-2-1":[3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2],
  "1-2": [["0"],["1"],["1"],["0"],["1"],["2"],["0","1"],["true"],["false"],["2"]],
  "diagnostic-1-2": [2,1,0,1,2,1,2,0,1,2,1,2,1,0,1,1,0,1,2,1],
  "1-3": [1,1,2,1,1,0,1,2],
  "1-4": [1,2,1,1,0,1,1,1],
  "1-5": [1,2,2,0,0,3,1,0],
  "1-6": [0,0,0,0,2,2,0,0],
  "2-1": [0,1,0,1,1,0,3,0],
  "2-2": [0,0,0,0,0,1,0,1],
  "2-3": [0,0,1,0,0,1,0,0],
  "2-4": [0,0,1,0,1,0,1,0],
  "2-5": [0,0,0,0,1,0,0,0],
  "midterm-1": [1,0,1,0,1,2,1,1,0,2],
  "midterm-2": [1,0,0,0,0,0,1,0,1,0],
  "chapter-1-final": [1,0,1,0,1,1,1,0,2,0,0],
  "chapter-2-final": [1,0,0,0,0,0,0,0,0,0,0]
};
async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(result)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function newToken() {
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
}
export async function onRequestPost({request,env}) {
 try {
  const {exam,code}=await request.json();
  if(!ANSWERS[exam]||typeof code!=="string"||code.length<6) return Response.json({error:"بيانات الدخول غير صحيحة."},{status:400});
  const codeHash=await digest(code.trim().toUpperCase());
  const rec=await env.DB.prepare(`SELECT ac.id code_id,ac.status,ac.expires_at,e.id exam_id,e.title,e.total_questions,e.duration_minutes,s.id student_id,s.student_name
   FROM access_codes ac JOIN exams e ON e.id=ac.exam_id JOIN students s ON s.id=ac.student_id
   WHERE ac.code_hash=? AND e.exam_code=? AND e.is_active=1`).bind(codeHash,exam).first();
  if(!rec) return Response.json({error:"رمز الدخول أو الاختبار غير صحيح."},{status:404});
  if(rec.status!=="unused") return Response.json({error:"هذا الرمز مستخدم أو بدأت به محاولة بالفعل."},{status:409});
  if(rec.expires_at&&new Date(rec.expires_at).getTime()<Date.now()) return Response.json({error:"انتهت صلاحية الرمز."},{status:410});
  const duration=Math.min(60,Math.max(1,Number(rec.duration_minutes)||20));
  const token=newToken(), tokenHash=await digest(token);
  const row=await env.DB.prepare(`INSERT INTO attempts(access_code_id,exam_id,student_id,total_questions,status,started_at,answers_json)
    SELECT ?,?,?,?,'in_progress',datetime('now'),? WHERE EXISTS(SELECT 1 FROM access_codes WHERE id=? AND status='unused')
    ON CONFLICT(access_code_id) DO NOTHING RETURNING id,started_at`).bind(rec.code_id,rec.exam_id,rec.student_id,rec.total_questions,JSON.stringify({_tokenHash:tokenHash,answers:[]}),rec.code_id).first();
  if(!row) return Response.json({error:"تم استخدام هذا الرمز أو بدء محاولة به."},{status:409});
  const upd=await env.DB.prepare("UPDATE access_codes SET status='used' WHERE id=? AND status='unused'").bind(rec.code_id).run();
  if(!upd.meta?.changes) return Response.json({error:"تعذر حجز الرمز؛ حاول التواصل مع المعلم."},{status:409});
  await env.DB.prepare("UPDATE students SET last_activity_at=CURRENT_TIMESTAMP WHERE id=?").bind(rec.student_id).run();
  const started=new Date(row.started_at.replace(" ","T")+"Z").getTime();
  const deadline=started+duration*60000;
  return Response.json({attemptId:row.id,sessionToken:token,studentName:rec.student_name,examTitle:rec.title,exam,totalQuestions:rec.total_questions,deadline:new Date(deadline).toISOString()});
 } catch(e) { return Response.json({error:"تعذر بدء الاختبار.",detail:e.message},{status:500}); }
}
