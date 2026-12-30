(function(){'use strict';
const db=()=>window.hwcSupabase,me=()=>window.hwcCurrentUser;
function el(t,p,...k){const e=document.createElement(t);Object.assign(e,p||{});e.append(...k.filter(x=>x!=null));return e}
const card=(...k)=>el('div',{className:'gc-card'},...k),h=t=>el('h3',{textContent:t});
const sel=(n,o)=>el('select',{name:n},...o.map(([v,t])=>el('option',{value:v,textContent:t})));
const inp=(n,l,type='text',x)=>el('label',{},l,el('input',Object.assign({name:n,type,required:true},x)));
const day=d=>d?new Date(d).toLocaleString():'';
async function q(p){const{data,error}=await p;if(error)throw error;return data}
function btn(t,fn,msg){return el('button',{type:'button',textContent:t,onclick:async e=>{const b=e.target;b.disabled=true;try{await fn()}catch(x){msg.textContent=x.message}b.disabled=false}})}
function form(fields,label,fn){const m=el('p',{role:'status'}),b=el('button',{textContent:label}),f=el('form',{className:'gc-card'},...fields,b,m);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;m.textContent='Saving…';try{await fn(new FormData(f),t=>m.textContent=t);}catch(x){m.textContent=x.message}b.disabled=false};return f}
async function list(box,query,row,empty){const l=el('div');box.append(l);l.textContent='Loading…';try{const d=await q(query);l.replaceChildren(...(d&&d.length?d.map(row):[el('p',{textContent:empty})]))}catch(x){l.textContent=x.message}}

async function kyc(r){
 r.append(h('Identity verification (KYC)'),el('p',{textContent:'Send your details, a photo of your ID and a selfie. Only you and authorised reviewers can open them. JPG, PNG, WebP or PDF, up to 5 MB.'}));
 const rows=await q(db().from('identity_reviews').select('status,reason,created_at,reviewed_at').eq('user_id',me().id).order('created_at',{ascending:false}).limit(5));
 rows.forEach(x=>r.append(card(el('strong',{textContent:x.status.toUpperCase()}),el('p',{textContent:'Sent '+day(x.created_at)+(x.reason?'. Reason: '+x.reason:'')}))));
 if(rows[0]&&rows[0].status!=='rejected')return;
 const file=(n,l)=>inp(n,l,'file',{accept:'image/jpeg,image/png,image/webp,application/pdf'});
 r.append(form([inp('full_name','Full name'),inp('birth_date','Date of birth','date'),inp('country','Country'),sel('doc_type',[['national_id','National ID'],['passport','Passport']]),inp('doc_number','Document number'),file('front','ID photo'),file('selfie','Selfie')],'Submit for review',async (d,msg)=>{
  const row={};for(const k of['full_name','birth_date','country','doc_type','doc_number'])row[k]=d.get(k).trim();
  for(const k of['front','selfie']){const f=d.get(k),path=me().id+'/'+crypto.randomUUID()+'-'+k;await upload('identity-docs',path,f,t=>msg(t));row[k+'_path']=path}
  await q(db().from('identity_reviews').insert(row));open('kyc')}));
}
async function money(r,kind){
 const title=kind==='deposit'?'Deposit':'Withdraw';
 r.append(h(title+' requests'),el('p',{textContent:'Demonstration only. A request is a record for an administrator to read. No money is sent, received or credited, so do not pay anyone.'}),
 form([inp('amount','Example amount','number',{min:1,max:1000000,step:'any'}),inp('note','Note','text',{required:false,maxLength:300})],'Send demo request',async d=>{await q(db().from('demo_requests').insert({kind,amount:Number(d.get('amount')),note:d.get('note')}));open(kind)}),h('History'));
 await list(r,db().from('demo_requests').select('*').eq('user_id',me().id).eq('kind',kind).order('created_at',{ascending:false}),x=>card(el('p',{textContent:x.amount+' · '+x.status+' · '+day(x.created_at)})),'No requests yet.');
}
const tabs={Members:async(r,m)=>{const s=el('input',{placeholder:'Search members',oninput:()=>r.querySelectorAll('.gc-card').forEach(c=>c.hidden=!c.textContent.toLowerCase().includes(s.value.toLowerCase()))});r.append(s);await list(r,db().from('profiles').select('id,full_name,country,account_status,kyc_status').limit(200),x=>{const n=inp('p','Points','number',{min:1}),a=n.querySelector('input'),t=inp('t','Notification');
  return card(el('strong',{textContent:x.full_name||x.id}),el('p',{textContent:[x.country,x.account_status,'KYC '+(x.kyc_status||'none')].join(' · ')}),
  btn('Activate',async()=>{await q(db().rpc('admin_set_account_status',{p_user:x.id,p_status:'active'}));open('admin')},m),btn('Suspend',async()=>{await q(db().rpc('admin_set_account_status',{p_user:x.id,p_status:'suspended'}));open('admin')},m),
  n,btn('Award points',async()=>{await q(db().rpc('admin_award_points',{p_user:x.id,p_points:Number(a.value),p_reason:'Admin award'}));m.textContent='Points awarded'},m),
  t,btn('Send notification',async()=>{await q(db().from('notifications').insert({user_id:x.id,title:t.querySelector('input').value}));m.textContent='Notification sent'},m))},'No members.')},
 KYC:async(r,m)=>{const all=await q(db().from('identity_reviews').select('user_id,doc_number'));const dup=x=>all.some(y=>y.user_id!==x.user_id&&y.doc_number.replace(/\W/g,'').toLowerCase()===x.doc_number.replace(/\W/g,'').toLowerCase());await list(r,db().from('identity_reviews').select('*').order('created_at',{ascending:false}).limit(100),x=>{const why=inp('r','Rejection reason'),view=p=>async()=>{const w=window.open('');const d=await q(db().storage.from('identity-docs').createSignedUrl(p,60));w.location=d.signedUrl},review=s=>async()=>{await q(db().rpc('admin_review_identity',{p_id:x.id,p_status:s,p_reason:why.querySelector('input').value}));open('admin')};
  return card(el('strong',{textContent:x.full_name+' · '+x.status+(dup(x)?' · ⚠ same document number on another account':'')}),el('p',{textContent:[x.birth_date,x.country,x.doc_type,x.doc_number,day(x.reviewed_at),x.reviewed_by?'by '+x.reviewed_by:'',x.reason].filter(Boolean).join(' · ')}),btn('Open ID',view(x.front_path),m),btn('Open selfie',view(x.selfie_path),m),...(x.status==='pending'?[why,btn('Approve',review('approved'),m),btn('Reject',review('rejected'),m)]:[]))},'No applications.')},
 Requests:async(r,m)=>list(r,db().from('demo_requests').select('*').order('created_at',{ascending:false}).limit(100),x=>card(el('p',{textContent:[x.kind,x.amount,x.status,x.note,x.user_id].join(' · ')}),...['reviewed','closed'].map(s=>btn('Mark '+s,async()=>{await q(db().from('demo_requests').update({status:s}).eq('id',x.id));open('admin')},m))),'No requests.'),
 Sports:async r=>{r.append(form([inp('title','Title'),inp('summary','Summary'),sel('category',['general','football','cricket','basketball'].map(v=>[v,v]))],'Publish',async d=>{await q(db().from('sports_updates').insert({...Object.fromEntries(d),published:true,published_at:new Date().toISOString(),created_by:me().id}));open('admin')}));await list(r,db().from('sports_updates').select('id,title,published').order('created_at',{ascending:false}),x=>card(el('p',{textContent:x.title}),btn(x.published?'Unpublish':'Publish',async()=>{await q(db().from('sports_updates').update({published:!x.published}).eq('id',x.id));open('admin')},r)),'No updates.')},
 Activity:async r=>list(r,db().from('activity_events').select('*').order('created_at',{ascending:false}).limit(100),x=>card(el('p',{textContent:[x.event_type,x.user_id,day(x.created_at)].join(' · ')})),'No activity.'),
 Audit:async r=>list(r,db().from('admin_audit').select('*').order('created_at',{ascending:false}).limit(100),x=>card(el('p',{textContent:[x.action,x.target,x.admin_id,day(x.created_at)].join(' · ')})),'No entries.')};
const rpc=(n,a)=>q(db().rpc(n,a));
async function referral(r){
 const p=await q(db().from('profiles').select('referral_code').eq('id',me().id).maybeSingle()),code=p&&p.referral_code||'',link=location.origin+location.pathname+'?ref='+code,m=el('p',{role:'status'});
 const copy=t=>async()=>{await navigator.clipboard.writeText(t);m.textContent='Copied'};
 r.append(h('Referrals'),card(el('strong',{textContent:'Your code: '+code}),el('p',{textContent:link}),btn('Copy code',copy(code),m),btn('Copy link',copy(link),m),btn('Share link',async()=>navigator.share?navigator.share({url:link}):copy(link)(),m),m),
 form([inp('code','Have a friend’s code? New accounts only')],'Use code',async d=>{await rpc('claim_referral',{p_code:d.get('code')});open('referral')}),h('Members you referred'));
 await list(r,db().from('referrals').select('created_at').eq('referrer_id',me().id).order('created_at',{ascending:false}),(x,i,a)=>card(el('p',{textContent:'Referral '+(a.length-i)+' · '+day(x.created_at)})),'No referrals yet.');
}
async function gift(r){
 const m=el('p',{role:'status'});r.append(h('Gift codes'),el('p',{textContent:'Codes give app points only. Points have no cash value.'}),form([inp('code','Gift code')],'Redeem',async d=>{await rpc('redeem_points_code',{p_code:d.get('code')});open('gift')}),h('Your redemptions'));
 await list(r,db().from('point_code_redemptions').select('*').eq('user_id',me().id).order('created_at',{ascending:false}),x=>card(el('p',{textContent:x.code+' · +'+x.points+' points · '+day(x.created_at)})),'No codes redeemed yet.');
}
async function notes(r){
 const m=el('p',{role:'status'});r.append(h('Notifications'),btn('Mark all as read',async()=>{await q(db().from('notifications').update({is_read:true}).eq('user_id',me().id));open('notes')},m),m);
 await list(r,db().from('notifications').select('*').eq('user_id',me().id).order('created_at',{ascending:false}).limit(100),x=>card(el('strong',{textContent:(x.is_read?'':'● ')+x.title}),el('p',{textContent:day(x.created_at)}),x.is_read?null:btn('Mark as read',async()=>{await q(db().from('notifications').update({is_read:true}).eq('id',x.id));open('notes')},m)),'No notifications.');
}
tabs['Gift codes']=async r=>{
 r.append(form([inp('code','Code (A-Z, 0-9, dash)'),inp('points','Points','number',{min:1,max:10000}),inp('max_uses','Usage limit','number',{min:1}),inp('expires_at','Expires (optional)','datetime-local',{required:false})],'Create or update code',async d=>{const e=d.get('expires_at');await q(db().from('point_codes').upsert({code:d.get('code').trim().toUpperCase(),points:+d.get('points'),max_uses:+d.get('max_uses'),expires_at:e?new Date(e).toISOString():null}));open('admin')}));
 await list(r,db().from('point_codes').select('*,point_code_redemptions(user_id,created_at)').order('created_at',{ascending:false}),x=>card(el('strong',{textContent:x.code+(x.active?' · active':' · off')}),el('p',{textContent:x.points+' points · used '+x.point_code_redemptions.length+'/'+x.max_uses+(x.expires_at?' · expires '+day(x.expires_at):'')}),...x.point_code_redemptions.map(u=>el('p',{textContent:u.user_id+' · '+day(u.created_at)})),btn(x.active?'Deactivate':'Activate',async()=>{await q(db().from('point_codes').update({active:!x.active}).eq('code',x.code));open('admin')},r)),'No codes yet.');
};
tabs.Referrals=async r=>{const s=el('input',{placeholder:'Search by member ID'}),out=el('div');r.append(s,out);
 const d=await q(db().from('referrals').select('*').order('created_at',{ascending:false}).limit(500));
 const show=()=>out.replaceChildren(el('p',{textContent:d.length+' referrals in total'}),...d.filter(x=>(x.referrer_id+x.referred_id).includes(s.value.trim())).map(x=>card(el('p',{textContent:x.referrer_id+' referred '+x.referred_id+' · '+day(x.created_at)}))));s.oninput=show;show()};
const pending=new URLSearchParams(location.search).get('ref');
try{if(pending)localStorage.setItem('gc-ref',pending)}catch(e){}
const claim=setInterval(async()=>{let c;try{c=localStorage.getItem('gc-ref')}catch(e){}if(!c)return clearInterval(claim);if(!db()||!me())return;clearInterval(claim);try{await rpc('claim_referral',{p_code:c})}catch(e){console.warn(e.message)}try{localStorage.removeItem('gc-ref')}catch(e){}},1500);
function upload(bucket,path,file,say){return db().auth.getSession().then(({data})=>new Promise((ok,no)=>{const c=db(),x=new XMLHttpRequest();x.open('POST',c.supabaseUrl+'/storage/v1/object/'+bucket+'/'+path);x.setRequestHeader('Authorization','Bearer '+data.session.access_token);x.setRequestHeader('apikey',c.supabaseKey);x.setRequestHeader('Content-Type',file.type);x.upload.onprogress=e=>say('Uploading '+Math.round(e.loaded/e.total*100)+'%');x.onload=()=>x.status<300?ok():no(Error('Upload failed ('+x.status+'). Use JPG, PNG, WebP or PDF up to 5 MB.'));x.onerror=()=>no(Error('Upload failed. Check your connection.'));x.send(file)}))}
let live;
async function chat(r){
 const staff=await q(db().rpc('is_gold_coin_admin'))===true,m=el('p',{role:'status'}),search=el('input',{placeholder:'Search conversations'}),listBox=el('div'),thread=el('div');r.append(h('Chat with support'),m,thread);
 if(!staff)r.append(form([inp('subject','Subject','text',{minLength:3}),inp('message','First message','text',{minLength:5})],'Start conversation',async d=>{await q(db().from('support_tickets').insert({user_id:me().id,subject:d.get('subject'),message:d.get('message')}));open('chat')}));
 r.append(search,listBox);
 const all=await q(db().from('support_tickets').select('*,support_messages(message,sender_id,read_at)').order('updated_at',{ascending:false}).limit(200))||[];
 const show=()=>listBox.replaceChildren(...all.filter(t=>(t.subject+t.message+t.user_id+(t.support_messages||[]).map(x=>x.message)).toLowerCase().includes(search.value.toLowerCase())).map(t=>{const n=(t.support_messages||[]).filter(x=>!x.read_at&&x.sender_id!==me().id).length;return card(el('strong',{textContent:t.subject+' · '+t.status+(n?' · '+n+' unread':'')}),btn('Open',()=>room(t),m))}));
 search.oninput=show;show();if(!all.length)listBox.textContent='No conversations yet.';
 async function room(t){
  const log=el('div');
  const load=async()=>{const d=await q(db().from('support_messages').select('*').eq('ticket_id',t.id).order('created_at'));await db().rpc('chat_mark_read',{p_ticket:t.id});
   log.replaceChildren(card(el('p',{textContent:t.message}),el('small',{textContent:day(t.created_at)})),...(d||[]).map(x=>{const mine=x.sender_id===me().id;return card(el('p',{textContent:(mine?'You: ':'')+x.message}),el('small',{textContent:day(x.created_at)+(mine?(x.read_at?' · Read':' · Sent'):'')}),x.attachment_path?btn('Open attachment',async()=>{const w=window.open('');w.location=(await q(db().storage.from('chat-files').createSignedUrl(x.attachment_path,60))).signedUrl},m):null)}))};
  const send=form([inp('text','Message','text',{required:false,maxLength:5000}),inp('file','Attachment','file',{required:false,accept:'image/jpeg,image/png,image/webp,application/pdf'})],'Send',async d=>{const f=d.get('file'),text=d.get('text').trim();if(!text&&!f.size)throw Error('Write a message or pick a file.');let path=null;if(f.size){path=t.id+'/'+crypto.randomUUID();await upload('chat-files',path,f,s=>m.textContent=s)}await q(db().from('support_messages').insert({ticket_id:t.id,sender_id:me().id,message:text||f.name,attachment_path:path}));send.reset();m.textContent='Sent';await load()});
  const toggle=staff?btn(t.status==='closed'?'Reopen':'Close',async()=>{await q(db().from('support_tickets').update({status:t.status==='closed'?'open':'closed'}).eq('id',t.id));open(box.dataset.v)},m):null;
  thread.replaceChildren(h(t.subject),log,t.status==='closed'&&!staff?el('p',{textContent:'This conversation is closed.'}):send,toggle||'');
  if(live)db().removeChannel(live);live=db().channel('gc-'+t.id).on('postgres_changes',{event:'*',schema:'public',table:'support_messages',filter:'ticket_id=eq.'+t.id},()=>load()).subscribe();
  await load();thread.scrollIntoView();
 }
}
tabs.Support=chat;
tabs.Overview=async r=>{const n=async(label,t,f)=>{let s=db().from(t).select('*',{count:'exact',head:true});if(f)s=s.eq(...f);const x=await s;r.append(card(el('strong',{textContent:label+': '+(x.error?x.error.message:x.count??0)})))};
 for(const a of[['Registered members','profiles'],['Active members','profiles',['account_status','active']],['Suspended members','profiles',['account_status','suspended']],['Pending KYC','identity_reviews',['status','pending']],['Referrals','referrals'],['Gift codes','point_codes'],['Redemptions','point_code_redemptions'],['Open conversations','support_tickets',['status','open']],['All conversations','support_tickets']])await n(...a)};
tabs.Announce=async r=>{r.append(form([inp('t','Announcement to all members','text',{maxLength:200})],'Send to everyone',async d=>{await rpc('admin_announce',{p_title:d.get('t')});open('admin')}),h('History'));await list(r,db().rpc('admin_announcements'),x=>card(el('strong',{textContent:x.title}),el('p',{textContent:day(x.created_at)+' · delivered '+x.sent+' · read '+x.read})),'No announcements.')};
/* Simulations: test units kept in this browser only */
function sim(kind){return async r=>{
 const key='gc-sim-'+kind+'-'+me().id,fresh=()=>({bal:kind==='mining'?0:10000,units:0,price:100,prices:[100],log:[]});let s;try{s=JSON.parse(localStorage.getItem(key))}catch(e){}s=s||fresh();
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(s))}catch(e){}open(kind)},add=(t,v)=>{s.log.unshift({t,at:Date.now()});s.log.length=Math.min(s.log.length,30);s.prices.push(v);s.prices=s.prices.slice(-40);save()};
 const info={staking:['Staking simulation','Staking means locking coins to help run a network. Real staking carries risk of loss. The rate below is one you choose, for arithmetic only.'],trading:['Trading simulation','A buy (long) gains when price rises and loses when it falls. Volatility is how much price moves. Spread is the gap between buy and sell. These prices are random, not market data.'],mining:['Mining simulation','Miners search for a hash below a target; difficulty sets how rare that is. This draws random numbers on tap and does not mine anything.']}[kind];
 const lo=Math.min(...s.prices),hi=Math.max(...s.prices),pts=s.prices.map((v,i)=>i*300/Math.max(s.prices.length-1,1)+','+(75-(v-lo)/(hi-lo||1)*70)).join(' ');
 const chart=el('div',{innerHTML:'<svg viewBox="0 0 300 80" width="100%" role="img" aria-label="Simulated data chart"><polyline fill="none" stroke="#f2c64e" stroke-width="2" points="'+pts+'"/></svg>'});
 const act=kind==='staking'?[form([inp('a','Test amount','number',{min:1,value:1000}),inp('d','Days','number',{min:1,max:365,value:30}),inp('y','Example yearly rate %','number',{min:-50,max:50,value:5,step:'any'})],'Run example',async d=>{const a=+d.get('a'),n=+d.get('d'),end=+(a*(1+d.get('y')/100*n/365)).toFixed(2);add(a+' test units, '+n+' days → '+end,end)})]
 :kind==='trading'?[btn('Next price',async()=>{s.price=+(s.price*(1+(Math.random()-.5)*.08)).toFixed(2);add('Price moved to '+s.price,s.price)}),btn('Test buy 1',async()=>{if(s.bal<s.price)return;s.bal=+(s.bal-s.price).toFixed(2);s.units++;add('Bought 1 at '+s.price,s.price)}),btn('Test sell 1',async()=>{if(!s.units)return;s.bal=+(s.bal+s.price).toFixed(2);s.units--;add('Sold 1 at '+s.price,s.price)})]
 :[btn('Run a simulated block',async()=>{const rate=Math.round(40+Math.random()*60),found=Math.random()<.25;if(found)s.bal++;add('Hash rate '+rate+' (simulated) · '+(found?'block found':'no block'),rate)})];
 r.append(h(info[0]),card(el('strong',{textContent:'SIMULATION: test data, no value'}),el('p',{textContent:info[1]})),card(el('strong',{textContent:kind==='trading'?'Test balance '+s.bal+' · units '+s.units+' · price '+s.price:kind==='mining'?'Test blocks '+s.bal+' · runs '+s.log.length:'Examples run: '+s.log.length})),chart,...act,h('History'),...s.log.map(x=>el('p',{textContent:day(x.at)+' · '+x.t})),btn('Reset test data',async()=>{s=fresh();save()}));
}}
let tab='Overview';
async function admin(r){
 if(!await q(db().rpc('is_gold_coin_admin'))){r.append(el('p',{textContent:'Administrators only.'}));return}
 const m=el('p',{role:'status'}),body=el('div');r.append(h('Admin dashboard'),el('nav',{className:'gc-tabs'},...Object.keys(tabs).map(k=>el('button',{type:'button',textContent:k,ariaPressed:String(k===tab),onclick:()=>{tab=k;open('admin')}}))),m,body);await tabs[tab](body,m);
}
let box;
function open(view){const r=box;r.replaceChildren();r.dataset.v=view;if(!db()||!me()){r.textContent='Please sign in.';return}
 const run={chat,staking:sim('staking'),trading:sim('trading'),mining:sim('mining'),kyc,admin,referral,gift,notes,deposit:x=>money(x,'deposit'),withdraw:x=>money(x,'withdraw')}[view];run(r).catch(x=>r.append(el('p',{textContent:x.message})))}
