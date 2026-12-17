// =====================================================================
// Independência — app.js: telas, cálculos (Tesouro IPCA+, plano, financiamento)
// e ações. Os dados chegam pelo drive.js (versão GitHub).
// Seus valores pessoais NÃO ficam aqui: vêm do backup e ficam no aparelho/Drive.
// =====================================================================
const CATS=['Aluguel','Condomínio','Alimentação','Mercado/Feira','En. Elétrica','Internet','Streamings','Gatos','Metrô','Cartão Nubank','Cartão BB','Uber/Transporte','Caixinha','Moto','Loteria/Jogos','Saúde','Outros','Extraordinários','Pai/Mãe','Rolê','Esbanjamento','Viagens'];
const NAO_REC=['Pai/Mãe','Extraordinários','Rolê','Esbanjamento','Viagens'];
const FREQ=['Alimentação','Mercado/Feira','Gatos','Moto','Rolê','Viagens'];
const FONTES=['Cartão Nu','Conta Nu','Cartão BB','Conta BB','VA/VR'];
const VAVR_CATS=['Alimentação','Mercado/Feira','Rolê'];
const PESSOAL={};   // seus valores chegam pelo backup e ficam só no seu aparelho e no seu Drive
const DEF={meta:7000,taxa0:0.072,taxa1:0.072,aporte:2000,extra:0,reserva:0,stop:'2032-02',apto:true,itbi:15000,entradaC4:20000,imovel:400000,entrada:200000,jurosM:0.00779718123756068,trM:0.00125693673564108,dfi:34.32,tarifa:25,fgts:true,fgtsValor:10000,extraFin:0,finModo:'parcela',aluguel:2000,inicioParc:'2027-03',pu:4202.85,puData:'2026-12-03',reservaMeta:30000,comprado:false,entrInv:{},inssN:0,inssDe:'',inssAte:'',inssMedia:0,inss65:0,fapNome:'Emprego',fap:null,tema:'auto',...PESSOAL};
const VNA_ABR26=4673.25, VNA0=4742.74022903157, F1=0.0187413185641077, FS=0.0246943186412254, CP=Math.sqrt(1.06)-1;
const MIPB=[[38,0.000202818],[98,0.000262125],[158,0.000388874],[218,0.000664393],[278,0.001458849],[338,0.00275],[398,0.00369],[999,0.00505]];
const S={gastos:[],compras:[],hist:{},entradas:{},contas:[],cfg:{...DEF},sim:null,loaded:{},db:null};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const R=(v,d=0)=>(v<0?'− ':'')+'R$ '+Math.abs(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const N=(v,d=2)=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
const P=(v,d=2)=>N(v*100,d)+'%';
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const ym=s=>s.slice(0,7);
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const mesNome=k=>{const [y,m]=k.split('-');return MES[m-1]+'/'+y.slice(2)};
const mesLongo=k=>{const [y,m]=k.split('-');return ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][m-1]+' de '+y};
const addM=(k,n)=>{let [y,m]=k.split('-').map(Number);m+=n;y+=Math.floor((m-1)/12);m=((m-1)%12+12)%12+1;return y+'-'+pad(m)};
const toNum=s=>{s=String(s).trim().replace(/[R$\s]/g,'');if(/,\d{1,2}$/.test(s)||/^\-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');else s=s.replace(/,/g,'');const v=parseFloat(s);return isNaN(v)?0:v};
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2600)}
const C=()=>({...DEF,...S.cfg,...(S.sim||{})});

/* ---------- modelo da renda (mesma lógica da aba Plano 2032) ---------- */
const sDate=s=>{const t=new Date(2026,7+6*s,15);return t};
const sKey=s=>{const t=sDate(s);return t.getFullYear()+'-'+pad(t.getMonth()+1)};
const vna=s=>s<=0?VNA0:VNA0*(1+F1)*Math.pow(1+FS,s-1);
const nRem=s=>{const t=sDate(s);return 2*(2060-t.getFullYear())+(t.getMonth()===1?1:0)};
function cot(y,n){const ys=Math.sqrt(1+y)-1;return CP*(1-Math.pow(1+ys,-n))/ys+Math.pow(1+ys,-n)}
function rate(c,s){const t=sDate(s-1);const f=Math.min(1,Math.max(0,(t.getFullYear()+t.getMonth()/12-2027)/2));return c.taxa0+(c.taxa1-c.taxa0)*f}
function irDias(d){return d<=180?0.225:d<=360?0.2:d<=720?0.175:0.15}
const sOf=k=>{const [y,m]=k.split('-').map(Number);return Math.round(((y-2026)*12+(m-8))/6)};
function semOfMonth(k){const [y,m]=k.split('-').map(Number);let cy=y,cm;if(m>=3&&m<=8)cm=8;else if(m>=9){cm=2;cy=y+1}else cm=2;return sOf(cy+'-'+pad(cm))}
function finSim(c,o={}){
  const P0=Math.max(0,c.imovel-c.entrada),i=c.jurosM,tr=c.trM,mode=o.modo||c.finModo,fg=o.fgts??c.fgts,ex=o.extra??c.extraFin;
  const stopK=c.stop,start=c.inicioParc,rows=[];let s=P0,base=P0,tot=0,jur=0;
  for(let k=1;k<=420&&s>0.01;k++){
    const key=addM(start,k-1);s*=1+tr;base*=1+tr;const ba=base/(420-k+1);base-=ba;
    const am=mode==='prazo'?Math.min(s,ba):s/(420-k+1);
    const mip=MIPB.find(b=>k<=b[0])[1],j=s*i,parc=am+j+s*mip+c.dfi+c.tarifa;
    tot+=parc;jur+=j;s-=am;
    if(fg&&k%24===0&&key<=stopK){s-=Math.min(s,c.fgtsValor)}
    if(ex>0){const x=Math.min(s,ex);s-=x;tot+=x}
    rows.push({k:key,parc,saldo:s});
  }
  return {rows,tot,jur,fim:rows.length?rows[rows.length-1].k:start,P0};
}
function model(c,stopK,until){
  const now=today(),regs=S.compras.filter(x=>x.qtd);
  let s0=1;while(sDate(s0)<new Date(now))s0++;
  const H={},A={},Rr={},I={},out={};
  let pend=0;{let m=ym(now);const has=regs.some(x=>ym(x.data)===m);if(has)m=addM(m,1);while(m<sKey(s0)){pend++;m=addM(m,1)}}
  const qReg=regs.reduce((a,x)=>a+x.qtd,0);
  A[s0]=pend*c.aporte/c.pu;H[s0]=qReg+A[s0];Rr[s0]=0;
  const fin=c.apto?finSim(c):{rows:[]};const parcBy={};fin.rows.forEach(r=>parcBy[r.k]=r.parc);
  const signS=semOfMonth(addM(c.inicioParc,-1));
  const stopS=sOf(stopK),endS=until??stopS+4;
  for(let s=s0;s<=endS;s++){
    const y=rate(c,s),ys=Math.sqrt(1+y)-1,work=s<=stopS;
    if(s>s0){
      let ap=(work?c.aporte*6*vna(s)/vna(2):0)+((c.entrInv||{})[sKey(s)]||0);
      if(c.apto&&sKey(s)==='2027-08')ap-=c.entradaC4;
      if(c.apto&&s===Math.max(signS,s0+1))ap-=c.itbi;
      if(c.apto&&work){for(let k=-5;k<=0;k++){const mk=addM(sKey(s),k);if(mk>=c.inicioParc)ap+=c.aluguel*Math.pow(1.004074,mOff(mk))-(parcBy[mk]||0)}}
      if(work)ap+=c.extra*6*vna(s)/VNA_ABR26;
      if(c.reserva&&s>stopS-4&&s<=stopS)ap-=c.reserva/4*vna(s)/VNA_ABR26;
      const ce=cot(y,nRem(s-1)),pR=vna(s-1)*ce,pA=pR*Math.sqrt((vna(s)/vna(s-1))*(1+ys));
      Rr[s]=work?I[s-1]/pR:0;A[s]=ap/pA;H[s]=H[s-1]+A[s]+Rr[s];
    }
    const gross=vna(s)*CP,cd=sDate(s);let net=0;
    regs.forEach(x=>{const d=(cd-new Date(x.data))/864e5;net+=x.qtd*gross*(1-irDias(d))});
    for(let b=s0;b<=s;b++){const k=s-b,ia=k<4?[0.225,0.2,0.175,0.175][k]:0.15,ir=k<3?[0.2,0.175,0.175][k]:0.15;net+=(A[b]||0)*gross*(1-ia)+(Rr[b]||0)*gross*(1-ir)}
    I[s]=net-H[s]*0.001*vna(s)*cot(y,nRem(s));
    out[s]={k:sKey(s),H:H[s],I:I[s],real:I[s]/6*VNA_ABR26/vna(s)};
  }
  return {out,s0,stopS};
}
const mOff=k=>{const [y,m]=k.split('-').map(Number);return (y-2026)*12+m-12};
function resumo(c){
  const m=model(c,c.stop);const st=m.out[m.stopS],rg=m.out[m.stopS+4];
  let quando=null;for(let s=m.s0+1;s<=m.s0+24&&!quando;s++){const k=sKey(s),r=model(c,k,s+4);if(r.out[s+4].real>=c.meta)quando=k}
  return {m,st,rg,quando};
}

