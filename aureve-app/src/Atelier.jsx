import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const GOLD = '#b99a68';
const presets = {
  Front: [0, 1.55, 5.2],
  Side: [5.2, 1.55, 0],
  Back: [0, 1.55, -5.2],
  Detail: [0.2, 2.3, 3.1],
};

function BrassLine({ position, rotation = [0, 0, 0], length = 3 }) {
  return <mesh position={position} rotation={rotation}><cylinderGeometry args={[0.018, 0.018, length, 12]} /><meshStandardMaterial color={GOLD} metalness={0.82} roughness={0.24} /></mesh>;
}

function Room() {
  const mirrorShape = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.72, -1.35); shape.lineTo(-0.72, 0.45);
    shape.quadraticCurveTo(-0.72, 1.35, 0, 1.35);
    shape.quadraticCurveTo(0.72, 1.35, 0.72, 0.45);
    shape.lineTo(0.72, -1.35); shape.closePath();
    return shape;
  }, []);
  return <group>
    <mesh position={[0, 2.2, -3.5]}><boxGeometry args={[9, 5.4, 0.25]} /><meshStandardMaterial color="#9da4a8" metalness={0.88} roughness={0.28} /></mesh>
    <mesh position={[-4.45, 2.2, 0]} rotation={[0, Math.PI / 2, 0]}><boxGeometry args={[7, 5.4, 0.25]} /><meshStandardMaterial color="#737d83" metalness={0.9} roughness={0.25} /></mesh>
    <mesh position={[4.45, 2.2, 0]} rotation={[0, -Math.PI / 2, 0]}><boxGeometry args={[7, 5.4, 0.25]} /><meshStandardMaterial color="#858e93" metalness={0.9} roughness={0.25} /></mesh>
    <mesh position={[0, -0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[9, 7]} /><meshStandardMaterial color="#aeb5b8" metalness={0.82} roughness={0.24} /></mesh>
    {[-3.8, -2.7, -1.6, 1.6, 2.7, 3.8].map((x) => <group key={x}>
      <mesh position={[x, 2.2, -3.34]}><boxGeometry args={[0.055, 5.05, 0.055]} /><meshStandardMaterial color="#c0c6c8" metalness={0.92} roughness={0.22} /></mesh>
      <BrassLine position={[x + 0.12, 2.2, -3.31]} length={5.05} />
    </group>)}
    {[0.65, 1.55, 2.45, 3.35].map((y) => <mesh key={y} position={[0, y, -3.32]}><boxGeometry args={[8.4, 0.035, 0.035]} /><meshStandardMaterial color="#765b3c" metalness={0.55} /></mesh>)}
    <mesh position={[-2.85, 1.85, -3.28]}><shapeGeometry args={[mirrorShape]} /><meshStandardMaterial color="#c8ced0" metalness={0.94} roughness={0.18} side={THREE.DoubleSide} /></mesh>
    <mesh position={[-2.85, 1.85, -3.245]}><shapeGeometry args={[mirrorShape]} /><meshBasicMaterial color="#657178" side={THREE.DoubleSide} /></mesh>
    <mesh position={[-2.85, 1.85, -3.22]}><shapeGeometry args={[mirrorShape]} /><meshBasicMaterial color="#dce3e5" transparent opacity={0.12} side={THREE.DoubleSide} /></mesh>
    <BrassLine position={[-2.85, 0.42, -3.2]} length={2.8} />
    <mesh position={[2.75, 2.15, -3.25]}><boxGeometry args={[1.7, 4.1, 0.08]} /><meshStandardMaterial color="#9da6aa" metalness={0.9} roughness={0.22} /></mesh>
    <mesh position={[2.75, 2.15, -3.19]}><boxGeometry args={[1.55, 3.95, 0.035]} /><meshStandardMaterial color="#727e83" metalness={0.92} roughness={0.2} /></mesh>
    <BrassLine position={[2.75, 4.25, -3.15]} length={1.8} />
    <mesh position={[0, 4.96, -0.8]}><boxGeometry args={[8.9, 0.12, 6.5]} /><meshStandardMaterial color="#778187" metalness={0.9} roughness={0.26} /></mesh>
    <mesh position={[0, 4.89, -0.8]}><boxGeometry args={[8.5, 0.025, 6.1]} /><meshStandardMaterial color="#c0c7ca" metalness={0.94} roughness={0.2} /></mesh>
    <BrassLine position={[0, 4.82, -0.8]} rotation={[0, 0, Math.PI / 2]} length={8.5} />
    <mesh position={[0, -0.08, 0]}><boxGeometry args={[9, 0.18, 7]} /><meshStandardMaterial color="#626d73" metalness={0.88} roughness={0.28} /></mesh>
    <group position={[3.95, 0, -1.3]}>
      {[-0.42, 0, 0.42].map((x) => <mesh key={x} position={[x, 1.8, 0]}><boxGeometry args={[0.24, 3.55, 0.2]} /><meshStandardMaterial color="#9ba4a8" metalness={0.86} roughness={0.3} /></mesh>)}
      <mesh position={[0, 1.8, 0.14]}><boxGeometry args={[1.5, 3.7, 0.06]} /><meshStandardMaterial color="#747e83" metalness={0.9} roughness={0.24} /></mesh>
    </group>
    <mesh position={[-3.85, 0.4, 1.5]}><cylinderGeometry args={[0.3, 0.3, 0.8, 32]} /><meshStandardMaterial color="#9ba4a8" metalness={0.86} roughness={0.28} /></mesh>
    <mesh position={[-3.85, 0.85, 1.5]}><sphereGeometry args={[0.28, 20, 16]} /><meshStandardMaterial color="#9da6aa" metalness={0.8} roughness={0.3} /></mesh>
    <pointLight position={[-2.5, 4.2, 1.8]} intensity={95} distance={8} color="#f4d6a1" />
    <pointLight position={[2.8, 4.2, 0.4]} intensity={85} distance={8} color="#eac58e" />
    <spotLight position={[0, 4.6, 1]} angle={0.55} penumbra={0.7} intensity={95} color="#ffe4bd" castShadow />
  </group>;
}

