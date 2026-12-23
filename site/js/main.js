/* What to expect: port of the React StepsPath component to plain JS */
(function(){
  const root=document.getElementById('sp'); if(!root) return;
  const R=()=>!!(window.huReduced&&window.huReduced());
  const route=root.querySelector('.sp-route'), svg=route.querySelector('svg.track');
  const base=svg.querySelector('.sp-path'), fill=svg.querySelector('.sp-fill'), knob=root.querySelector('.sp-knob');
  const box=root.querySelector('.sp-cards'), ul=box.querySelector('ul'), cards=[...ul.children];
  const prev=root.querySelector('.sp-prev'), next=root.querySelector('.sp-next'), play=root.querySelector('.sp-play');
  const nEl=root.querySelector('.sp-n'), tEl=root.querySelector('.sp-t');
  const n=cards.length, last=Math.max(1,n-1), PH=92, PAD=26;
  const wave=t=>46+21*Math.sin(t*Math.PI*2.3+.55);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg>';
  let W=route.offsetWidth, cw=300, pos=0, vel=0, target=0, step=-1, raf=0, drag=null, playing=false, inView=false, hover=false, timer=0;
  const px=t=>PAD+t*(W-PAD*2);
  const line=(tc,count)=>{let d='';for(let i=0;i<count;i++){const t=(i/(count-1))*tc;d+=(i?'L':'M')+px(t).toFixed(1)+' '+wave(t).toFixed(1)}return d};

  const nodes=cards.map((c,i)=>{
    const b=document.createElement('button');
    b.type='button';b.className='sp-node';b.tabIndex=-1;
    b.setAttribute('aria-label',`Go to step ${i+1}: ${c.dataset.title}`);
    b.innerHTML=`<span>${i+1}</span>`;
    b.addEventListener('click',()=>{stopPlay();settle(i)});
    route.insertBefore(b,knob);return b;
  });

  function layout(){
    W=route.offsetWidth; cw=Math.min(560,W-60);
    svg.setAttribute('width',W); svg.setAttribute('height',PH);
    base.setAttribute('d',line(1,90));
    nodes.forEach((b,i)=>{const t=i/last;b.style.left=(px(t)-22)+'px';b.style.top=(wave(t)-22)+'px'});
    let h=0;
    cards.forEach(li=>{li.style.width=cw+'px';li.style.marginLeft=(-cw/2)+'px';h=Math.max(h,li.offsetHeight)});
    ul.style.height=h+'px';
    render(pos);
  }

  function render(p){
    const tc=clamp(p/last,0,1);
    fill.setAttribute('d',line(tc,Math.max(2,Math.round(tc*90))));
    knob.style.transform=`translate(${px(p/last)-22}px,${wave(p/last)-22}px)`;
    cards.forEach((li,i)=>{
      const d=i-p, a=Math.abs(d), s=Math.sign(d);
      const reduce=R();
      const x=reduce?d*(cw+16):s*Math.min(a,1)*cw*.7+Math.max(0,a-1)*cw*.2*s;
      const ry=reduce?0:clamp(d,-1.3,1.3)*-30, sc=reduce?1:1-Math.min(a,2)*.1;
      li.style.transform=`translateX(${x}px) rotateY(${ry}deg) scale(${sc})`;
      li.style.opacity=Math.max(0,1-a*(reduce?1:.62));
      li.style.zIndex=100-Math.round(a*10);
      li.querySelector('.num').style.transform=`translateX(${reduce?0:d*-30}px)`;
    });
    const r=clamp(Math.round(p),0,n-1);
    if(r!==step){step=r;onStep()}
  }

  function onStep(){
    const title=cards[step].dataset.title;
    nEl.textContent=step+1; tEl.textContent=title;
    knob.setAttribute('aria-valuenow',step+1);
    knob.setAttribute('aria-valuetext',`Step ${step+1}: ${title}`);
    nodes.forEach((b,i)=>{
      b.classList.toggle('done',i<=step); b.classList.toggle('on',i===step);
      b.firstChild.innerHTML=i<step?CHECK:String(i+1);
    });
    cards.forEach((li,i)=>{
      const on=i===step;
      li.setAttribute('aria-hidden',String(!on));
      li.querySelectorAll('a,button').forEach(el=>el.tabIndex=on?0:-1);
    });
    prev.disabled=step===0;
    const end=step===n-1;
    next.querySelector('span').textContent=end?'Start over':'Next';
    next.querySelector('use').setAttribute('href',end?'#i-restart':'#i-arrow');
  }

  function burst(){
    if(R()) return;
    const wrap=document.createElement('span'); wrap.className='sp-burst';
    for(let k=0;k<10;k++){const b=document.createElement('b');b.style.background=k%2?'#D4B477':'#285578';wrap.appendChild(b)}
    knob.appendChild(wrap);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      [...wrap.children].forEach((b,k)=>{const a=k/10*Math.PI*2;b.style.transform=`translate(${Math.cos(a)*34}px,${Math.sin(a)*34}px) scale(.2)`;b.style.opacity=0});
    }));
    setTimeout(()=>wrap.remove(),800);
  }

  // Spring settle (stiffness 160, damping 17), or a short tween with reduced motion
  function settle(t,v=0){
    target=clamp(t,0,n-1); vel=v; cancelAnimationFrame(raf);
    let prevT=performance.now(); const from=pos;
    const tick=now=>{
      if(R()){
        const k=Math.min(1,(now-prevT)/200); pos=from+(target-from)*k; render(pos);
        if(k<1) raf=requestAnimationFrame(tick); return;
      }
      const dt=Math.min(.032,(now-prevT)/1000); prevT=now;
      for(let i=0;i<4;i++){const h=dt/4, acc=-160*(pos-target)-17*vel; vel+=acc*h; pos+=vel*h}
      if(Math.abs(pos-target)<.001&&Math.abs(vel)<.01){pos=target;render(pos);burst();return}
      render(pos); raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  }

  // Dragging the knob along the path, or swiping the cards
  const begin=kind=>e=>{
    if(kind==='card'&&e.target.closest('a,button')) return;
    stopPlay(); cancelAnimationFrame(raf);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag={v:0,t:performance.now(),p:pos,kind,x:e.clientX};
  };
  const move=e=>{
    if(!drag) return;
    let nx;
    if(drag.kind==='knob'){const b=route.getBoundingClientRect();nx=((e.clientX-b.left-PAD)/(W-PAD*2))*last}
    else nx=drag.p-(e.clientX-drag.x)/(cw*.7);
    const now=performance.now(); drag.v=(nx-pos)/Math.max(1,now-drag.t)*1000; drag.t=now;
    pos=clamp(nx,-.2,n-.8); render(pos);
  };
  const end=()=>{const d=drag;drag=null;if(d) settle(Math.round(pos+d.v*.1),d.v)};
  [[knob,'knob'],[box,'card']].forEach(([el,k])=>{
    el.addEventListener('pointerdown',begin(k));el.addEventListener('pointermove',move);
    el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
  });
  knob.addEventListener('keydown',e=>{
    const m={ArrowRight:step+1,ArrowUp:step+1,ArrowLeft:step-1,ArrowDown:step-1,Home:0,End:n-1};
    if(e.key in m){e.preventDefault();stopPlay();settle(m[e.key])}
  });
  prev.addEventListener('click',()=>{stopPlay();settle(step-1)});
  next.addEventListener('click',()=>{stopPlay();settle(step===n-1?0:step+1)});

  // Autoplay: runs only while the section is on screen and not hovered; any manual control stops it
  function setPlay(on){
    playing=on; clearInterval(timer);
    play.setAttribute('aria-pressed',String(on));
    play.setAttribute('aria-label',on?'Pause autoplay':'Play autoplay');
    play.querySelector('use').setAttribute('href',on?'#i-pause':'#i-play');
    if(on) timer=setInterval(()=>{if(inView&&!hover&&!drag) settle(step>=n-1?0:step+1)},7000);
  }
  function stopPlay(){if(playing) setPlay(false)}
  play.addEventListener('click',()=>setPlay(!playing));
  root.addEventListener('mouseenter',()=>hover=true);
  root.addEventListener('mouseleave',()=>hover=false);
  root.addEventListener('focusin',()=>hover=true);
  root.addEventListener('focusout',()=>hover=false);
  new IntersectionObserver(es=>{inView=es[0].isIntersecting},{threshold:.5}).observe(root);

  new ResizeObserver(layout).observe(route);
  layout();
  if(document.fonts) document.fonts.ready.then(layout);
  if(!R()) setPlay(true);
  addEventListener('hu:prefs',e=>{if(e.detail.pref==='motion'){if(R()) stopPlay(); render(pos);}});
})();


