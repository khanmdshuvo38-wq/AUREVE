import { lazy, Suspense, useEffect, useState } from 'react';
const Atelier = lazy(() => import('./Atelier.jsx'));
import { authClient } from './auth';

const ADMIN_EMAIL = 'khanshuvokhan185@gmail.com';
const empty = { name:'', description:'', price:'', discount_percent:'0', category:"Men's Fashion", image_url:'', sizes:'S, M, L, XL', stock:'0', colors:[{name:'Default',hex:'#35251E',images:[]}] };

async function api(path, token, options={}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}`, ...(options.headers||{}) },
  });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function compressProductImage(file) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  if (file.size > 12 * 1024 * 1024) throw new Error('Image must be smaller than 12 MB.');
  const dataUrl = await new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read image.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise((resolve,reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not open image.'));
    img.src = dataUrl;
  });
  const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.78);
}

export default function App() {
  const [session,setSession]=useState(null);
  const [email,setEmail]=useState(ADMIN_EMAIL);
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [otp,setOtp]=useState('');
  const [mode,setMode]=useState('login');
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [products,setProducts]=useState([]);
  const [orders,setOrders]=useState([]);
  const [metrics,setMetrics]=useState({totalSales:0,activeVisitors:0,monthSales:0,previousMonthSales:0,monthGrowth:0,deliveredOrders:0,totalOrders:0,pendingOrders:0,averageOrderValue:0,monthlySales:[]});
  const [payments,setPayments]=useState({bkash:'',nagad:'',rocket:''});
  const [tab,setTab]=useState('overview');
  const [form,setForm]=useState(empty);
  const [editing,setEditing]=useState(null);

  useEffect(()=>{ authClient.getSession().then(({data})=>setSession(data?.session||null)).catch(e=>setError(e.message)).finally(()=>setBusy(false)); },[]);
  const tokenFor=async()=>{ const {data,error}=await authClient.token(); if(error||!data?.token) throw new Error(error?.message||'Could not get admin token'); return data.token; };
  async function refresh(){
    const token=await tokenFor();
    const [p,o,pay,m]=await Promise.all([api('/api/admin/products',token),api('/api/admin/orders',token),api('/api/admin/settings',token),api('/api/admin/metrics',token)]);
    setProducts(p.products||[]); setOrders(o.orders||[]); setPayments(pay.payments||{bkash:'',nagad:'',rocket:''});
    setMetrics({totalSales:Number(m.totalSales||0),activeVisitors:Number(m.activeVisitors||0),monthSales:Number(m.monthSales||0),previousMonthSales:Number(m.previousMonthSales||0),monthGrowth:Number(m.monthGrowth||0),deliveredOrders:Number(m.deliveredOrders||0),totalOrders:Number(m.totalOrders||0),pendingOrders:Number(m.pendingOrders||0),averageOrderValue:Number(m.averageOrderValue||0),monthlySales:Array.isArray(m.monthlySales)?m.monthlySales:[]});
  }
  useEffect(()=>{ if(session?.user?.email?.toLowerCase()===ADMIN_EMAIL) refresh().catch(e=>setError(e.message)); },[session]);
  useEffect(()=>{
    if(session?.user?.email?.toLowerCase()!==ADMIN_EMAIL) return;
    const timer=setInterval(()=>refresh().catch(e=>setError(e.message)),15000);
    return ()=>clearInterval(timer);
  },[session]);
  useEffect(()=>{
    if(window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/atelier')) return;
    let visitorId='';
    try {
      visitorId=localStorage.getItem('aureve_visitor_id')||'';
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(visitorId)) {
        visitorId=crypto.randomUUID();
        localStorage.setItem('aureve_visitor_id',visitorId);
      }
    } catch { return; }
    const ping=()=>fetch('/api/visitor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({visitor_id:visitorId}),keepalive:true}).catch(()=>{});
    ping();
    const timer=setInterval(ping,20000);
    return ()=>clearInterval(timer);
  },[]);
  async function authenticate(e){
    e.preventDefault(); setError(''); setMessage(''); setBusy(true);
    try {
      if(email.trim().toLowerCase()!==ADMIN_EMAIL) throw new Error('This email is not authorized as AUREVE admin.');
      if(mode==='reset-request') {
        const result=await authClient.forgetPassword.emailOtp({email:email.trim()});
        if(result.error) throw new Error(result.error.message);
        setMode('reset');
        setMessage('Password reset code sent. Check your email inbox and spam folder.');
      } else if(mode==='reset') {
        const result=await authClient.emailOtp.resetPassword({email:email.trim(),otp:otp.trim(),password});
        if(result.error) throw new Error(result.error.message);
        setPassword(''); setOtp(''); setMode('login');
        setMessage('Password updated. Sign in with your new password.');
      } else if(mode==='verify') {
        const result=await authClient.emailOtp.verifyEmail({email:email.trim(),otp:otp.trim()});
        if(result.error) throw new Error(result.error.message);
        setMessage('Email verified. Now sign in with your password.');
        setMode('login'); setOtp('');
      } else {
        const result=mode==='signup'
          ? await authClient.signUp.email({email:email.trim(),password,name:'AUREVE Admin'})
          : await authClient.signIn.email({email:email.trim(),password});
        if(result.error) throw new Error(result.error.message);
        if(mode!=='signup' && result.data?.user) setSession({user:result.data.user});
        setMessage(mode==='signup'?'Account created. Enter the verification code sent to your email.':'Signed in.');
        if(mode==='signup') setMode('verify');
        else { setSession({user:result.data.user}); }
      }
    } catch(err){
      const authError=err.message||'Authentication failed';
      if(mode==='login' && /email.*verif|verif.*email/i.test(authError)){
        setMode('verify');
        try {
          const sent=await authClient.emailOtp.sendVerificationOtp({email:email.trim(),type:'email-verification'});
          if(sent.error) throw new Error(sent.error.message);
          setMessage('Email verification is required. A fresh verification code has been sent. Check Inbox and Spam.');
          setError('');
        } catch(sendError) {
          setError(authError+' — Could not resend code: '+(sendError.message||'Please use Resend verification code.'));
        }
      } else setError(authError);
    }
    finally{setBusy(false);}
  }
  async function save(e){
    e.preventDefault(); setError(''); setMessage('Saving product...');
    try{
      const token=await tokenFor();
      const colors=(form.colors||[]).map(c=>({...c,images:(c.images||[]).filter(Boolean)}));
      const payload={...form,colors, image_url:colors[0]?.images?.[0]||form.image_url,price:Number(form.price),discount_percent:Number(form.discount_percent||0),stock:Number(form.stock),sizes:form.sizes.split(',').map(x=>x.trim()).filter(Boolean),id:editing||undefined,active:true};
      await api('/api/admin/products',token,{method:editing?'PUT':'POST',body:JSON.stringify(payload)});
      setForm(empty);setEditing(null);setMessage('Product saved.');await refresh();
    }catch(err){setError(err.message);}
  }
  async function remove(id){
    if(!window.confirm('Delete this product?')) return;
    try{const token=await tokenFor();await api('/api/admin/products?id='+encodeURIComponent(id),token,{method:'DELETE'});await refresh();setMessage('Product deleted.');}
    catch(err){setError(err.message);}
  }
  async function changeStatus(id,status){
    try{const token=await tokenFor();await api('/api/admin/orders',token,{method:'PATCH',body:JSON.stringify({id,status})});await refresh();setMessage('Order status updated.');}
    catch(err){setError(err.message);}
  }
  async function deleteOrder(id){
    if(!window.confirm('Permanently delete this order? This cannot be undone.')) return;
    setError('');setMessage('Deleting order...');
    try{const token=await tokenFor();await api('/api/admin/orders',token,{method:'DELETE',body:JSON.stringify({id})});await refresh();setMessage('Order deleted successfully.');}
    catch(err){setError(err.message);setMessage('');}
  }
  async function savePayments(e){e.preventDefault();setError('');setMessage('Saving payment numbers...');try{const token=await tokenFor();const r=await api('/api/admin/settings',token,{method:'PUT',body:JSON.stringify(payments)});setPayments(r.payments||payments);setMessage('Payment numbers saved successfully.');}catch(err){setError(err.message);setMessage('');}}
  async function logout(){await authClient.signOut();setSession(null);setProducts([]);setOrders([]);}
  const field={width:'100%',padding:12,border:'1px solid #d8d0c5',borderRadius:6,background:'#fff',margin:'6px 0 14px',boxSizing:'border-box'};
  const btn={padding:'10px 16px',border:0,borderRadius:5,background:'#30241e',color:'#fff',cursor:'pointer'};
  if(window.location.pathname.startsWith('/atelier')) return <Suspense fallback={<div style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#19120f',color:'#eadcc7'}}>Preparing your atelier…</div>}><Atelier /></Suspense>;
  if(!window.location.pathname.startsWith('/admin')) return <iframe src="/aureve.html" title="AUREVE Store" style={{width:'100%',height:'100vh',border:0,display:'block'}} />;
  if(busy) return <div style={{padding:40,fontFamily:'Arial'}}>Loading AUREVE Admin…</div>;
  if(!session?.user) return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#f5f1e8',fontFamily:'Arial',padding:20}}>
    <form onSubmit={authenticate} style={{width:'min(420px,100%)',background:'#fff',padding:30,borderRadius:12,boxShadow:'0 12px 40px #0001'}}>
      <h1 style={{letterSpacing:'.2em',fontFamily:'Georgia',fontWeight:400}}>AUREVE</h1><p>Administrator access</p>
      <label>Email</label><input style={field} type="email" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} onChange={e=>setEmail(e.target.value)} required/>
      {mode==='verify'||mode==='reset'?<><label>{mode==='reset'?'Password reset code':'Email verification code'}</label><input style={field} inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value)} required placeholder="Enter the code from your email"/><p style={{fontSize:13}}>Enter the code sent to {email}.</p>{mode==='reset'&&<><label>New password</label><input style={field} type={showPassword?'text':'password'} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8}/></>}</>:mode!=='reset-request'?<><label>Password</label><div style={{display:"flex",gap:8,alignItems:"center"}}><input style={{...field,flex:1,minWidth:0,margin:"6px 0 14px"}} type={showPassword?"text":"password"} name="password" autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={password} onChange={e=>setPassword(e.target.value)} required minLength={8}/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Hide password":"Show password"} style={{...btn,marginBottom:8,padding:"10px 12px",whiteSpace:"nowrap"}}>{showPassword?"Hide":"Show"}</button></div></>:null}
      {error&&<p style={{color:'#a22'}}>{error}</p>}{message&&<p style={{color:'#176b42'}}>{message}</p>}
      <button style={{...btn,width:'100%'}} disabled={busy}>{mode==='signup'?'Create admin account':mode==='verify'?'Verify email':mode==='reset-request'?'Send reset code':mode==='reset'?'Update password':'Sign in'}</button>
      <p style={{fontSize:13,marginTop:18}}>{mode==='verify'||mode==='reset'?<><button type="button" onClick={async()=>{setError('');try{const r=mode==='reset'?await authClient.forgetPassword.emailOtp({email:email.trim()}):await authClient.emailOtp.sendVerificationOtp({email:email.trim(),type:'email-verification'});if(r.error)throw new Error(r.error.message);setMessage('A new code has been sent. Check your inbox and spam folder.');}catch(e){setError(e.message);}}} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Resend code</button> <button type="button" onClick={()=>{setMode('login');setOtp('');setPassword('');}} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Back to sign in</button></>:<><span>First-time Neon admin? </span><button type="button" onClick={()=>setMode(mode==='signup'?'login':'signup')} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>{mode==='signup'?'Back to sign in':'Create account'}</button>{mode==='login'&&<> · <button type="button" onClick={()=>{setMode('verify');setError('');setMessage('Enter the code sent to your email, or choose Resend verification code.');}} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Enter verification code</button> · <button type="button" onClick={()=>{setMode('reset-request');setError('');setMessage('We will send a password reset code to your admin email.');}} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Forgot password?</button></>}</>}</p>
      <small>Only the authorized AUREVE admin email can access this dashboard.</small>
    </form>
  </main>;
  if(session.user.email?.toLowerCase()!==ADMIN_EMAIL) return <main style={{padding:40}}>Not authorized. <button onClick={logout}>Sign out</button></main>;
  return <main className="admin-shell" style={{minHeight:'100vh',background:'#f5f1e8',color:'#2b211c',fontFamily:'Arial',padding:24}}>
    <style>{`
      .admin-shell{box-sizing:border-box;padding:clamp(16px,3vw,36px)!important;background:linear-gradient(135deg,#f8f5ef,#eee7dc)!important;color:#29231f!important;font-size:15px;line-height:1.55}
      .admin-shell *{box-sizing:border-box}
      .admin-shell header{max-width:1440px;margin:0 auto 24px;padding:22px 26px;background:#fff;border:1px solid #e7dfd4;border-radius:18px;box-shadow:0 8px 28px #35251a0a}
      .admin-shell header h1{font-size:clamp(23px,3vw,32px)!important;color:#30241e;margin:0}
      .admin-shell header small{color:#8c7969}
      .admin-shell nav{max-width:1440px;margin:0 auto 22px!important;padding:6px;background:#e8dfd3;border-radius:13px;width:max-content;max-width:100%;flex-wrap:wrap}
      .admin-shell button{font:600 14px Arial,sans-serif!important;letter-spacing:.01em;border:1px solid #d9cfc2!important;border-radius:9px!important;padding:11px 16px!important;background:#fff;color:#382b23;cursor:pointer;transition:background .2s,transform .2s}
      .admin-shell button:hover{background:#eee5da;transform:translateY(-1px)}
      .admin-shell nav button{border-color:transparent!important;background:transparent;color:#5c4a3d}
      .admin-shell nav button:focus,.admin-shell nav button:hover{background:#fff;color:#2d211a}
      .admin-shell nav button:first-child{background:#30241e;color:#fff}
      .admin-shell>p{max-width:1440px;margin:10px auto;padding:12px 16px;border-radius:10px;background:#fff;font-weight:600}
      .admin-shell section{max-width:1440px;margin:0 auto}
      .admin-shell section[style*="minmax(280px,380px)"]{grid-template-columns:minmax(290px,390px) minmax(0,1fr)!important;align-items:start}
      .admin-shell form,.admin-shell article{border:1px solid #e8e0d6!important;border-radius:15px!important;box-shadow:0 6px 22px #35251a08}
      .admin-shell form{padding:24px!important}
      .admin-shell h2{font-size:21px;margin:0 0 20px;color:#30241e}
      .admin-shell label{display:block;font-size:14px;font-weight:700;color:#4b3d32;margin:13px 0 5px}
      .admin-shell input,.admin-shell textarea,.admin-shell select{display:block;width:100%;min-height:44px;padding:11px 13px!important;border:1px solid #d9d0c6!important;border-radius:9px!important;background:#fcfbf9!important;color:#29231f!important;font:15px Arial,sans-serif!important;outline:none}
      .admin-shell input:focus,.admin-shell textarea:focus,.admin-shell select:focus{border-color:#8b6b53!important;box-shadow:0 0 0 3px #8b6b5320}
      .admin-shell textarea{min-height:100px;resize:vertical}
      .admin-shell form button[type="submit"],.admin-shell form button:not([type]){background:#30241e!important;color:#fff!important;border-color:#30241e!important;margin-top:12px}
      .admin-shell article{padding:17px!important;gap:16px!important;background:#fff!important}
      .admin-shell article p{margin:6px 0;color:#6b5d52;font-size:14px;overflow-wrap:anywhere}
      .admin-shell article b{font-size:15px;color:#30241e}
      .admin-shell article img{width:76px!important;height:94px!important;border-radius:9px}
      .admin-shell article select{display:inline-block;width:auto;min-width:145px;margin-left:8px}
      @media(max-width:760px){.admin-shell{padding:12px!important}.admin-shell header{padding:17px;border-radius:13px}.admin-shell section[style*="minmax(280px,380px)"]{grid-template-columns:minmax(0,1fr)!important}.admin-shell nav{width:100%}.admin-shell nav button{flex:1}.admin-shell form{padding:17px!important}.admin-shell article{align-items:flex-start!important}.admin-shell article select{max-width:100%;margin:8px 0 0}.admin-shell article button{padding:9px 12px!important}}
    `}</style>
    <style>{`
      .admin-shell{background:radial-gradient(ellipse at 10% 0%,#fffaf2,transparent 40%),linear-gradient(145deg,#f5f0e8,#e9e0d5)!important;padding:clamp(14px,3vw,36px)!important}
      .admin-shell header{background:linear-gradient(120deg,#30241e,#574333)!important;color:#fff;border:1px solid #ffffff44!important;border-radius:22px!important;backdrop-filter:blur(20px);box-shadow:0 16px 40px #30241e20!important}
      .admin-shell header h1,.admin-shell header small{color:#fff!important}
      .admin-shell nav{background:#ffffffa8!important;border:1px solid #ffffffb8;border-radius:18px!important;padding:8px!important;backdrop-filter:blur(18px);box-shadow:0 10px 30px #35251a0c}
      .admin-shell button{border-radius:999px!important;padding:11px 17px!important;transition:transform .22s cubic-bezier(.2,.8,.2,1),box-shadow .22s,background .22s!important;box-shadow:0 4px 12px #35251a0c}
      .admin-shell button:hover{transform:translateY(-3px) scale(1.025);box-shadow:0 10px 22px #35251a20;background:#f1e8dd}
      .admin-shell nav button:first-child{background:transparent;color:#5c4a3d}
      .admin-shell nav button:focus,.admin-shell nav button:hover{background:#fff;color:#2d211a}
      .sales-overview{max-width:1440px;margin:0 auto!important}
      .sales-heading{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:24px 0 18px}
      .sales-heading small{font-size:10px;letter-spacing:.18em;font-weight:800;color:#9a806b}.sales-heading h2{font:400 clamp(25px,3vw,34px) Georgia,serif;margin:5px 0;color:#30241e}.sales-heading p{margin:0;color:#88796b}
      .sales-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}
      .sales-stats article,.sales-chart{border:1px solid #ffffffd1!important;border-radius:20px!important;background:#ffffffb8!important;backdrop-filter:blur(18px);box-shadow:0 12px 32px #3d2d2010!important;padding:19px!important;min-width:0}
      .sales-stats small{display:block;color:#88796b;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
      .sales-stats strong{display:block;font:400 clamp(22px,2.4vw,30px) Georgia,serif;margin:11px 0 5px;color:#30241e;overflow-wrap:anywhere}
      .sales-stats span{font-size:11px;color:#8d7e70}
      .sales-panels{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(230px,.8fr);gap:14px;margin-top:15px}
      .sales-chart h3{font:400 20px Georgia,serif;margin:0;color:#342820}.sales-chart>p{font-size:11px;color:#948477;margin:4px 0 18px}
      .sales-bars{height:190px;display:flex;align-items:flex-end;gap:14px;border-bottom:1px solid #e6ddd1;padding:8px 2px 0}
      .sales-bar{height:100%;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;min-width:0}
      .sales-bar b{font-size:10px;color:#756455;white-space:nowrap}.sales-bar small{font-size:10px;color:#8a7b6e}
      .sales-bar-track{height:140px;width:min(100%,34px);display:flex;align-items:flex-end}.sales-bar-track i{width:100%;min-height:3px;border-radius:9px 9px 3px 3px;background:linear-gradient(180deg,#c5a687,#4c382b);box-shadow:0 5px 12px #4c382b20}
      .sales-summary>div{display:flex;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid #eee7df}.sales-summary>div:last-child{border:0}.sales-summary span{font-size:12px;color:#8b7c70}.sales-summary b{font-size:12px;color:#352820;text-align:right}
      .sales-shortcuts{display:flex;gap:10px;flex-wrap:wrap;margin-top:15px}.sales-shortcuts button{background:#ffffffc9!important;border:1px solid #ffffffd1!important;border-radius:16px!important;min-height:54px}
      @media(max-width:1000px){.sales-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.sales-panels{grid-template-columns:1fr}}
      @media(max-width:600px){.sales-stats{gap:8px}.sales-stats article{padding:13px!important}.sales-stats strong{font-size:22px}.sales-panels{gap:10px}.sales-chart{padding:15px!important}.sales-bars{gap:5px}.sales-bar b{font-size:8px}.sales-bar small{font-size:9px}}
      @media(prefers-reduced-motion:reduce){.admin-shell button{transition:none!important}}
    `}</style>
    <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><h1 style={{letterSpacing:'.2em',fontFamily:'Georgia',fontWeight:400}}>AUREVE <small style={{fontSize:12,letterSpacing:'.1em'}}>ADMIN</small></h1><div style={{display:'flex',gap:10,flexWrap:'wrap'}}><a href="/" style={{...btn,textDecoration:'none',display:'inline-flex',alignItems:'center'}}>View Store</a><button style={btn} onClick={logout}>Sign out</button></div></header>
    <section aria-label="Store overview" style={{maxWidth:1440,margin:'0 auto 20px',display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:14}}>
      <article style={{background:'#fff',border:'1px solid #e8e0d6',borderRadius:15,padding:'20px 22px',boxShadow:'0 6px 22px #35251a08'}}><small style={{color:'#887665',letterSpacing:'.12em'}}>TOTAL SALES</small><div style={{fontFamily:'Georgia',fontSize:30,marginTop:8}}>৳{metrics.totalSales.toLocaleString('en-BD',{maximumFractionDigits:2})}</div><small style={{color:'#887665'}}>Delivered orders only</small></article>
      <article style={{background:'#fff',border:'1px solid #e8e0d6',borderRadius:15,padding:'20px 22px',boxShadow:'0 6px 22px #35251a08'}}><small style={{color:'#887665',letterSpacing:'.12em'}}>LIVE VISITORS</small><div style={{fontFamily:'Georgia',fontSize:30,marginTop:8}}>{metrics.activeVisitors}</div><small style={{color:'#887665'}}>Active in the last 90 seconds · refreshes every 15s</small></article>
    </section>
    <nav style={{display:'flex',gap:10,margin:'22px 0'}}><button style={btn} onClick={()=>setTab('overview')}>Overview</button><button style={btn} onClick={()=>setTab('products')}>Products ({products.length})</button><button style={btn} onClick={()=>setTab('orders')}>Orders ({orders.length})</button><button style={btn} onClick={()=>setTab('payments')}>Payments</button></nav>
    {error&&<p style={{color:'#a22'}}>{error}</p>}{message&&<p style={{color:'#176b42'}}>{message}</p>}
    {tab==='overview'?<section className="sales-overview">
      <div className="sales-heading"><div><small>BUSINESS PERFORMANCE</small><h2>Sales overview</h2><p>Your AUREVE store, at a glance.</p></div><button type="button" onClick={()=>refresh().catch(e=>setError(e.message))}>↻ Refresh report</button></div>
      <div className="sales-stats">
        <article><small>Total sales</small><strong>৳{metrics.totalSales.toLocaleString('en-BD',{maximumFractionDigits:2})}</strong><span>Delivered orders only</span></article>
        <article><small>This month sales</small><strong>৳{metrics.monthSales.toLocaleString('en-BD',{maximumFractionDigits:2})}</strong><span>Current month</span></article>
        <article><small>Monthly growth</small><strong>{metrics.monthGrowth>0?'+':''}{metrics.monthGrowth.toFixed(1)}%</strong><span>Compared with same period last month</span></article>
        <article><small>Live visitors</small><strong>{metrics.activeVisitors}</strong><span>Active in last 90 seconds</span></article>
        <article><small>Delivered orders</small><strong>{metrics.deliveredOrders}</strong><span>Successfully completed</span></article>
        <article><small>All orders</small><strong>{metrics.totalOrders}</strong><span>Every order status</span></article>
        <article><small>Pending orders</small><strong>{metrics.pendingOrders}</strong><span>Awaiting action</span></article>
        <article><small>Average order value</small><strong>৳{metrics.averageOrderValue.toLocaleString('en-BD',{maximumFractionDigits:2})}</strong><span>Per delivered order</span></article>
      </div>
      <div className="sales-panels"><article className="sales-chart"><h3>Last 6 months sales</h3><p>Delivered revenue in BDT</p><div className="sales-bars">{metrics.monthlySales.map((m,i)=><div className="sales-bar" key={m.month||i}><b>{Number(m.sales)>=1000?(Number(m.sales)/1000).toFixed(1)+'k':Number(m.sales||0).toFixed(0)}</b><div className="sales-bar-track"><i style={{height:(Math.max(2,Number(m.sales||0)/Math.max(1,...metrics.monthlySales.map(x=>Number(x.sales||0)))*100))+'%'}}/></div><small>{m.label}</small></div>)}</div></article>
      <article className="sales-chart sales-summary"><h3>Monthly report</h3><p>Revenue comparison · month-to-date</p><div><span>This month</span><b>৳{metrics.monthSales.toLocaleString('en-BD')}</b></div><div><span>Previous month</span><b>৳{metrics.previousMonthSales.toLocaleString('en-BD')}</b></div><div><span>Growth</span><b>{metrics.monthGrowth>0?'+':''}{metrics.monthGrowth.toFixed(1)}%</b></div><div><span>Delivered orders</span><b>{metrics.deliveredOrders}</b></div><div><span>Pending orders</span><b>{metrics.pendingOrders}</b></div></article></div>
      <div className="sales-shortcuts"><button onClick={()=>setTab('products')}>＋ Manage products</button><button onClick={()=>setTab('orders')}>▤ Manage orders</button><button onClick={()=>setTab('payments')}>◉ Payment settings</button></div>
    </section>:tab==='payments'?<section style={{maxWidth:700,background:'#fff',padding:24,borderRadius:15}}><form onSubmit={savePayments}><h2>Payment numbers</h2><p style={{color:'#75685e'}}>Customers will see these numbers at checkout. Leave blank to hide a method.</p><label>bKash personal/merchant number</label><input inputMode='numeric' placeholder='01XXXXXXXXX' value={payments.bkash} onChange={e=>setPayments({...payments,bkash:e.target.value})}/><label>Nagad number</label><input inputMode='numeric' placeholder='01XXXXXXXXX' value={payments.nagad} onChange={e=>setPayments({...payments,nagad:e.target.value})}/><label>Rocket number</label><input inputMode='numeric' placeholder='01XXXXXXXXX' value={payments.rocket} onChange={e=>setPayments({...payments,rocket:e.target.value})}/><button type='submit'>Save payment numbers</button></form></section>:tab==='products'?<section style={{display:'grid',gridTemplateColumns:'minmax(280px,380px) 1fr',gap:24}}>
      <form onSubmit={save} style={{background:'#fff',padding:20,borderRadius:10}}>
        <h2>{editing?'Edit product':'Add product'}</h2>
        <label>Product name</label><input style={field} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/>
        <label>Description</label><textarea style={field} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/>
        <label>Original price (BDT)</label><input style={field} type="number" min="0" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} required/>
        <label>Discount percentage (%)</label><input style={field} type="number" min="0" max="100" step="1" value={form.discount_percent??'0'} onChange={e=>setForm({...form,discount_percent:e.target.value})} placeholder="0 = no discount"/>
        {Number(form.discount_percent)>0&&Number(form.price)>0&&<div style={{background:'#f7f2eb',border:'1px solid #e8dfd4',borderRadius:9,padding:12,margin:'-4px 0 14px'}}><small style={{color:'#806c5c'}}>DISCOUNT PREVIEW</small><div style={{display:'flex',gap:10,alignItems:'baseline',flexWrap:'wrap'}}><span style={{textDecoration:'line-through',color:'#8b8178'}}>৳{Number(form.price).toLocaleString('en-BD')}</span><b style={{fontSize:19,color:'#30241e'}}>৳{(Number(form.price)*(1-Number(form.discount_percent)/100)).toLocaleString('en-BD',{maximumFractionDigits:2})}</b><span style={{background:'#30241e',color:'#fff',borderRadius:20,padding:'2px 8px',fontSize:12}}>{Number(form.discount_percent)}% OFF</span></div></div>}
        <label>Category</label><input style={field} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/>
        <h3 style={{fontSize:16,margin:'18px 0 8px'}}>Colours & photos</h3>
        {(form.colors||[]).map((variant,index)=><div key={index} style={{border:'1px solid #e4dbd0',borderRadius:10,padding:12,marginBottom:12}}>
          <label>Colour name</label><input style={field} value={variant.name||''} placeholder="e.g. Deep Wine" onChange={e=>setForm(prev=>({...prev,colors:prev.colors.map((v,i)=>i===index?{...v,name:e.target.value}:v)}))}/>
          <label>Colour swatch</label><input style={{...field,height:48,padding:4}} type="color" value={variant.hex||'#35251E'} onChange={e=>setForm(prev=>({...prev,colors:prev.colors.map((v,i)=>i===index?{...v,hex:e.target.value}:v)}))}/>
          <label style={{display:'block',fontWeight:600,marginTop:10}}>Photos for {variant.name||`Colour ${index+1}`}</label><label style={{display:'inline-flex',alignItems:'center',gap:8,padding:'10px 14px',border:'1px dashed #8d7968',borderRadius:8,background:'#f8f4ee',cursor:'pointer',margin:'6px 0 10px'}}><span aria-hidden="true">＋</span><span>Add photo(s) for this colour</span><input style={{position:'absolute',width:1,height:1,opacity:0,overflow:'hidden'}} type="file" accept="image/*" multiple onChange={async e=>{const files=Array.from(e.target.files||[]);if(!files.length)return;setError('');setMessage(`Preparing photos for ${variant.name||`Colour ${index+1}`}...`);try{const images=await Promise.all(files.map(compressProductImage));setForm(prev=>({...prev,colors:prev.colors.map((v,i)=>i===index?{...v,images:[...(v.images||[]),...images]}:v)}));setMessage(`${images.length} photo(s) added to ${variant.name||`Colour ${index+1}`}. Save product to publish.`);}catch(err){setError(err.message);}e.target.value='';}}/></label><small style={{display:'block',color:'#75685e'}}>{(variant.images||[]).length} photo(s) added to this colour</small>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',margin:'8px 0'}}>{(variant.images||[]).map((src,photoIndex)=><div key={photoIndex} style={{position:'relative'}}><img src={src} alt={variant.name+' photo '+(photoIndex+1)} style={{width:76,height:92,objectFit:'cover',borderRadius:7}}/><button type="button" aria-label="Remove photo" onClick={()=>setForm(prev=>({...prev,colors:prev.colors.map((v,i)=>i===index?{...v,images:v.images.filter((_,j)=>j!==photoIndex)}:v)}))} style={{position:'absolute',top:2,right:2,padding:'3px 7px'}}>×</button></div>)}</div>
          <button type="button" onClick={()=>setForm(prev=>({...prev,colors:prev.colors.filter((_,i)=>i!==index)}))} disabled={(form.colors||[]).length===1}>Remove colour</button>
        </div>)}
        <button type="button" onClick={()=>setForm(prev=>({...prev,colors:[...(prev.colors||[]),{name:'',hex:'#35251E',images:[]}]}))}>+ Add another colour</button>
        <small style={{display:'block',color:'#75685e',margin:'10px 0'}}>Upload several photos per colour. JPG, PNG or WEBP · each file up to 12 MB.</small>
        <label>Sizes (comma separated)</label><input style={field} value={form.sizes} onChange={e=>setForm({...form,sizes:e.target.value})}/>
        <label>Stock</label><input style={field} type="number" min="0" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/>
        <button style={btn}>{editing?'Update product':'Add product'}</button> {editing&&<button type="button" onClick={()=>{setEditing(null);setForm(empty)}}>Cancel</button>}
      </form>
      <div style={{display:'grid',gap:12,alignContent:'start'}}>{products.map(p=><article key={p.id} style={{background:'#fff',padding:14,borderRadius:8,display:'flex',gap:14,alignItems:'center',flexWrap:'wrap'}}>
        {p.image_url&&<img src={p.image_url} alt="" style={{width:72,height:90,objectFit:'cover'}}/>}<div style={{flex:1,minWidth:150}}><b>{p.name}</b><p>{Number(p.discount_percent)>0?<><s style={{color:'#93877d'}}>৳{Number(p.price).toLocaleString()}</s> <b>৳{(Number(p.price)*(1-Number(p.discount_percent)/100)).toLocaleString('en-BD',{maximumFractionDigits:2})}</b> <span style={{color:'#9b3e32',fontWeight:700}}>{p.discount_percent}% OFF</span></>:<>৳{Number(p.price).toLocaleString()}</>} · Stock {p.stock} · {p.active?'Active':'Hidden'}</p></div>
        <button onClick={()=>{setEditing(p.id);setForm({...p,price:String(p.price),discount_percent:String(p.discount_percent??0),sizes:Array.isArray(p.sizes)?p.sizes.join(', '):'',stock:String(p.stock||0),colors:Array.isArray(p.colors)&&p.colors.length?p.colors.map(c=>typeof c==='string'?{name:c,hex:c,images:[]}:({...c,images:Array.isArray(c.images)?c.images:[]})):[{name:'Default',hex:'#35251E',images:p.image_url?[p.image_url]:[]}]})}}>Edit</button><button onClick={()=>remove(p.id)}>Delete</button>
      </article>)}</div>
    </section>:<section style={{display:'grid',gap:12}}>{orders.map(o=><article key={o.id} style={{background:'#fff',padding:16,borderRadius:8}}>
      <b>Order #{String(o.id).slice(0,8)}</b> · {o.customer_name} · {o.phone}<p>{o.address}</p><p>Total: ৳{Number(o.total_amount??o.total??0).toLocaleString()}</p>
      <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}><label>Status </label><select value={o.status||'Pending'} onChange={e=>changeStatus(o.id,e.target.value)}>{['Pending','Accepted','Processing','Shipped','Delivered','Cancelled'].map(s=><option key={s}>{s}</option>)}</select><button type="button" onClick={()=>deleteOrder(o.id)} style={{...btn,background:'#8b3028',padding:'8px 13px'}}>Delete order</button></div>
    </article>)}</section>}
  </main>;
}
