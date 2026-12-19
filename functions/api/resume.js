async function digest(value){const b=new TextEncoder().encode(value);const d=await crypto.subtle.digest("SHA-256",b);return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
export async function onRequestPost({request,env}){
 try{
  const {attemptId,sessionToken}=await request.json();
  if(!Number.isInteger(Number(attemptId))||typeof sessionToken!=="string"||sessionToken.length<20)return Response.json({error:"بيانات الاستعادة غير صحيحة."},{status:400});
  const a=await env.DB.prepare("SELECT a.*,e.exam_code,e.title,e.duration_minutes,s.student_name FROM attempts a JOIN exams e ON e.id=a.exam_id JOIN students s ON s.id=a.student_id WHERE a.id=?").bind(Number(attemptId)).first();
  if(!a)return Response.json({error:"المحاولة غير موجودة."},{status:404});
  const saved=JSON.parse(a.answers_json||"{}");
  if(await digest(sessionToken)!==saved._tokenHash)return Response.json({error:"جلسة الاستعادة غير صالحة."},{status:403});
  if(a.status!=="in_progress")return Response.json({error:"تم تسليم هذه المحاولة أو إغلاقها."},{status:409});
  const started=new Date(a.started_at.replace(" ","T")+"Z").getTime();
  const deadline=started+Math.min(60,Math.max(1,Number(a.duration_minutes)||20))*60000;
  if(Date.now()>deadline)return Response.json({error:"انتهى وقت هذه المحاولة."},{status:410});
  return Response.json({success:true,attemptId:a.id,sessionToken,exam:a.exam_code,examTitle:a.title,studentName:a.student_name,totalQuestions:a.total_questions,deadline:new Date(deadline).toISOString(),answers:Array.isArray(saved.answers)?saved.answers:[]});
 }catch(e){return Response.json({error:"تعذرت استعادة المحاولة."},{status:500});}
}