/* Hearing aid lineup: brand filter + single selection with floating bar */
(()=>{
  const sec=document.getElementById('makers'); if(!sec) return;
  const chips=[...sec.querySelectorAll('.lu-chips button')];
  const cards=[...sec.querySelectorAll('.ha:not(.ha-help)')];
  const count=sec.querySelector('.lu-count');
  const bar=document.getElementById('selbar');
  const name=bar.querySelector('.sb-name'), price=bar.querySelector('.sb-price');

  chips.forEach(c=>c.addEventListener('click',()=>{
    const f=c.dataset.f;
    chips.forEach(x=>x.setAttribute('aria-pressed',String(x===c)));
    let n=0;
    cards.forEach(card=>{const show=f==='All'||card.dataset.brand===f; card.hidden=!show; if(show) n++;});
    count.textContent='Showing '+n+' hearing aid'+(n===1?'':'s');
  }));

  const clear=()=>{
    cards.forEach(card=>{card.classList.remove('sel');const b=card.querySelector('.ha-select');b.setAttribute('aria-pressed','false');b.textContent='Select';});
    bar.classList.remove('show'); bar.inert=true; document.body.classList.remove('has-sel');
  };
  cards.forEach(card=>{
    const btn=card.querySelector('.ha-select');
    btn.addEventListener('click',()=>{
      const was=card.classList.contains('sel');
      clear(); if(was) return;
      card.classList.add('sel'); btn.setAttribute('aria-pressed','true'); btn.textContent='Selected';
      name.textContent=card.dataset.name; price.textContent=card.dataset.price+' per pair';
      bar.classList.add('show'); bar.inert=false; document.body.classList.add('has-sel');
    });
  });
  bar.querySelector('.sb-x').addEventListener('click',clear);

  // expose for the logo band and the finder
  window.huFilter=b=>{const c=chips.find(x=>x.dataset.f===b)||chips[0]; c.click();};
  window.huSelected=()=>{const c=cards.find(x=>x.classList.contains('sel')); return c?c.dataset.name:'';};
})();

