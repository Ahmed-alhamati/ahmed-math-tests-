const KEYS={
  "ali-math-2-1":[1,2,1,2,1,1,3,2,2,0,1,0,2,2,1],"ali-math-2-2":[1,1,0,1,2,1,1,1,1,0,2,2,1,0,1],"ali-math-2-3":[0,1,1,0,1,0,1,2,3,1,0,3,1,0,0],"ali-math-1-1":[1,2,3,0,2,1,2,2,1,3,1,0,1],"ali-math-1-2":[2,1,0,3,1,2,0,2,1,0,1,2,3],"ali-math-1-3":[0,1,0,2,1,0,0,1,1,1,1,2,0],"ali-math-1-5":[1,1,1,1,0,1,2,2,0,1,0,1,0],"ali-math-1-6":[1,2,1,1,2,1,2,2,2,1,1,1,2],"ali-math-1-7":[1,2,0,1,2,1,2,0,1,1,0,3,2],"ali-math-1-8":[1,2,2,2,0,1,1,2,1,1,2,2,0],"1-1":[1,2,1,2,1,2,2,1,1,0,1,0,2,1,1],"biology-1-1":[1,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1],"biology-1-2":[0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1],"biology-chapter-1-final":[0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1,0,3,2,1],"biology-chapter-2-final":[3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2],"biology-2-2":[3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2],"biology-2-1":[3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2,3,0,1,2],"1-2":[["0"],["1"],["1"],["0"],["1"],["2"],["0","1"],["true"],["false"],["2"]],"diagnostic-1-2": [2,1,0,1,2,1,2,0,1,2,1,2,1,0,1,1,0,1,2,1],"1-3":[1,1,2,1,1,0,1,2],"1-4":[1,2,1,1,0,1,1,1],"1-5":[1,2,2,0,0,3,1,0],"1-6":[0,0,0,0,2,2,0,0],"2-1":[0,1,0,1,1,0,3,0],"2-2":[0,0,0,0,0,1,0,1],"2-3":[0,0,1,0,0,1,0,0],"2-4":[0,0,1,0,1,0,1,0],"2-5":[0,0,0,0,1,0,0,0],"midterm-1":[1,0,1,0,1,2,1,1,0,2],"midterm-2":[1,0,0,0,0,0,1,0,1,0],"chapter-1-final":[1,0,1,0,1,1,1,0,2,0,0],"chapter-2-final":[1,0,0,0,0,0,0,0,0,0,0]};
async function digest(value){const b=new TextEncoder().encode(value);const d=await crypto.subtle.digest("SHA-256",b);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function norm(v){return Array.isArray(v)?v.map(String).sort().join(","):String(v);}
export async function onRequestPost({request,env}){
 try{
  const {attemptId,sessionToken}=await request.json();
  if(!Number.isInteger(Number(attemptId))||typeof sessionToken!=="string")return Response.json({error:"بيانات التسليم غير صحيحة."},{status:400});
  const a=await env.DB.prepare(`SELECT a.*,e.exam_code,e.duration_minutes,s.student_name,s.student_number FROM attempts a JOIN exams e ON e.id=a.exam_id JOIN students s ON s.id=a.student_id WHERE a.id=?`).bind(Number(attemptId)).first();
  if(!a)return Response.json({error:"المحاولة غير موجودة."},{status:404});
  if(a.status==="submitted")return Response.json({error:"تم تسليم الاختبار مسبقاً."},{status:409});
  const saved=JSON.parse(a.answers_json||"{}");
  if(await digest(sessionToken)!==saved._tokenHash)return Response.json({error:"جلسة غير صالحة."},{status:403});
  const key=KEYS[a.exam_code];if(!key)return Response.json({error:"مفتاح التصحيح غير متاح."},{status:500});
  const started=new Date(a.started_at.replace(" ","T")+"Z").getTime();
  const expired=Date.now()>started+Math.min(60,Number(a.duration_minutes)||20)*60000;
  const answers=Array.isArray(saved.answers)?saved.answers:[];
  const score=key.reduce((n,k,i)=>n+(norm(answers[i]??[])===norm(k)?1:0),0);
  const result=await env.DB.prepare("UPDATE attempts SET score=?,status='submitted',submitted_at=datetime('now') WHERE id=? AND status='in_progress' RETURNING id").bind(score,a.id).first();
  if(!result)return Response.json({error:"تم تسليم الاختبار مسبقاً."},{status:409});
  await env.DB.prepare("UPDATE students SET last_activity_at=CURRENT_TIMESTAMP WHERE id=?").bind(a.student_id).run();
  return Response.json({success:true,studentName:a.student_name,studentNumber:a.student_number,examCode:a.exam_code,score,totalQuestions:key.length,expired,submittedAt:new Date().toISOString()});
 }catch(e){return Response.json({error:"تعذر حفظ النتيجة.",detail:e.message},{status:500});}
}
