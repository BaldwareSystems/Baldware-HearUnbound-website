/* Announcement bar close */
(()=>{const promo=document.getElementById('promo'); if(promo) promo.querySelector('.close').addEventListener('click',()=>promo.remove());})();
/* Each topic fades in as it scrolls into view: heading first, then its questions, left and right columns offset slightly */
(()=>{
  const groups=[...document.querySelectorAll('.faq-group')];
  const show=g=>{
    g.querySelector('.faq-head').classList.add('in');
    g.querySelectorAll('.faq-col').forEach((col,c)=>{
      [...col.children].forEach((el,i)=>{el.style.setProperty('--delay',(0.06+i*0.08+c*0.06)+'s');el.classList.add('in');});
    });
  };
  if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches){groups.forEach(show);return;}
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){show(e.target);io.unobserve(e.target);}}),{rootMargin:'0px 0px -12% 0px',threshold:.08});
  groups.forEach(g=>io.observe(g));
})();