/* Logo band: each logo jumps to the lineup, filtered to that maker */
document.querySelectorAll('[data-brand-link]').forEach(a=>a.addEventListener('click',()=>window.huFilter&&window.huFilter(a.dataset.brandLink)));

/* Closing section remembers the hearing aid chosen on the page */
const huCloser=()=>{
  const el=document.querySelector('.closer-pick'); if(!el) return;
  const aid=window.huSelected?window.huSelected():'';
  el.textContent=aid?'Your choice: '+aid+'.':'';
  el.hidden=!aid;
};
document.addEventListener('click',e=>{if(e.target.closest('.ha-select,.sb-x')) setTimeout(huCloser,0);});

/* Hearing aid finder: three questions, then two or three suggested starting points.
   The third answer picks a fixed shortlist chosen by our team; the others are scored. */
(()=>{
  const w=document.getElementById('fw'); if(!w) return;
  const qs=[...w.querySelectorAll('.fw-q')], result=w.querySelector('.fw-result'), picks=w.querySelector('.fw-picks');
  const next=w.querySelector('.fw-next'), back=w.querySelector('.fw-back'), stepLbl=w.querySelector('.fw-step'), bars=[...w.querySelectorAll('.prog i')];
  const models={
    phonak:{id:'ha-phonak',brand:'Phonak',name:'Phonak Audéo EON Sphere 90',why:'Spheric Speech Clarity separates speech from background noise in real time, and it adjusts automatically.'},
    reveal:{id:'ha-reveal',brand:'Oticon',name:'Oticon Reveal 1',why:'Clear, natural speech and smooth, automatic changes between places.'},
    zeal:{id:'ha-zeal',brand:'Oticon',name:'Oticon Zeal 1',why:'Clear audio in the most discreet, in-the-canal fit.'},
    sensia:{id:'ha-sensia',brand:'ReSound',name:'ReSound Sensia 960S',why:'A very small receiver-in-ear with strong AI noise reduction that adjusts on its own.'},
    signia:{id:'ha-signia',brand:'Signia',name:'Signia Pure Charge&Go MaX 7',why:'Natural sound, including your own voice, with automatic AI adjustment.'},
    widex:{id:'ha-widex',brand:'Widex',name:'Widex Allure AI 440',why:'Natural, high-fidelity sound, plus Clarity Boost for loud places.'},
    starkey:{id:'ha-starkey',brand:'Starkey',name:'Starkey Omega AI 24',why:'The longest battery life, plus fall alerts and balance tools.'}
  };
  const weights=[
    {noise:{phonak:3,sensia:3,reveal:1,widex:1},calls:{signia:3,starkey:2,reveal:1},music:{widex:4,reveal:1},unsure:{signia:2,reveal:2,sensia:1}},
    {ric:{phonak:1,reveal:1,sensia:2,signia:1,widex:1,starkey:1},discreet:{zeal:5,sensia:1},battery:{starkey:4,signia:2},any:{}},
    {auto:{signia:3,sensia:3,phonak:3,reveal:1},clarity:{reveal:4,phonak:2,widex:2,sensia:1},fidelity:{widex:4,reveal:1},health:{starkey:4}}
  ];
  const SHORT={auto:['sensia','phonak'],clarity:['sensia','widex','phonak'],fidelity:['widex','reveal','signia']};
  const ans=[null,null,null]; let step=0;
  const note=w.querySelector('.fw-note');
  const show=()=>{
    qs.forEach((q,i)=>q.hidden=i!==step); result.hidden=step<3;
    bars.forEach((b,i)=>b.classList.toggle('on',i<=Math.min(step,2)));
    stepLbl.textContent=step<3?'Question '+(step+1)+' of 3':'Your results';
    back.hidden=step===0;
    next.textContent=step<2?'Next question':step===2?'See my results':'Start over';
    next.disabled=step<3&&!ans[step];
  };
  qs.forEach((q,i)=>{
    const opts=[...q.querySelectorAll('.opt')];
    opts.forEach(o=>o.addEventListener('click',()=>{
      opts.forEach(x=>x.setAttribute('aria-pressed',String(x===o))); ans[i]=o.dataset.v; next.disabled=false;
      if(note&&q.contains(note)){note.textContent=o.dataset.info||'';note.hidden=!o.dataset.info;}
    }));
  });
  const score=()=>{
    const s={}; Object.keys(models).forEach(k=>s[k]=0);
    ans.forEach((a,i)=>{const m=weights[i][a]||{}; for(const k in m) s[k]+=m[k];});
    const list=SHORT[ans[2]];
    if(!list) return Object.keys(s).sort((a,b)=>s[b]-s[a]).slice(0,2);
    /* only Zeal sits in the canal, and Starkey has the longest battery, so a style answer leads */
    const lead=ans[1]==='discreet'?['zeal']:ans[1]==='battery'?['starkey']:[];
    return [...new Set(lead.concat(list))].slice(0,3);
  };
  next.addEventListener('click',()=>{
    if(step===3){ ans.fill(null); w.querySelectorAll('.opt').forEach(o=>o.setAttribute('aria-pressed','false')); if(note){note.hidden=true;note.textContent='';} step=0; show(); qs[0].querySelector('.opt').focus(); return; }
    step++;
    if(step===3){
      picks.innerHTML='';
      score().forEach(k=>{
        const m=models[k], li=document.createElement('li');
        li.innerHTML='<div><b></b><span></span></div><a class="btn btn-ghost" href="#"></a>';
        li.querySelector('b').textContent=m.name; li.querySelector('span').textContent=m.why;
        const a=li.querySelector('a'); a.textContent='See this hearing aid'; a.href='#'+m.id;
        a.addEventListener('click',()=>window.huFilter&&window.huFilter(m.brand));
        picks.appendChild(li);
      });
    }
    show();
    (step===3?result.querySelector('h3'):qs[step].querySelector('.opt')).focus();
  });
  back.addEventListener('click',()=>{ if(step>0){ step--; show(); } });
  show();
})();

