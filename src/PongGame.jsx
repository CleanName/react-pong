import React, { useRef, useEffect, useState } from 'react';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const reflect = (y, h) => { const period = 2 * h; let m = ((y % period) + period) % period; return m <= h ? m : period - m; };
const roundRect = (ctx, x, y, w, h, r) => { if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); return; } r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill(); };
const strokeRoundRect = (ctx, x, y, w, h, r) => { if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke(); return; } r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.stroke(); };
const clampSpeed = (vx, vy, max = 1200) => { const sp = Math.hypot(vx, vy); return sp > max ? [vx * max / sp, vy * max / sp] : [vx, vy]; };

const PALETTES = {
  dark:  { bg:'#0b1220', mid:'#2b3a59', fg:'#e2e8f0', score:'#94a3b8', label:'#cbd5e1', card:'rgba(17,24,39,0.92)', cardText:'#e5e7eb', border:'#334155', button:'#1f2937', buttonText:'#e5e7eb' },
  light: { bg:'#f8fafc', mid:'#cbd5e1', fg:'#0f172a', score:'#334155', label:'#1f2937', card:'rgba(255,255,255,0.96)', cardText:'#0f172a', border:'#cbd5e1', button:'#eef2f7', buttonText:'#0f172a' },
  neon:  { bg:'#0a0b14', mid:'#223', fg:'#c6ff00', score:'#8be9fd', label:'#ff79c6', card:'rgba(10,11,20,0.94)', cardText:'#e9e9ff', border:'#364152', button:'#111827', buttonText:'#e9e9ff' },
  solar: { bg:'#fdf6e3', mid:'#e7d9b6', fg:'#073642', score:'#586e75', label:'#657b83', card:'rgba(253,246,227,0.96)', cardText:'#073642', border:'#e7d9b6', button:'#eee8d5', buttonText:'#073642' },
  retro: { bg:'#1b1b1b', mid:'#3a3a3a', fg:'#39ff14', score:'#ffd166', label:'#06d6a0', card:'rgba(20,20,20,0.94)', cardText:'#e0ffe0', border:'#3a3a3a', button:'#242424', buttonText:'#e0ffe0' },
  ocean: { bg:'#061a24', mid:'#134b5f', fg:'#8ad8ff', score:'#a0e7ff', label:'#c8f1ff', card:'rgba(6,26,36,0.94)', cardText:'#dff7ff', border:'#155e75', button:'#0b2936', buttonText:'#dff7ff' },
  synthwave: { bg:'#140018', mid:'#3b1140', fg:'#ff71ce', score:'#01cdfe', label:'#b967ff', card:'rgba(20,0,24,0.94)', cardText:'#ffe6ff', border:'#5a1b66', button:'#2a0b31', buttonText:'#ffe6ff' },
  forest: { bg:'#0e1a12', mid:'#1f3b2a', fg:'#b7e4c7', score:'#95d5b2', label:'#cde7d8', card:'rgba(14,26,18,0.94)', cardText:'#e9fff3', border:'#2a5a3f', button:'#153222', buttonText:'#e9fff3' },
  mono: { bg:'#0e0e10', mid:'#2a2a2e', fg:'#e5e5e7', score:'#c7c7cb', label:'#b3b3b7', card:'rgba(14,14,16,0.94)', cardText:'#f1f1f3', border:'#2a2a2e', button:'#1a1a1d', buttonText:'#f1f1f3' },
  vaporwave: { bg:'#1a0033', mid:'#3a2566', fg:'#ff77e9', score:'#8be9fd', label:'#ffd1ff', card:'rgba(26,0,51,0.94)', cardText:'#ffe9ff', border:'#4a2d7a', button:'#2a0d4a', buttonText:'#ffe9ff' },
};

const DIFF = {
  Easy:   { react:0.22, reactJit:0.10, noise:14, missChance:0.10, maxAy:3000, homeBias:0.56, noiseIntervalMs:260, noiseSmooth:16 },
  Medium: { react:0.12, reactJit:0.05, noise:6,  missChance:0.00, maxAy:5000, homeBias:0.50, noiseIntervalMs:180, noiseSmooth:12 },
  Hard:   { react:0.05, reactJit:0.00, noise:2,  missChance:0.00, maxAy:8000, homeBias:0.46, noiseIntervalMs:180, noiseSmooth:12 },
};

const SPEED_CAP = { Easy: 900, Medium: 1100, Hard: 1350 };