function Mannequin({ gender, top, bottom, color, modelRotation, autoRotate }) {
  const ref = useRef();
  const feminine = gender === 'Female';
  const skin = '#b99d83';
  const cloth = color;
  const mat = (c, roughness = 0.72) => <meshStandardMaterial color={c} roughness={roughness} />;
  useFrame((state) => {
    if (ref.current) {
      ref.current.position.y = 0.05 + Math.sin(state.clock.elapsedTime * 1.15) * 0.012;
      ref.current.rotation.y = modelRotation + (autoRotate ? state.clock.elapsedTime * 0.8 : 0);
    }
  });
  const limb = (a, b, radius, material, scale = [1,1,1]) => {
    const mid = [(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
    const len = Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
    return <mesh position={mid} scale={scale} rotation={[0,0,Math.atan2(b[0]-a[0],b[1]-a[1])]} castShadow><capsuleGeometry args={[radius,Math.max(.01,len-radius*2),8,16]}/>{material}</mesh>;
  };
  const topColor = top === 'No top' ? skin : cloth;
  const bottomColor = bottom === 'No trousers' ? skin : (bottom === 'Black denim' ? '#17191d' : bottom === 'Stone chinos' ? '#b9aa8e' : '#252c3a');
  return <group ref={ref} position={[0,0.55,0]}>
    {/* head, neck and sculpted upper body */}
    <mesh position={[0,2.88,0]} scale={[.22,.29,.22]} castShadow><sphereGeometry args={[1,32,32]}/>{mat(skin,.48)}</mesh>
    <mesh position={[0,2.57,0]} scale={[.095,.19,.10]}><cylinderGeometry args={[.8,.9,1,24]}/>{mat(skin)}</mesh>
    <mesh position={[0,2.02,0]} scale={[feminine?.39:.48,.57,.245]} castShadow><sphereGeometry args={[1,40,32]}/>{mat(topColor)}</mesh>
    <mesh position={[0,1.48,0]} scale={[feminine?.27:.32,.32,.205]} castShadow><sphereGeometry args={[1,32,24]}/>{mat(topColor)}</mesh>
    <mesh position={[0,1.13,0]} scale={[feminine?.34:.30,.39,.23]} castShadow><sphereGeometry args={[1,32,24]}/>{mat(topColor)}</mesh>
    {/* visible chest, deltoids and six-pack when shirtless */}
    {top === 'No top' && <>
      {[-1,1].map(side=><group key={'pec'+side}>
        <mesh position={[side*.225,2.20,.195]} scale={[.245,.19,.095]} rotation={[0,0,side*-.12]} castShadow><sphereGeometry args={[1,28,20]}/>{mat(skin,.5)}</mesh>
        <mesh position={[side*.13,1.76,.205]} scale={[.105,.115,.065]}><sphereGeometry args={[1,20,16]}/>{mat(skin,.5)}</mesh>
        <mesh position={[side*.13,1.55,.19]} scale={[.105,.11,.06]}><sphereGeometry args={[1,20,16]}/>{mat(skin,.5)}</mesh>
      </group>)}
      <mesh position={[0,1.86,.215]} scale={[.012,.32,.012]}><boxGeometry args={[1,1,1]}/>{mat('#8f7664')}</mesh>
    </>}
    {/* muscular arms */}
    {[-1,1].map(side=><group key={'arm'+side}>
      <mesh position={[side*.49,2.27,0]} scale={[.205,.22,.205]} castShadow><sphereGeometry args={[1,28,20]}/>{mat(topColor)}</mesh>
      {limb([side*.50,2.24,0],[side*.66,1.77,.015],.145,mat(topColor),[1,1.05,1])}
      <mesh position={[side*.66,1.78,.015]} scale={[.14,.16,.14]}><sphereGeometry args={[1,24,18]}/>{mat(topColor)}</mesh>
      {limb([side*.67,1.73,.01],[side*.72,1.25,.06],.105,mat(topColor),[1,1.1,1])}
      <mesh position={[side*.72,1.12,.09]} scale={[.105,.15,.07]}><sphereGeometry args={[1,22,16]}/>{mat(skin)}</mesh>
    </group>)}
    {/* athletic legs */}
    {[-1,1].map(side=><group key={'leg'+side}>
      <mesh position={[side*.17,.99,0]} scale={[.19,.28,.21]} castShadow><sphereGeometry args={[1,28,20]}/>{mat(bottomColor)}</mesh>
      {limb([side*.17,.95,0],[side*.19,.37,.015],.145,mat(bottomColor),[1.08,1,1])}
      <mesh position={[side*.19,.36,.015]} scale={[.12,.13,.13]}><sphereGeometry args={[1,22,16]}/>{mat(bottomColor)}</mesh>
      {limb([side*.19,.32,.02],[side*.19,-.35,.04],.105,mat(bottomColor),[1,1.05,1])}
      <mesh position={[side*.19,-.43,.15]} scale={[.14,.075,.27]}><sphereGeometry args={[1,22,16]}/>{mat('#211a16')}</mesh>
    </group>)}
    {/* garments are layered over the anatomical base */}
    {top !== 'No top' && <group>
      <mesh position={[0,2.04,.015]} scale={[feminine?.405:.50,.59,.27]} castShadow><sphereGeometry args={[1,40,32]}/>{mat(topColor,.82)}</mesh>
      {[-1,1].map(side=><mesh key={side} position={[side*.51,2.16,0]} rotation={[0,0,side*-.16]} scale={[.19,.36,.19]} castShadow><capsuleGeometry args={[1,.18,8,16]}/>{mat(topColor,.82)}</mesh>)}
      {top === 'Tailored jacket' && <><mesh position={[0,2.0,.255]} scale={[.025,.55,.012]}><boxGeometry args={[1,1,1]}/>{mat('#b99a68',.35)}</mesh>{[1.8,1.95,2.1].map(y=><mesh key={y} position={[.12,y,.27]}><sphereGeometry args={[.025,12,10]}/>{mat('#c4a46d',.3)}</mesh>)}</>}
    </group>}
    {bottom !== 'No trousers' && <>
      {[-1,1].map(side=><mesh key={side} position={[side*.17,.87,.01]} scale={[.205,.51,.235]} castShadow><capsuleGeometry args={[1,.05,8,20]}/>{mat(bottomColor,.84)}</mesh>)}
      <mesh position={[0,1.18,.005]} scale={[.34,.22,.24]}><sphereGeometry args={[1,28,20]}/>{mat(bottomColor,.84)}</mesh>
    </>}
    <mesh position={[0,3.17,0]} scale={[.23,.10,.23]}><sphereGeometry args={[1,24,16]}/>{mat('#30241d')}</mesh>
  </group>;
}

function Podium() {
  return <group position={[0, 0.04, 0]}>
    <mesh position={[0, 0.2, 0]} receiveShadow castShadow><cylinderGeometry args={[1.05, 1.1, 0.4, 64]} /><meshStandardMaterial color="#aeb6ba" roughness={0.22} metalness={0.86} /></mesh>
    <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[1.055, 1.055, 0.035, 64]} /><meshStandardMaterial color={GOLD} metalness={0.78} roughness={0.24} /></mesh>
    <mesh position={[0, 0.48, 0]}><cylinderGeometry args={[0.99, 0.99, 0.08, 64]} /><meshStandardMaterial color="#d1d7d9" roughness={0.2} metalness={0.82} /></mesh>
  </group>;
}

function Scene({ gender, autoRotate, preset, setPreset, top, bottom, color, modelRotation }) {
  const controls = useRef();
  useEffect(() => {
    const position = presets[preset] || presets.Front;
    if (controls.current) {
      controls.current.object.position.set(...position);
      controls.current.target.set(0, preset === 'Detail' ? 2.05 : 1.55, 0);
      controls.current.update();
    }
  }, [preset]);
  return <>
    <color attach="background" args={['#19120f']} />
    <fog attach="fog" args={['#19120f', 9, 19]} />
    <ambientLight intensity={0.7} color="#e8d7bd" />
    <Room />
    <Podium />
    <Mannequin gender={gender} top={top} bottom={bottom} color={color} modelRotation={modelRotation} autoRotate={autoRotate} />
    <ContactShadows position={[0, 0.04, 0]} opacity={0.48} scale={5} blur={2.5} far={3} />
    <Environment preset="apartment" />
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.075} enableRotate={false} enablePan={false} enableZoom minDistance={3.2} maxDistance={8.2} target={[0, 1.55, 0]} />
  </>;
}