/* Founders Rate button in the pricing section opens the same pop-up (js/site.js) */
document.querySelectorAll('[data-founders-open]').forEach(b=>b.addEventListener('click',()=>window.huFounders&&window.huFounders()));

/* Copy-address buttons, for visitors without an email app set up */
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(b.dataset.copy); b.textContent='Copied';}catch{b.textContent=b.dataset.copy;}
  setTimeout(()=>{b.textContent='Copy address';},2200);
}));

/* Links to the scheduling page carry the hearing aid chosen in the lineup */
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="schedule.html"]'); if(!a) return;
  const aid=window.huSelected?window.huSelected():''; if(!aid) return;
  const u=new URL(a.getAttribute('href'),location.href); u.searchParams.set('aid',aid);
  const col=window.huSelectedColor?window.huSelectedColor():''; if(col) u.searchParams.set('color',col); else u.searchParams.delete('color');
  a.href=u.pathname.split('/').pop()+u.search;
});

/* Cinematic intro: the welcome words rise in on load (CSS), then scrolling through the
   section drives one timeline: the text recedes, the makers card rises and settles. */
(()=>{
  const sec=document.getElementById('welcome'); if(!sec) return;
  const stage=sec.querySelector('.intro-stage'), text=sec.querySelector('.intro-text'), wrap=sec.querySelector('.intro-card-wrap'), card=sec.querySelector('.intro-card'), cue=sec.querySelector('.intro-cue');
  const header=document.querySelector('header.site');
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
  const seg=(p,a,b)=>clamp((p-a)/(b-a));
  const ease=t=>1-Math.pow(1-t,3);
  let raf=0;
  const setHdr=()=>sec.style.setProperty('--hdr',(header?header.offsetHeight:0)+'px');
  const frame=()=>{
    raf=0;
    if(window.huReduced&&window.huReduced()){text.style.cssText='';wrap.style.cssText='';return;}
    const r=sec.getBoundingClientRect(), span=sec.offsetHeight-stage.offsetHeight;
    const p=span>0?clamp(-r.top/span):0;
    const out=ease(seg(p,0.02,0.5));
    text.style.transform=`translateY(${-60*out}px) scale(${1+0.14*out})`;
    text.style.opacity=String(1-out);
    const rise=ease(seg(p,0.12,0.62)), settle=ease(seg(p,0.55,0.95));
    wrap.style.transform=`translateY(${(1-rise)*72}vh) scale(${0.84+0.16*settle})`;
    wrap.style.opacity=String(clamp(rise*1.6));
    cue.style.opacity=String(1-seg(p,0,0.12));
  };
  const req=()=>{if(!raf) raf=requestAnimationFrame(frame);};
  setHdr(); frame();
  addEventListener('scroll',req,{passive:true});
  addEventListener('resize',()=>{setHdr();req();});
  addEventListener('hu:prefs',()=>{setHdr();req();});
  // soft light that follows the pointer across the card
  card.addEventListener('pointermove',e=>{const b=card.getBoundingClientRect(); card.style.setProperty('--mx',(e.clientX-b.left)+'px'); card.style.setProperty('--my',(e.clientY-b.top)+'px');});
})();

