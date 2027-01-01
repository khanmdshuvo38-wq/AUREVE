import { db } from './_db.js';
export default async function handler(req,res){
 if(req.method!=='GET') return res.status(405).json({error:'Method not allowed'});
 try{
  const sql=db();
  const rows=await sql`SELECT value FROM site_settings WHERE key='payments' LIMIT 1`;
  const value=rows[0]?.value||{};
  return res.status(200).json({payments:{bkash:value.bkash||'',nagad:value.nagad||'',rocket:value.rocket||''}});
 }catch(e){console.error('Settings API:',e);return res.status(200).json({payments:{bkash:'',nagad:'',rocket:''}});}
}