/* ---------- dados ---------- */
const sumBy=(arr,f)=>arr.reduce((a,x)=>a+f(x),0);
function gastosMes(k){
  const l=S.gastos.filter(g=>ym(g.data)===k),h=S.hist[k]||{},o={};CATS.forEach(c=>o[c]=+(h[c]||0));l.forEach(g=>o[g.cat]=(o[g.cat]||0)+g.valor);
  return {cats:o,lanc:l,hist:!!S.hist[k],fonte:l.length?'lanc':S.hist[k]?'hist':'vazio'};
}
function mesesComDados(){const s=new Set([...Object.keys(S.hist),...S.gastos.map(g=>ym(g.data)),ym(today())]);return [...s].sort().reverse()}
function essencial(){const ms=mesesComDados().filter(k=>k<ym(today())).slice(0,12);if(!ms.length)return 0;let t=0;ms.forEach(k=>{const c=gastosMes(k).cats;t+=sumBy(CATS.filter(x=>!NAO_REC.includes(x)),x=>c[x]||0)});return t/ms.length}
const qtdTit=()=>sumBy(S.compras,x=>x.qtd);
function proxCupom(){const now=new Date(today());let s=1;while(sDate(s)<now)s++;const g=vna(s)*CP;let net=0;S.compras.forEach(x=>{const d=(sDate(s)-new Date(x.data))/864e5;net+=x.qtd*g*(1-irDias(d))});net-=qtdTit()*0.001*vna(s)*cot(0.072,nRem(s));return {d:sDate(s),v:net}}