export default function PongGame(){
  const canvasRef = useRef(null); const rafRef = useRef(0); const gameBoxRef = useRef(null);
  const [showMenu,setShowMenu] = useState(true); const [running,setRunning] = useState(false);
  const [singlePlayer,setSinglePlayer] = useState(true); const [difficulty,setDifficulty] = useState('Medium');
  const [targetPoints,setTargetPoints] = useState(11); const [playToSel,setPlayToSel] = useState('11'); const [customTarget,setCustomTarget] = useState(21);
  const [score,setScore] = useState({left:0,right:0}); const scoreRef = useRef({left:0,right:0});
  const [speedScale,setSpeedScale] = useState(1); const hasStartedRef = useRef(false);
  const [theme,setTheme] = useState('dark'); const prevThemeRef = useRef('dark'); const allThemeFG = useRef(Object.values(PALETTES).map(p=>p.fg));
  const [softFS,setSoftFS] = useState(false); const [fsActive,setFsActive] = useState(false);
  const isFS = fsActive || softFS;
  const [leftColor,setLeftColor] = useState('__DEFAULT__'); const [rightColor,setRightColor] = useState('__DEFAULT__'); const [ballColor,setBallColor] = useState('__DEFAULT__'); const [leftArrowColor,setLeftArrowColor] = useState('__DEFAULT_ARROW__'); const [rightArrowColor,setRightArrowColor] = useState('__DEFAULT_ARROW__');
  const [picker,setPicker] = useState({open:false,target:'',x:0,y:0}); const [recentColors,setRecentColors] = useState([]);
  const [pickerDrag,setPickerDrag] = useState({dragging:false, ox:0, oy:0});
  const lastRecentRef = useRef(''); const lastColorBeepRef = useRef(0);
  const audioRef = useRef(null);
  const waveForTheme = (t)=>({dark:'triangle',light:'sine',neon:'square',solar:'sine',retro:'square',ocean:'triangle',synthwave:'sawtooth',forest:'sine',mono:'triangle',vaporwave:'sine'})[t]||'square';
  const volumeForTheme = (t)=>({retro:0.16,synthwave:0.12,neon:0.14,dark:0.12,light:0.10,solar:0.10,ocean:0.12,forest:0.11,mono:0.12,vaporwave:0.10})[t]||0.12;
  const accentForTheme = (t)=>({
    dark:'#22d3ee', light:'#2563eb', neon:'#ff79c6', solar:'#b58900', retro:'#ffd166', ocean:'#38bdf8', synthwave:'#ff71ce', forest:'#22c55e', mono:'#9ca3af', vaporwave:'#b967ff'
  })[t]||'#22d3ee';
  const ensureAudio = () => { if (!audioRef.current){ const Ctx = window.AudioContext||window.webkitAudioContext; if (!Ctx) return; audioRef.current = new Ctx(); } if (audioRef.current.state==='suspended') audioRef.current.resume(); };
  const beep = (freq=440, dur=0.06) => { const ctx = audioRef.current; if (!ctx) return; const o=ctx.createOscillator(), g=ctx.createGain(); o.type=waveForTheme(theme); o.frequency.value=freq; g.gain.value=volumeForTheme(theme); o.connect(g).connect(ctx.destination); const t=ctx.currentTime; g.gain.setValueAtTime(g.gain.value,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.start(t); o.stop(t+dur+0.02); };
  const clickBeep = () => beep(260,0.04); const tick = () => beep(700,0.03); const scoreSnd = () => beep(180,0.12); const serveSnd = () => beep(460,0.06);
  const winSnd = () => { beep(660,0.08); setTimeout(()=>beep(880,0.12),60); setTimeout(()=>beep(990,0.16),140); };

  const stateRef = useRef({ w:800,h:500,paddleW:12,paddleH:90,paddleMargin:18, ballSize:14,
    leftY:205,rightY:205,rightVy:0, aiTargetCenter:250, ballX:400,ballY:250, ballVX:0,ballVY:0,
    keys:{w:false,s:false,ArrowUp:false,ArrowDown:false}, lastTime:0, countdownMs:0,countdownMsg:'', pendingServeRight:true,
    aiNoiseTimer:0,aiNoiseOffset:0,aiNoiseTarget:0, gameOver:false,winner:'', uiHover:'', ringOffset:0, leftVy:0, prevLeftY:205, prevRightY:205, lastTick:-1,
    ballSpin:0, particles:[], scoreFlashL:0, scoreFlashR:0,
    serveArrowAlpha: 0, serveArrowSide: 'right',
  });

  useEffect(()=>{ const prev = prevThemeRef.current; const nextFG = PALETTES[theme]?.fg; const fgSet = new Set(allThemeFG.current);
    setLeftColor(c => (c==='__DEFAULT__' || c===PALETTES[prev]?.fg || fgSet.has(c)) ? (nextFG||c) : c);
    setRightColor(c => (c==='__DEFAULT__' || c===PALETTES[prev]?.fg || fgSet.has(c)) ? (nextFG||c) : c);
    setBallColor(c => (c==='__DEFAULT__' || c===PALETTES[prev]?.fg || fgSet.has(c)) ? (nextFG||c) : c);
    const nextAccent = accentForTheme(theme);
    setLeftArrowColor(c => (c==='__DEFAULT_ARROW__') ? nextAccent : c);
    setRightArrowColor(c => (c==='__DEFAULT_ARROW__') ? nextAccent : c);
    prevThemeRef.current = theme;
  },[theme]);

  useEffect(()=>{ const onFs=()=>setFsActive(!!document.fullscreenElement||softFS); document.addEventListener('fullscreenchange',onFs); return ()=>document.removeEventListener('fullscreenchange',onFs); },[softFS]);

  useEffect(()=>{
    const resize=()=>{ const c=canvasRef.current; if(!c) return; const p=c.parentElement; if(!p) return; const rect=p.getBoundingClientRect(); const maxW=rect.width,maxH=rect.height; const ar=stateRef.current.w/stateRef.current.h;
      let cw=maxW, ch=cw/ar; if(ch>maxH){ ch=maxH; cw=ch*ar; }
      const inFS=!!document.fullscreenElement||softFS; if(!inFS && ch>600){ ch=600; cw=ch*ar; }
      c.width=cw; c.height=ch;
    };
    resize();
    const canvas=canvasRef.current; const onMove=(e)=>{ if(!canvas) return; const rect=canvas.getBoundingClientRect(); const s=stateRef.current; const x=(e.clientX-rect.left)*(s.w/canvas.width), y=(e.clientY-rect.top)*(s.h/canvas.height); const leftRect={x:s.paddleMargin,y:s.leftY,w:s.paddleW,h:s.paddleH}; const rightRect={x:s.w-s.paddleMargin-s.paddleW,y:s.rightY,w:s.paddleW,h:s.paddleH}; const r=s.ballSize/2, bcX=s.ballX+r, bcY=s.ballY+r; const inRect=(x,y,rc)=>x>=rc.x&&x<=rc.x+rc.w&&y>=rc.y&&y<=rc.y+rc.h; const d2=(x1,y1,x2,y2)=>(x1-x2)**2+(y1-y2)**2; let hover=''; const allowEdit=(!running)||s.countdownMs>0||s.gameOver||!hasStartedRef.current; if(!showMenu&&allowEdit){ if(inRect(x,y,leftRect)) hover='left'; else if(inRect(x,y,rightRect)) hover='right'; else if(d2(x,y,bcX,bcY)<=r*r) hover='ball'; } s.uiHover=hover; };
    const onLeave=()=>{ stateRef.current.uiHover=''; };
    canvas&&canvas.addEventListener('mousemove',onMove); canvas&&canvas.addEventListener('mouseleave',onLeave); window.addEventListener('resize',resize);
    return ()=>{ window.removeEventListener('resize',resize); canvas&&canvas.removeEventListener('mousemove',onMove); canvas&&canvas.removeEventListener('mouseleave',onLeave); };
  },[showMenu,running,softFS,theme]);

  const centerPaddlesAndBall=()=>{ const s=stateRef.current; s.leftY=s.h/2-s.paddleH/2; s.rightY=s.leftY; s.rightVy=0; s.aiTargetCenter=s.h/2; s.ballX=s.w/2-s.ballSize/2; s.ballY=s.h/2-s.ballSize/2; s.ballVX=0; s.ballVY=0; s.ballSpin=0; };
  useEffect(()=>{ centerPaddlesAndBall(); },[]);

  useEffect(()=>{
    const onKeyDown=(e)=>{ if(['w','s','ArrowUp','ArrowDown'].includes(e.key)){ e.preventDefault(); stateRef.current.keys[e.key]=true; ensureAudio(); }
      if(e.code==='Space'||e.key===' '){ e.preventDefault(); ensureAudio(); clickBeep(); if(!showMenu){ const s=stateRef.current; if(s.gameOver){ reset(); s.pendingServeRight=Math.random()<0.5; startCountdown(5000,'Game starts in',s.pendingServeRight); hasStartedRef.current=true; setRunning(true); setShowMenu(false); } else if(!hasStartedRef.current){ s.pendingServeRight=Math.random()<0.5; startCountdown(5000,'Game starts in',s.pendingServeRight); hasStartedRef.current=true; if(!running) setRunning(true); } } }
      if(e.key==='Escape'){ if(hasStartedRef.current&&!showMenu){ ensureAudio(); setRunning(r=>!r); clickBeep(); } }
      if(e.key.toLowerCase()==='r'){ ensureAudio(); clickBeep(); reset(); }
      if(e.key.toLowerCase()==='f'){ ensureAudio(); clickBeep(); toggleFullscreen(); }
    };
    const onKeyUp=(e)=>{ if(['w','s','ArrowUp','ArrowDown'].includes(e.key)){ e.preventDefault(); stateRef.current.keys[e.key]=false; } };
    window.addEventListener('keydown',onKeyDown,{passive:false}); window.addEventListener('keyup',onKeyUp);
    return ()=>{ window.removeEventListener('keydown',onKeyDown); window.removeEventListener('keyup',onKeyUp); };
  },[showMenu,running]);

  useEffect(()=>{ const loop=(t)=>{ const c=canvasRef.current; if(!c) return; const ctx=c.getContext('2d'); const s=stateRef.current; if(!s.lastTime) s.lastTime=t; const dt=Math.min((t-s.lastTime)/1000,0.033)*speedScale; s.lastTime=t; s.ringOffset=(s.ringOffset||0)+6*dt; if(running&&!showMenu) update(dt,s,singlePlayer); render(ctx,s); rafRef.current=requestAnimationFrame(loop); }; rafRef.current=requestAnimationFrame(loop); return ()=>cancelAnimationFrame(rafRef.current); },[running,singlePlayer,speedScale,difficulty,targetPoints,showMenu,theme,leftColor,rightColor,ballColor,leftArrowColor,rightArrowColor]);

  const commitRecent=(val)=>{ if(!val||val===lastRecentRef.current) return; lastRecentRef.current=val; setRecentColors(arr=>[val,...arr.filter(c=>c!==val)].slice(0,8)); };
  const reset=()=>{ const s=stateRef.current; centerPaddlesAndBall(); s.countdownMs=0; s.countdownMsg=''; s.gameOver=false; s.winner=''; s.particles=[]; hasStartedRef.current=false; scoreRef.current={left:0,right:0}; setScore({left:0,right:0}); setShowMenu(true); setRunning(false); s.serveArrowAlpha = 0; };
  const serve=(toRight)=>{ const s=stateRef.current; s.ballX=s.w/2; s.ballY=s.h/2; s.ballVX=(260+Math.random()*60)*(toRight?1:-1); s.ballVY=(140+Math.random()*100)*(Math.random()<0.5?-1:1); s.ballSpin=0; };
  const startCountdown=(ms,msg,toRight)=>{ const s=stateRef.current; s.countdownMs=ms; s.countdownMsg=msg; s.pendingServeRight=toRight; s.lastTick=-1; s.particles=[]; centerPaddlesAndBall(); s.serveArrowSide = toRight ? 'right' : 'left'; s.serveArrowAlpha = 0; };
  const scheduleNextRound=(toRight)=>startCountdown(3000,'Round starts in',toRight);
  const endGame=(winner)=>{ const s=stateRef.current; s.gameOver=true; s.winner=winner; s.countdownMs=0; s.countdownMsg=''; s.particles=[]; centerPaddlesAndBall(); ensureAudio(); winSnd(); setRunning(false); };

  const pal = PALETTES[theme]||PALETTES.dark;
  const toggleFullscreen=async()=>{ const el=gameBoxRef.current; if(!el) return; try{ if(!document.fullscreenElement){ if(el.requestFullscreen) await el.requestFullscreen(); else setSoftFS(v=>!v); } else { if(document.exitFullscreen) await document.exitFullscreen(); setSoftFS(false); } } catch{ setSoftFS(v=>!v); } };

  const update=(dt,s,single)=>{
    if(s.gameOver) return;
    if(s.countdownMs>0){
      if (s.countdownMs < 900) {
        s.serveArrowSide = s.pendingServeRight ? 'right' : 'left';
        s.serveArrowAlpha = Math.min(1, s.serveArrowAlpha + dt*2.8);
      }
      s.countdownMs-=dt*1000;
      if(s.countdownMs<=0){
        s.countdownMs=0; s.lastTick=-1; serve(s.pendingServeRight);
        s.serveArrowAlpha = Math.max(s.serveArrowAlpha, 1);
        ensureAudio(); serveSnd();
      } else {
        const curSec=Math.ceil(s.countdownMs/1000);
        if(curSec!==s.lastTick){ s.lastTick=curSec; ensureAudio(); tick(); }
        return;
      }
    }
    if(!hasStartedRef.current && s.countdownMs===0 && !s.gameOver && !showMenu){ s.ballX=s.w/2-s.ballSize/2; s.ballY=s.h/2-s.ballSize/2; s.ballVX=0; s.ballVY=0; }

    const paddleSpeed=340; { const up=!!s.keys.w || (single && !!s.keys.ArrowUp); const down=!!s.keys.s || (single && !!s.keys.ArrowDown); const dir=(down?1:0)-(up?1:0); s.leftY+=dir*paddleSpeed*dt; }

    if(!single){ if(s.keys.ArrowUp) s.rightY-=paddleSpeed*dt; if(s.keys.ArrowDown) s.rightY+=paddleSpeed*dt; }
    else {
      const base=DIFF[difficulty]||DIFF.Medium; const lead  = Math.max(0, (scoreRef.current.left  - scoreRef.current.right)); const trail = Math.max(0, (scoreRef.current.right - scoreRef.current.left)); const harden = Math.min(1, lead/5), ease = Math.min(1, trail/5);
      const params = { react: base.react * (1 - 0.5*harden + 0.2*ease), reactJit: base.reactJit * (1 - 0.6*harden + 0.1*ease), noise: base.noise * (1 - 0.8*harden + 0.2*ease), missChance: Math.max(0, base.missChance - 0.15*harden + 0.05*ease), maxAy: base.maxAy * (1 + 0.5*harden - 0.2*ease), homeBias: clamp(base.homeBias + (0.02*ease - 0.04*harden), 0.4, 0.6), noiseIntervalMs: base.noiseIntervalMs, noiseSmooth: base.noiseSmooth };
      const rightX=s.w-s.paddleMargin-s.paddleW; const ballFrontX=s.ballX+s.ballSize; const engaged=(s.ballVX>0)&&(ballFrontX>=s.w/2);
      s.aiNoiseTimer+=dt*1000; if(s.aiNoiseTimer>=params.noiseIntervalMs){ s.aiNoiseTimer=0; const amp=params.noise; s.aiNoiseTarget=amp?(Math.random()*2-1)*amp:0; } const noiseAlpha=1-Math.exp(-(params.noiseSmooth||10)*dt); s.aiNoiseOffset+=(s.aiNoiseTarget-s.aiNoiseOffset)*noiseAlpha;
      let targetCenterRaw; if(engaged){ const distanceX=rightX-ballFrontX; let tHit=distanceX/Math.max(1,Math.abs(s.ballVX))+params.react+(Math.random()*2-1)*params.reactJit; tHit=Math.max(0,tHit); const yCenter=s.ballY+s.ballSize/2; targetCenterRaw=reflect(yCenter+s.ballVY*tHit,s.h)+s.aiNoiseOffset; } else targetCenterRaw=s.h*(params.homeBias||0.5);
      const alpha=1-Math.exp(-14*dt); s.aiTargetCenter+= (targetCenterRaw-s.aiTargetCenter)*alpha; const targetCenter=clamp(s.aiTargetCenter, s.paddleH/2, s.h-s.paddleH/2);
      const curCenter=s.rightY+s.paddleH/2; const error=targetCenter-curCenter; const k=46; const aiMaxVy=340*(1+0.25*harden-0.1*ease); let desiredVy=error*k+0.15*s.ballVY-0.35*s.rightVy; desiredVy=clamp(desiredVy,-aiMaxVy,aiMaxVy); const maxDelta=(params.maxAy||5000)*dt; const delta=clamp(desiredVy-s.rightVy,-maxDelta,maxDelta); s.rightVy+=delta; s.rightY+=s.rightVy*dt;
    }

    s.leftY=Math.max(0,Math.min(s.h-s.paddleH,s.leftY)); s.rightY=Math.max(0,Math.min(s.h-s.paddleH,s.rightY));
    s.leftVy = (s.leftY - (s.prevLeftY ?? s.leftY)) / Math.max(1e-6, dt); s.prevLeftY = s.leftY; if(!single){ s.rightVy = (s.rightY - (s.prevRightY ?? s.rightY)) / Math.max(1e-6, dt); } s.prevRightY = s.rightY;

    const stepDist=s.ballSize*0.5; const maxAxis=Math.max(Math.abs(s.ballVX),Math.abs(s.ballVY)); const steps=Math.max(1,Math.ceil((maxAxis*dt)/stepDist)); const subdt=dt/steps;
    for(let i=0;i<steps;i++){
      const k=0.0006; const ax = -s.ballSpin * s.ballVY * k; const ay =  s.ballSpin * s.ballVX * k; s.ballVX += ax*subdt; s.ballVY += ay*subdt; s.ballSpin += (-s.ballSpin)*0.15*subdt;
      s.ballX+=s.ballVX*subdt; s.ballY+=s.ballVY*subdt;
      s.ptStep=(s.ptStep||0)+1; if((s.ptStep%2)===0){ s.particles.push({ x:s.ballX+s.ballSize/2, y:s.ballY+s.ballSize/2, vx:-s.ballVX*0.02, vy:-s.ballVY*0.02, life:1, size:s.ballSize*0.5 }); }
      if(s.ballY<=0){ s.ballY=0; s.ballVY*=-1; beep(340); }
      if(s.ballY+s.ballSize>=s.h){ s.ballY=s.h-s.ballSize; s.ballVY*=-1; beep(300); }
      const leftX=s.paddleMargin, rightX=s.w-s.paddleMargin-s.paddleW;
      if(s.ballVX<0 && s.ballX<=leftX+s.paddleW && s.ballX>=leftX-s.ballSize && s.ballY+s.ballSize>=s.leftY && s.ballY<=s.leftY+s.paddleH){
        s.ballX=leftX+s.paddleW; s.ballVX=Math.abs(s.ballVX)*1.06;
        const relL=(s.ballY+s.ballSize/2)-(s.leftY+s.paddleH/2); const spinL = 0.25 * s.leftVy;
        s.ballVY += relL*3.2 + spinL; [s.ballVX,s.ballVY]=clampSpeed(s.ballVX,s.ballVY,SPEED_CAP[difficulty]||1200);
        s.ballSpin = clamp((0.02*spinL)+(0.003*relL), -1.8, 1.8);
        { const impact=Math.hypot(s.ballVX,s.ballVY); const edge=Math.min(1, Math.abs(relL)/(s.paddleH/2)); const freq=clamp(420 + edge*180 + Math.min(220, impact*0.06), 280, 1200); beep(freq); }
      }
      if(s.ballVX>0 && s.ballX+s.ballSize>=rightX && s.ballX+s.ballSize<=rightX+s.paddleW+s.ballSize && s.ballY+s.ballSize>=s.rightY && s.ballY<=s.rightY+s.paddleH){
        s.ballX=rightX-s.ballSize; s.ballVX=-Math.abs(s.ballVX)*1.06;
        const relR=(s.ballY+s.ballSize/2)-(s.rightY+s.paddleH/2); const spinR = 0.25 * s.rightVy;
        s.ballVY += relR*3.2 + spinR; [s.ballVX,s.ballVY]=clampSpeed(s.ballVX,s.ballVY,SPEED_CAP[difficulty]||1200);
        s.ballSpin = clamp((0.02*spinR)+(0.003*relR), -1.8, 1.8);
        { const impact=Math.hypot(s.ballVX,s.ballVY); const edge=Math.min(1, Math.abs(relR)/(s.paddleH/2)); const freq=clamp(380 + edge*180 + Math.min(220, impact*0.06), 260, 1200); beep(freq); }
      }
    }

    { const damp=0.98; for(let p of s.particles){ p.x+=p.vx; p.y+=p.vy; p.vx*=damp; p.vy*=damp; p.life-=dt*3.2; } if(s.particles.length>100) s.particles.splice(0, s.particles.length-100); }

    s.serveArrowAlpha = Math.max(0, s.serveArrowAlpha - dt * 0.6);

    if(s.ballX+s.ballSize<0){ ensureAudio(); scoreSnd(); const nextLeft=scoreRef.current.left; const nextRight=scoreRef.current.right+1; const winner=nextRight>=targetPoints?'Right':''; const ns={left:nextLeft,right:nextRight}; scoreRef.current=ns; setScore(ns); if(winner){ endGame(winner); } else scheduleNextRound(true); }
    if(s.ballX> s.w){ ensureAudio(); scoreSnd(); const nextLeft=scoreRef.current.left+1; const nextRight=scoreRef.current.right; const winner=nextLeft>=targetPoints?'Left':''; const ns={left:nextLeft,right:nextRight}; scoreRef.current=ns; setScore(ns); if(winner){ endGame(winner); } else scheduleNextRound(false); }
  };

  const render=(ctx,s)=>{
    const c=canvasRef.current; if(!c) return; const pal=PALETTES[theme]||PALETTES.dark; const sx=c.width/s.w, sy=c.height/s.h; ctx.setTransform(sx,0,0,sy,0,0); ctx.fillStyle=pal.bg; ctx.fillRect(0,0,s.w,s.h);
    ctx.strokeStyle=pal.mid; ctx.lineWidth=4; ctx.setLineDash([12,16]); ctx.beginPath(); ctx.moveTo(s.w/2,16); ctx.lineTo(s.w/2,s.h-8); ctx.stroke(); ctx.setLineDash([]);

    ctx.save();
    const ballDrawCol=(ballColor==='__DEFAULT__')?((PALETTES[theme]?.fg)||'#e2e8f0'):ballColor;
    const useBlackTrail = (theme==='light');
    const tailCol = useBlackTrail ? '#000000' : ballDrawCol;
    ctx.globalCompositeOperation = useBlackTrail ? 'source-over' : 'lighter';
    if(s.particles){ for(const p of s.particles){ ctx.globalAlpha=Math.max(0, Math.min(1,p.life))*(useBlackTrail?0.8:0.6); ctx.fillStyle=tailCol; ctx.beginPath(); ctx.arc(p.x,p.y, Math.max(1,(p.size||4)*Math.max(0,p.life)*0.5), 0, Math.PI*2); ctx.fill(); } }
    ctx.restore();

    const hover=s.uiHover; const allowEdit=(!running)||s.countdownMs>0||s.gameOver||!hasStartedRef.current; if(allowEdit&&hover){ ctx.save(); ctx.globalAlpha=1; ctx.lineWidth=3; ctx.strokeStyle=accentForTheme(theme); ctx.setLineDash([12,16]); ctx.lineCap='butt'; ctx.lineDashOffset=s.ringOffset; if(hover==='left') strokeRoundRect(ctx,s.paddleMargin-4,s.leftY-4,s.paddleW+8,s.paddleH+8,10); else if(hover==='right') strokeRoundRect(ctx,s.w-s.paddleMargin-s.paddleW-4,s.rightY-4,s.paddleW+8,s.paddleH+8,10); else if(hover==='ball'){ const cx=s.ballX+s.ballSize/2, cy=s.ballY+s.ballSize/2, r=s.ballSize/2+8; ctx.setLineDash([8,8]); ctx.lineDashOffset=s.ringOffset; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke(); } ctx.setLineDash([]); ctx.restore(); }

    if (s.serveArrowAlpha > 0) {
      const side = s.serveArrowSide;
      const isRight = side === 'right';
      const arrowColL = (leftArrowColor==='__DEFAULT_ARROW__') ? accentForTheme(theme) : leftArrowColor;
      const arrowColR = (rightArrowColor==='__DEFAULT_ARROW__') ? accentForTheme(theme) : rightArrowColor;
      const col = isRight ? arrowColR : arrowColL;

      const padX = isRight ? (s.w - s.paddleMargin - s.paddleW) : s.paddleMargin;
      const padY = isRight ? s.rightY : s.leftY;
      const padH = s.paddleH;
      const cy = padY + padH/2;

      const ah = Math.max(16, padH * 0.35);
      const aw = Math.max(12, ah * 0.55);
      const gap = 10;
      const ax = isRight ? (padX - gap - aw) : (padX + s.paddleW + gap);
      const ay = cy - ah/2;

      ctx.save();
      ctx.globalAlpha = Math.min(1, s.serveArrowAlpha);
      ctx.shadowColor = col;
      ctx.shadowBlur = 14 * s.serveArrowAlpha;
      ctx.fillStyle = col;
      ctx.beginPath();
      if (isRight) { ctx.moveTo(ax, ay + ah/2); ctx.lineTo(ax + aw, ay); ctx.lineTo(ax + aw, ay + ah); }
      else { ctx.moveTo(ax + aw, ay + ah/2); ctx.lineTo(ax, ay); ctx.lineTo(ax, ay + ah); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }

    const leftCol=(leftColor==='__DEFAULT__')?pal.fg:leftColor; const rightCol=(rightColor==='__DEFAULT__')?pal.fg:rightColor; ctx.fillStyle=leftCol; roundRect(ctx,s.paddleMargin,s.leftY,s.paddleW,s.paddleH,8); ctx.fillStyle=rightCol; roundRect(ctx,s.w-s.paddleMargin-s.paddleW,s.rightY,s.paddleW,s.paddleH,8);
    if(s.countdownMs<=0){ ctx.beginPath(); const r=s.ballSize/2; const ballCol=(ballColor==='__DEFAULT__')?pal.fg:ballColor; ctx.fillStyle=ballCol; ctx.arc(s.ballX+r,s.ballY+r,r,0,Math.PI*2); ctx.fill(); }

    ctx.font="600 48px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.textAlign='center';
    const live=scoreRef.current; const lx=s.w/2-60, rx=s.w/2+60;
    ctx.fillStyle=(PALETTES[theme]?.score||'#94a3b8'); ctx.shadowColor='transparent';
    ctx.fillText(`${live.left}`, lx, 60);
    ctx.fillText(`${live.right}`, rx, 60);

    if(s.countdownMs>0){ const secs=Math.ceil(s.countdownMs/1000); ctx.fillStyle=pal.label; ctx.font="500 26px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.fillText(s.countdownMsg||'Round starts in', s.w/2, s.h/2-115); ctx.font="700 86px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.fillText(`${secs}`, s.w/2, s.h/2+32); }
    if(!hasStartedRef.current && s.countdownMs===0 && !s.gameOver && !showMenu){ ctx.fillStyle=pal.label; ctx.font="500 24px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.fillText('Press Space to start', s.w/2, s.h/2-60); }
    if(!running && hasStartedRef.current && !s.gameOver && !showMenu){ ctx.fillStyle=pal.label; ctx.font="600 28px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.fillText('Paused — press Esc', s.w/2, s.h/2+140); }
    if(s.gameOver && !showMenu){ const cy=s.h/2, off=80; ctx.fillStyle=pal.label; ctx.font="700 40px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.fillText(`${s.winner} player wins!`, s.w/2, cy-off); ctx.font="500 22px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"; ctx.fillText('Press Space to start a new game', s.w/2, cy+off); }
  };

  const handleCanvasClick=(e)=>{ ensureAudio(); clickBeep(); const s=stateRef.current; if(showMenu) return; const allowEdit=(!running)||s.countdownMs>0||s.gameOver||!hasStartedRef.current; if(!allowEdit) return; const canvas=canvasRef.current; const rect=canvas.getBoundingClientRect(); const clickWorldX=(e.clientX-rect.left)*(s.w/canvas.width), clickWorldY=(e.clientY-rect.top)*(s.h/canvas.height); const leftRect={x:s.paddleMargin,y:s.leftY,w:s.paddleW,h:s.paddleH}; const rightRect={x:s.w-s.paddleMargin-s.paddleW,y:s.rightY,w:s.paddleW,h:s.paddleH}; const r=s.ballSize/2, bcX=s.ballX+r, bcY=s.ballY+r; const inRect=(x,y,rc)=>x>=rc.x&&x<=rc.x+rc.w&&y>=rc.y&&y<=rc.y+rc.h; const d2=(x1,y1,x2,y2)=>(x1-x2)**2+(y1-y2)**2; let relX=e.clientX-rect.left, relY=e.clientY-rect.top; const panelW=240,panelH=300; const openPicker=(target)=>{ let x=relX,y=relY; if(target==='right'||(rect.width-relX)<panelW+8) x=Math.max(8,relX-panelW); x=Math.min(Math.max(8,x), rect.width-panelW-8); y=Math.min(Math.max(8,y), rect.height-panelH-8); setPicker({open:true,target,x,y}); };
    if(inRect(clickWorldX,clickWorldY,leftRect)) return openPicker('left'); if(inRect(clickWorldX,clickWorldY,rightRect)) return openPicker('right'); if(d2(clickWorldX,clickWorldY,bcX,bcY)<=r*r) return openPicker('ball'); };

  useEffect(()=>{
    if(!picker.open || !pickerDrag.dragging) return;
    const onMove=(e)=>{
      const dx = e.movementX ?? (e.clientX - pickerDrag.ox);
      const dy = e.movementY ?? (e.clientY - pickerDrag.oy);
      setPicker(p=>({ ...p, x: Math.max(8, p.x + dx), y: Math.max(8, p.y + dy) }));
      setPickerDrag(d=>({ ...d, ox: e.clientX, oy: e.clientY }));
    };
    const onUp=()=> setPickerDrag({dragging:false, ox:0, oy:0});
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return ()=>{ window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  },[picker.open, pickerDrag.dragging]);

  const startGameFromMenu=()=>{ ensureAudio(); clickBeep(); const s=stateRef.current; reset(); if(playToSel==='custom') setTargetPoints(Math.max(1,Math.min(99,customTarget||1))); s.pendingServeRight=Math.random()<0.5; startCountdown(5000,'Game starts in',s.pendingServeRight); hasStartedRef.current=true; setShowMenu(false); setRunning(true); };

  const pal2 = PALETTES[theme]||PALETTES.dark;
  const wrapperFSClass = 'rounded-2xl';
  const wrapperFSStyle = isFS ? {height:'100vh'} : {};

  const currentTargetColor = (()=>{
    const cur = picker.target==='left'?leftColor
      : picker.target==='right'?rightColor
      : picker.target==='ball'?ballColor
      : picker.target==='arrowLeft'?leftArrowColor
      : picker.target==='arrowRight'?rightArrowColor
      : ballColor;
    if (picker.target==='arrowLeft' || picker.target==='arrowRight'){
      return (cur==='__DEFAULT_ARROW__') ? accentForTheme(theme) : cur;
    }
    return cur==='__DEFAULT__' ? (PALETTES[theme]?.fg||'#e2e8f0') : cur;
  })();

  const PRESET_COLORS = [
    '#ef4444','#f97316','#f59e0b','#22c55e','#14b8a6','#06b6d4','#2563eb','#4f46e5',
    '#8b5cf6','#a855f7','#ec4899','#f472b6','#f43f5e','#84cc16','#10b981','#64748b'
  ];

  return (
    <div className="w-full max-w-4xl mx-auto p-4" style={{ color: pal2.cardText, fontFamily: "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" }}>
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between mb-3">
        <h1 className="text-2xl font-semibold tracking-tight">Pong</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button className="px-3 py-1.5 rounded-2xl shadow border hover:opacity-90" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); if(hasStartedRef.current && !showMenu) setRunning(r=>!r); }}>{running?'Pause':'Resume'}</button>
          <button className="px-3 py-1.5 rounded-2xl shadow border hover:opacity-90" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); reset(); }}>Reset (to Menu)</button>
          <button className="px-3 py-1.5 rounded-2xl shadow border hover:opacity-90" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); const s=stateRef.current; if(!showMenu){ setRunning(false); setShowMenu(true); } else { setShowMenu(false); if(hasStartedRef.current && !s.gameOver) setRunning(true); } }}>{showMenu?'Close Menu':'Menu'}</button>
          <button className="px-3 py-1.5 rounded-2xl shadow border transition transform hover:scale-105 active:scale-95" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); toggleFullscreen(); }}>{fsActive?'Exit Full Screen':'Full Screen'}</button>
        </div>
      </div>

      <div ref={gameBoxRef} className={'relative overflow-hidden shadow border select-none ' + wrapperFSClass} style={{ background: pal2.bg, borderColor: pal2.border, ...wrapperFSStyle }} onClick={handleCanvasClick}>
        <canvas ref={canvasRef} className="block w-full h-auto" />

        {showMenu && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: theme==='dark'? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.25)' }}>
            <div className="relative rounded-2xl shadow-xl p-5 pb-20 w-[min(720px,92%)]" style={{ background: pal2.card, color: pal2.cardText, border: `1px solid ${pal2.border}` }}>

              <div className="absolute right-4 top-4 flex items-center gap-2 text-sm" style={{ color: pal2.cardText }}>
                <span>Theme</span>
                <select className="rounded px-2 py-1 border" value={theme} onChange={(e)=>{ ensureAudio(); clickBeep(); setTheme(e.target.value); }} style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }}>
                  {Object.keys(PALETTES).map(k=> (<option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)}</option>))}
                </select>
              </div>

              <h2 className="text-2xl font-semibold text-center">Pong</h2>

              <div className="grid sm:grid-cols-2 gap-4 mt-4">
                <div className="p-3 rounded-xl" style={{ border:`1px solid ${pal2.border}` }}>
                  <div className="flex items-center justify-center gap-10">
                    <div className="flex flex-col items-center gap-2">
                      <button type="button" aria-label="Single Player (Right = AI)" title="Single Player (Right = AI)" onClick={()=>{ ensureAudio(); clickBeep(); setSinglePlayer(true); }} className={`p-3 rounded-xl border shadow ${singlePlayer?'ring-2 ring-blue-500':''}`} style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }}>
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="3" y="6" width="3" height="12" rx="1" stroke="currentColor" strokeWidth="1.8"/>
                          <circle cx="14" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.8"/>
                        </svg>
                      </button>
                      <span className="text-xs opacity-80">Single Player</span>
                    </div>
                    <div className="flex flex-col items-center gap-2">
                      <button type="button" aria-label="Multiplayer (Two Players)" title="Multiplayer (Two Players)" onClick={()=>{ ensureAudio(); clickBeep(); setSinglePlayer(false); }} className={`p-3 rounded-xl border shadow ${!singlePlayer?'ring-2 ring-blue-500':''}`} style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }}>
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="3" y="5" width="3" height="14" rx="1" stroke="currentColor" strokeWidth="1.6"/>
                          <rect x="18" y="5" width="3" height="14" rx="1" stroke="currentColor" strokeWidth="1.6"/>
                          <circle cx="12" cy="12" r="2" stroke="currentColor" strokeWidth="1.6"/>
                        </svg>
                      </button>
                      <span className="text-xs opacity-80">Multiplayer</span>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl space-y-2" style={{ border:`1px solid ${pal2.border}` }}>
                  <label className="flex items-center justify-between gap-3"><span>Difficulty</span>
                    <select className="rounded px-2 py-1" style={{ background: pal2.button, color: pal2.buttonText, border:`1px solid ${pal2.border}` }} value={difficulty} onChange={(e)=>{ ensureAudio(); clickBeep(); setDifficulty(e.target.value); }}>
                      <option>Easy</option><option>Medium</option><option>Hard</option>
                    </select>
                  </label>
                  <div className="text-xs opacity-80">
                    {difficulty==='Easy' && 'Relaxed bot with a little drift and occasional misses.'}
                    {difficulty==='Medium' && 'Balanced: small reaction delay and light noise.'}
                    {difficulty==='Hard' && 'Sharp: minimal delay, no mistakes.'}
                  </div>
                </div>

                <div className="p-3 rounded-xl" style={{ border:`1px solid ${pal2.border}` }}>
                  <label className="flex items-center justify-between gap-3"><span>Play to</span>
                    <div className="flex items-center gap-2">
                      <select className="rounded px-2 py-1" style={{ background: pal2.button, color: pal2.buttonText, border:`1px solid ${pal2.border}` }} value={playToSel} onChange={(e)=>{ ensureAudio(); clickBeep(); const v=e.target.value; setPlayToSel(v); if(v!=='custom') setTargetPoints(parseInt(v,10)); }}>
                        <option value={5}>5</option><option value={7}>7</option><option value={11}>11</option><option value={15}>15</option><option value={21}>21</option><option value={'custom'}>Custom…</option>
                      </select>
                      {playToSel==='custom' && (
                        <input type="number" min={1} max={99} className="w-20 rounded px-2 py-1 border" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} value={customTarget} onChange={(e)=>{ const n=Math.max(1,Math.min(99,parseInt(e.target.value||'1',10))); setCustomTarget(n); setTargetPoints(n); }} />
                      )}
                    </div>
                  </label>
                </div>

                <div className="p-3 rounded-xl" style={{ border:`1px solid ${pal2.border}` }}>
                  <label className="flex items-center justify-between gap-3"><span>Game Speed</span>
                    <input className="w-40" type="range" min={0.6} max={1.6} step={0.05} value={speedScale} onChange={(e)=>{ ensureAudio(); setSpeedScale(parseFloat(e.target.value)); }} />
                  </label>
                </div>
              </div>

              <div className="absolute left-0 right-0 bottom-4 flex justify-center pointer-events-none">
                <button className="pointer-events-auto group rounded-2xl border shadow-lg hover:shadow-xl transition transform hover:-translate-y-0.5 active:scale-95 px-6 py-3 text-lg font-extrabold" style={{ background: theme==='dark'?'linear-gradient(180deg,#2563eb 0%,#1d4ed8 100%)':'linear-gradient(180deg,#1d4ed8 0%,#1e40af 100%)', color:'#fff', borderColor: pal2.border, letterSpacing:'0.02em' }} onClick={startGameFromMenu}>
                  <span className="inline-flex items-center gap-2">Play <svg className="transition transform group-hover:translate-x-0.5" width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5 12h14M13 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
                </button>
              </div>
              <div className="absolute bottom-4 right-4">
                <button className="px-3 py-1.5 rounded-xl border shadow hover:opacity-90" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); setShowMenu(false); if(hasStartedRef.current && !stateRef.current.gameOver) setRunning(true); }}>Close</button>
              </div>
            </div>
          </div>
        )}

        {picker.open && (
          <>
            <div className="absolute inset-0" style={{ cursor:'default' }} onClick={()=>{ setPicker(p=>({...p,open:false})); stateRef.current.serveArrowAlpha = 0; }} />
            <div className="absolute" style={{ left:picker.x, top:picker.y, zIndex:10 }} onClick={(e)=>e.stopPropagation()}>
              <div className="rounded-xl shadow border p-2 w-[240px] select-none" style={{ background: pal2.card, color: pal2.cardText, borderColor: pal2.border, colorScheme: theme==='dark'?'dark':'light' }}>
                <div className="flex items-center justify-between mb-2 cursor-move" onMouseDown={(e)=>{ setPickerDrag({dragging:true, ox:e.clientX, oy:e.clientY}); }}>
                  <div className="text-xs opacity-80">Pick color</div>
                  <button className="text-xs opacity-80 hover:opacity-100 cursor-pointer" onClick={(ev)=>{ ev.stopPropagation(); setPicker(p=>({...p,open:false})); stateRef.current.serveArrowAlpha = 0; }}>✕</button>
                </div>

                <input type="color" className="w-full h-8 border rounded" value={currentTargetColor} style={{ background: pal2.button, borderColor: pal2.border, colorScheme: theme==='dark'?'dark':'light', padding: 0, appearance: 'none' }}
                  onInput={(e)=>{ const now = (typeof performance!=='undefined'?performance.now():Date.now()); if(now-lastColorBeepRef.current>120){ ensureAudio(); clickBeep(); lastColorBeepRef.current=now; } const val=e.target.value; if(picker.target==='left') setLeftColor(val); else if(picker.target==='right') setRightColor(val); else if(picker.target==='ball') setBallColor(val); else if(picker.target==='arrowLeft') setLeftArrowColor(val); else if(picker.target==='arrowRight') setRightArrowColor(val); }}
                  onChange={(e)=>{ const val=e.target.value; if(picker.target==='left') setLeftColor(val); else if(picker.target==='right') setRightColor(val); else if(picker.target==='ball') setBallColor(val); else if(picker.target==='arrowLeft') setLeftArrowColor(val); else if(picker.target==='arrowRight') setRightArrowColor(val); }}
                  onMouseUp={(e)=>commitRecent(e.currentTarget.value)} onTouchEnd={(e)=>commitRecent(e.currentTarget.value)} onBlur={(e)=>commitRecent(e.currentTarget.value)} />

                <div className="mt-2 text-xs opacity-80">Presets</div>
                <div className="mt-1 grid grid-cols-8 gap-1.5">
                  {PRESET_COLORS.map((c,i)=> (
                    <button key={i} className="w-7 h-7 rounded-sm border" style={{ background:c, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); if(picker.target==='left') setLeftColor(c); else if(picker.target==='right') setRightColor(c); else if(picker.target==='ball') setBallColor(c); else if(picker.target==='arrowLeft') setLeftArrowColor(c); else if(picker.target==='arrowRight') setRightArrowColor(c); commitRecent(c); }} />
                  ))}
                </div>

                <div className="mt-2 flex justify-center">
                  <button className="px-3 py-1 text-xs rounded-full border shadow-sm" style={{ borderColor: pal2.border, background: pal2.button, color: pal2.buttonText }} onClick={()=>{ ensureAudio(); clickBeep(); const sentinel='__DEFAULT__'; if(picker.target==='left') setLeftColor(sentinel); else if(picker.target==='right') setRightColor(sentinel); else if(picker.target==='ball') setBallColor(sentinel); else if(picker.target==='arrowLeft') setLeftArrowColor('__DEFAULT_ARROW__'); else if(picker.target==='arrowRight') setRightArrowColor('__DEFAULT_ARROW__'); }}>Default</button>
                </div>

                {recentColors.length>0 && (<>
                  <div className="mt-2 text-xs opacity-80">Recent</div>
                  <div className="mt-1 grid grid-cols-8 gap-1.5">
                    {recentColors.slice(0,8).map((c,i)=>(
                      <button key={i} className="w-7 h-7 rounded-sm border" style={{ background:c, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); if(picker.target==='left') setLeftColor(c); else if(picker.target==='right') setRightColor(c); else if(picker.target==='ball') setBallColor(c); else if(picker.target==='arrowLeft') setLeftArrowColor(c); else if(picker.target==='arrowRight') setRightArrowColor(c); commitRecent(c); }} />
                    ))}
                  </div>
                </>)}

                <div className="mt-3 text-xs opacity-80">Serve Arrows</div>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button className="px-2 py-1 rounded border text-xs" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); setPicker(p=>({...p,target:'arrowLeft'})); const s=stateRef.current; s.serveArrowSide='left'; s.serveArrowAlpha=1; }}>Left Arrow Color</button>
                  <button className="px-2 py-1 rounded border text-xs" style={{ background: pal2.button, color: pal2.buttonText, borderColor: pal2.border }} onClick={()=>{ ensureAudio(); clickBeep(); setPicker(p=>({...p,target:'arrowRight'})); const s=stateRef.current; s.serveArrowSide='right'; s.serveArrowAlpha=1; }}>Right Arrow Color</button>
                </div>

                <div className="text-xs mt-2 opacity-70">Click outside to close</div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="mt-3 text-sm" style={{ color: pal2.cardText, opacity: 0.8 }}>
        <p><strong>Controls:</strong> Left paddle = W/S (and ↑/↓ in single player). Right paddle = ↑/↓ in 2P. <strong>Space</strong> = start / new game. Esc = pause/resume. R = reset. F = toggle fullscreen. Click paddles/ball (menu closed & not live) to change colors. Use the color picker to customize serve arrow colors too. Defaults follow the theme.</p>
      </div>
    </div>
  );
}
