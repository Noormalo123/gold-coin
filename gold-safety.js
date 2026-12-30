/* GOLD COIN: financial screens are demonstration only. Blocks money-moving and ID-upload calls. */
(function(){'use strict';
var msg={message:'Demonstration only: no real transactions in GOLD COIN.'};
var rpc=/withdraw|send_hewad|convert_assets|start_stak|settle|redeem_gift|mining_click|deposit/;
var tables=/deposit|withdraw|wallet|transaction|staking|exchange_rate|gift_claim|kyc/;
function no(){return Promise.resolve({data:null,error:msg})}
function blocked(){var r=no(),p=new Proxy(function(){},{get:function(_,k){if(k==='then'||k==='catch'||k==='finally')return r[k].bind(r);return function(){return p}}});return p}
var lib=window.supabase;
if(lib&&lib.createClient){var make=lib.createClient;lib.createClient=function(){var c=make.apply(this,arguments),_rpc=c.rpc.bind(c),_from=c.from.bind(c);
c.rpc=function(n){return rpc.test(n)?blocked():_rpc.apply(null,arguments)};
c.from=function(t){var q=_from(t);if(tables.test(t))['insert','update','upsert','delete'].forEach(function(m){q[m]=blocked});return q};
var f=c.functions,s=c.storage,sf=s&&s.from.bind(s);
if(f)Object.defineProperty(c,'functions',{value:{invoke:function(n,o){return /deposit/.test(n)?no():f.invoke(n,o)}}});
if(sf)s.from=function(n){var b=sf(n);if(/kyc/.test(n))b.upload=no;return b};
return c}}
var money=/wallet|trad|convert|deposit|withdraw|stak|history|transaction|send|gift|mining|kyc|afn|usd/i;
function note(){var app=document.getElementById('hwc-app');if(!app)return;var el=document.getElementById('gold-demo-note');
if(!el){el=document.createElement('div');el.id='gold-demo-note';el.setAttribute('role','note');el.textContent='Demonstration only. No real money or ID checks.';
el.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:calc(78px + env(safe-area-inset-bottom,0px));z-index:9999;padding:6px 12px;border-radius:99px;background:#f2c64e;color:#111;font:600 12px system-ui;white-space:nowrap;pointer-events:none';document.body.appendChild(el)}
el.hidden=!(money.test(app.dataset.page||'')&&getComputedStyle(app).display!=="none")}
document.addEventListener('DOMContentLoaded',function(){note();setInterval(note,500)});
})();