const views={kyc:'kyc','profile-kyc':'kyc','profile-security':'kyc','admin-control':'admin','gc-deposit':'deposit','gc-withdraw':'withdraw',referral:'referral','profile-invite':'referral',gift:'gift',notifications:'notes',chat:'chat',support:'chat',stake:'staking',trading:'trading',mining:'mining'};
window.GoldCenter=function(key,content){const v=views[key];if(!v)return false;
 box=el('section',{className:'app-page gc'});content.replaceChildren(box);open(v);return true};
/* entry buttons on Home */
setInterval(async()=>{const app=document.getElementById('hwc-app'),page=app&&app.querySelector('.app-page');if(!page||app.dataset.page!=='home'||page.querySelector('.gc-entry')||!db()||!me())return;
 const nav=el('nav',{className:'gc-tabs gc-entry'});page.append(nav);const go=k=>window.goldRender(k);
 [['gc-deposit','⬇ Deposit requests'],['gc-withdraw','⬆ Withdraw requests'],['kyc','🪪 KYC'],['gift','🎁 Gift code'],['notifications','🔔 Notifications'],['stake','◈ Staking simulation'],['mining','⛏ Mining']].forEach(([k,t])=>nav.append(el('button',{type:'button',textContent:t,onclick:()=>go(k)})));
 const{data}=await db().rpc('is_gold_coin_admin');if(data===true)nav.append(el('button',{type:'button',textContent:'🛡 Admin',onclick:()=>go('admin-control')}))},700);
document.head.append(el('style',{textContent:'.gc,.gc form,.gc label{display:grid;gap:8px}.gc-card{display:grid;gap:8px;padding:14px;margin:6px 0;border:1px solid #d6a93a66;border-radius:14px;background:#d6a93a12;overflow-wrap:anywhere}.gc input,.gc select,.gc button,.gc-entry button{font:inherit;padding:10px;border-radius:10px;border:1px solid #d6a93a99;background:transparent;color:inherit;min-width:0}.gc select option{color:#111}.gc button,.gc-entry button{cursor:pointer;font-weight:700}.gc-tabs{display:flex;gap:6px;overflow-x:auto;margin-bottom:10px}.gc-tabs button{flex:0 0 auto}.gc-tabs [aria-pressed=true]{background:#f2c64e;color:#111}'}));
})();