function Loading() {
  return <Html center><div className="atelier-loader"><span className="atelier-loader-mark">A</span><span>Preparing your atelier</span></div></Html>;
}

export default function Atelier() {
  const [gender, setGender] = useState('Male');
  const [autoRotate, setAutoRotate] = useState(false);
  const [preset, setPreset] = useState('Front');
  const [webgl, setWebgl] = useState(true);
  const [mobilePanel, setMobilePanel] = useState(false);
  const [modelRotation, setModelRotation] = useState(0);
  const [dragX, setDragX] = useState(null);
  const [top, setTop] = useState('Tailored jacket');\n  const [bottom, setBottom] = useState('Classic trousers');\n  const [color, setColor] = useState('#26384b');
  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      setWebgl(Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'))));
    } catch { setWebgl(false); }
  }, []);
  return <main className="atelier-shell">
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Manrope:wght@300;400;500;600&display=swap');
      .atelier-shell{--at-gold:#b99a68;min-height:100svh;background:#19120f;color:#eee4d4;font-family:Manrope,Arial,sans-serif;overflow:hidden}
      .atelier-shell *{box-sizing:border-box}
      .atelier-top{height:76px;padding:0 clamp(18px,4vw,54px);display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #b99a6835;background:#1b1410}
      .atelier-brand{font:500 27px 'Cormorant Garamond',Georgia,serif;letter-spacing:.28em;color:#e9dcc8}
      .atelier-kicker{font-size:9px;letter-spacing:.28em;text-transform:uppercase;color:#b99a68}
      .atelier-glass{border:1px solid #b99a6870;background:linear-gradient(135deg,#ffffff12,#b99a680a);color:#eadcc7;backdrop-filter:blur(16px);border-radius:999px;padding:10px 15px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;transition:.35s}
      .atelier-glass:hover,.atelier-glass[aria-pressed=true]{background:#b99a6826;border-color:#d7b77e;box-shadow:0 0 22px #b99a6822}
      .atelier-stage{height:calc(100svh - 76px);min-height:560px;position:relative}
      .atelier-canvas{position:absolute;inset:0}
      .atelier-label{position:absolute;left:clamp(18px,4vw,54px);top:30px;z-index:2;pointer-events:none}
      .atelier-label h1{font:400 clamp(30px,4vw,54px)/.95 'Cormorant Garamond',Georgia,serif;letter-spacing:-.02em;margin:12px 0;color:#f0e6d6}
      .atelier-label p{font-size:10px;letter-spacing:.18em;color:#c9b99f;text-transform:uppercase}
      .atelier-controls{position:absolute;right:clamp(18px,4vw,54px);top:28px;display:flex;gap:8px;z-index:3;flex-wrap:wrap;justify-content:flex-end;max-width:48%}
      .atelier-bottom{position:absolute;left:clamp(18px,4vw,54px);right:clamp(18px,4vw,54px);bottom:24px;z-index:3;display:flex;align-items:end;justify-content:space-between;gap:16px;pointer-events:none}
      .atelier-bottom>*{pointer-events:auto}
      .atelier-note{font-size:10px;letter-spacing:.13em;color:#bba98f;line-height:1.8}
      .atelier-sheet{display:none}
      .atelier-wardrobe{position:absolute;z-index:3;left:clamp(18px,4vw,54px);top:210px;width:230px;padding:16px;border:1px solid #b99a6855;border-radius:15px;background:#1c1511d9;backdrop-filter:blur(18px);box-shadow:0 15px 40px #0005}
      .atelier-wardrobe h3{font:24px 'Cormorant Garamond';margin:0 0 12px;color:#eadcc7}
      .atelier-wardrobe label{display:block;font-size:9px;letter-spacing:.16em;text-transform:uppercase;color:#b99a68;margin:12px 0 6px}
      .atelier-wardrobe select{width:100%;padding:10px;background:#30231d;color:#eee4d4;border:1px solid #806747;border-radius:8px;font:11px Manrope}
      .atelier-swatches{display:flex;gap:8px;margin-top:9px}
      .atelier-swatch{width:23px;height:23px;border-radius:50%;border:1px solid #ffffff80;cursor:pointer}
      .atelier-swatch[aria-pressed=true]{outline:2px solid #d7b77e;outline-offset:3px}
      @media(max-width:760px){.atelier-wardrobe{top:auto;bottom:75px;left:12px;width:calc(100% - 24px);padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:0 12px}.atelier-wardrobe h3{grid-column:1/-1;font-size:21px;margin-bottom:2px}.atelier-wardrobe label{margin:6px 0}.atelier-wardrobe .atelier-swatches{grid-column:1/-1}}
      .atelier-loader{display:flex;flex-direction:column;align-items:center;gap:14px;color:#eadcc7;font-size:10px;letter-spacing:.18em;text-transform:uppercase;white-space:nowrap}
      .atelier-loader-mark{width:54px;height:54px;border:1px solid #b99a68;border-radius:50%;display:grid;place-items:center;font:28px 'Cormorant Garamond';animation:atelierPulse 1.4s ease-in-out infinite}
      @keyframes atelierPulse{50%{box-shadow:0 0 30px #b99a6850;opacity:.65}}
      .atelier-fallback{position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 35%,#59402c,#19120f 70%)}
      .atelier-fallback-card{max-width:520px;text-align:center;padding:28px;border:1px solid #b99a6860;background:#211813e8;border-radius:18px}
      .atelier-2d-figure{height:240px;width:180px;margin:18px auto 10px;position:relative;display:flex;align-items:center;flex-direction:column;filter:drop-shadow(0 10px 18px #0008)}
      .atelier-2d-head{width:42px;height:48px;border-radius:48% 48% 44% 44%;background:linear-gradient(120deg,#d2c3ad,#8c7c69);border:1px solid #e5d6c2}
      .atelier-2d-neck{height:17px;width:18px;background:#b7a58e}
      .atelier-2d-body{height:94px;width:92px;background:linear-gradient(110deg,#d6c8b4,#8c7c69);clip-path:polygon(22% 0,78% 0,100% 23%,84% 100%,16% 100%,0 23%);border:1px solid #e5d6c2}
      .atelier-2d-arms{position:absolute;top:65px;width:154px;height:22px;border-radius:30px;background:linear-gradient(90deg,#9e8b76,#d2c3ad,#9e8b76);transform:rotate(7deg)}
      .atelier-2d-legs{display:flex;gap:9px;margin-top:-1px}
      .atelier-2d-legs span{width:31px;height:82px;border-radius:4px 4px 9px 9px;background:linear-gradient(90deg,#897966,#d2c3ad,#897966)}
      .atelier-fallback-card h2{font:36px 'Cormorant Garamond';margin:0 0 10px;color:#eadcc7}
      @media(max-width:760px){.atelier-top{height:62px}.atelier-brand{font-size:23px}.atelier-stage{height:calc(100svh - 62px);min-height:520px}.atelier-label{top:18px}.atelier-label h1{font-size:34px}.atelier-controls{top:auto;bottom:118px;left:12px;right:12px;max-width:none;justify-content:center}.atelier-controls .atelier-glass{padding:9px 11px;font-size:9px}.atelier-bottom{left:16px;right:16px;bottom:18px;align-items:end}.atelier-note{font-size:9px;max-width:190px}.atelier-sheet{display:block;position:absolute;bottom:0;left:0;right:0;z-index:4;padding:14px 18px calc(16px + env(safe-area-inset-bottom));background:linear-gradient(180deg,#211813e8,#17110ff7);border-top:1px solid #b99a6855;border-radius:22px 22px 0 0;transform:translateY(calc(100% - 54px));transition:transform .4s}.atelier-sheet.open{transform:translateY(0)}.atelier-sheet button{color:#eadcc7}.atelier-bottom{bottom:72px}.atelier-label p{font-size:8px}}
      @media(prefers-reduced-motion:reduce){.atelier-glass,.atelier-sheet{transition:none}}
    `}</style>
    <header className="atelier-top">
      <a href="/" className="atelier-brand" style={{textDecoration:'none'}}>AUREVE</a>
      <span className="atelier-kicker">The Art of Timeless Dressing</span>
      <a href="/" className="atelier-glass" style={{textDecoration:'none'}}>Exit Atelier ↗</a>
    </header>
    <section className="atelier-stage" aria-label="AUREVE three-dimensional fitting room">
      <div className="atelier-canvas" onPointerDown={e=>{if(e.button===0)setDragX(e.clientX)}} onPointerUp={()=>setDragX(null)} onPointerCancel={()=>setDragX(null)} onPointerLeave={()=>setDragX(null)} onPointerMove={e=>{if(dragX!==null){setModelRotation(v=>v+(e.clientX-dragX)*0.012);setDragX(e.clientX)}}} style={{cursor:dragX!==null?'grabbing':'grab',touchAction:'pan-y'}}>
        {webgl ? <Canvas shadows camera={{ position: presets.Front, fov: 37 }} dpr={[1, 1.6]}>
          <Suspense fallback={<Loading />}><Scene gender={gender} autoRotate={autoRotate} preset={preset} setPreset={setPreset} top={top} bottom={bottom} color={color} modelRotation={modelRotation} /></Suspense>
        </Canvas> : <div className="atelier-fallback"><div className="atelier-fallback-card"><p className="atelier-kicker">AUREVE · 2D PREVIEW</p><div className="atelier-2d-figure" role="img" aria-label="2D placeholder mannequin"><span className="atelier-2d-head"/><span className="atelier-2d-neck"/><span className="atelier-2d-arms"/><span className="atelier-2d-body"/><span className="atelier-2d-legs"><i/><i/></span></div><h2>Your fitting room awaits</h2><p>WebGL is unavailable, so this lightweight 2D mannequin preview is shown instead.</p></div></div>}
      </div>
      <div className="atelier-label"><p>STAINLESS STEEL FITTING ROOM · PHASE 01</p><h1>Make Your<br/><i>Own Style.</i></h1><p>BRUSHED STEEL · CHROME · AUREVE</p></div>
      <aside className="atelier-wardrobe" aria-label="Wardrobe selector">
        <h3>Wardrobe rail</h3>
        <div><label htmlFor="at-top">Top</label><select id="at-top" value={top} onChange={e=>setTop(e.target.value)}><option>Tailored jacket</option><option>Classic shirt</option><option>Minimal tee</option><option>No top</option></select></div>
        <div><label htmlFor="at-bottom">Bottom</label><select id="at-bottom" value={bottom} onChange={e=>setBottom(e.target.value)}><option>Classic trousers</option><option>Black denim</option><option>Stone chinos</option><option>No trousers</option></select></div>
        <label>Fabric colour</label><div className="atelier-swatches">{['#26384b','#17191d','#8a2927','#d0c2a7','#59604b'].map(c=><button key={c} className="atelier-swatch" style={{background:c}} aria-label={'Select fabric colour '+c} aria-pressed={color===c} onClick={()=>setColor(c)}/>)}</div>
      </aside>
      <div className="atelier-controls" aria-label="Fitting room controls">
        <button className="atelier-glass" onClick={() => setGender(g => g === 'Male' ? 'Female' : 'Male')} aria-label="Switch mannequin model">Model · {gender}</button>
        {Object.keys(presets).map(name => <button key={name} className="atelier-glass" aria-pressed={preset === name} onClick={() => setPreset(name)}>{name}</button>)}
        <button className="atelier-glass" aria-pressed={autoRotate} onClick={() => setAutoRotate(v => !v)}>{autoRotate ? 'Pause turn' : 'Auto rotate'}</button>
      </div>
      <div className="atelier-bottom"><div className="atelier-note">DRAG TO ROTATE PERSON · SCROLL TO ZOOM<br/>ANATOMICAL 3D PREVIEW · WARDROBE SELECTOR</div><div className="atelier-kicker">AUREVE / ATELIER 001</div></div>
      <div className={`atelier-sheet ${mobilePanel ? 'open' : ''}`}>
        <button onClick={() => setMobilePanel(v => !v)} className="atelier-glass" style={{width:'100%'}} aria-expanded={mobilePanel}>Phase 01 · Room & Model {mobilePanel ? '−' : '+'}</button>
        {mobilePanel && <p style={{fontSize:11,lineHeight:1.8,color:'#c9b99f',marginTop:12}}>Drag left or right to rotate only the person through a full 360°. The steel room stays fixed. Scroll to zoom.</p>}
      </div>
    </section>
  </main>;
}
