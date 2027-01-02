(function(){'use strict';
const db=()=>window.hwcSupabase,prev=window.GoldCenter;
function el(t,p,...k){const e=document.createElement(t);Object.assign(e,p||{});e.append(...k.filter(x=>x!=null&&x!==false));return e}
const q=async p=>{const{data,error}=await p;if(error)throw error;return data};
const card=(...k)=>el('div',{className:'gc-card'},...k),day=d=>new Date(d).toLocaleString(),text=t=>el('span',{textContent:t});
let tab='Overview',root,msg,cfg=null,admin=false;
const btn=(t,fn)=>el('button',{type:'button',textContent:t,onclick:async e=>{const b=e.target;b.disabled=true;try{await fn()}catch(x){msg.textContent=x.message}b.disabled=false}});
const input=(placeholder,type='text')=>el('input',{placeholder,type});
function table(box,rows,line){const s=input('Search or filter'),out=el('div');const show=()=>{const f=rows.filter(r=>Object.values(r).join(' ').toLowerCase().includes(s.value.toLowerCase()));out.replaceChildren(...(f.length?f.map(line):[text('Nothing found.')]))};s.oninput=show;box.append(s,out);show()}
const tabs={
 async Overview(b){const count=async(t,f)=>{let s=db().from(t).select('*',{count:'exact',head:true});if(f)s=f(s);const r=await s;if(r.error)throw r.error;return r.count||0};
  const v=[['Registered users',await count('profiles')],['Active test stakes',await count('test_stakes',s=>s.is('closed_at',null))],['Pending requests',await count('demo_requests',s=>s.eq('status','submitted'))+await count('identity_reviews',s=>s.eq('status','pending'))],['Recorded transactions',await count('test_ledger')]];
  b.append(...v.map(([k,n])=>card(text(k),el('h2',{textContent:String(n)}))))},
 async Users(b){table(b,await q(db().rpc('admin_users')),u=>{const asset=el('select',{},el('option',{textContent:'USDT'}),el('option',{textContent:'GLC'})),amt=input('Amount (+ or -)','number'),why=input('Reason (required)');
  return card(el('strong',{textContent:u.name||'No name'}),text(u.email+' · '+u.role+' · '+u.status),text('Test credits: '+u.usdt+' USDT · '+u.glc+' GLC'),asset,amt,why,
  btn('Adjust test balance',async()=>{await q(db().rpc('admin_adjust',{p_user:u.id,p_asset:asset.value,p_delta:Number(amt.value),p_reason:why.value}));open()}),
  u.role!=='admin'&&btn(u.status==='suspended'?'Activate':'Suspend',async()=>{await q(db().rpc('admin_set_account_status',{p_user:u.id,p_status:u.status==='suspended'?'active':'suspended'}));open()}))})},
 async Queue(b){const users=await q(db().rpc('admin_users')),who=id=>{const u=users.find(x=>x.id===id);return u?(u.name||'')+' '+u.email:id};
  b.append(text('Requests are example records. Nothing is paid out or deducted.'));
  for(const r of await q(db().from('demo_requests').select('*').eq('status','submitted').order('created_at'))){const note=input('Note (optional)');const set=status=>async()=>{await q(db().from('demo_requests').update({status,admin_note:note.value||null}).eq('id',r.id));open()};
   b.append(card(el('strong',{textContent:r.kind+' example · '+r.amount}),text(who(r.user_id)+' · '+day(r.created_at)),text(r.note||''),note,btn('Mark reviewed',set('reviewed')),btn('Reject',set('rejected'))))}
  for(const k of await q(db().from('identity_reviews').select('*').eq('status','pending').order('created_at'))){const why=input('Reason (needed to reject)');
   const view=p=>async()=>{const w=window.open('');w.location=(await q(db().storage.from('identity-docs').createSignedUrl(p,60))).signedUrl};
   const review=s=>async()=>{await q(db().rpc('admin_review_identity',{p_id:k.id,p_status:s,p_reason:why.value}));open()};
   b.append(card(el('strong',{textContent:'KYC · '+k.full_name}),text(who(k.user_id)+' · '+day(k.created_at)),text([k.birth_date,k.country,k.doc_type,k.doc_number].join(' · ')),btn('Open ID',view(k.front_path)),btn('Open selfie',view(k.selfie_path)),why,btn('Approve',review('approved')),btn('Reject',review('rejected'))))}},
 async Logs(b){const users=await q(db().rpc('admin_users'));const rows=(await q(db().rpc('admin_log'))).map(r=>({...r,email:(users.find(u=>u.id===r.user_id)||{}).email||r.user_id}));
  table(b,rows,r=>card(el('strong',{textContent:r.type+' · '+r.detail}),text(r.email),text('['+r.status+'] '+day(r.created_at))))},
 async Settings(b){const s=await q(db().from('platform_settings').select('*').single());const field=(label,key)=>{const i=el('input',{type:'number',step:'any',value:s[key]});i.dataset.k=key;return el('label',{},label,i)};
  const m=el('input',{type:'checkbox',checked:s.maintenance});const box=card(field('GLC per 1 USDT (test)','swap_rate'),field('Daily gift (GLC)','daily_gift'),field('Simulated staking rate % (0-20)','apr_percent'),el('label',{},m,' Maintenance mode'));
  box.append(btn('Save settings',async()=>{const v={maintenance:m.checked};box.querySelectorAll('[data-k]').forEach(i=>v[i.dataset.k]=Number(i.value));await q(db().from('platform_settings').update(v).eq('id',1));cfg=v;msg.textContent='Saved'}));b.append(box)}
};
async function open(){const body=el('div');msg=el('p',{role:'status'});
 root.replaceChildren(el('h3',{textContent:'Admin Control Panel'}),el('nav',{className:'gc-tabs'},...Object.keys(tabs).map(k=>el('button',{type:'button',textContent:k,ariaPressed:String(k===tab),onclick:()=>{tab=k;open()}})),el('button',{type:'button',textContent:'Other tools',onclick:()=>prev('admin-control',root.parentElement)})),msg,body);
 try{if(await q(db().rpc('is_kyc_reviewer'))!==true){root.replaceChildren(text('Administrators only.'));return}await tabs[tab](body)}catch(x){msg.textContent=x.message}}
window.GoldCenter=function(key,content){if(key!=='admin-control')return prev(key,content);root=el('section',{className:'app-page gc'});content.replaceChildren(root);open();return true};
/* apply saved settings to Home pop-ups and show the maintenance notice */
async function load(){if(!db()||!window.hwcCurrentUser)return;const{data}=await db().from('platform_settings').select('*').single();if(!data)return;cfg=data;admin=(await db().rpc('is_kyc_reviewer')).data===true;
 const n=document.getElementById('gold-maint');if(cfg.maintenance&&!admin){if(!n)document.body.append(el('div',{id:'gold-maint',textContent:'Maintenance in progress. Please come back later.',style:'position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:#0a0a0a;color:#f2c64e;text-align:center'}))}else if(n)n.remove()}
setInterval(load,20000);setTimeout(load,3000);
new MutationObserver(()=>{const d=document.querySelector('dialog.gh:not([data-cfg])');if(!d||!cfg)return;d.dataset.cfg='1';const t=d.querySelector('h3').textContent,p=d.querySelector('p'),f=d.querySelector('form');
 if(t==='Swap test credits'){p.textContent='Test rate: 1 USDT = '+cfg.swap_rate+' GLC';f.oninput=()=>{f.querySelector('output').textContent='You get '+(f.asset.value==='USDT'?f.amt.value*cfg.swap_rate+' GLC':f.amt.value/cfg.swap_rate+' USDT')}}
 if(t==='Stake test credits')p.textContent='Simulation at an example '+cfg.apr_percent+'% a year. Not an investment.';
 if(t==='Daily Gift')p.textContent=cfg.daily_gift+' test GLC every 24 hours.'}).observe(document.body,{childList:true,subtree:true});
})();
