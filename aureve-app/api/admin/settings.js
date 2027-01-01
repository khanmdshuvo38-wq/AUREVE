import { db } from '../_db.js';
import { requireAdmin } from '../_admin.js';
export default async function handler(req,res){
 if(!await requireAdmin(req,res)) return;
 try{
  const sql=db();
  if(req.method==='GET'){
   const rows=await sql`SELECT value FROM site_settings WHERE key='payments' LIMIT 1`;
   return res.status(200).json({payments:rows[0]?.value||{bkash:'',nagad:'',rocket:''}});
  }
  if(req.method==='PUT'){
   const p=req.body||{};
   const payments={bkash:String(p.bkash||'').trim(),nagad:String(p.nagad||'').trim(),rocket:String(p.rocket||'').trim()};
   for(const [k,v] of Object.entries(payments)) if(v && !/^01[3-9][0-9]{8}$/.test(v.replace(/[\\s-]/g,''))) return res.status(400).json({error:'Enter a valid Bangladesh mobile number for '+k+'.'});
   const rows=await sql`INSERT INTO site_settings(key,value,updated_at) VALUES ('payments',${JSON.stringify(payments)}::jsonb,now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now() RETURNING value`;
   return res.status(200).json({payments:rows[0].value});
  }
  return res.status(405).json({error:'Method not allowed'});
 }catch(e){console.error('Admin settings API:',e);return res.status(500).json({error:'Could not save payment settings'});}
}
