// =====================================================================
// Independência — drive.js: DADOS NO APARELHO + SINCRONIZAÇÃO PELO GOOGLE DRIVE
// Cada registro (gasto, compra, mês...) fica guardado neste aparelho com o horário
// da última mudança. Ao entrar com o Google, tudo vai para um arquivo escondido do
// Drive (independencia.json, na pasta do app). Ao sincronizar, fica sempre a
// mudança mais recente de cada registro, inclusive as exclusões.
// Usa o mesmo cadastro no Google Cloud do Diário e da Agenda de Pesquisa.
// Carregue este arquivo antes do app.js.
// =====================================================================
/* ---------- versão GitHub: dados neste aparelho + arquivo escondido no Google Drive ---------- */
const HOST='github';
const GID='1051160223290-i8l8egjeqhp5246u05mfphu26fshpskq.apps.googleusercontent.com',GSC='https://www.googleapis.com/auth/drive.appdata',ARQ='independencia.json',LK='independencia-dados',SYK='independencia-sync';
let LD={docs:{}},LV=0,SY={on:0,email:'',tok:'',exp:0,rt:'',dirty:0,at:0},GTC=null,GCB=null,GBUSY=0,GQ=0,GTM=0,GERR='';const SUBS=new Set();
function ldLoad(){try{LD=JSON.parse(localStorage.getItem(LK))||{docs:{}}}catch{}if(!LD.docs)LD.docs={};try{Object.assign(SY,JSON.parse(localStorage.getItem(SYK))||{})}catch{}}
const ldSave=()=>{try{localStorage.setItem(LK,JSON.stringify(LD));return true}catch{return false}},sySave=()=>{try{localStorage.setItem(SYK,JSON.stringify(SY))}catch{}};
const fire=()=>SUBS.forEach(f=>{try{f()}catch(e){console.error(e)}}),tokOk=()=>!!SY.tok&&Date.now()<SY.exp-60e3;
function ldPut(p,o){o.t=Math.max(Date.now(),(LD.docs[p]?.t||0)+1);const old=LD.docs[p];LD.docs[p]=o;if(!ldSave()){if(old)LD.docs[p]=old;else delete LD.docs[p];const e=new Error('cheio');e.code='quota_exceeded';throw e}LV++;SY.dirty=1;sySave();fire();syncLater()}
function localDb(){const col=c=>{const ds=Object.entries(LD.docs).filter(([k,v])=>!v.x&&k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/')).map(([k,v])=>({id:k.slice(c.length+1),exists:true,data:()=>v.d}));return{docs:ds,size:ds.length,empty:!ds.length,metadata:{fromCache:false}}};
  const sub=f=>{SUBS.add(f);setTimeout(f,0);return()=>SUBS.delete(f)};
  return{collection:c=>({onSnapshot:n=>sub(()=>n(col(c)))}),doc:p=>({set:async v=>ldPut(p,{d:JSON.parse(JSON.stringify(v))}),delete:async()=>ldPut(p,{x:1}),onSnapshot:n=>sub(()=>{const v=LD.docs[p];n({exists:!!v&&!v.x,data:()=>v&&v.d,metadata:{fromCache:false}})})})}}
function quando(t){if(!t)return'nunca';const m=Math.round((Date.now()-t)/6e4);return m<1?'agora há pouco':m<60?'há '+m+' min':m<1440?'há '+Math.round(m/60)+' h':new Date(t).toLocaleDateString('pt-BR')}
function gLogin(then){const go=window.google?.accounts?.oauth2;if(!go)return toast(navigator.onLine?'O login do Google ainda está carregando. Tente de novo.':'Sem internet');
  if(!GTC)GTC=go.initTokenClient({client_id:GID,scope:GSC,callback:r=>GCB&&GCB(r),error_callback:e=>{GERR=e?.type==='popup_closed'?'':'login';syncUI();if(e?.type==='popup_failed_to_open')toast('O navegador bloqueou a janela do Google. Toque em Sincronizar.')}});
  GCB=r=>{if(!r||r.error){GERR='login';syncUI();return toast('Não foi possível entrar')}if(!(r.scope||'').includes('drive.appdata')){GERR='sem permissão do Drive';syncUI();return toast('Permita o acesso ao Google Drive para sincronizar')}
    SY.tok=r.access_token;SY.exp=Date.now()+(+r.expires_in||3600)*1e3;GERR='';sySave();then&&then()};
  GTC.requestAccessToken(SY.email?{prompt:'',hint:SY.email}:{prompt:'consent'})}
async function gF(path,o={}){const r=await fetch('https://www.googleapis.com'+path,{...o,headers:{Authorization:'Bearer '+SY.tok,...(o.headers||{})}});
  if(r.status===401){SY.tok='';SY.exp=0;sySave();throw new Error('auth')}
  const tx=await r.text();let b=tx;try{b=tx?JSON.parse(tx):null}catch{}if(!r.ok)throw new Error(b?.error?.message||'HTTP '+r.status);return b}
async function dFind(){const r=await gF('/drive/v3/files?spaces=appDataFolder&q='+encodeURIComponent(`name='${ARQ}' and trashed=false`)+'&fields=files(id,appProperties)&pageSize=10');return r?.files?.[0]||null}
async function dUp(id,tag){const B='b'+uid()+uid(),meta=id?{appProperties:{tag}}:{name:ARQ,parents:['appDataFolder'],appProperties:{tag}};
  const body=`--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${B}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({app:'Independência',v:1,docs:LD.docs})}\r\n--${B}--`;
  return gF('/upload/drive/v3/files'+(id?'/'+id:'')+'?uploadType=multipart&fields=id',{method:id?'PATCH':'POST',headers:{'Content-Type':'multipart/related; boundary='+B},body})}
// cada registro guarda o horário da última mudança: na sincronização fica sempre o mais recente de cada um
async function driveSync(){const v0=LV,f=await dFind();let down=0,need=SY.dirty;
  if(!f){const tag=uid();await dUp('',tag);SY.rt=tag}
  else{const rt=f.appProperties?.tag||'';
    if(rt!==SY.rt){const R=await gF('/drive/v3/files/'+f.id+'?alt=media');if(!R||typeof R.docs!=='object')throw new Error('arquivo do Drive inválido');
      const rd=R.docs;need=0;for(const [k,v] of Object.entries(rd)){const l=LD.docs[k];if(!l||v.t>l.t){LD.docs[k]=v;down=1}}
      for(const [k,v] of Object.entries(LD.docs)){const r=rd[k];if(!r||v.t>r.t)need=1}if(down&&!ldSave())throw new Error('armazenamento cheio')}
    if(need){const tag=uid();await dUp(f.id,tag);SY.rt=tag}else SY.rt=rt}
  if(LV===v0)SY.dirty=0;if(down)fire();return down?'down':need?'up':''}
async function syncNow(user){if(!SY.on){if(user){location.hash='#ajustes'}return}
  if(!navigator.onLine){GERR='sem internet';syncUI();if(user)toast('Sem internet: sincroniza quando a conexão voltar');return}
  if(!tokOk()){syncUI();if(user)gLogin(()=>syncNow(1));return}
  if(GBUSY){GQ=1;return}GBUSY=1;GERR='';syncUI();
  try{const r=await driveSync();SY.at=Date.now();if(user)toast(r==='down'?'Dados do Drive trazidos':'Sincronizado')}
  catch(e){GERR=e.message==='auth'?'':e.message||'erro';if(e.message!=='auth'&&user)toast('Erro ao sincronizar: '+GERR)}
  GBUSY=0;sySave();syncUI();if(cur==='ajustes'&&!document.activeElement?.closest?.('#app form,#app textarea'))render();if(GQ){GQ=0;syncLater(1000)}}
function syncLater(ms){if(HOST!=='github'||!SY.on)return;clearTimeout(GTM);GTM=setTimeout(()=>syncNow(),ms==null?3000:ms)}
function syncUI(){if(HOST!=='github')return;let b=$('sbar');if(!b){b=document.createElement('button');b.id='sbar';b.type='button';b.className='sbar';b.textContent='Toque para sincronizar com o Google Drive';document.body.prepend(b)}b.hidden=!(SY.on&&!tokOk()&&!GBUSY)}
function gCon(){gLogin(async()=>{try{const a=await gF('/drive/v3/about?fields=user(emailAddress)');SY.email=a?.user?.emailAddress||SY.email}catch{}SY.on=1;SY.dirty=1;sySave();render();syncNow(1)})}
function driveH(){if(!SY.on)return `<section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Sincronizar com o Google Drive</h2><p class="note">Os dados vão para um arquivo escondido do seu Drive, que só este app lê. Entre com a mesma conta em todos os aparelhos. É o mesmo cadastro do Google dos seus apps de pesquisa: se aparecer o aviso de app não verificado, toque em Avançado › Acessar.</p><button class="btn" id="g-con" type="button">Entrar com Google</button></section>`;
  return `<section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Google Drive</h2><p style="margin:0"><b>${esc(SY.email||'Conta Google conectada')}</b><br><span class="note">${GBUSY?'Sincronizando…':'Última sincronização: '+quando(SY.at)}${GERR?' · problema: '+esc(GERR):''}</span></p>${tokOk()?'':'<p class="note">O Google libera o acesso por cerca de 1 hora de cada vez. Para continuar sincronizando, toque em Sincronizar agora (ou na faixa do alto).</p>'}<div class="fr"><button class="btn" id="g-sync" type="button">Sincronizar agora</button><button class="btn2" id="g-des" type="button">Desconectar</button></div><p class="note">Enquanto o acesso vale, cada mudança vai sozinha para o Drive em poucos segundos. Sem internet tudo continua funcionando e é enviado depois.</p></section>`}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncLater(400)});addEventListener('online',()=>syncLater(400));
