import { useEffect, useRef, useState } from 'react';

import { Canvas } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Environment, useTexture } from '@react-three/drei';
import * as THREE from 'three';

function Garment({ product }) {
  const texture = useTexture(product.image_url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return <group position={[0,0.48,0]}>
    <mesh castShadow receiveShadow>
      <cylinderGeometry args={[0.36,0.48,0.88,48,1,true]} />
      <meshStandardMaterial map={texture} roughness={0.86} side={THREE.DoubleSide} />
    </mesh>
  </group>;
}
function HumanModel({ product }) {
  return <group position={[0,-0.15,0]}>
    <mesh position={[0,1.62,0]} castShadow><sphereGeometry args={[0.23,40,32]}/><meshStandardMaterial color="#c99e7e" roughness={0.78}/></mesh>
    <mesh position={[0,1.34,0]}><cylinderGeometry args={[0.085,0.09,0.22,24]}/><meshStandardMaterial color="#c99e7e"/></mesh>
    <mesh position={[0,0.72,0]} castShadow><capsuleGeometry args={[0.34,0.65,8,24]}/><meshStandardMaterial color="#29231f" roughness={0.88}/></mesh>
    {product?.image_url && <Garment product={product}/>}
    {[-1,1].map(side=><group key={side}>
      <mesh position={[side*0.48,0.91,0]} rotation={[0,0,side*-0.13]} castShadow><capsuleGeometry args={[0.105,0.72,8,16]}/><meshStandardMaterial color="#c99e7e" roughness={0.82}/></mesh>
      <mesh position={[side*0.16,0.02,0]} castShadow><capsuleGeometry args={[0.14,0.78,8,18]}/><meshStandardMaterial color="#29231f" roughness={0.9}/></mesh>
      <mesh position={[side*0.16,-0.49,0.04]} castShadow><boxGeometry args={[0.28,0.12,0.48]}/><meshStandardMaterial color="#171513" roughness={0.9}/></mesh>
    </group>)}
  </group>;
}
function AvatarStage({ product }) {
  return <Canvas camera={{position:[0,1.05,4.3],fov:34}} dpr={[1,1.7]} shadows>
    <color attach="background" args={['#e9e3d8']}/>
    <ambientLight intensity={1.45}/>
    <directionalLight position={[3,5,4]} intensity={2.2} castShadow/>
    <directionalLight position={[-3,2,-2]} intensity={1.1}/>
    <HumanModel product={product}/>
    <ContactShadows position={[0,-1.05,0]} opacity={0.32} scale={4} blur={2.5}/>
    <Environment preset="studio"/>
    <OrbitControls enablePan={false} minDistance={3.2} maxDistance={6} minPolarAngle={Math.PI/2.8} maxPolarAngle={Math.PI/1.9} target={[0,0.55,0]}/>
  </Canvas>;
}
function AvatarStudio({ products, selected, setSelected }) {
  const product = products.find(p => String(p.id) === String(selected)) || products[0];
  return <section className="avatar-studio">
    <div className="avatar-intro"><span>THE AUREVE FITTING ROOM</span><h2>See the look. <i>Feel the form.</i></h2><p>Choose a piece from your live collection and explore it on an interactive 3D fitting model. Drag to rotate · pinch to zoom.</p></div>
    <div className="avatar-workspace">
      <div className="avatar-stage-wrap"><div className="avatar-stage-label"><span>3D FIT MODEL</span><span>360° VIEW</span></div>
        {product ? <AvatarStage key={String(product.id)} product={product}/> : <div className="avatar-empty">Add product photos in Admin to start styling.</div>}
        <div className="avatar-stage-foot"><span>Drag model to rotate</span><span>Scroll / pinch to zoom</span></div>
      </div>
      <aside className="avatar-choices"><div className="avatar-choices-head"><span>01 / COLLECTION</span><b>{products.length.toString().padStart(2,'0')} PIECES</b></div>
        <div className="avatar-product-list">{products.map(p=><button type="button" key={p.id} className={'avatar-product '+(String(selected)===String(p.id)?'active':'')} onClick={()=>setSelected(String(p.id))}>
          <img src={p.image_url} alt={p.name}/><span className="avatar-product-copy"><b>{p.name}</b><small>{p.category || 'AUREVE Collection'}</small><strong>{formatPrice(p.price)}</strong></span><span className="avatar-check">{String(selected)===String(p.id)?'✓':'↗'}</span>
        </button>)}</div>
        {product && <div className="avatar-product-detail"><span>SELECTED PIECE</span><h3>{product.name}</h3><p>{product.description || 'A considered AUREVE essential, selected from the live collection.'}</p><div className="avatar-detail-meta"><b>{formatPrice(product.price)}</b><small>{Array.isArray(product.sizes)?product.sizes.join(' · '):(product.sizes||'Sizes shown on product page')}</small></div><a href={'/?product='+encodeURIComponent(product.id)}>VIEW PRODUCT DETAILS ↗</a></div>}
      </aside>
    </div>
  </section>;
}


const GOLD = '#b99a68';
const formatPrice = value => {
  const number = Number(value);
  return Number.isFinite(number) ? '৳' + number.toLocaleString('en-BD') : '';
};

async function makeImageData(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Choose an image smaller than 15 MB.');
  const source = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not open this image.'));
    img.src = source;
  });
  const scale = Math.min(1, 1024 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export default function Atelier() {
  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState('');
  const [photo, setPhoto] = useState('');
  const [photoName, setPhotoName] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');
  const [styleNote, setStyleNote] = useState('');
  const [error, setError] = useState('');
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [previewEnabled, setPreviewEnabled] = useState(false);
  const [garmentScale, setGarmentScale] = useState(58);
  const [garmentX, setGarmentX] = useState(50);
  const [garmentY, setGarmentY] = useState(47);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);

  const selectedProduct = products.find(product => String(product.id) === String(selected));
  useEffect(() => {
    fetch('/api/products').then(response => {
      if (!response.ok) throw new Error('Could not load the AUREVE collection.');
      return response.json();
    }).then(data => {
      const list = (data.products || []).filter(item => item.image_url);
      setProducts(list);
      if (list.length) setSelected(String(list[0].id));
    }).catch(err => setError(err.message)).finally(() => setLoadingProducts(false));
    return () => {
      if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    };
  }, []);

  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [cameraOn]);

  async function startCamera() {
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access needs HTTPS and a supported browser. Please upload a photo instead.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
    } catch (err) {
      setError(err.name === 'NotAllowedError' ? 'Camera permission was blocked. Allow camera access in your browser settings or upload a photo.' : err.message || 'Could not open the camera.');
    }
  }
  function stopCamera() {
    if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }
  async function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return setError('Camera is still starting. Try again in a moment.');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    setPhoto(canvas.toDataURL('image/jpeg', 0.72));
    setPhotoName('Camera photo');
    setResult('');
    setStyleNote('');
    stopCamera();
  }
  async function choosePhoto(file) {
    if (!file) return;
    try {
      setError('');
      const data = await makeImageData(file);
      setPhoto(data);
      setPhotoName(file.name);
      setResult('');
      setStyleNote('');
    } catch (err) { setError(err.message); }
  }
  function generateTryOn() {
    if (!photo || !selectedProduct?.image_url) return setError('Add a photo and choose a product first.');
    setError('');
    setPreviewEnabled(true);
    setStyleNote('Free overlay preview only — not AI garment replacement. Transparent product images work best. Adjust the garment position and size below.');
  }

  return <main className="tryon-shell">
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Manrope:wght@300;400;500;600;700&display=swap');

      .avatar-studio{width:min(1260px,calc(100% - 36px));margin:0 auto 34px;color:#f1e8da}.avatar-intro{text-align:center;padding:34px 10px 24px}.avatar-intro>span,.avatar-choices-head,.avatar-product-detail>span{font-size:9px;letter-spacing:.24em;color:#c6a978}.avatar-intro h2{font:400 clamp(34px,5vw,58px)/1.05 'Cormorant Garamond',Georgia;margin:12px 0}.avatar-intro h2 i{color:#c6a978}.avatar-intro p{font-size:11px;line-height:1.8;color:#bdb0a0;max-width:540px;margin:auto}.avatar-workspace{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(300px,.8fr);gap:16px}.avatar-stage-wrap,.avatar-choices{border:1px solid #b99a6840;border-radius:17px;background:linear-gradient(145deg,#29211b,#1e1915);overflow:hidden}.avatar-stage-label,.avatar-stage-foot{display:flex;justify-content:space-between;padding:14px 17px;font-size:9px;letter-spacing:.16em;color:#c6a978}.avatar-stage-wrap canvas{height:570px!important;width:100%!important;touch-action:pan-y}.avatar-stage-foot{letter-spacing:.05em;color:#9e8e7b}.avatar-choices{padding:17px}.avatar-choices-head{display:flex;justify-content:space-between;padding:0 2px 12px}.avatar-product-list{display:grid;gap:8px;max-height:300px;overflow:auto;padding-right:3px}.avatar-product{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#211a15;color:#f1e8da;border:1px solid #b99a6838;border-radius:11px;padding:8px;cursor:pointer}.avatar-product.active{border-color:#d9b77c;box-shadow:0 0 0 1px #d9b77c44}.avatar-product img{width:62px;height:72px;object-fit:cover;border-radius:7px;background:#332a22}.avatar-product-copy{display:grid;gap:4px;min-width:0;flex:1}.avatar-product-copy b{font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.avatar-product-copy small{font-size:9px;color:#a99a87}.avatar-product-copy strong{font-size:10px;color:#d4b77f}.avatar-check{color:#c6a978}.avatar-product-detail{border-top:1px solid #b99a6838;margin-top:15px;padding:16px 2px 2px}.avatar-product-detail h3{font:400 25px 'Cormorant Garamond';margin:8px 0}.avatar-product-detail p{font-size:10px;line-height:1.8;color:#bdb0a0}.avatar-detail-meta{display:flex;justify-content:space-between;gap:10px;align-items:center;margin:14px 0}.avatar-detail-meta b{font-size:15px;color:#d4b77f}.avatar-detail-meta small{font-size:9px;color:#bdb0a0;text-align:right}.avatar-product-detail a{display:inline-block;color:#e7d5b8;font-size:9px;letter-spacing:.15em;text-decoration:none;border-bottom:1px solid #b99a68;padding-bottom:5px}.avatar-empty{height:570px;display:grid;place-items:center;color:#bdb0a0;font-size:12px}@media(max-width:780px){.avatar-studio{width:calc(100% - 24px)}.avatar-workspace{grid-template-columns:1fr}.avatar-stage-wrap canvas{height:430px!important}.avatar-empty{height:430px}.avatar-product-list{grid-template-columns:1fr 1fr;max-height:310px}.avatar-product{align-items:flex-start;flex-direction:column}.avatar-product img{width:100%;height:125px;object-fit:contain}.avatar-product-copy{width:100%}.avatar-product-copy b{white-space:normal;min-height:28px}}
\n      .tryon-shell{min-height:100svh;background:#17120f;color:#f1e8da;font-family:Manrope,Arial,sans-serif;padding-bottom:48px}
      .tryon-shell *{box-sizing:border-box}
      .tryon-header{height:72px;padding:0 clamp(18px,5vw,64px);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #b99a6838}
      .tryon-brand{font:500 28px 'Cormorant Garamond',Georgia;letter-spacing:.28em;color:#f1e8da;text-decoration:none}
      .tryon-link{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:#d7c6aa;text-decoration:none;border:1px solid #b99a6870;border-radius:30px;padding:10px 15px}
      .tryon-hero{text-align:center;padding:46px 18px 28px}
      .tryon-kicker{font-size:9px;letter-spacing:.3em;text-transform:uppercase;color:#c6a978}
      .tryon-hero h1{font:400 clamp(42px,7vw,76px)/.95 'Cormorant Garamond',Georgia;margin:15px 0 12px;color:#f5ecdf}
      .tryon-hero p{font-size:12px;color:#bdb0a0;line-height:1.8;max-width:560px;margin:auto}
      .tryon-layout{width:min(1160px,calc(100% - 36px));margin:22px auto;display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,.85fr);gap:22px;align-items:start}
      .tryon-panel{background:linear-gradient(145deg,#29211b,#1e1915);border:1px solid #b99a6840;border-radius:18px;padding:22px;box-shadow:0 18px 50px #0003}
      .tryon-panel h2{font:400 28px 'Cormorant Garamond',Georgia;margin:0 0 7px;color:#f1e8da}
      .tryon-sub{font-size:10px;color:#b9aa98;line-height:1.7;margin-bottom:17px}
      .tryon-actions{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:14px}
      .tryon-btn{border:1px solid #b99a6880;background:#b99a6818;color:#f0e4d2;border-radius:999px;padding:11px 16px;font:600 10px Manrope;letter-spacing:.08em;cursor:pointer;transition:.25s}
      .tryon-btn:hover{background:#b99a6835;border-color:#e0c18c}
      .tryon-btn.primary{background:#b99a68;color:#1c1510;border-color:#d9bd8b}
      .tryon-btn:disabled{opacity:.45;cursor:not-allowed}
      .tryon-preview{min-height:320px;max-height:560px;display:grid;place-items:center;overflow:hidden;border-radius:13px;background:radial-gradient(ellipse at 50% 30%,#66503b,#2a211a 70%);border:1px solid #b99a6833;position:relative}
      .tryon-preview img{width:100%;height:100%;max-height:560px;object-fit:contain}.tryon-photo-stage{position:relative;width:100%;height:100%;min-height:320px;display:grid;place-items:center}.tryon-photo-stage>.tryon-person{width:100%;height:100%;max-height:560px;object-fit:contain}.tryon-garment-overlay{position:absolute;max-height:82%;object-fit:contain;pointer-events:none}.tryon-adjust{display:grid;gap:9px;margin-top:14px}.tryon-adjust label{display:flex;justify-content:space-between;font-size:10px}.tryon-adjust input{width:100%;accent-color:#b99a68}
      .tryon-preview video{width:100%;max-height:560px;object-fit:contain;transform:scaleX(-1)}
      .tryon-placeholder{text-align:center;padding:32px;color:#d5c4aa}
      .tryon-placeholder .symbol{font:54px 'Cormorant Garamond';color:#c6a978}
      .tryon-placeholder p{font-size:10px;line-height:1.8;max-width:250px;margin:8px auto 0}
      .tryon-file{display:none}
      .tryon-consent{display:flex;gap:9px;align-items:flex-start;margin-top:14px;font-size:10px;line-height:1.7;color:#c5b7a5}
      .tryon-consent input{accent-color:#b99a68;margin-top:2px}
      .tryon-products{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-height:460px;overflow:auto;padding:2px}
      .tryon-product{border:1px solid #b99a6838;background:#211a15;border-radius:12px;padding:8px;text-align:left;color:#f1e8da;cursor:pointer;min-width:0}
      .tryon-product[aria-pressed=true]{border-color:#d9b77c;box-shadow:0 0 0 1px #d9b77c55,0 8px 24px #0003}
      .tryon-product img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:8px;background:#332a22}
      .tryon-product strong{display:block;font-size:10px;margin:8px 2px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .tryon-product span{display:block;font-size:10px;color:#c6a978;margin:0 2px 3px}
      .tryon-result{margin-top:18px}
      .tryon-result h3{font:400 25px 'Cormorant Garamond';margin:0 0 8px;color:#f2e6d4}
      .tryon-result img{width:100%;max-height:600px;object-fit:contain;background:#261e18;border-radius:12px;border:1px solid #b99a6850}
      .tryon-note{font-size:11px;line-height:1.8;color:#d4c2a8;background:#b99a6812;border:1px solid #b99a6840;border-radius:12px;padding:14px;margin-top:12px}
      .tryon-error{font-size:11px;line-height:1.7;color:#ffc2ae;background:#7c30251c;border:1px solid #c56b5555;border-radius:10px;padding:12px;margin:12px 0}
      .tryon-loading{font-size:11px;color:#d9c7ad;text-align:center;padding:14px;letter-spacing:.1em}
      @media(max-width:780px){.tryon-header{height:62px}.tryon-hero{padding:34px 18px 16px}.tryon-layout{grid-template-columns:1fr;width:calc(100% - 24px);gap:14px;margin:14px auto}.tryon-panel{padding:16px}.tryon-preview{min-height:270px}.tryon-products{grid-template-columns:repeat(2,minmax(0,1fr));max-height:400px}.tryon-hero p{font-size:11px}}
    `}</style>
    <header className="tryon-header"><a className="tryon-brand" href="/">AUREVE</a><a className="tryon-link" href="/">Back to Store ↗</a></header>
    <section className="tryon-hero"><div className="tryon-kicker">AUREVE · AI FITTING EXPERIENCE</div><h1>Try it. See yourself.</h1><p>Choose a piece from the collection, add your photo, and position the garment for a free outfit preview.</p></section>
    <AvatarStudio products={products} selected={selected} setSelected={value=>{setSelected(value);setResult("");setStyleNote("");}}/>\n    <section className="tryon-layout">
      <div className="tryon-panel">
        <h2>01 / Your fitting photo</h2><p className="tryon-sub">A clear, full-body front-facing photo in good light gives the best result. You can use your camera or upload a photo.</p>
        <div className="tryon-actions">
          {!cameraOn ? <button className="tryon-btn" onClick={startCamera}>◎ Use camera</button> : <><button className="tryon-btn primary" onClick={capturePhoto}>Capture photo</button><button className="tryon-btn" onClick={stopCamera}>Close camera</button></>}
          <button className="tryon-btn" onClick={() => fileRef.current?.click()}>↑ Upload photo</button>
          <input ref={fileRef} className="tryon-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choosePhoto(e.target.files?.[0])}/>
        </div>
        <div className="tryon-preview">
          {cameraOn ? <video ref={videoRef} autoPlay playsInline muted/> : photo ? <div className="tryon-photo-stage"><img className="tryon-person" src={photo} alt="Your selected fitting photo"/>{previewEnabled && selectedProduct?.image_url && <img className="tryon-garment-overlay" src={selectedProduct.image_url} alt="Garment overlay" style={{width:garmentScale+"%",left:garmentX+"%",top:garmentY+"%",transform:"translate(-50%,-50%)"}}/>}</div> : <div className="tryon-placeholder"><div className="symbol">A</div><div className="tryon-kicker">YOUR PHOTO GOES HERE</div><p>Stand facing the camera with your outfit visible from shoulders to feet.</p></div>}
        </div>
        {photoName && <p className="tryon-sub" style={{margin:'9px 0 0'}}>Selected: {photoName}</p>}
        {error && <div className="tryon-error">{error}</div>}
        <button className="tryon-btn primary" style={{width:'100%',marginTop:16,padding:14}} onClick={generateTryOn} disabled={!photo || !selectedProduct}>{previewEnabled?'↻ Update free preview':'✦ Preview this outfit — Free'}</button>
        {previewEnabled && <div className="tryon-adjust"><label>Garment size <span>{garmentScale}%</span></label><input type="range" min="20" max="100" value={garmentScale} onChange={e=>setGarmentScale(Number(e.target.value))}/><label>Horizontal position <span>{garmentX}%</span></label><input type="range" min="10" max="90" value={garmentX} onChange={e=>setGarmentX(Number(e.target.value))}/><label>Vertical position <span>{garmentY}%</span></label><input type="range" min="10" max="90" value={garmentY} onChange={e=>setGarmentY(Number(e.target.value))}/></div>}
        {styleNote && <div className="tryon-note"><div className="tryon-kicker">FREE PREVIEW</div>{styleNote}</div>}
      </div>
      <div className="tryon-panel">
        <h2>02 / Select your piece</h2><p className="tryon-sub">Choose a product from the live AUREVE catalogue. Transparent-background product images give the cleanest preview.</p>
        {loadingProducts ? <div className="tryon-loading">LOADING COLLECTION…</div> : products.length ? <div className="tryon-products">{products.map(product=><button key={product.id} className="tryon-product" aria-pressed={String(selected)===String(product.id)} onClick={()=>{setSelected(String(product.id));setResult('');setStyleNote('');}}><img src={product.image_url} alt={product.name} loading="lazy"/><strong>{product.name}</strong><span>{formatPrice(product.price)}</span></button>)}</div> : <div className="tryon-error">No product images are available yet. Add product photos in the AUREVE Admin dashboard.</div>}
        {selectedProduct && <div className="tryon-note"><div className="tryon-kicker" style={{marginBottom:6}}>SELECTED PIECE</div><strong>{selectedProduct.name}</strong><div style={{marginTop:4}}>{formatPrice(selectedProduct.price)}</div></div>}
        <p className="tryon-sub" style={{marginTop:16,marginBottom:0}}>Tip: Use a clean product photo showing the garment clearly. The AI preview is for styling inspiration, not a guaranteed size or fit measurement.</p>
      </div>
    </section>
    <footer style={{textAlign:'center',fontSize:9,letterSpacing:'.18em',color:'#9e8e7b',padding:'12px 18px'}}>AUREVE · STYLE IS PERSONAL</footer>
  </main>;
}
