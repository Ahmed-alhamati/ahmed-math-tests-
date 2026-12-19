async function digest(value){const b=new TextEncoder().encode(value);const d=await crypto.subtle.digest("SHA-256",b);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
export async function onRequestPost({request,env}){
 try{
  const {attemptId,sessionToken,answers}=await request.json();
  if(!Number.isInteger(Number(attemptId))||typeof sessionToken!=="string"||!Array.isArray(answers))return Response.json({error:"بيانات غير صحيحة."},{status:400});
  const a=await env.DB.prepare("SELECT a.*,e.duration_minutes FROM attempts a JOIN exams e ON e.id=a.exam_id WHERE a.id=?").bind(Number(attemptId)).first();
  if(!a)return Response.json({error:"المحاولة غير موجودة."},{status:404});
  if(a.status!=="in_progress")return Response.json({error:"المحاولة مغلقة."},{status:409});
  const saved=JSON.parse(a.answers_json||"{}");
  if(await digest(sessionToken)!==saved._tokenHash)return Response.json({error:"جلسة غير صالحة."},{status:403});
  const started=new Date(a.started_at.replace(" ","T")+"Z").getTime();
  if(Date.now()>started+Math.min(60,Number(a.duration_minutes)||20)*60000)return Response.json({error:"انتهى الوقت."},{status:410});
  await env.DB.batch([
   env.DB.prepare("UPDATE attempts SET answers_json=? WHERE id=? AND status='in_progress'").bind(JSON.stringify({_tokenHash:saved._tokenHash,answers}),a.id),
   env.DB.prepare("UPDATE students SET last_activity_at=CURRENT_TIMESTAMP WHERE id=?").bind(a.student_id)
  ]);
  return Response.json({success:true,saved:true});
 }catch(e){return Response.json({error:"تعذر حفظ الإجابات."},{status:500});}
}