/* ---------- telas ---------- */
let mesSel=ym(today()),gForm={cat:'Alimentação',fonte:'Cartão Nu'},cForm={tipo:'aporte'},imp=null,impFonte='Cartão Nu',editConta=null;
const V={};let inst=null,DESK=null;
function setTema(t){try{t==='light'||t==='dark'?localStorage.setItem('tema',t):localStorage.removeItem('tema')}catch{}if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;else delete document.documentElement.dataset.theme}
V.painel=()=>{
  const c=C(),r=resumo(c),st=r.st.real,rg=r.rg.real,pct=Math.min(100,rg/c.meta*100),falta=rg-c.meta;
  const q=qtdTit(),pc=proxCupom(),g=gastosMes(ym(today())),gt=sumBy(Object.values(g.cats),x=>x),es=essencial();
  const apM=sumBy(S.compras.filter(x=>ym(x.data)===ym(today())&&x.tipo==='aporte'),x=>x.qtd*x.preco);
  const anos=[];for(let s=r.m.s0;s<=r.m.stopS;s++){const o=r.m.out[s];if(o.k.endsWith('-02')||s===r.m.stopS)anos.push(o)}
  const mx=Math.max(...anos.map(a=>a.real),1);
  return `<div class="row"><div><p class="sub" style="margin:0">${esc(mesLongo(ym(today())))}</p><h1>Independência</h1></div><span class="tag">IPCA+ 2060 a ${P(c.taxa0)}</span></div>
  <section class="hero" style="display:flex;flex-direction:column;gap:10px"><p class="l">Renda a partir de ${esc(mesNome(c.stop))} (R$ de abr/2026)</p><p class="big">${R(st)}<span style="font-size:15px;color:#C9D1E0;font-weight:500"> /mês</span></p>
  <div class="bar" style="background:#2C3A5C"><i style="width:${pct}%;background:var(--amb)"></i></div>
  <div class="row" style="font-size:13px;color:#C9D1E0"><span>Meta ${R(c.meta)} · em regime ${R(rg)}</span><span style="color:#F2C27A;font-weight:600">${falta>=0?'folga de '+R(falta):'faltam '+R(-falta)}${r.quando?' · meta em '+esc(mesNome(r.quando)):''}</span></div></section>
  <div class="grid2">
   <a class="card mini" href="#titulos" style="text-decoration:none;color:inherit"><p class="l">Títulos hoje</p><p class="v">${N(q)}</p><p class="s">na parada: ${N(r.st.H,1)}</p></a>
   <div class="card mini"><p class="l">Aporte do mês</p><p class="v">${R(apM)}</p><p class="s">plano: ${R(c.aporte)}</p></div>
   <div class="card mini"><p class="l">Próximo cupom</p><p class="v">${pc.d.getDate()}/${pad(pc.d.getMonth()+1)}</p><p class="s">≈ ${R(pc.v)} líquido</p></div>
   <a class="card mini" href="#gastos" style="text-decoration:none;color:inherit"><p class="l">Gastos do mês</p><p class="v">${R(gt)}</p><p class="s" style="color:${gt>es?'var(--warn)':'var(--mut)'}">essencial ≈ ${R(es)}</p></a>
  </div>
  <section class="card"><div class="row"><h2>Renda projetada</h2><span class="note">R$ mil/mês de abr/26</span></div>
   <div class="cols" style="margin-top:10px">${anos.map(a=>`<div><span style="font-weight:600;color:var(--ink)">${N(a.real/1000,1)}</span><i style="height:${Math.max(4,a.real/mx*90)}px"></i><span>${esc(mesNome(a.k))}</span></div>`).join('')}</div>
   <a class="btn2" href="#mesames" style="width:100%;margin-top:12px">Ver mês a mês</a></section>`;
};
V.mesames=()=>{
  const net=VNA_ABR26*(CP*0.85-0.001)/6,by={};S.compras.forEach(x=>{const k=ym(x.data);by[k]=(by[k]||0)+x.qtd});
  const ks=Object.keys(by).sort();let tot=0,prev=null;const rows=ks.map(k=>{tot+=by[k];const r=tot*net,v=prev==null?null:r-prev;prev=r;return {k,b:by[k],tot,r,v}});
  const mx=Math.max(...rows.map(r=>r.r),1);
  return `<a class="back" href="#painel">‹ Painel</a><div><h1>Mês a mês</h1><p class="sub">Renda dos títulos que você já tem, em R$/mês de abr/2026 (IR de 15%)</p></div>
  <section class="card"><div class="cols">${rows.map(r=>`<div><i style="height:${Math.max(3,r.r/mx*100)}px"></i><span>${esc(mesNome(r.k).slice(0,3))}</span></div>`).join('')}</div></section>
  <section class="card" style="padding:6px 12px"><table class="t"><tr><th>Mês</th><th>Comprados</th><th>Total</th><th>Renda</th><th>Variação</th></tr>
  ${rows.slice().reverse().map(r=>`<tr><td>${esc(mesNome(r.k))}</td><td>${N(r.b)}</td><td>${N(r.tot)}</td><td>${R(r.r)}</td><td style="color:var(--acc);font-weight:600">${r.v==null?'—':'+'+R(r.v)}</td></tr>`).join('')}</table></section>`;
};
V.lancar=()=>{
  const f=gForm,cats=f.fonte==='VA/VR'?VAVR_CATS:FREQ;
  const recent=S.gastos.slice().sort((a,b)=>(b.criado||'').localeCompare(a.criado||'')).slice(0,6);
  return `<h1>Lançar gasto</h1>
  <form id="fg" class="card" style="display:flex;flex-direction:column;gap:14px">
   <label class="f">Valor (R$)<input id="g-valor" inputmode="decimal" placeholder="0,00" autocomplete="off" style="font-size:28px;font-weight:700;min-height:56px"></label>
   <div><p class="note" style="margin-bottom:8px">Categoria</p><div class="chips">${cats.map(x=>`<button type="button" class="chip" data-cat="${esc(x)}" aria-pressed="${f.cat===x}">${esc(x)}</button>`).join('')}
   ${f.fonte==='VA/VR'?'':`<select id="g-outra" aria-label="Outras categorias" class="chip" style="padding-right:8px"><option value="">+ outras</option>${CATS.filter(x=>!FREQ.includes(x)).map(x=>`<option ${f.cat===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`}</div></div>
   <div><p class="note" style="margin-bottom:8px">De onde saiu</p><div class="src">${FONTES.map(x=>`<button type="button" class="chip" data-fonte="${esc(x)}" aria-pressed="${f.fonte===x}">${esc(x)}</button>`).join('')}</div></div>
   <label class="f">Descrição<input id="g-desc" placeholder="ex.: padaria" autocomplete="off"></label>
   <div class="fr"><label class="f">Data<input id="g-data" type="date" value="${esc(f.data||today())}"></label><label class="f" style="flex:0 0 84px">Parcelas<input id="g-parc" inputmode="numeric" value="1"></label></div>
   <button class="btn" type="submit">Salvar gasto</button>
  </form>
  <a class="btn2" href="#importar" style="border-style:dashed">Importar extrato ou fatura (OFX / CSV)</a>
  ${recent.length?`<section class="card"><h2>Últimos lançados</h2><ul class="list">${recent.map(g=>`<li><span style="flex:1"><b style="font-weight:600">${esc(g.cat)}</b><br><span class="note">${esc(g.data.split('-').reverse().join('/'))} · ${esc(g.fonte)}${g.desc?' · '+esc(g.desc):''}</span></span><b>${R(g.valor,2)}</b><button class="x" data-delg="${esc(g.id)}" aria-label="Apagar gasto">×</button></li>`).join('')}</ul></section>`:''}`;
};
function linhasCat(cats,lim){
  const arr=CATS.map(c=>[c,cats[c]||0]).sort((a,b)=>b[1]-a[1]),tot=sumBy(arr,x=>x[1]),mx=Math.max(arr[0][1],1);
  let show=arr;if(lim){const top=arr.slice(0,lim),rest=arr.slice(lim);show=[...top,[`Outras (${rest.length})`,sumBy(rest,x=>x[1]),1]]}
  return `<ul class="list">${show.map(([n,v,o])=>`<li style="padding:6px 0"><span style="flex:1">${esc(n)}</span><span class="bar" style="width:84px"><i style="width:${v/mx*100}%;${o?'background:var(--mut)':''}"></i></span><b style="width:76px;text-align:right">${R(v)}</b>${lim?'':`<span class="note" style="width:36px;text-align:right">${tot?Math.round(v/tot*100):0}%</span>`}</li>`).join('')}</ul>`;
}
function selMes(){return `<div class="mnav"><button class="pm" type="button" data-mes="-1" aria-label="Mês anterior">‹</button><b>${esc(mesNome(mesSel))}</b><button class="pm" type="button" data-mes="1" aria-label="Próximo mês">›</button></div>`}
V.gastos=()=>{
  const g=gastosMes(mesSel),tot=sumBy(Object.values(g.cats),x=>x),es=essencial();
  const pf=FONTES.map(f=>[f,sumBy(g.lanc.filter(x=>x.fonte===f),x=>x.valor)]);
  return `<div class="row"><h1>Gastos</h1>${selMes()}</div>
  <section class="card"><span class="note">Total do mês</span><p class="big" style="font-size:32px">${R(tot)}</p><p class="note">Essencial ≈ ${R(es)} (média de 12 meses)</p>
  ${g.fonte==='vazio'?'<p class="note">Nada neste mês ainda. Lance gastos ou preencha os totais por categoria.</p>':g.lanc.length?`<div class="chips" style="gap:6px 14px;margin-top:6px">${pf.filter(x=>x[1]).map(([f,v])=>`<span class="note"><b style="color:var(--ink)">${esc(f)}</b> ${R(v)}</span>`).join('')}</div>`:''}${g.hist?'<p class="note">Inclui totais digitados (ou vindos da planilha).</p>':''}</section>
  <section class="card"><h2>Por categoria — 10 maiores</h2>${linhasCat(g.cats,10)}
  <div class="fr" style="margin-top:10px"><a class="btn2" href="#categorias">Ver todas (22)</a><a class="btn2" href="#exportar">Exportar</a></div><a class="btn2" href="#totais" style="width:100%;margin-top:8px">Digitar totais do mês (como na planilha)</a></section>
  <p class="note">O aluguel sai quando a parcela do apartamento começar; lance a parcela em “Aluguel” para a coluna da planilha continuar igual.</p>`;
};
V.categorias=()=>{const g=gastosMes(mesSel);return `<a class="back" href="#gastos">‹ Gastos</a><div class="row"><h1>Todas</h1>${selMes()}</div><p class="sub" style="margin:0">Soma: ${R(sumBy(Object.values(g.cats),x=>x),2)}</p><section class="card">${linhasCat(g.cats,0)}</section>`};
V.exportar=()=>{const g=gastosMes(mesSel);return `<a class="back" href="#gastos">‹ Gastos</a><div><h1>Exportar para a planilha</h1><p class="sub">Coluna pronta para colar na aba Gastos, a partir da linha 2 (Aluguel)</p></div>
  <div class="row" style="align-items:center">${selMes()}<button class="btn" id="copiar" type="button">Copiar coluna</button></div>
  <section class="card" style="padding:6px 14px"><ul class="list">${CATS.map((c,i)=>`<li style="padding:3px 0;font-size:13px"><span class="note" style="width:24px">${i+2}</span><span style="flex:1">${esc(c)}</span><b style="font-variant-numeric:tabular-nums">${N(g.cats[c]||0)}</b></li>`).join('')}</ul></section>
  <textarea id="exp-txt" readonly aria-label="Coluna para copiar" style="width:100%;height:70px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-size:12px">${esc(CATS.map(c=>N(g.cats[c]||0)).join('\n'))}</textarea>
  <p class="note">Se o botão não copiar, toque no quadro acima, selecione tudo e copie. Valores com vírgula decimal, na ordem da sua aba.</p>`};
V.totais=()=>{const h=S.hist[mesSel]||{};return `<a class="back" href="#gastos">‹ Gastos</a><div class="row"><h1>Totais</h1>${selMes()}</div>
  <p class="sub" style="margin:0">Para o mês inteiro, como uma coluna da planilha. Somam-se aos gastos lançados um a um.</p>
  <form id="ft" class="card" style="display:flex;flex-direction:column;gap:6px">${CATS.map((c,i)=>`<label class="row" style="align-items:center;font-size:14px"><span style="flex:1">${esc(c)}</span><input id="t-${i}" inputmode="decimal" value="${h[c]?N(h[c]):''}" placeholder="0,00" style="width:120px;min-height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;text-align:right;font-size:16px;background:var(--card);color:var(--ink)"></label>`).join('')}
  <button class="btn" type="submit" style="margin-top:8px">Salvar totais de ${esc(mesNome(mesSel))}</button></form>`};
V.importar=()=>{
  const cats=impFonte==='VA/VR'?VAVR_CATS:CATS;
  return `<a class="back" href="#lancar">‹ Lançar</a><div><h1>Importar extrato</h1><p class="sub">OFX ou CSV baixado do app do banco. Você revisa antes de salvar.</p></div>
  <div class="src" role="group" aria-label="Fonte do extrato">${FONTES.map(x=>`<button type="button" class="chip" data-ifonte="${esc(x)}" aria-pressed="${impFonte===x}">${esc(x)}</button>`).join('')}</div>
  <label class="btn2" style="cursor:pointer">Escolher arquivo<input id="imp-file" type="file" accept=".ofx,.csv,.txt" style="position:absolute;opacity:0;width:1px;height:1px"></label>
  ${impFonte==='VA/VR'?'<p class="note">No VA/VR só aparecem Alimentação, Mercado/Feira e Rolê.</p>':''}
  ${imp?`<section class="card" style="padding:4px 14px"><ul class="list">${imp.map((r,i)=>`<li style="flex-wrap:wrap;gap:6px 10px"><input type="checkbox" id="imp-ok-${i}" data-iok="${i}" ${r.ok?'checked':''} aria-label="Incluir" style="width:20px;height:20px;accent-color:var(--acc)"><span style="flex:1">${esc(r.desc)}<br><span class="note">${esc(r.data.split('-').reverse().join('/'))}${r.dup?' · já lançado':''}</span></span><b>${R(r.valor,2)}</b>
   <select data-icat="${i}" aria-label="Categoria" style="width:100%;min-height:40px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);padding:0 8px">${cats.map(c=>`<option ${c===r.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></li>`).join('')}</ul></section>
   <button class="btn" id="imp-salvar" type="button">Salvar ${imp.filter(r=>r.ok).length} gastos · ${R(sumBy(imp.filter(r=>r.ok),r=>r.valor),2)}</button>`:''}`;
};
V.titulos=()=>{
  const c=C(),q=qtdTit(),inv=sumBy(S.compras,x=>x.qtd*x.preco),tx=q?sumBy(S.compras,x=>x.qtd*(x.taxa||0))/q:0,pc=proxCupom();
  const res=sumBy(S.contas.filter(x=>x.tipo==='reserva'),x=>x.valor);
  const l=S.compras.slice().sort((a,b)=>b.data.localeCompare(a.data));
  return `<div class="row"><div><p class="sub" style="margin:0">Tesouro IPCA+ 2060 com juros semestrais</p><h1>Títulos</h1></div><a class="btn" href="#compra" style="white-space:nowrap;flex:none">+ Compra</a></div>
  <section class="hero"><div><p class="l">Quantidade</p><p class="v">${N(q)}</p></div><div><p class="l">Total investido</p><p class="v">${R(inv)}</p></div>
  <div><p class="l">Preço médio</p><p class="v">${R(q?inv/q:0,2)}</p></div><div><p class="l">Taxa média</p><p class="v">IPCA+ ${P(tx)}</p></div>
  <div><p class="l">Renda mensal do cupom</p><p class="v">${R(pc.v/6)}</p><p class="s">IR conforme a idade de cada compra</p></div><div><p class="l">Próximo cupom</p><p class="v">${pc.d.toLocaleDateString('pt-BR')}</p><p class="s">≈ ${R(pc.v)} líquido</p></div>
  <div><p class="l">Valor de mercado</p><p class="v">${R(q*c.pu)}</p><p class="s">PU ${R(c.pu,2)} em ${esc(c.puData.split('-').reverse().join('/'))}</p></div></section>
  <a class="card row" href="#patrimonio" style="text-decoration:none;color:inherit;align-items:center"><span><span class="note">Reserva em Tesouro Selic</span><br><b style="font-size:17px">${R(res)}</b> <span class="note">de ${R(c.reservaMeta)}</span></span><span class="bar" style="width:110px"><i style="width:${Math.min(100,res/c.reservaMeta*100)}%;background:var(--amb)"></i></span></a>
  <section class="card"><h2>Compras</h2><ul class="list">${l.map(x=>`<li><span style="width:64px" class="note">${esc(x.data.slice(5,7)+'/'+x.data.slice(0,4))}<br><span class="tag ${x.tipo==='cupom'?'c':''}">${x.tipo==='cupom'?'Cupom':x.tipo==='venda'?'Venda':'Aporte'}</span></span><span style="flex:1"><b style="font-weight:600">${N(x.qtd)} tít.</b><br><span class="note">${R(x.preco,2)} · ${P(x.taxa||0)}</span></span><b style="font-size:14px;white-space:nowrap">${R(x.qtd*x.preco)}</b><button class="x" data-delc="${esc(x.id)}" aria-label="Apagar compra">×</button></li>`).join('')||'<li class="note">Nenhuma compra registrada.</li>'}</ul></section>`;
};
V.compra=()=>{const t=cForm.tipo;return `<a class="back" href="#titulos">‹ Títulos</a><h1>Registrar compra</h1>
  <form id="fc" style="display:flex;flex-direction:column;gap:14px">
  <div class="seg" role="group" aria-label="Origem do dinheiro">${[['aporte','Aporte'],['cupom','Cupom reinvestido'],['venda','Venda']].map(([k,n])=>`<button type="button" data-ctipo="${k}" aria-pressed="${t===k}">${n}</button>`).join('')}</div>
  <div class="fr"><label class="f">Data<input id="c-data" type="date" value="${today()}"></label><label class="f">Quantidade<input id="c-qtd" inputmode="decimal" placeholder="1,40"></label></div>
  <div class="fr"><label class="f">Preço unitário (R$)<input id="c-preco" inputmode="decimal" value="${N(C().pu)}"></label><label class="f">Taxa (IPCA+ %)<input id="c-taxa" inputmode="decimal" value="${N(C().taxa0*100)}"></label></div>
  <section class="card" id="c-prev"></section>
  <button class="btn" type="submit">Salvar</button></form>
  <p class="note">O preço e a taxa estão no comprovante da compra no app do banco ou no site do Tesouro Direto.</p>`};
function prevCompra(){const e=$('c-prev');if(!e)return;const q=toNum($('c-qtd').value)*(cForm.tipo==='venda'?-1:1),p=toNum($('c-preco').value),tx=toNum($('c-taxa').value)/100,Q=qtdTit(),inv=sumBy(S.compras,x=>x.qtd*x.preco),TX=Q?sumBy(S.compras,x=>x.qtd*(x.taxa||0))/Q:0,nq=Q+q;
  const net=VNA_ABR26*(CP*0.85-0.001)/6;
  e.innerHTML=`<div class="row"><span>Valor ${q<0?'resgatado':'investido'}</span><b style="font-size:22px">${R(Math.abs(q*p),2)}</b></div><div class="kv"><span>Títulos</span><b>${N(Q)} → ${N(nq)}</b></div><div class="kv"><span>Preço médio</span><b>${R(Q?inv/Q:0,2)} → ${R(nq?(inv+q*p)/nq:0,2)}</b></div><div class="kv"><span>Taxa média</span><b>${P(TX)} → ${P(nq?(TX*Q+tx*q)/nq:0)}</b></div><div class="kv"><span>Renda (R$ abr/26)</span><b>${q<0?'−':'+'} ${R(Math.abs(q)*net)}/mês</b></div>`}
const SL={'s-meta':['meta',4000,12000,100,v=>R(v)],'s-t0':['taxa0',0.04,0.09,0.001,v=>P(v,1)],'s-t1':['taxa1',0.04,0.09,0.001,v=>P(v,1)],'s-ap':['aporte',0,8000,100,v=>R(v)],'s-ex':['extra',-2000,3000,100,v=>R(v)],'s-res':['reserva',0,80000,5000,v=>R(v)]};
function simRes(c){const r=resumo(c);return `<div><p class="l">Renda na parada</p><p class="v">${R(r.st.real)}</p><p class="s">R$ de abr/2026</p></div><div><p class="l">Em regime (2 anos depois)</p><p class="v">${R(r.rg.real)}</p></div><div><p class="l">Meta de ${R(c.meta)} em</p><p class="v" style="color:#F2C27A">${r.quando?esc(mesNome(r.quando)):'depois de 2038'}</p></div><div><p class="l">Títulos na parada</p><p class="v">${N(r.st.H,1)}</p></div>`}
V.simular=()=>{const c=C(),ms=[];for(let s=2;s<=22;s++)ms.push(sKey(s));
  const sl=(id,l)=>{const [k,min,max,st,fmt]=SL[id],v=c[k];return `<div><div class="row" style="font-size:14px"><label for="${id}">${l}</label><b id="${id}-v">${fmt(v)}</b></div><div class="step"><button class="pm" type="button" data-pm="${id}" data-d="-1" aria-label="Diminuir">−</button><input id="${id}" type="range" min="${min}" max="${max}" step="${st}" value="${v}"><button class="pm" type="button" data-pm="${id}" data-d="1" aria-label="Aumentar">+</button></div></div>`};
  return `<h1>Simular</h1>
  <section class="hero" id="sim-res">${simRes(c)}</section>
  <section class="card" style="display:flex;flex-direction:column;gap:14px">
  ${sl('s-meta','Meta de renda (R$ abr/26)')}
  ${sl('s-t0','Juro real de compra hoje')}
  ${sl('s-t1','Juro real a partir de 2029')}
  ${sl('s-ap','Aporte mensal do salário')}
  ${sl('s-ex','Aporte extra por mês (R$ abr/26)')}
  ${sl('s-res','Reserva em Tesouro Selic')}
  <label class="f" style="font-size:14px;color:var(--ink)">Último mês de trabalho<select id="s-stop">${ms.map(k=>`<option value="${k}" ${k===c.stop?'selected':''}>${esc(mesNome(k))}</option>`).join('')}</select></label>
  <label class="sw"><span>Comprar o apartamento</span><input id="s-apto" type="checkbox" ${c.apto?'checked':''}></label></section>
  <div class="fr"><button class="btn2" id="s-reset" type="button">Voltar ao salvo</button><button class="btn" id="s-save" type="button">Salvar padrão</button></div>
  <p class="note">Compra a preço de mercado, IR por lote, custódia de 0,2% e cupons gastos depois da parada — a mesma conta da aba Plano 2032.</p>`};
V.mais=()=>{const items=[['entradas','Entradas','Salário, 13º, férias e PLR mês a mês'],['patrimonio','Patrimônio','Tudo o que você tem, por instituição'],['financiamento','Financiamento','Simular parcelas, FGTS e amortizações'],['inss','INSS','Contribuições e aposentadoria aos 65'],['fapesp','Fapesp x '+C().fapNome,'Quanto custa trocar o emprego pela bolsa'],['ajustes','Ajustes','Preço do título, aluguel, aporte e meta da reserva']];
  return `<div><h1>Mais</h1><p class="sub">As outras abas da sua planilha</p></div>${inst==='available'?'<button class="btn" id="inst" type="button">Instalar no computador</button>':inst==='installed'?'<button class="btn2" id="inst-open" type="button">Abrir o app instalado</button>':''}<section class="card" style="padding:2px 16px"><ul class="list">${items.map(([h,n,d])=>`<li style="padding:0"><a href="#${h}" style="display:flex;align-items:center;gap:12px;min-height:62px;color:inherit;text-decoration:none;width:100%"><span style="flex:1"><b style="font-weight:600">${n}</b><br><span class="note">${d}</span></span><span aria-hidden="true" style="color:var(--mut)">›</span></a></li>`).join('')}</ul></section>`};
V.entradas=()=>{const ks=Object.keys(S.entradas).sort().slice(-12),vals=ks.map(k=>S.entradas[k]),mx=Math.max(...vals.map(v=>v.entrada),1),med=ks.length?sumBy(vals,v=>v.entrada)/ks.length:0,sal=ks.length?sumBy(vals,v=>v.entrada-v.saida)/ks.length:0;
  return `<a class="back" href="#mais">‹ Mais</a><div><h1>Entradas</h1><p class="sub">Conta principal · últimos ${ks.length} meses</p></div>
  <section class="hero"><div><p class="l">Média mensal</p><p class="v">${R(med)}</p></div><div><p class="l">Saldo médio</p><p class="v">${R(sal)}</p><p class="s">entradas − saídas</p></div></section>
  <section class="card"><h2>Entradas por mês</h2><div class="cols" style="margin-top:10px">${ks.map(k=>`<div><i style="height:${S.entradas[k].entrada/mx*100}px;${S.entradas[k].entrada>med*1.15?'background:var(--amb)':''}"></i><span>${esc(MES[+k.slice(5)-1])}</span></div>`).join('')}</div><p class="note" style="margin-top:6px">Laranja: meses com 13º, férias ou PLR.</p></section>
  <form id="fe" class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Registrar mês</h2><div class="fr"><label class="f">Mês<input id="e-mes" type="month" value="${ym(today())}"></label><label class="f">Entradas<input id="e-ent" inputmode="decimal"></label><label class="f">Saídas<input id="e-sai" inputmode="decimal"></label></div><button class="btn" type="submit">Salvar mês</button></form>
  <section class="card" style="padding:6px 12px"><table class="t"><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Saldo</th></tr>${ks.slice().reverse().map(k=>{const v=S.entradas[k];return `<tr><td>${esc(mesNome(k))}</td><td>${R(v.entrada)}</td><td>${R(v.saida)}</td><td style="color:${v.entrada-v.saida<0?'var(--neg)':'var(--acc)'}">${R(v.entrada-v.saida)}</td></tr>`}).join('')}</table></section>`};
V.patrimonio=()=>{const c=C(),td=qtdTit()*c.pu,tot=td+sumBy(S.contas,x=>x.valor);
  return `<a class="back" href="#mais">‹ Mais</a><div><h1>Patrimônio</h1><p class="sub">Toque num valor para atualizar</p></div>
  <section class="hero" style="display:flex;flex-direction:column;gap:6px"><p class="l">Total</p><p class="big" style="font-size:32px">${R(tot)}</p><p class="s">Tesouro ${tot?Math.round(td/tot*100):0}% do total</p></section>
  <section class="card"><ul class="list"><li><span style="flex:1"><b style="font-weight:600">Tesouro IPCA+ 2060</b><br><span class="note">${N(qtdTit())} títulos × PU de ${esc(c.puData.split('-').reverse().join('/'))}</span></span><b>${R(td)}</b></li>
  ${S.contas.map(x=>editConta===x.id?`<li><form data-fconta="${esc(x.id)}" style="display:flex;gap:8px;width:100%;align-items:flex-end"><label class="f" style="flex:1">${esc(x.nome)}<input id="ct-v" inputmode="decimal" value="${N(x.valor)}"></label><button class="btn" type="submit">OK</button></form></li>`:`<li><button type="button" data-ct="${esc(x.id)}" style="flex:1;display:flex;gap:10px;align-items:center;border:0;background:none;text-align:left;padding:0;cursor:pointer;min-height:44px"><span style="flex:1"><b style="font-weight:600">${esc(x.nome)}</b><br><span class="note">${x.tipo==='reserva'?'reserva · ':''}atualizado em ${esc((x.data||'').split('-').reverse().join('/'))}</span></span><b>${R(x.valor)}</b></button><button class="x" data-delct="${esc(x.id)}" aria-label="Apagar conta">×</button></li>`).join('')}</ul></section>
  <form id="fct" class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Nova conta</h2><div class="fr"><label class="f">Nome<input id="nc-nome" placeholder="ex.: Tesouro Selic"></label><label class="f" style="flex:0 0 120px">Valor<input id="nc-v" inputmode="decimal"></label></div><label class="sw"><span>É a reserva de emergência</span><input id="nc-res" type="checkbox"></label><button class="btn" type="submit">Adicionar</button></form>`};
V.financiamento=()=>{const c=C(),f=finSim(c);const pick=ks=>ks.map(k=>f.rows.find(r=>r.k===k)).filter(Boolean);
  const pts=pick([c.inicioParc,addM(c.inicioParc,24),addM(c.inicioParc,48),addM(c.inicioParc,60),addM(c.inicioParc,120)]),mx=Math.max(...pts.map(p=>p.parc),1);
  const sc=[['Sem amortizar',{fgts:false,extra:0,modo:'parcela'}],['Só FGTS',{fgts:true,extra:0,modo:'parcela'}],[`FGTS + ${R(c.extraFin||500)}, parcela`,{fgts:true,extra:c.extraFin||500,modo:'parcela'}],[`FGTS + ${R(c.extraFin||500)}, prazo`,{fgts:true,extra:c.extraFin||500,modo:'prazo'}]];
  const at=addM(c.stop,1);
  return `<a class="back" href="#mais">‹ Mais</a><div class="row"><div><h1>Financiamento</h1><p class="sub">SAC · 420 meses · financiado ${R(f.P0)}</p></div><span class="tag c">${c.comprado?'contratado':'simulação'}</span></div>
  <div class="fr"><label class="f">Imóvel<input id="f-im" inputmode="decimal" value="${N(c.imovel,0)}"></label><label class="f">Entrada<input id="f-en" inputmode="decimal" value="${N(c.entrada,0)}"></label></div>
  <div class="fr"><label class="f">Juros efetivos a.a.<input id="f-j" inputmode="decimal" value="${N((Math.pow(1+c.jurosM,12)-1)*100)}"></label><label class="f">TR a.a.<input id="f-tr" inputmode="decimal" value="${N((Math.pow(1+c.trM,12)-1)*100)}"></label><label class="f">1ª parcela<input id="f-ini" type="month" value="${esc(c.inicioParc)}"></label></div>
  <section class="card"><label class="sw"><span>Amortizar com FGTS a cada 2 anos<br><span class="note">até parar de trabalhar · ${R(c.fgtsValor)}</span></span><input id="f-fg" type="checkbox" ${c.fgts?'checked':''}></label>
  <label class="f">Parcela extra mensal (R$)<input id="f-ex" inputmode="decimal" value="${N(c.extraFin,0)}"></label>
  <div class="seg" style="margin-top:10px">${[['parcela','Reduzir parcela'],['prazo','Reduzir prazo']].map(([k,n])=>`<button type="button" data-fmodo="${k}" aria-pressed="${c.finModo===k}">${n}</button>`).join('')}</div></section>
  <section class="card"><div class="row"><h2>Parcela ao longo do tempo</h2><span class="note">quita em ${esc(mesNome(f.fim))}</span></div><div class="cols" style="margin-top:8px">${pts.map(p=>`<div><span style="font-weight:600;color:var(--ink)">${N(p.parc,0)}</span><i style="height:${p.parc/mx*80}px"></i><span>${esc(mesNome(p.k))}</span></div>`).join('')}</div></section>
  <section class="card" style="padding:6px 12px"><table class="t"><tr><th>Cenário</th><th>Parcela ${esc(mesNome(at))}</th><th>Total pago</th><th>Quita</th></tr>${sc.map(([n,o])=>{const r=finSim(c,o),p=r.rows.find(x=>x.k===at);return `<tr><td style="font-size:12px">${esc(n)}</td><td>${p?N(p.parc,0):'—'}</td><td>${N(r.tot/1000,0)} mil</td><td>${esc(mesNome(r.fim))}</td></tr>`}).join('')}</table></section>
  <div class="fr"><button class="btn2" id="f-comp" type="button">${c.comprado?'Voltar a simular':'Já contratei'}</button><button class="btn" id="f-save" type="button">Salvar</button></div>
  <p class="note">Total pago não inclui o FGTS. Juros, TR e seguros calibrados pela simulação do banco (1ª parcela de R$ 2.346 para R$ 220 mil); troque pelos números do contrato.</p>`};
const semDados=t=>`<a class="back" href="#mais">‹ Mais</a><h1>${esc(t)}</h1><p class="card note">Sem dados ainda. Eles vêm junto com o backup do app (Mais › Ajustes › Backup).</p>`;
V.inss=()=>{const c=C();if(!c.inssN)return semDados('INSS');const n=c.inssN+Math.max(0,mOff(c.stop)+2);
  return `<a class="back" href="#mais">‹ Mais</a><div><h1>INSS</h1><p class="sub">Aposentadoria pelo regime geral</p></div>
  <section class="hero"><div><p class="l">Contribuições</p><p class="v">${c.inssN} meses</p><p class="s">${esc(c.inssDe)} a ${esc(c.inssAte)}</p></div><div><p class="l">Até ${esc(mesNome(c.stop))}</p><p class="v">${n} meses</p></div><div><p class="l">Média corrigida</p><p class="v">≈ ${R(c.inssMedia)}</p><p class="s">limitada ao teto</p></div><div><p class="l">Aos 65 (${c.inss65})</p><p class="v">≈ ${R(c.inssMedia*(0.6+0.02*Math.max(0,Math.floor(n/12)-20)))}/mês</p><p class="s">valores de hoje</p></div></section>
  <section class="card"><div class="kv"><span>Base</span><b>60% da média</b></div><div class="kv"><span>Por ano acima de 20</span><b>+ 2%</b></div><div class="kv"><span>Teto do INSS em 2026</span><b>R$ 8.475,55</b></div></section>
  <p class="note">Estimativa simples pela regra da Reforma de 2019, a partir da sua aba INSS. Contribuir depois de parar (facultativo) mantém os anos contando.</p>`};
V.fapesp=()=>{const c=C(),f=c.fap,t='Fapesp x '+c.fapNome;if(!f)return semDados(t);
  return `<a class="back" href="#mais">‹ Mais</a><div><h1>${esc(t)}</h1><p class="sub">Ganho líquido mensal, 4 anos</p></div>
  <section class="hero" style="display:block"><p class="l">Diferença em 4 anos a favor do ${esc(c.fapNome)}</p><p class="big" style="font-size:32px">${R(f.dif)}</p><p class="s">≈ ${f.tit} títulos a menos ≈ ${R(f.renda)}/mês de renda no plano</p></section>
  <section class="card" style="padding:6px 12px"><table class="t"><tr><th>Ano</th><th>Bolsa + 20%</th><th>Diferença</th></tr>${f.rows.map((r,i)=>`<tr><td>${i+1}º</td><td>${R(r[0])}</td><td>${R(r[1])}</td></tr>`).join('')}</table></section>
  <p class="note">Valores da sua aba FapespXMetro (${esc(c.fapNome)} líquido + VA/VR ≈ ${R(f.liq)}/mês). Na bolsa não há FGTS nem INSS automático.</p>`};
V.ajustes=()=>{const c=C();return `<a class="back" href="#mais">‹ Mais</a><h1>Ajustes</h1>
  <form id="fa" class="card" style="display:flex;flex-direction:column;gap:12px">
  <div class="fr"><label class="f">Preço do título hoje (PU)<input id="a-pu" inputmode="decimal" value="${N(c.pu)}"></label><label class="f">Data do preço<input id="a-pud" type="date" value="${esc(c.puData)}"></label></div>
  <div class="fr"><label class="f">Aluguel atual<input id="a-al" inputmode="decimal" value="${N(c.aluguel)}"></label><label class="f">Meta da reserva<input id="a-rm" inputmode="decimal" value="${N(c.reservaMeta,0)}"></label></div>
  <div class="fr"><label class="f">ITBI + registro<input id="a-it" inputmode="decimal" value="${N(c.itbi,0)}"></label><label class="f">Parte da entrada vinda dos aportes<input id="a-c4" inputmode="decimal" value="${N(c.entradaC4,0)}"></label></div>
  <button class="btn" type="submit">Salvar ajustes</button></form>
  <p class="note">O preço do dia está no site do Tesouro Direto (Tesouro IPCA+ 2060 com juros semestrais, preço de venda).</p>
  ${HOST==='github'?driveH():''}
  <section class="card"><h2>Tema</h2><div class="seg" style="margin-top:8px">${[['auto','Automático'],['light','Claro'],['dark','Escuro']].map(([k,n])=>`<button type="button" data-tema="${k}" aria-pressed="${(document.documentElement.dataset.theme||'auto')===k}">${n}</button>`).join('')}</div></section>
  <section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Backup</h2><p class="note">${HOST==='github'?'Uma cópia extra dos dados num arquivo. Também serve para trazer os dados da versão do Claude: baixe o backup lá e restaure aqui.':'Seus dados já ficam na sua conta do Claude e aparecem em todos os aparelhos. O backup é uma cópia extra: salve o arquivo no Google Drive.'}</p>
  <button class="btn" id="bk-down" type="button">Baixar backup (.json)</button>
  <label class="btn2" style="cursor:pointer">Restaurar de um backup<input id="bk-file" type="file" accept=".json,application/json" style="position:absolute;opacity:0;width:1px;height:1px"></label>
  <details><summary class="note" style="cursor:pointer;min-height:36px;display:flex;align-items:center">Restaurar colando o texto do backup</summary><textarea id="bk-paste" aria-label="Cole o backup aqui" style="width:100%;height:90px;margin-top:6px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-size:12px"></textarea><button class="btn2" id="bk-pasteok" type="button" style="width:100%;margin-top:6px">Restaurar do texto colado</button></details>
  <textarea id="bk-txt" readonly aria-label="Backup em texto" style="display:none;width:100%;height:90px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font-size:11px"></textarea></section>`};
function dump(){const strip=x=>{const {id,...r}=x;return r};return {app:'Independência',versao:1,criado:new Date().toISOString(),config:S.cfg,gastos:Object.fromEntries(S.gastos.map(g=>[g.id,strip(g)])),compras:Object.fromEntries(S.compras.map(g=>[g.id,strip(g)])),contas:Object.fromEntries(S.contas.map(g=>[g.id,strip(g)])),hist:S.hist,entradas:S.entradas}}
async function backupDown(){const txt=JSON.stringify(dump()),name='independencia-backup-'+today()+'.json';let ok=false;
  if(HOST==='github'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast('Backup baixado');return}try{const dl=await window.claude?.use?.('downloads');if(dl){await dl.save({filename:name,data:new Blob([txt],{type:'application/json'})});ok=true;toast('Backup baixado')}}catch{}
  if(!ok){const t=$('bk-txt');t.style.display='block';t.value=txt;t.select();try{await navigator.clipboard.writeText(txt);toast('Backup copiado: cole num arquivo no Drive')}catch{toast('Copie o texto do quadro')}}}
async function restaurar(file){return restaurarTxt(await file.text())}
async function restaurarTxt(txt){let d;try{d=JSON.parse(txt)}catch{toast('Backup inválido');return}if(d.app!=='Independência'){toast('Não é um backup do Independência');return}
  const b=$('bk-down');if(b){b.disabled=true;b.textContent='Restaurando…'}let n=0;
  for(const col of ['gastos','compras','contas','hist','entradas'])for(const [id,v] of Object.entries(d[col]||{}))if(v&&typeof v==='object'&&/^[\w.\-~:@+]+$/.test(id)){if(await save(col+'/'+id,v))n++}
  if(d.config&&typeof d.config==='object')await save('config/main',{...DEF,...d.config});toast(n+' itens restaurados');render()}

/* ---------- roteamento ---------- */
const TAB={mesames:'painel',totais:'gastos',categorias:'gastos',exportar:'gastos',importar:'lancar',compra:'titulos',entradas:'mais',patrimonio:'mais',financiamento:'mais',inss:'mais',fapesp:'mais',ajustes:'mais'};
let cur='painel';
function render(){const h=(location.hash||'#painel').slice(1);cur=V[h]?h:'painel';const t=TAB[cur]||cur;
  document.querySelectorAll('nav.tabs a').forEach(a=>a.setAttribute('aria-current',a.dataset.t===t?'page':'false'));
  try{$('app').innerHTML=V[cur]()}catch(e){$('app').innerHTML='<p class="note">Erro ao montar a tela.</p>';console.error(e)}
  if(HOST==='github'&&cur==='painel'&&!Object.keys(LD.docs).length)$('app').insertAdjacentHTML('afterbegin',`<section class="card" style="display:flex;flex-direction:column;gap:8px;border-color:var(--acc)"><h2>Comece por aqui</h2><p class="note">Entre com o Google para sincronizar e traga seus dados com um backup da versão do Claude.</p><a class="btn" href="#ajustes">Abrir Ajustes</a></section>`);
  if(cur==='compra')prevCompra();}
const FORMS=['totais','lancar','compra','importar','entradas','patrimonio','financiamento','ajustes','simular'];
function refresh(){if(cur==='lancar'){if(!document.activeElement?.closest?.('#fg'))keepLancar();return}if(cur==='simular'||cur==='financiamento'){const y=scrollY;render();scrollTo(0,y);return}if(FORMS.includes(cur)&&document.activeElement?.closest?.('#app form,#app select,#app input'))return;render()}
addEventListener('hashchange',()=>{S.sim=null;editConta=null;render();scrollTo(0,0)});

/* ---------- banco de dados ---------- */
async function save(path,data){if(!S.db){toast('Sem conexão com o armazenamento: nada foi salvo.');return false}
  try{await S.db.doc(path).set(data);return true}catch(e){toast(e.code==='quota_exceeded'?'Armazenamento cheio.':'Não foi possível salvar.');return false}}
async function del(path){if(!S.db)return;try{await S.db.doc(path).delete()}catch(e){toast('Não foi possível apagar.')}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

/* ---------- eventos ---------- */
document.addEventListener('click',async e=>{const b=e.target.closest('button,[data-ct]');if(!b)return;const d=b.dataset;
  if(d.cat){gForm.cat=d.cat;keepLancar();return}
  if(d.fonte){gForm.fonte=d.fonte;if(d.fonte==='VA/VR'&&!VAVR_CATS.includes(gForm.cat))gForm.cat='Alimentação';keepLancar();return}
  if(d.ifonte){impFonte=d.ifonte;if(imp)imp.forEach(r=>r.cat=sugerir(r.desc));render();return}
  if(d.delg){if(b.dataset.sure){await del('gastos/'+d.delg);toast('Gasto apagado')}else{b.dataset.sure=1;b.textContent='apagar?';b.style.fontSize='12px'}return}
  if(d.delc){if(b.dataset.sure){await del('compras/'+d.delc);toast('Compra apagada')}else{b.dataset.sure=1;b.textContent='apagar?';b.style.fontSize='12px'}return}
  if(d.delct){if(b.dataset.sure){await del('contas/'+d.delct)}else{b.dataset.sure=1;b.textContent='apagar?';b.style.fontSize='12px'}return}
  if(d.ct){editConta=d.ct;render();$('ct-v')?.focus();return}
  if(d.ctipo){cForm.tipo=d.ctipo;document.querySelectorAll('[data-ctipo]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.ctipo===d.ctipo));prevCompra();return}
  if(d.fmodo){S.sim={...(S.sim||{}),...readFin(),finModo:d.fmodo};render();return}
  if(b.id==='inst'){try{await DESK.install.request();inst=await DESK.install.state();render()}catch{toast('Instalação cancelada')}return}
  if(b.id==='inst-open'){try{await DESK.install.open?.()}catch{}return}
  if(b.id==='copiar'){const t=$('exp-txt').value;try{await navigator.clipboard.writeText(t);toast('Coluna copiada')}catch{$('exp-txt').select();toast('Selecione e copie o quadro')}return}
  if(b.id==='imp-salvar'){const rows=imp.filter(r=>r.ok);b.disabled=true;let n=0;for(const r of rows){if(await save('gastos/'+uid(),{data:r.data,valor:r.valor,cat:r.cat,fonte:impFonte,desc:r.desc,criado:new Date().toISOString()}))n++}imp=null;toast(n+' gastos salvos');location.hash='#gastos';return}
  if(b.id==='s-save'){if(await save('config/main',{...S.cfg,...S.sim}))toast('Salvo como padrão');S.sim=null;return}
  if(b.id==='s-reset'){S.sim=null;render();return}
  if(d.pm){simSet(d.pm,C()[SL[d.pm][0]]+(+d.d)*SL[d.pm][3]);return}
  if(d.mes){mesSel=addM(mesSel,+d.mes);render();return}
  if(d.tema){setTema(d.tema);render();save('config/main',{...S.cfg,tema:d.tema});return}
  if(b.id==='bk-down'){backupDown();return}
  if(b.id==='bk-pasteok'){const t=$('bk-paste').value.trim();if(t)restaurarTxt(t);return}
  if(b.id==='g-con'){gCon();return}
  if(b.id==='g-sync'||b.id==='sbar'){syncNow(1);return}
  if(b.id==='g-des'){if(confirm('Desconectar a conta Google neste aparelho? Os dados continuam aqui e no Drive.')){Object.assign(SY,{on:0,tok:'',exp:0,email:'',rt:'',at:0});GERR='';sySave();syncUI();render()}return}
  if(b.id==='f-save'){const v={...S.cfg,...(S.sim||{}),...readFin()};if(await save('config/main',v)){S.sim=null;toast('Financiamento salvo')}return}
  if(b.id==='f-comp'){const v={...S.cfg,...(S.sim||{}),...readFin(),comprado:!C().comprado,apto:true};if(await save('config/main',v)){S.sim=null;toast(v.comprado?'Marcado como contratado':'Voltou para simulação')}return}
});
function keepLancar(){const v=$('g-valor')?.value,ds=$('g-desc')?.value,dt=$('g-data')?.value,p=$('g-parc')?.value;gForm.data=dt;render();if(v!=null){$('g-valor').value=v;$('g-desc').value=ds;$('g-parc').value=p}}
function readFin(){const o={};if($('f-im'))o.imovel=toNum($('f-im').value);if($('f-en'))o.entrada=toNum($('f-en').value);if($('f-j'))o.jurosM=Math.pow(1+toNum($('f-j').value)/100,1/12)-1;if($('f-tr'))o.trM=Math.pow(1+toNum($('f-tr').value)/100,1/12)-1;if($('f-ini'))o.inicioParc=$('f-ini').value||C().inicioParc;if($('f-fg'))o.fgts=$('f-fg').checked;if($('f-ex'))o.extraFin=toNum($('f-ex').value);return o}
document.addEventListener('change',e=>{const t=e.target;
  if(t.id==='bk-file'&&t.files[0]){restaurar(t.files[0]);return}
  if(t.id==='g-outra'&&t.value){gForm.cat=t.value;keepLancar();return}
  if(t.id==='imp-file'&&t.files[0]){const fr=new FileReader();fr.onload=()=>{imp=parseExtrato(String(fr.result));if(!imp.length)toast('Não encontrei gastos neste arquivo');render()};fr.readAsText(t.files[0],/\.ofx$/i.test(t.files[0].name)?'latin1':'utf-8');return}
  if(t.dataset.iok){imp[+t.dataset.iok].ok=t.checked;render();return}
  if(t.dataset.icat){imp[+t.dataset.icat].cat=t.value;return}
  if(t.id==='s-stop'||t.id==='s-apto'){S.sim={...(S.sim||{}),stop:$('s-stop').value,apto:$('s-apto').checked};render();return}
  if(cur==='financiamento'&&t.id?.startsWith('f-')){S.sim={...(S.sim||{}),...readFin()};const y=scrollY;render();scrollTo(0,y);return}
});
let simF=0;function simSet(id,v){const [k,min,max,st,fmt]=SL[id];v=Math.min(max,Math.max(min,Math.round(v/st)*st));v=+v.toFixed(6);S.sim={...(S.sim||{}),[k]:v};$(id).value=v;$(id+'-v').textContent=fmt(v);if(!simF)simF=requestAnimationFrame(()=>{simF=0;const e=$('sim-res');if(e)e.innerHTML=simRes(C())})}
document.addEventListener('input',e=>{const t=e.target;
  if(cur==='simular'&&SL[t.id]){simSet(t.id,+t.value);return}
  if(cur==='compra')prevCompra();});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;
  if(f.id==='fg'){const v=toNum($('g-valor').value);if(!(v>0)){toast('Digite o valor');return}const n=Math.max(1,parseInt($('g-parc').value)||1),dt=$('g-data').value||today(),ds=$('g-desc').value.trim();
    for(let i=0;i<n;i++){const d=i?addM(ym(dt),i)+dt.slice(7):dt;await save('gastos/'+uid(),{data:d,valor:v,cat:gForm.cat,fonte:gForm.fonte,desc:n>1?`${ds} (${i+1}/${n})`.trim():ds,criado:new Date().toISOString()})}
    gForm.data=dt;toast('Gasto salvo');render();$('g-valor').focus();return}
  if(f.id==='fc'){const q=toNum($('c-qtd').value);if(!(q>0)){toast('Digite a quantidade');return}if(await save('compras/'+uid(),{data:$('c-data').value||today(),qtd:cForm.tipo==='venda'?-q:q,preco:toNum($('c-preco').value),taxa:toNum($('c-taxa').value)/100,tipo:cForm.tipo})){toast('Compra registrada');location.hash='#titulos'}return}
  if(f.id==='ft'){const o={};CATS.forEach((c,i)=>o[c]=toNum($('t-'+i).value));if(await save('hist/'+mesSel,o))toast('Totais salvos');location.hash='#gastos';return}
  if(f.id==='fe'){const k=$('e-mes').value;if(!k)return;if(await save('entradas/'+k,{entrada:toNum($('e-ent').value),saida:toNum($('e-sai').value)}))toast('Mês salvo');render();return}
  if(f.dataset.fconta){const x=S.contas.find(c=>c.id===f.dataset.fconta);editConta=null;if(x)await save('contas/'+x.id,{nome:x.nome,tipo:x.tipo||'',valor:toNum($('ct-v').value),data:today()});render();return}
  if(f.id==='fct'){const n=$('nc-nome').value.trim();if(!n)return;await save('contas/'+uid(),{nome:n,valor:toNum($('nc-v').value),tipo:$('nc-res').checked?'reserva':'',data:today()});render();return}
  if(f.id==='fa'){const v={...S.cfg,pu:toNum($('a-pu').value),puData:$('a-pud').value||today(),aluguel:toNum($('a-al').value),reservaMeta:toNum($('a-rm').value),itbi:toNum($('a-it').value),entradaC4:toNum($('a-c4').value)};if(await save('config/main',v))toast('Ajustes salvos');return}
});

/* ---------- importação ---------- */
const KW=[[/padaria|restaur|lanch|ifood|pizz|cafe|caf[eé]|burger|sushi|almo[cç]o|bistr/i,'Alimentação'],[/mercad|super|hortifr|feira|atacad|assai|carrefour|p[aã]o de a/i,'Mercado/Feira'],[/\bbar\b|cervej|chopp|boteco|pub|show|ingresso|cinema/i,'Rolê'],[/uber|99app|99 |taxi|cabify/i,'Uber/Transporte'],[/enel|eletropaulo|energia/i,'En. Elétrica'],[/vivo|claro|\bnet\b|\btim\b|internet/i,'Internet'],[/netflix|spotify|prime|disney|youtube|max\b|globoplay/i,'Streamings'],[/petz|cobasi|pet|vet/i,'Gatos'],[/posto|shell|ipiranga|combust|moto/i,'Moto'],[/farm|droga|raia|pacheco|m[eé]dic|clinic/i,'Saúde'],[/metr[oô]|bilhete|sptrans/i,'Metrô'],[/loteri|bet/i,'Loteria/Jogos']];
function sugerir(desc){const nd=desc.toLowerCase().replace(/\d+/g,'').trim();const prev=S.gastos.find(g=>(g.desc||'').toLowerCase().replace(/\d+/g,'').trim()===nd&&nd);let c=prev?.cat||(KW.find(([r])=>r.test(desc))||[])[1]||(impFonte==='VA/VR'?'Alimentação':'Outros');if(impFonte==='VA/VR'&&!VAVR_CATS.includes(c))c='Alimentação';return c}
function parseExtrato(txt){
  const out=[],cartao=/^Cartão/.test(impFonte);
  if(/<STMTTRN>/i.test(txt)){txt.split(/<STMTTRN>/i).slice(1).forEach(b=>{const g=t=>(b.match(new RegExp('<'+t+'>([^<\\r\\n]*)','i'))||[])[1]?.trim()||'';const dt=g('DTPOSTED'),v=parseFloat(g('TRNAMT').replace(',','.'));if(!dt||isNaN(v))return;const data=dt.slice(0,4)+'-'+dt.slice(4,6)+'-'+dt.slice(6,8);const gasto=cartao?v>0:v<0;if(gasto)out.push({data,valor:Math.abs(v),desc:g('MEMO')||g('NAME')})})}
  else{const lines=txt.split(/\r?\n/).filter(l=>l.trim());if(!lines.length)return out;const sep=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?';':',';
    const split=l=>{const r=[];let q=false,c='';for(const ch of l){if(ch==='"')q=!q;else if(ch===sep&&!q){r.push(c);c=''}else c+=ch}r.push(c);return r.map(x=>x.trim())};
    const rows=lines.map(split);const head=rows[0].map(h=>h.toLowerCase());const hasHead=head.some(h=>/data|date|valor|amount|title|descri/.test(h));const body=hasHead?rows.slice(1):rows;
    const di=hasHead?head.findIndex(h=>/data|date/.test(h)):0,vi=hasHead?head.findIndex(h=>/valor|amount/.test(h)):-1,ti=hasHead?head.findIndex(h=>/descri|title|hist|lan[cç]amento|detalhe|estabelec/.test(h)):-1;
    body.forEach(r=>{let d=r[di>=0?di:0]||'';let m=d.match(/(\d{4})-(\d{2})-(\d{2})/)||d.match(/(\d{2})\/(\d{2})\/(\d{4})/);if(!m)return;const data=m[1].length===4?`${m[1]}-${m[2]}-${m[3]}`:`${m[3]}-${m[2]}-${m[1]}`;
      let vs=vi>=0?r[vi]:r.find((x,i)=>i!==di&&/^-?[\d.,]+$/.test(x.replace(/[R$\s]/g,'')));if(vs==null)return;let v=toNum(vs);if(!v)return;
      const desc=(ti>=0?r[ti]:r.filter((x,i)=>i!==di&&x!==vs).sort((a,b)=>b.length-a.length)[0])||'';
      if(/saldo|pagamento recebido|pagamento de fatura/i.test(desc))return;
      const gasto=cartao?v>0:v<0;if(gasto)out.push({data,valor:Math.abs(v),desc})})}
  return out.map(r=>({...r,cat:sugerir(r.desc),dup:S.gastos.some(g=>g.data===r.data&&Math.abs(g.valor-r.valor)<0.005&&g.fonte===impFonte)})).map(r=>({...r,ok:!r.dup}));
}


/* ---------- início ---------- */
{const hot=window.claude?.hot;if(hot){hot.snapshot?.(()=>({gForm,cForm,mesSel,impFonte}));hot.ready?.(d=>{if(d&&d.gForm){Object.assign(gForm,d.gForm);Object.assign(cForm,d.cForm||{});mesSel=d.mesSel||mesSel;impFonte=d.impFonte||impFonte;render()}})}}
render();
(async()=>{try{DESK=await window.claude?.use?.('desktop');inst=await DESK?.install?.state?.();if(cur==='mais')render()}catch{}})();
(async()=>{let db=null;if(HOST==='github'){ldLoad();db=localDb();syncUI();if(SY.on)syncLater(600)}else try{db=await window.claude?.use?.('db')}catch{}
  if(!db){$('app').insertAdjacentHTML('afterbegin','<p class="card note">Seus dados salvos não puderam ser abertos nesta visualização. Abra o app pelo claude.ai com sua conta.</p>');return}
  S.db=db;let warned=false;const tm=setTimeout(()=>{if(!warned){warned=true;toast('Os dados ainda não chegaram; pode estar desatualizado')}},10000);
  const done=()=>clearTimeout(tm);
  db.collection('gastos').onSnapshot(s=>{S.gastos=s.docs.map(d=>({id:d.id,...d.data()}));if(!s.metadata.fromCache)done();refresh()},()=>done());
  db.collection('compras').onSnapshot(s=>{S.compras=s.docs.map(d=>({id:d.id,...d.data()}));refresh()},()=>{});
  db.collection('hist').onSnapshot(s=>{S.hist={};s.docs.forEach(d=>S.hist[d.id]=d.data());refresh()},()=>{});
  db.collection('entradas').onSnapshot(s=>{S.entradas={};s.docs.forEach(d=>S.entradas[d.id]=d.data());refresh()},()=>{});
  db.collection('contas').onSnapshot(s=>{S.contas=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.valor-a.valor);refresh()},()=>{});
  db.doc('config/main').onSnapshot(s=>{if(s.exists){S.cfg={...DEF,...s.data()};const t=S.cfg.tema||'auto';if(t!==(document.documentElement.dataset.theme||'auto'))setTema(t)}refresh()},()=>{});
})();
