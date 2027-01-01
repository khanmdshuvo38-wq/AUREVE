import { useEffect, useState } from 'react';
import { authClient } from './auth';

const ADMIN_EMAIL = 'khanshuvokhan185@gmail.com';
const empty = { name:'', description:'', price:'', category:"Men's Fashion", image_url:'', sizes:'S, M, L, XL', stock:'0' };

async function api(path, token, options={}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}`, ...(options.headers||{}) },
  });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export default function App() {
  const [session,setSession]=useState(null);
  const [email,setEmail]=useState(ADMIN_EMAIL);
  const [password,setPassword]=useState('');
  const [otp,setOtp]=useState('');
  const [mode,setMode]=useState('login');
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [products,setProducts]=useState([]);
  const [orders,setOrders]=useState([]);
  const [tab,setTab]=useState('products');
  const [form,setForm]=useState(empty);
  const [editing,setEditing]=useState(null);

  useEffect(()=>{ authClient.getSession().then(({data})=>setSession(data?.session||null)).catch(e=>setError(e.message)).finally(()=>setBusy(false)); },[]);
  const tokenFor=async()=>{ const {data,error}=await authClient.token(); if(error||!data?.token) throw new Error(error?.message||'Could not get admin token'); return data.token; };
  async function refresh(){
    const token=await tokenFor();
    const [p,o]=await Promise.all([api('/api/admin/products',token),api('/api/admin/orders',token)]);
    setProducts(p.products||[]); setOrders(o.orders||[]);
  }
  useEffect(()=>{ if(session?.user?.email?.toLowerCase()===ADMIN_EMAIL) refresh().catch(e=>setError(e.message)); },[session]);
  async function authenticate(e){
    e.preventDefault(); setError(''); setMessage(''); setBusy(true);
    try {
      if(email.trim().toLowerCase()!==ADMIN_EMAIL) throw new Error('This email is not authorized as AUREVE admin.');
      if(mode==='verify') {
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
        else { const s=await authClient.getSession(); setSession(s.data?.session||null); }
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
      const payload={...form,price:Number(form.price),stock:Number(form.stock),sizes:form.sizes.split(',').map(x=>x.trim()).filter(Boolean),id:editing||undefined,active:true};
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
  async function logout(){await authClient.signOut();setSession(null);setProducts([]);setOrders([]);}
  const field={width:'100%',padding:12,border:'1px solid #d8d0c5',borderRadius:6,background:'#fff',margin:'6px 0 14px',boxSizing:'border-box'};
  const btn={padding:'10px 16px',border:0,borderRadius:5,background:'#30241e',color:'#fff',cursor:'pointer'};
  if(!window.location.pathname.startsWith('/admin')) return <iframe src="/aureve.html" title="AUREVE Store" style={{width:'100%',height:'100vh',border:0,display:'block'}} />;
  if(busy) return <div style={{padding:40,fontFamily:'Arial'}}>Loading AUREVE Admin…</div>;
  if(!session?.user) return <main style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#f5f1e8',fontFamily:'Arial',padding:20}}>
    <form onSubmit={authenticate} style={{width:'min(420px,100%)',background:'#fff',padding:30,borderRadius:12,boxShadow:'0 12px 40px #0001'}}>
      <h1 style={{letterSpacing:'.2em',fontFamily:'Georgia',fontWeight:400}}>AUREVE</h1><p>Administrator access</p>
      <label>Email</label><input style={field} type="email" value={email} onChange={e=>setEmail(e.target.value)} required/>
      {mode==='verify'?<><label>Email verification code</label><input style={field} inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e=>setOtp(e.target.value)} required placeholder="Enter the code from your email"/><p style={{fontSize:13}}>Enter the code sent to {email}.</p></>:<><label>Password</label><input style={field} type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8}/></>}
      {error&&<p style={{color:'#a22'}}>{error}</p>}{message&&<p style={{color:'#176b42'}}>{message}</p>}
      <button style={{...btn,width:'100%'}} disabled={busy}>{mode==='signup'?'Create admin account':mode==='verify'?'Verify email':'Sign in'}</button>
      <p style={{fontSize:13,marginTop:18}}>{mode==='verify'?<><button type="button" onClick={async()=>{setError('');try{const r=await authClient.emailOtp.sendVerificationOtp({email:email.trim(),type:'email-verification'});if(r.error)throw new Error(r.error.message);setMessage('A new verification code has been sent.');}catch(e){setError(e.message);}}} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Resend verification code</button> <button type="button" onClick={()=>setMode('login')} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Back to sign in</button></>:<><span>First-time Neon admin? </span><button type="button" onClick={()=>setMode(mode==='signup'?'login':'signup')} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>{mode==='signup'?'Back to sign in':'Create account'}</button>{mode==='login'&&<> · <button type="button" onClick={()=>{setMode('verify');setError('');setMessage('Enter the code sent to your email, or choose Resend verification code.');}} style={{border:0,background:'none',textDecoration:'underline',cursor:'pointer'}}>Enter verification code</button></>}</>}</p>
      <small>Only the authorized AUREVE admin email can access this dashboard.</small>
    </form>
  </main>;
  if(session.user.email?.toLowerCase()!==ADMIN_EMAIL) return <main style={{padding:40}}>Not authorized. <button onClick={logout}>Sign out</button></main>;
  return <main style={{minHeight:'100vh',background:'#f5f1e8',color:'#2b211c',fontFamily:'Arial',padding:24}}>
    <header style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><h1 style={{letterSpacing:'.2em',fontFamily:'Georgia',fontWeight:400}}>AUREVE <small style={{fontSize:12,letterSpacing:'.1em'}}>ADMIN</small></h1><button style={btn} onClick={logout}>Sign out</button></header>
    <nav style={{display:'flex',gap:10,margin:'22px 0'}}><button style={btn} onClick={()=>setTab('products')}>Products ({products.length})</button><button style={btn} onClick={()=>setTab('orders')}>Orders ({orders.length})</button></nav>
    {error&&<p style={{color:'#a22'}}>{error}</p>}{message&&<p style={{color:'#176b42'}}>{message}</p>}
    {tab==='products'?<section style={{display:'grid',gridTemplateColumns:'minmax(280px,380px) 1fr',gap:24}}>
      <form onSubmit={save} style={{background:'#fff',padding:20,borderRadius:10}}>
        <h2>{editing?'Edit product':'Add product'}</h2>
        <label>Product name</label><input style={field} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/>
        <label>Description</label><textarea style={field} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/>
        <label>Price (BDT)</label><input style={field} type="number" min="0" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} required/>
        <label>Category</label><input style={field} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/>
        <label>Image URL</label><input style={field} type="url" value={form.image_url} onChange={e=>setForm({...form,image_url:e.target.value})}/>
        <label>Sizes (comma separated)</label><input style={field} value={form.sizes} onChange={e=>setForm({...form,sizes:e.target.value})}/>
        <label>Stock</label><input style={field} type="number" min="0" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/>
        <button style={btn}>{editing?'Update product':'Add product'}</button> {editing&&<button type="button" onClick={()=>{setEditing(null);setForm(empty)}}>Cancel</button>}
      </form>
      <div style={{display:'grid',gap:12,alignContent:'start'}}>{products.map(p=><article key={p.id} style={{background:'#fff',padding:14,borderRadius:8,display:'flex',gap:14,alignItems:'center',flexWrap:'wrap'}}>
        {p.image_url&&<img src={p.image_url} alt="" style={{width:72,height:90,objectFit:'cover'}}/>}<div style={{flex:1,minWidth:150}}><b>{p.name}</b><p>৳{Number(p.price).toLocaleString()} · Stock {p.stock} · {p.active?'Active':'Hidden'}</p></div>
        <button onClick={()=>{setEditing(p.id);setForm({...p,price:String(p.price),sizes:Array.isArray(p.sizes)?p.sizes.join(', '):'',stock:String(p.stock||0)})}}>Edit</button><button onClick={()=>remove(p.id)}>Delete</button>
      </article>)}</div>
    </section>:<section style={{display:'grid',gap:12}}>{orders.map(o=><article key={o.id} style={{background:'#fff',padding:16,borderRadius:8}}>
      <b>Order #{String(o.id).slice(0,8)}</b> · {o.customer_name} · {o.phone}<p>{o.address}</p><p>Total: ৳{Number(o.total_amount??o.total??0).toLocaleString()}</p>
      <label>Status </label><select value={o.status||'Pending'} onChange={e=>changeStatus(o.id,e.target.value)}>{['Pending','Accepted','Processing','Shipped','Delivered','Cancelled'].map(s=><option key={s}>{s}</option>)}</select>
    </article>)}</section>}
  </main>;
}
