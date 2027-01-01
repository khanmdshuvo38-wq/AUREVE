import { useEffect, useRef, useState } from 'react';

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
  const [consent, setConsent] = useState(false);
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
  async function generateTryOn() {
    if (!photo) return setError('First take a photo or upload a full-body picture.');
    if (!selectedProduct?.image_url) return setError('Choose a product with an image.');
    if (!consent) return setError('Please confirm that you agree to send these two images to the AI fitting provider for processing.');
    setBusy(true);
    setError('');
    setResult('');
    setStyleNote('');
    try {
      let garmentImage = selectedProduct.image_url;
      if (garmentImage.startsWith('data:')) garmentImage = await makeImageData(await (await fetch(garmentImage)).blob());
      const response = await fetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ personImage: photo, garmentImage })
      });
      const job = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(job.error || 'AI fitting could not be started.');
      for (let attempt = 0; attempt < 150; attempt += 1) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        const statusResponse = await fetch('/api/try-on?predictionId=' + encodeURIComponent(job.predictionId) + '&stylePredictionId=' + encodeURIComponent(job.stylePredictionId || ''));
        const status = await statusResponse.json().catch(() => ({}));
        if (!statusResponse.ok) throw new Error(status.error || 'Could not check the AI fitting status.');
        if (status.error) throw new Error(status.error);
        if (status.done) {
          setResult(status.imageUrl);
          setStyleNote(status.styleNote || 'The AI preview is ready. Check the colour in natural daylight too; screens and lighting can change how shades appear.');
          return;
        }
      }
      throw new Error('This fitting is taking longer than expected. Please try again in a moment.');
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  }

  return <main className="tryon-shell">
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Manrope:wght@300;400;500;600;700&display=swap');
      .tryon-shell{min-height:100svh;background:#17120f;color:#f1e8da;font-family:Manrope,Arial,sans-serif;padding-bottom:48px}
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
      .tryon-preview img{width:100%;height:100%;max-height:560px;object-fit:contain}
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
    <section className="tryon-hero"><div className="tryon-kicker">AUREVE · AI FITTING EXPERIENCE</div><h1>Try it. See yourself.</h1><p>Choose a piece from the collection, add your photo, and let AI create a personal styling preview.</p></section>
    <section className="tryon-layout">
      <div className="tryon-panel">
        <h2>01 / Your fitting photo</h2><p className="tryon-sub">A clear, full-body front-facing photo in good light gives the best result. You can use your camera or upload a photo.</p>
        <div className="tryon-actions">
          {!cameraOn ? <button className="tryon-btn" onClick={startCamera}>◎ Use camera</button> : <><button className="tryon-btn primary" onClick={capturePhoto}>Capture photo</button><button className="tryon-btn" onClick={stopCamera}>Close camera</button></>}
          <button className="tryon-btn" onClick={() => fileRef.current?.click()}>↑ Upload photo</button>
          <input ref={fileRef} className="tryon-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choosePhoto(e.target.files?.[0])}/>
        </div>
        <div className="tryon-preview">
          {cameraOn ? <video ref={videoRef} autoPlay playsInline muted/> : photo ? <img src={photo} alt="Your selected fitting photo"/> : <div className="tryon-placeholder"><div className="symbol">A</div><div className="tryon-kicker">YOUR PHOTO GOES HERE</div><p>Stand facing the camera with your outfit visible from shoulders to feet.</p></div>}
        </div>
        {photoName && <p className="tryon-sub" style={{margin:'9px 0 0'}}>Selected: {photoName}</p>}
        <label className="tryon-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I agree to send my photo and the selected product image to Replicate for AI processing. Images may be processed by the provider; do not upload someone else's photo without permission.</span></label>
        {error && <div className="tryon-error">{error}</div>}
        <button className="tryon-btn primary" style={{width:'100%',marginTop:16,padding:14}} onClick={generateTryOn} disabled={busy || !photo || !selectedProduct}>{busy?'Creating your AI fitting…':'✦ Generate my try-on'}</button>
        {busy && <div className="tryon-loading">AI IS PREPARING YOUR LOOK · PLEASE WAIT</div>}
        {result && <div className="tryon-result"><h3>Your AUREVE look</h3><img src={result} alt="AI virtual try-on result"/><a className="tryon-btn" style={{display:'inline-block',marginTop:12,textDecoration:'none'}} href={result} target="_blank" rel="noreferrer">Open full image ↗</a>{styleNote && <div className="tryon-note"><div className="tryon-kicker" style={{marginBottom:7}}>AI STYLE NOTE</div>{styleNote}</div>}</div>}
      </div>
      <div className="tryon-panel">
        <h2>02 / Select your piece</h2><p className="tryon-sub">Choose a product from the live AUREVE catalogue. The selected product image will be used as the garment reference.</p>
        {loadingProducts ? <div className="tryon-loading">LOADING COLLECTION…</div> : products.length ? <div className="tryon-products">{products.map(product=><button key={product.id} className="tryon-product" aria-pressed={String(selected)===String(product.id)} onClick={()=>{setSelected(String(product.id));setResult('');setStyleNote('');}}><img src={product.image_url} alt={product.name} loading="lazy"/><strong>{product.name}</strong><span>{formatPrice(product.price)}</span></button>)}</div> : <div className="tryon-error">No product images are available yet. Add product photos in the AUREVE Admin dashboard.</div>}
        {selectedProduct && <div className="tryon-note"><div className="tryon-kicker" style={{marginBottom:6}}>SELECTED PIECE</div><strong>{selectedProduct.name}</strong><div style={{marginTop:4}}>{formatPrice(selectedProduct.price)}</div></div>}
        <p className="tryon-sub" style={{marginTop:16,marginBottom:0}}>Tip: Use a clean product photo showing the garment clearly. The AI preview is for styling inspiration, not a guaranteed size or fit measurement.</p>
      </div>
    </section>
    <footer style={{textAlign:'center',fontSize:9,letterSpacing:'.18em',color:'#9e8e7b',padding:'12px 18px'}}>AUREVE · STYLE IS PERSONAL</footer>
  </main>;
}