/* Back in the conversation: two short clips of four friends laughing and celebrating around a
   table, crossfading into one another. Muted, plays only while on screen, never loads on data saver, and shows the still photo
   instead when motion is off. The pause button stays available the whole time it plays. */
(()=>{
  const box=document.querySelector('[data-reel]'); if(!box) return;
  const vids=[...box.querySelectorAll('video.mv')], btn=box.querySelector('.mv-toggle');
  if(vids.length<2) return;
  const small=()=>Math.min(innerWidth,box.offsetWidth||innerWidth)*(devicePixelRatio||1)<1000;
  // pos: which part of the frame stays in view. flip: mirrored so the face sits clear of the left fade.
  const CLIPS=[{id:'6761345',end:9.1,pos:'0% 50%',flip:true},{id:'6761346',end:8.2,pos:'50% 50%'}];
  const saveData=navigator.connection&&navigator.connection.saveData;
  let cur=0, clip=0, inView=false, userPaused=false, started=false, fading=false;
  const src=c=>`assets/video/table-${c.id}-${small()?540:720}.mp4`;
  const at=i=>CLIPS[i%CLIPS.length];
  const R=()=>!!(window.huReduced&&window.huReduced());
  const setBtn=()=>{
    const playing=started&&!userPaused;
    btn.setAttribute('aria-pressed',String(!playing));
    btn.setAttribute('aria-label',playing?'Pause the video':'Play the video');
    btn.querySelector('use').setAttribute('href',playing?'#i-pause':'#i-play');
  };
  const load=(v,c)=>{
    v.src=src(c);v.dataset.end=c.end;v.style.objectPosition=c.pos||'';v.style.transform=c.flip?'scaleX(-1)':'';v.load();
  };
  const play=v=>{const p=v.play();if(p&&p.catch)p.catch(()=>{});};
  function start(){
    if(started||saveData||R()) return;
    started=true; btn.hidden=false;
    load(vids[0],at(0)); load(vids[1],at(1));
    vids[0].addEventListener('playing',()=>vids[0].classList.add('on'),{once:true});
    play(vids[0]); setBtn();
  }
  function next(){
    if(fading) return; fading=true;
    const a=vids[cur], b=vids[1-cur];
    clip=(clip+1)%CLIPS.length;
    b.currentTime=0; play(b);
    b.classList.add('on'); a.classList.remove('on');
    setTimeout(()=>{a.pause(); load(a,at(clip+1)); cur=1-cur; fading=false;},1100);
  }
  vids.forEach(v=>v.addEventListener('timeupdate',()=>{ if(v===vids[cur]&&v.currentTime>=Number(v.dataset.end||99)-1) next(); }));
  vids.forEach(v=>v.addEventListener('ended',()=>{ if(v===vids[cur]) next(); }));
  function sync(){
    if(!started) return;
    const go=inView&&!userPaused&&!R();
    if(go) play(vids[cur]); else vids.forEach(v=>v.pause());
    box.classList.toggle('still',R());
    setBtn();
  }
  btn.addEventListener('click',()=>{userPaused=!userPaused; sync();});
  new IntersectionObserver(es=>{inView=es[0].isIntersecting; if(inView) start(); sync();},{threshold:.25}).observe(box);
  addEventListener('hu:prefs',e=>{if(e.detail.pref==='motion'){ if(!R()&&inView) start(); sync(); }});
})();
