(()=>{
  if(window.vnHighlight)return;
  const STYLE_ID='vn-highlight-style';
  if(!document.getElementById(STYLE_ID)){
    const s=document.createElement('style');s.id=STYLE_ID;
    s.textContent='@keyframes vn-flash{0%{box-shadow:0 0 0 0 rgba(37,99,235,.7),0 0 0 0 rgba(37,99,235,.35);background-color:rgba(37,99,235,.18)}50%{box-shadow:0 0 0 8px rgba(37,99,235,.35),0 0 24px 4px rgba(37,99,235,.25);background-color:rgba(37,99,235,.1)}100%{box-shadow:0 0 0 0 rgba(37,99,235,0),0 0 0 0 rgba(37,99,235,0);background-color:transparent}}.vn-flash{animation:vn-flash 2.4s ease-out 1;border-radius:8px;position:relative;z-index:1}';
    document.head.appendChild(s);
  }
  const findEl=raw=>{
    if(!raw)return null;
    const id=String(raw);
    const esc=window.CSS&&CSS.escape?CSS.escape(id):id.replace(/[^a-zA-Z0-9_-]/g,'\\$&');
    const sel=['[data-id="'+esc+'"]','[data-pid="'+esc+'"]','[data-rid="'+esc+'"]','[data-worker-id="'+esc+'"]','[data-cred-id="'+esc+'"]','[data-code="'+esc+'"]','[data-nid="'+esc+'"]','[data-patient-id="'+esc+'"]','#'+esc,'#row-'+esc];
    for(const q of sel){try{const el=document.querySelector(q);if(el)return el}catch(e){}}
    return null;
  };
  window.vnHighlight=(entityId,opts)=>{
    const delay=(opts&&opts.delay)||220;
    const retries=(opts&&opts.retries)||4;
    let tries=0;
    const run=()=>{
      const el=findEl(entityId);
      if(!el){if(++tries<retries)setTimeout(run,delay);return}
      try{el.scrollIntoView({behavior:'smooth',block:'center'})}catch(e){try{el.scrollIntoView()}catch(e2){}}
      el.classList.remove('vn-flash');void el.offsetWidth;el.classList.add('vn-flash');
      setTimeout(()=>el.classList.remove('vn-flash'),2500);
    };
    setTimeout(run,delay);
  };
})();
