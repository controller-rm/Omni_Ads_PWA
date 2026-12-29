'use strict';
const M=OmniModel,{schema,n,known,round,derived,stats,sum,complete,rate}=M,$=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl=v=>v===null||v===undefined?'—':n(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),num=v=>v===null||!known(v)?'—':n(v).toLocaleString('pt-BR',{maximumFractionDigits:2}),pct=v=>v===null?'—':(v*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%',mult=v=>v===null?'—':num(v)+'x';
const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')},uuid=()=>crypto.randomUUID?.()||Date.now()+'-'+Math.random();
let data={Campanhas:[],Lancamentos:[],Produtos:[]},store=null,mode='',busy=false,sessionReady=false,currentTab='dashboard',original=null,formTab='',draftId='',snapshot=null,installPrompt=null;
const clientId=window.OMNI_ADS_CONFIG?.googleClientId||'', SCOPE='https://www.googleapis.com/auth/drive.file';
function notify(msg,error=false){$('toast').textContent=msg;$('toast').style.background=error?'#a64040':'#173d3a';$('toast').style.display='block';clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('toast').style.display='none',5000)}
function error(msg,where){let e=$(where||(!sessionReady?'loginError':$('modalBack').classList.contains('open')?'formError':'notice'));e.hidden=false;e.textContent=msg;notify(msg,true)}
function status(){let e=$('syncStatus');e.textContent=busy?'Sincronizando…':mode==='demo'?'Demonstração':sessionReady?'Conectado':'Desconectado';e.classList.toggle('ok',sessionReady&&mode==='google'&&!busy)}
function lock(v){busy=v;document.querySelectorAll('button').forEach(b=>b.disabled=v);status()}
function clearErrors(){['notice','formError','loginError'].forEach(id=>$(id).hidden=true)}
function enter(){sessionReady=true;$('loginScreen').classList.add('hide');$('app').inert=false;$('demoBanner').hidden=mode!=='demo';$('sheetName').textContent=mode==='demo'?'Demonstração (sem gravação)':OmniStore.NAME;$('sheetId').textContent=store?.id||'—';clearErrors();render();status()}
function exit(){store=null;mode='';sessionReady=false;data={Campanhas:[],Lancamentos:[],Produtos:[]};closeForm();closeInfo();closePeriod(false);pending=null;$('entrySearch').value='';$('entryClients').value='';filterIds.forEach(id=>$(id).value='');setPeriod('month');$('app').inert=true;$('loginScreen').classList.remove('hide');$('loginBtn').disabled=false;clearErrors();status();render()}
function onFail(e){if(e.status===401){exit();error('Sua sessão Google expirou. Entre novamente.')}else error(e.message);}
function connect(){
 if(busy)return;clearErrors();
 if(!/^\d+-[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)){error('Configuração pendente. Solicite ao administrador que mantenha o config.js já publicado.');return}
 if(!window.google?.accounts?.oauth2){error('O login Google ainda não carregou. Verifique sua conexão e tente novamente.');return}
 lock(true);
 try{const client=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:SCOPE,callback:async response=>{
  try{if(response.error)throw Error('Google: '+response.error);if(!google.accounts.oauth2.hasGrantedAllScopes(response,SCOPE))throw Error('Autorize o acesso solicitado ao Drive para continuar.');
   mode='google';store=new OmniStore.Store(response.access_token);await store.locate();const changed=await store.migrate();data=await store.load();enter();notify(changed?'Planilha atualizada para V4. Registros mantidos.':'Dados sincronizados.');
  }catch(e){exit();error(e.message)}finally{lock(false)}
 },error_callback:e=>{lock(false);error('Não foi possível abrir o login Google. Verifique se o navegador permite janelas de autenticação. ('+e.type+')')}});
 client.requestAccessToken({prompt:'select_account'});
 }catch(e){lock(false);error(e.message)}
}
function example(){
 const d=day(),p={id:'p1',nome:'Sessão diagnóstica',tipo:'Sessão',preco:190,status:'Ativo'},p2={id:'p2',nome:'Omni no Seu Tempo — Despertar',tipo:'Produto digital',preco:150,status:'Ativo'};
 const c1={id:'c1',nome:'Sessão diagnóstica • WhatsApp',canal:'Facebook',objetivo:'Venda de sessões',status:'Ativa',destino:'WhatsApp',produtoId:'p1',precoOferta:27,orcamento:1000,inicio:d,fim:'',url:''},c2={id:'c2',nome:'Despertar • Página de vendas',canal:'Instagram',objetivo:'Venda de produtos',status:'Ativa',destino:'Página de vendas',produtoId:'p2',precoOferta:150,orcamento:700,inicio:d,fim:'',url:''};
 return {Produtos:[p,p2],Campanhas:[c1,c2],Lancamentos:[{id:'e1',data:d,campanhaId:'c1',investimento:50,versao:'4',canalHistorico:'Facebook',destinoHistorico:'WhatsApp',objetivoHistorico:c1.objetivo,produtoIdHistorico:'p1',produtoHistorico:p.nome,campanhaHistorica:c1.nome,cliques:100,conversas:20,vendas:5,precoUnitario:27,receitaEfetiva:135,novosClientes:5,sessoesRealizadas:4,vendasAdicionais:2,receitaAdicional:580},{id:'e2',data:d,campanhaId:'c2',investimento:80,versao:'4',canalHistorico:'Instagram',destinoHistorico:'Página de vendas',objetivoHistorico:c2.objetivo,produtoIdHistorico:'p2',produtoHistorico:p2.nome,campanhaHistorica:c2.nome,cliques:140,visitas:110,checkout:12,vendas:4,precoUnitario:150,receitaEfetiva:550,novosClientes:4,receitaAdicional:0} ]};
}
const campaign=id=>data.Campanhas.find(c=>c.id===id),product=id=>data.Produtos.find(p=>p.id===id);
/* Produto exibido: nome atual do cadastro; sem vínculo no registro (V3), usa o produto da campanha. Só na tela: a planilha não muda. */
const plain=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const productName=r=>product(r.produtoIdHistorico)?.nome||r.produtoHistorico||product(campaign(r.campanhaId)?.produtoId)?.nome||'Sem produto vinculado';
const all=()=>data.Lancamentos.map(r=>({...derived(r,campaign(r.campanhaId)),product:productName(r)}));
function productOptions(rows){const m=new Map();for(const p of data.Produtos)if(!m.has(plain(p.nome)))m.set(plain(p.nome),[p.nome,0]);for(const r of rows){const k=plain(r.product);if(!m.has(k))m.set(k,[r.product,0]);if(inPeriod(r))m.get(k)[1]++}return [...m].sort((a,b)=>a[1][0].localeCompare(b[1][0],'pt-BR')).map(([k,[t,c]])=>[k,t+' ('+c+')'])}
/* A busca da aba Lançamentos ignora acentos e maiúsculas e exige todas as palavras. */
function entryRows(rows=filtered()){const want=$('entryClients').value;if(want)rows=rows.filter(r=>want==='blank'?!known(r.novosClientes):want==='yes'?n(r.novosClientes)>0:known(r.novosClientes));const words=plain($('entrySearch').value).split(' ').filter(Boolean);return words.length?rows.filter(r=>{const t=plain([r.campaign,r.product,r.route,r.goal,r.channel,r.observacao,String(r.data).split('-').reverse().join('/')].join(' '));return words.every(w=>t.includes(w))}):rows}
/* Sinal de novos clientes: verde = houve; contorno = informado zero; cinza = em branco, conta como zero. */
const clientTag=r=>n(r.novosClientes)>0?'<span class="tag-new" title="Novos clientes informados">'+num(r.novosClientes)+'</span>':known(r.novosClientes)?'<span class="tag-zero" title="Informado: nenhum novo cliente">0</span>':'<span class="mini" title="Em branco: conta como 0">0</span>';
function renderEntries(base=filtered()){
 const rows=entryRows(base).sort((a,b)=>String(b.data).localeCompare(String(a.data))),s=stats(rows),priced=rows.filter(r=>M.isNew(r)&&n(r.vendas)>0&&n(r.precoUnitario)>0),units=sum(priced,'vendas');
 const td=(v,c='num')=>'<td class="'+c+'">'+v+'</td>',head=['Data','Campanha','Investimento','Conversão','Novos clientes','Preço','Receita sessão','Receita produto','Receita total','Ações'];
 const body=rows.map(r=>{const hit=n(r.converted)>0||r.revenue>0;return '<tr data-row="Lancamentos" data-id="'+esc(r.id)+'"'+(hit?' class="conv"':'')+'>'+td(esc(String(r.data).split('-').reverse().join('/')),'')+td(esc(r.campaign)+'<br><span class="mini">'+esc(r.product)+' · '+esc(r.route)+'</span>'+(known(r.novosClientes)?'<span class="phone-tag">Novos clientes: '+clientTag(r)+'</span>':''),'')+td(brl(r.investimento))+td(num(r.converted),'num conv-n')+td(clientTag(r))+td(n(r.precoUnitario)>0?brl(r.precoUnitario):'—')+td(brl(r.sessionRev))+td(brl(r.productRev))+td('<b>'+brl(r.revenue)+'</b>')+td(btns('Lancamentos',r.id),'')+'</tr>'}).join('');
 $('entryTable').innerHTML='<table><thead><tr>'+head.map((h,i)=>'<th scope="col"'+(i>1&&i<9?' class="num"':'')+'>'+h+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td class="empty" colspan="10">Nenhum lançamento com esses filtros. Para ver tudo, escolha Todo o período no filtro.</td></tr>')+'</tbody>'+(rows.length?'<tfoot><tr>'+td('Total','')+td(rows.length+(rows.length===1?' lançamento':' lançamentos'),'')+td(brl(s.spend))+td(num(sum(rows,'converted')))+td(num(sum(rows,'customers')))+td(units?brl(sum(priced,'expected')/units)+'<br><span class="mini">preço médio</span>':'—')+td(brl(s.sessionRev))+td(brl(s.productRev))+td(brl(s.revenue))+td('','')+'</tr></tfoot>':'')+'</table>';
 $('entryCount').textContent=rows.length===data.Lancamentos.length?rows.length+' lançamentos':rows.length+' de '+data.Lancamentos.length+' lançamentos';
}
/* Período: abre em "Este mês". Atalhos são recalculados pela data de hoje a cada atualização da tela. */
const isoDate=(y,m,d)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10),showDate=v=>String(v).split('-').reverse().join('/');
const PERIODS=[['today','Hoje',(y,m,d)=>[isoDate(y,m,d),isoDate(y,m,d)]],['yesterday','Ontem',(y,m,d)=>[isoDate(y,m,d-1),isoDate(y,m,d-1)]],['last7','Últimos 7 dias',(y,m,d)=>[isoDate(y,m,d-6),isoDate(y,m,d)]],['last30','Últimos 30 dias',(y,m,d)=>[isoDate(y,m,d-29),isoDate(y,m,d)]],['month','Este mês',(y,m)=>[isoDate(y,m,1),isoDate(y,m+1,0)]],['prev','Mês passado',(y,m)=>[isoDate(y,m-1,1),isoDate(y,m,0)]],['year','Este ano',y=>[isoDate(y,0,1),isoDate(y,11,31)]],['all','Todo o período',()=>['','']]];
let period='month',draft=null;
const periodRange=k=>{const [y,m,d]=day().split('-').map(Number);return PERIODS.find(p=>p[0]===k)[2](y,m-1,d)};
const inPeriod=r=>(!$('fromDate').value||r.data>=$('fromDate').value)&&(!$('toDate').value||r.data<=$('toDate').value);
function refreshPeriod(){
 if(period!=='custom')[$('fromDate').value,$('toDate').value]=periodRange(period);
 const a=$('fromDate').value,b=$('toDate').value,name=PERIODS.find(p=>p[0]===period)?.[1]||'Personalizado';
 $('periodText').innerHTML='<b>'+name+'</b><small>'+(a?a===b?showDate(a):showDate(a)+' a '+showDate(b):'Todos os lançamentos')+'</small>';
}
function setPeriod(k,a='',b=''){period=k;chartMode='';if(k==='custom'){$('fromDate').value=a;$('toDate').value=b}}
function drawPeriod(focus){
 const months=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],now=day(),years=[...data.Lancamentos.map(r=>Number(String(r.data).slice(0,4))).filter(y=>y>=2000&&y<=2100),Number(now.slice(0,4))+1,Number(now.slice(0,4))-2,Number(draft.from.view.slice(0,4)),Number(draft.to.view.slice(0,4))],lo=Math.min(...years),hi=Math.max(...years);
 $('periodPreset').value=draft.key;
 for(const side of ['from','to']){
  const [y,m]=draft[side].view.split('-').map(Number),lead=new Date(Date.UTC(y,m-1,1)).getUTCDay(),count=new Date(Date.UTC(y,m,0)).getUTCDate(),what=side==='from'?'Data de início':'Data de término',value=draft[side].value;
  const stop=value.startsWith(draft[side].view)?value:now.startsWith(draft[side].view)?now:draft[side].view+'-01';let days='';
  for(let d=1;d<=count;d++){const v=isoDate(y,m-1,d),on=v===value,inside=draft.from.value&&v>=draft.from.value&&v<=draft.to.value;days+='<button type="button" data-day="'+v+'" tabindex="'+(v===stop?0:-1)+'" aria-pressed="'+on+'" aria-label="'+d+' de '+months[m-1]+' de '+y+(v===now?', hoje':'')+'" class="'+(on?'pick':inside?'in':'')+(v===now?' today':'')+'"'+(d===1?' style="grid-column:'+(lead+1)+'"':'')+'>'+d+'</button>'}
  $(side==='from'?'calFrom':'calTo').innerHTML='<div class="cal-title">'+what+'</div><div class="cal-nav"><button type="button" data-step="-1" aria-label="'+what+': mês anterior">‹</button><select data-part="m" aria-label="'+what+': mês">'+months.map((t,i)=>'<option value="'+(i+1)+'"'+(i+1===m?' selected':'')+'>'+t+'</option>').join('')+'</select><select data-part="y" aria-label="'+what+': ano">'+Array.from({length:hi-lo+1},(_,i)=>lo+i).map(v=>'<option'+(v===y?' selected':'')+'>'+v+'</option>').join('')+'</select><button type="button" data-step="1" aria-label="'+what+': próximo mês">›</button></div><div class="cal-grid" data-side="'+side+'">'+['D','S','T','Q','Q','S','S'].map(t=>'<span aria-hidden="true">'+t+'</span>').join('')+days+'</div>';
 }
 const a=draft.from.value,b=draft.to.value;$('periodSummary').textContent=!a?'Todos os lançamentos':a===b?showDate(a):showDate(a)+' a '+showDate(b);
 if(focus)$(focus[0]).querySelector(focus[1])?.focus();
}
function draftPreset(k){const [a,b]=periodRange(k),t=day().slice(0,7);draft={key:k,from:{value:a,view:(a||t).slice(0,7)},to:{value:b,view:(b||t).slice(0,7)}}}
function openPeriod(){
 if(busy||!sessionReady)return;const a=$('fromDate').value,b=$('toDate').value;
 $('periodPreset').innerHTML=opts([...PERIODS.map(p=>[p[0],p[1]]),['custom','Personalizado']],period);
 if(period==='custom')draft={key:'custom',from:{value:a,view:a.slice(0,7)},to:{value:b,view:b.slice(0,7)}};else draftPreset(period);
 $('periodBox').hidden=false;$('periodBtn').setAttribute('aria-expanded','true');drawPeriod();$('periodPreset').focus();
}
function closePeriod(refocus=true){if($('periodBox').hidden)return;$('periodBox').hidden=true;$('periodBtn').setAttribute('aria-expanded','false');draft=null;if(refocus)$('periodBtn').focus()}
function pickDay(side,v){
 const other=side==='from'?'to':'from';draft.key='custom';draft[side].value=v;
 if(!draft[other].value||(side==='from'?draft.to.value<v:draft.from.value>v)){draft[other].value=v;draft[other].view=v.slice(0,7)}
 draft[side].view=v.slice(0,7);drawPeriod([side==='from'?'calFrom':'calTo','[data-day="'+v+'"]']);
}
$('periodBtn').onclick=()=>$('periodBox').hidden?openPeriod():closePeriod();$('periodCancel').onclick=()=>closePeriod();
$('periodApply').onclick=()=>{setPeriod(draft.key,draft.from.value,draft.to.value);closePeriod();render()};
$('periodPreset').onchange=e=>{if(e.target.value==='custom'){draft.key='custom';if(!draft.from.value)draft.from.value=draft.to.value=day()}else draftPreset(e.target.value);drawPeriod()};
for(const [box,side] of [['calFrom','from'],['calTo','to']]){
 const move=n=>{const [y,m]=draft[side].view.split('-').map(Number);draft[side].view=isoDate(y,m-1+n,1).slice(0,7)};
 $(box).onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.day)pickDay(side,b.dataset.day);else{move(Number(b.dataset.step));drawPeriod([box,'[data-step="'+b.dataset.step+'"]'])}};
 $(box).onchange=e=>{const q=p=>$(box).querySelector('[data-part='+p+']').value;draft[side].view=isoDate(Number(q('y')),Number(q('m'))-1,1).slice(0,7);drawPeriod([box,'[data-part='+e.target.dataset.part+']'])};
 $(box).onkeydown=e=>{const v=e.target.dataset?.day,step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(!v||!step)return;e.preventDefault();const [y,m,d]=v.split('-').map(Number),to=isoDate(y,m-1,d+step);draft[side].view=to.slice(0,7);drawPeriod([box,'[data-day="'+to+'"]'])};
}
document.addEventListener('pointerdown',e=>{if(!$('periodBox').hidden&&!e.target.closest('.period'))closePeriod(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('periodBox').hidden){e.stopImmediatePropagation();closePeriod()}},true);
function filtered(){return all().filter(r=>inPeriod(r)&&(!$('filterCampaign').value||r.campanhaId===$('filterCampaign').value)&&(!$('filterChannel').value||r.channel===$('filterChannel').value)&&(!$('filterProduct').value||plain(r.product)===$('filterProduct').value))}
function opts(list,val){return list.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===String(val)?'selected':'')+'>'+esc(t)+'</option>').join('')}
function updateFilter(id,options){let val=$(id).value;$(id).innerHTML=opts([['','Todos'],...options],val);if(!options.some(x=>x[0]===val))$(id).value=''}
const unique=(rs,k)=>[...new Set(rs.map(r=>r[k]).filter(Boolean))].sort().map(x=>[x,x]);
function table(head,rows,tab,ids){return '<table><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map((r,i)=>'<tr'+(tab?' data-row="'+tab+'" data-id="'+esc(ids[i])+'"':'')+'>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join(''):'<tr><td class="empty" colspan="'+head.length+'">Nenhum registro encontrado.</td></tr>')+'</tbody></table>'}
const btns=(tab,id)=>'<button class="btn small" data-edit="'+tab+'" data-id="'+esc(id)+'">Editar</button> <button class="btn small danger" data-delete="'+tab+'" data-id="'+esc(id)+'">Excluir</button>';
function grouped(rows,key){let g=new Map();rows.forEach(r=>{let k=r[key]||'Não informado';if(!g.has(k))g.set(k,[]);g.get(k).push(r)});return [...g]}
function groupFunnels(rows){let g=new Map();for(const r of rows){let k=JSON.stringify([r.route,r.goal]);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}return [...g]}
/* Gráfico: soma sempre todos os lançamentos do filtro, como os cards. Sem escolha, o agrupamento segue a quantidade de dias. */
let chartMode='';
function chartGroups(rows,mode){
 const short=v=>v.slice(8)+'/'+v.slice(5,7),from=$('fromDate').value,to=$('toDate').value,names=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],g=new Map();
 for(const r of rows){
  const d=String(r.data);let k=d;
  if(mode==='month')k=d.slice(0,7);if(mode==='week'){const [y,m,q]=d.split('-').map(Number);k=isoDate(y,m-1,q-new Date(Date.UTC(y,m-1,q)).getUTCDay())}
  if(!g.has(k))g.set(k,[]);g.get(k).push(r);
 }
 return [...g].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,rs])=>{
  let label=short(k);if(mode==='month')label=names[Number(k.slice(5,7))-1]+'/'+k.slice(2,4);
  if(mode==='week'){const [y,m,q]=k.split('-').map(Number);let a=k,b=isoDate(y,m-1,q+6);if(from&&a<from)a=from;if(to&&b>to)b=to;label=a===b?short(a):a.slice(0,7)===b.slice(0,7)?a.slice(8)+' a '+short(b):short(a)+' a '+short(b)}
  return {label,revenue:sum(rs,'revenue'),spend:sum(rs,'investimento')};
 });
}
function renderChart(rows,s){
 const days=new Set(rows.map(r=>r.data)).size,phone=matchMedia('(max-width:700px)').matches,mode=chartMode||(days<=(phone?8:31)?'day':days<=200?'week':'month'),list=chartGroups(rows,mode),max=Math.max(1,...list.flatMap(x=>[x.revenue,x.spend]));
 const slot=(v,cls)=>'<div class="bar-slot"><span class="bar-value '+(v?cls:'none')+'">'+(v?brl(v):'0')+'</span><div class="bar '+cls+'" style="--v:'+v/max+'"'+(v?'':' hidden')+'></div></div>';
 $('chart').innerHTML=list.length?list.map(x=>'<div class="bar-col"><div class="bar-pair">'+slot(x.revenue,'')+slot(x.spend,'cost')+'</div><div class="bar-label">'+esc(x.label)+'</div></div>').join(''):'<div class="empty">Nenhum lançamento no período selecionado.</div>';
 $('chartNote').textContent=(days===1?'1 dia com registro':days+' dias com registros')+' no período. A soma das barras é igual à dos cards.';
 $('chartRevenue').textContent=brl(s.revenue);$('chartSpend').textContent=brl(s.spend);
 document.querySelectorAll('#chartMode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
}
$('chartMode').onclick=e=>{const b=e.target.closest('[data-mode]');if(!b||busy)return;chartMode=b.dataset.mode;const rows=filtered();renderChart(rows,stats(rows))};
/* Indicadores que se aplicam aos destinos do período. O custo de cada etapa usa só os lançamentos em que ela foi informada: investimento e quantidade dos mesmos dias. */
const STEPS={cpc:['cliques','CPC · custo por clique','clique','cliques'],visit:['visitas','Custo por visita à página','visita','visitas'],checkout:['checkout','Custo por checkout iniciado','checkout','checkouts'],cpl:['leads','CPL · custo por lead (contato)','lead','leads'],talk:['conversas','Custo por conversa iniciada','conversa','conversas']};
function indicators(rows,s=stats(rows)){
 if(!rows.length)return [];const list=[];
 for(const [k,[key,label,one,many]] of Object.entries(STEPS)){
  const scope=rows.filter(r=>(M.stages[r.route]||M.stages.Outro).some(x=>x[0]===key)||key==='leads'&&r.goal==='Captação de leads');if(!scope.length)continue;
  const used=scope.filter(r=>known(r[key])),count=sum(used,key),spend=sum(used,'investimento');
  list.push({k,label,one,many,count,spend,used:used.length,scope:scope.length,value:rate(spend,count),hint:!used.length?'Falta informar '+many+' nos lançamentos':!count?'Nenhum '.replace('Nenhum',one==='visita'||one==='conversa'?'Nenhuma':'Nenhum')+one+' nos lançamentos informados':used.length<scope.length?'Com base em '+used.length+' de '+scope.length+' lançamentos':num(count)+' '+(count===1?one:many)+' no período'});
 }
 const uniform=groupFunnels(rows).length===1&&rows[0].route!=='Histórico V3',conv=uniform&&complete(rows,'conversion')?sum(rows,'conversion'):null;
 list.push({k:'cpa',label:'CPA · custo por conversão',count:conv,spend:s.spend,goal:rows[0].goal,uniform,value:uniform?s.cpa:null,hint:!uniform?'Há campanhas de tipos diferentes: filtre uma':conv===null?'Falta informar conversões':conv===0?'Nenhuma conversão no período':num(conv)+(conv===1?' conversão':' conversões')+' no período'});
 if(rows.some(r=>known(r.initial)&&!['Captação de leads','Agendamento'].includes(r.goal)))list.push({k:'ticket',label:'Ticket médio por venda da campanha',count:s.sales,spend:sum(rows,'initial'),value:s.ticket,hint:s.ticket===null?'Nenhuma venda da campanha no período':'Só a venda principal, sem produtos vendidos depois'});
 return list;
}
function render(){refreshPeriod();
 let base=all();updateFilter('filterCampaign',data.Campanhas.map(c=>[c.id,c.nome]));updateFilter('filterChannel',unique(base,'channel'));updateFilter('filterProduct',productOptions(base));let rows=filtered(),s=stats(rows);
 const uS=sum(rows,'unitsSession'),uP=sum(rows,'unitsProduct'),noQty=rows.filter(r=>r.unitsMissing).length,unit=(v,a,b)=>num(v)+' '+(v===1?a:b);
 const roiHint=s.roi===null?'Sem investimento no período':s.roi<0?'Para cada R$ 1 em anúncio, faltou '+brl(-s.roi):'Para cada R$ 1 em anúncio, sobrou '+brl(s.roi);
 const cacHint=!rows.length?'Sem lançamentos no período':s.customers===0?'Nenhum novo cliente no período':'Custo em anúncio de cada novo cliente';
 let cards=[['Investimento',brl(s.spend),'Total gasto em anúncios'],['Receita sessão',brl(s.sessionRev),unit(uS,'sessão vendida','sessões vendidas')],['Receita produto',brl(s.productRev),'Planos, pacotes e produtos'],['Receita total',brl(s.revenue),'Sessão + produto','','total'],['Resultado após mídia',brl(s.result),'Receita total − investimento'],['ROAS',mult(s.roas),'Quanto entrou por R$ 1 investido','roas'],['ROI de mídia',pct(s.roi),roiHint,'roi'],['Vendas',num(uS+uP),unit(uS,'sessão','sessões')+' · '+unit(uP,'produto','produtos')+(noQty?' · '+unit(noQty,'lançamento','lançamentos')+' sem quantidade':'')],['Novos clientes',num(s.customers),'Soma dos lançamentos'],['CAC',brl(s.cac),cacHint,'cac']];
 $('stats').innerHTML=cards.map(([l,v,h,k,c])=>'<div class="card stat'+(c?' '+c:'')+'"><small>'+l+'</small><strong>'+v+'</strong><span class="hint">'+h+'</span>'+(k?'<button type="button" class="explain" data-explain="'+k+'">Entenda o cálculo</button>':'')+'</div>').join('');
 $('metrics').innerHTML=indicators(rows,s).map(x=>'<div class="metric-row"><span>'+x.label+'</span>'+(x.value===null?'<b class="none">Sem dados</b>':'<b>'+brl(x.value)+'</b>')+'<span class="hint">'+x.hint+'</span><button type="button" class="explain" data-explain="'+x.k+'">Entenda o cálculo</button></div>').join('')||'<p class="mini">Nenhum lançamento no período.</p>';
 renderChart(rows,s);
 $('printDaily').innerHTML=table(['Data','Investimento','Receita total','Resultado após mídia','ROAS'],grouped(rows,'data').sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).map(([d,rs])=>{const t=stats(rs);return [esc(String(d).split('-').reverse().join('/')),brl(t.spend),brl(t.revenue),brl(t.result),mult(t.roas)]}));
 $('budgets').innerHTML=table(['Campanha','Previsto total','Realizado total','Saldo','Execução'],data.Campanhas.filter(c=>!$('filterCampaign').value||c.id===$('filterCampaign').value).map(c=>{const r=base.filter(x=>x.campanhaId===c.id),spent=sum(r,'investimento'),budget=n(c.orcamento),p=rate(spent,budget);return [esc(c.nome),known(c.orcamento)?brl(budget):'<button type="button" class="btn small" data-edit="Campanhas" data-focus="orcamento" data-id="'+esc(c.id)+'">Definir orçamento</button>',brl(spent),known(c.orcamento)?(budget-spent<0?'<b class="negative">'+brl(budget-spent)+'</b>':brl(budget-spent)):'—',p===null?'<span class="mini">Sem orçamento definido</span>':pct(p)+'<div class="budget-progress"><i'+((p||0)>1?' class="over"':'')+' style="width:'+Math.min(100,(p||0)*100)+'%"></i></div>']}));
 $('campaignTable').innerHTML=table(['Campanha','Canal','Destino','Objetivo','Sessão / produto','Preço','Orçamento','Status','Ações'],data.Campanhas.map(c=>[esc(c.nome),esc(c.canal),esc(c.destino||'A configurar'),esc(c.objetivo),esc(product(c.produtoId)?.nome||'—'),known(c.precoOferta)?brl(c.precoOferta):'—',known(c.orcamento)?brl(c.orcamento):'—','<span class="tag">'+esc(c.status)+'</span>',btns('Campanhas',c.id)]),'Campanhas',data.Campanhas.map(c=>c.id));
 $('productTable').innerHTML=table(['Sessão / produto','Tipo','Preço referência','Status','Ações'],data.Produtos.map(p=>[esc(p.nome),esc(p.tipo),brl(p.preco),esc(p.status),btns('Produtos',p.id)]),'Produtos',data.Produtos.map(p=>p.id));
 renderEntries(rows);
 $('funnelGrid').innerHTML=groupFunnels(rows).map(([key,rs])=>{const [route,goal]=JSON.parse(key),f=M.funnel(rs,route,goal),max=Math.max(1,...f.map(x=>x.value||0));return '<div class="card funnel-card"><h2>'+esc(route)+'</h2><p class="mini">'+esc(goal)+'</p><div class="funnel" style="margin-top:16px">'+f.map((x,i)=>'<div class="funnel-row"><div><span>'+esc(x.label)+'</span><b>'+num(x.value)+(i&&x.rate!==null?' · '+pct(x.rate):'')+'</b></div><div class="track"><div class="fill" style="width:'+100*(x.value||0)/max+'%"></div></div></div>').join('')+'</div></div>'}).join('')||'<div class="card empty">Nenhum funil no período.</div>';
 $('analysisTables').innerHTML=OmniReports.analysis(rows);
 if(busy)document.querySelectorAll('button').forEach(b=>b.disabled=true);
}
const field=(k,label,type='text',v='',attr='')=>'<div class="field"><label for="f_'+k+'">'+esc(label)+'</label><input id="f_'+k+'" name="'+k+'" type="'+type+'" value="'+esc(v)+'" '+attr+'></div>';
const sel=(k,label,options,v)=>'<div class="field"><label for="f_'+k+'">'+esc(label)+'</label><select id="f_'+k+'" name="'+k+'">'+opts(options,v)+'</select></div>';
const choices=(a,v)=>[...new Set([...a,...(v&&!a.includes(v)?[v]:[])])].map(x=>[x,x]);
const numeric=(k,label,v='',integer=false,required=false)=>field(k,label,'number',v,'min="0" step="'+(integer?'1':'0.01')+'" '+(required?'required':'')+' placeholder="Não informado"');
const explained=(html,help)=>html.replace('</div>','<p class="field-explain">'+esc(help)+'</p></div>');
const group=t=>'<div class="group-label">'+esc(t)+'</div>';
const fv=k=>$('f_'+k)?.value??'';
function openForm(tab,id=''){
 if(busy||!sessionReady)return;clearErrors();formTab=tab;original=data[tab].find(r=>r.id===id)||null;draftId=id||uuid();snapshot=null;
 const r=original||{};let title={Campanhas:'campanha',Produtos:'sessão ou produto',Lancamentos:'lançamento'}[tab];$('modalTitle').textContent=(original?'Editar ':tab==='Lancamentos'?'Novo ':'Nova ')+title;
 let html='';
 if(tab==='Produtos')html=field('nome','Nome da sessão, plano ou produto','text',r.nome,'required maxlength="160"')+sel('tipo','Tipo',choices(['Sessão','Plano terapêutico','Produto digital','Curso','Serviço','Outro'],r.tipo),r.tipo||'Sessão')+numeric('preco','Preço de referência (R$)',r.preco??0,false,true)+sel('status','Status',choices(['Ativo','Inativo']),r.status||'Ativo');
 if(tab==='Campanhas'){
  html=group('Identificação e estratégia')+field('nome','Nome da campanha','text',r.nome,'required maxlength="160"')+sel('canal','Canal de divulgação',choices(['Facebook','Instagram','WhatsApp','Google Ads','Google','TikTok','Outros'],r.canal),r.canal||'Facebook')+sel('destino','Destino',[['','Selecione…'],...choices(M.routes,r.destino)],r.destino)+sel('objetivo','Objetivo comercial',[['','Selecione…'],...choices(M.goals,r.objetivo)],r.objetivo)+group('O que a campanha vende')+sel('produtoId','Sessão ou produto anunciado',[['','Nenhum (só captação)'],...data.Produtos.filter(p=>p.status==='Ativo'||p.id===r.produtoId).map(p=>[p.id,p.nome])],r.produtoId)+numeric('precoOferta','Preço nesta campanha (R$)',r.precoOferta??'')+numeric('orcamento','Orçamento total previsto (R$)',r.orcamento??'')+field('inicio','Data inicial','date',r.inicio||'')+field('fim','Data final','date',r.fim||'')+field('url','URL de destino','url',r.url||'')+sel('status','Status',choices(['Ativa','Pausada','Encerrada']),r.status||'Ativa')+'<div class="hint-box">Mudanças nesta campanha valem apenas para novos lançamentos. Os dados históricos V4 mantêm o preço, produto e caminho originais.</div>';
 }
 if(tab==='Lancamentos'){
  if(original&&!M.isNew(r)){
   html='<div class="hint-box">Registro histórico V3. Os campos e valores originais são preservados; não atribuímos destino, produto ou preço sem sua confirmação.</div>'+field('data','Data','date',r.data,'required')+sel('campanhaId','Campanha',data.Campanhas.map(c=>[c.id,c.nome]),r.campanhaId)+numeric('investimento','Investimento (R$)',r.investimento,false,true)+numeric('conversas','Conversas iniciadas',r.conversas,true,true)+numeric('sessoes','Sessões fechadas',r.sessoes,true,true)+numeric('receitaSessoes','Receita sessão (R$)',r.receitaSessoes,false,true)+numeric('pacotes','Pacotes vendidos',r.pacotes,true,true)+numeric('receitaPacotes','Receita produto: pacotes (R$)',r.receitaPacotes,false,true)+explained(numeric('novosClientes','Novos clientes',r.novosClientes??'',true).replace('Não informado','0'),'Em branco conta como 0.');
  }else{
   const eligible=data.Campanhas.filter(c=>M.routes.includes(c.destino)&&M.goals.includes(c.objetivo)&&c.status!=='Encerrada'&&(['Captação de leads','Agendamento'].includes(c.objetivo)||(c.produtoId&&known(c.precoOferta))));
   if(!original&&!eligible.length){switchTab('campaigns');error('Cadastre ou complete uma campanha com destino e objetivo antes de lançar.','notice');return}
   html=(original?'<div class="field"><label>Campanha histórica</label><input value="'+esc(r.campanhaHistorica||campaign(r.campanhaId)?.nome)+'" disabled></div>':sel('campanhaId','Campanha',eligible.map(c=>[c.id,c.nome]),eligible.some(c=>c.id===$('filterCampaign').value)?$('filterCampaign').value:eligible[0].id))+field('data','Data','date',r.data||day(),'required')+numeric('investimento','Investimento (R$)',r.investimento??'',false,true).replace('Não informado','0,00')+'<div id="entryDynamic" class="full form-grid" style="margin:0"></div>';
  }
 }
 $('formFields').innerHTML=html;$('formFields').classList.toggle('entry-form',tab==='Lancamentos'&&(!original||M.isNew(r)));$('modalBack').classList.add('open');
 if(tab==='Campanhas')$('f_produtoId').onchange=()=>{let p=product(fv('produtoId'));if(p)$('f_precoOferta').value=p.preco};
 if(tab==='Lancamentos'&&(!original||M.isNew(r))){
  if(!original)$('f_campanhaId').onchange=()=>dynamic({});
  dynamic(r);
 }
 formStart=formState();$('formFields').querySelector('input:not([disabled]),select')?.focus();
}
function dynamic(r){
 let c=campaign(fv('campanhaId')),p=product(c?.produtoId);
 snapshot=original?Object.fromEntries(['canalHistorico','destinoHistorico','objetivoHistorico','produtoIdHistorico','produtoHistorico','campanhaHistorica'].map(k=>[k,original[k]])):{canalHistorico:c.canal,destinoHistorico:c.destino,objetivoHistorico:c.objetivo,produtoIdHistorico:c.produtoId||'',produtoHistorico:p?.nome||'',campanhaHistorica:c.nome};
 const route=snapshot.destinoHistorico,goal=snapshot.objetivoHistorico;
 let stageFields=[...(M.stages[route]||M.stages.Outro)];
 if(goal==='Captação de leads'&&!stageFields.some(x=>x[0]==='leads'))stageFields.push(['leads','Leads recebidos']);
 if(goal==='Agendamento')stageFields.push(['sessoes','Sessões agendadas']);
 if(goal==='Venda de sessões'||goal==='Agendamento')stageFields.push(['sessoesRealizadas','Sessões realizadas']);
 let sale=goal!=='Captação de leads'&&goal!=='Agendamento';
 const session=goal===M.SESSION,unitName=session?'Sessões vendidas':goal==='Venda de planos'?'Planos vendidos':'Produtos vendidos';
 /* Essencial à vista; o restante em "Mais detalhes". */
 const required=k=>k==='leads'&&goal==='Captação de leads'||k==='sessoes'&&goal==='Agendamento';
 const count=([k,l])=>numeric(k,l,r[k]??'',true,required(k)),late=stageFields.filter(([k])=>k==='sessoesRealizadas');
 const price=r.precoUnitario??c?.precoOferta??p?.preco??0;
 const open=!!original&&(['receitaEfetiva','sessoesRealizadas','observacao'].some(k=>known(r[k]))||n(r.vendasAdicionais)>0||n(r.receitaAdicional)>0||sale&&known(c?.precoOferta)&&n(price)!==n(c.precoOferta));
 $('entryDynamic').innerHTML='<div class="entry-context"><b>'+esc(route)+'</b> · '+esc(goal)+' · '+esc(snapshot.produtoHistorico||'Sem produto vinculado')+'</div>'
  +stageFields.filter(x=>!late.includes(x)).map(count).join('')
  +(sale?numeric('vendas',unitName,r.vendas??0,true,true):'')
  +explained(numeric('novosClientes','Novos clientes',r.novosClientes??'',true).replace('Não informado','0'),'Só quem comprou de você pela primeira vez. Em branco conta como 0.')
  +'<div class="funnel-hint" id="funnelHint" role="status" hidden></div><div class="money-box" id="preview"></div>'
  +'<details class="more" id="moreDetails"'+(open?' open':'')+'><summary>Mais detalhes (opcional)<small>'+(session?'Receita produto, desconto':sale?'Desconto, outros produtos':'Receita produto')+(late.length?', sessões realizadas':'')+' e observação</small></summary><div class="form-grid">'
  +group(sale&&!session?'Outros produtos vendidos':'Receita produto')
  +explained(numeric('receitaAdicional',sale&&!session?'Receita de outros produtos (R$)':'Receita produto (R$)',r.receitaAdicional??0,false,true),session?'Plano, pacote ou produto que a cliente comprou depois da sessão. Informe só o valor adicional.':'Plano, pacote ou produto comprado depois. Informe só o valor adicional. Se não houve, deixe zero.')
  +explained(numeric('vendasAdicionais','Quantidade vendida',r.vendasAdicionais??'',true),'Quantos planos, pacotes ou produtos.')
  +(session?'<div class="hint-box">Exemplo: a cliente pagou R$ 27,00 na sessão e fechou um plano de R$ 290,00, com a sessão abatida. Receita sessão: R$ 27,00. Receita produto: R$ 263,00. Total: R$ 290,00.</div>':'')
  +(sale||late.length?group(session?'Sessão':'Preço e desconto'):'')
  +(sale?numeric('precoUnitario',session?'Preço da sessão (R$)':'Preço unitário (R$)',price,false,true)+explained(numeric('receitaEfetiva','Total recebido com desconto (R$)',r.receitaEfetiva??''),'Só se houve desconto. Em branco, o sistema calcula quantidade × preço. Informe 0 apenas se não recebeu nada.'):'')
  +late.map(count).join('')
  +'<div class="field full"><label for="f_observacao">Observação</label><input id="f_observacao" name="observacao" type="text" maxlength="250" value="'+esc(r.observacao||'')+'"></div></div></details>';
 function preview(){let expected=round(n(fv('vendas'))*n(fv('precoUnitario'))),eff=fv('receitaEfetiva')===''?expected:n(fv('receitaEfetiva')),total=round(eff+n(fv('receitaAdicional')));$('preview').innerHTML=[['Receita total',total,n(fv('receitaAdicional'))&&session?'Sessão '+brl(eff)+' + produto '+brl(n(fv('receitaAdicional'))):sale?num(n(fv('vendas')))+' × '+brl(n(fv('precoUnitario')))+(eff!==expected?' · com desconto':'')+(n(fv('receitaAdicional'))?' + outros produtos':''):'Receita produto'],['Resultado após mídia',round(total-n(fv('investimento'))),'Receita menos investimento']].map(([l,v,h])=>'<div><small>'+l+'</small><strong'+(v<0?' class="negative"':'')+'>'+brl(v)+'</strong><small class="muted">'+h+'</small></div>').join('')}
 /* Coerência do funil: avisa, sem preencher nem bloquear. */
 function funnelHint(){
  const word={cliques:['clique','cliques'],conversas:['conversa','conversas'],visitas:['visita','visitas'],checkout:['checkout','checkouts'],leads:['lead','leads'],vendas:['venda','vendas']},keys=[...stageFields.map(x=>x[0]).filter(k=>word[k]),...(sale?['vendas']:[])],val=k=>fv(k)===''?null:n(fv(k)),say=(k,v)=>num(v)+' '+word[k][v===1?0:1],blank=[],less=[];let base='';
  keys.forEach((k,i)=>{const next=keys.slice(i+1).filter(q=>n(val(q))>0).sort((a,b)=>val(b)-val(a))[0];if(!next)return;if(val(k)===null){blank.push(k);if(!base||val(next)>val(base))base=next}else if(val(k)<val(next))less.push(say(k,val(k))+' e '+say(next,val(next)))});
  const text=[];if(blank.length)text.push('Se houve '+say(base,val(base))+', houve pelo menos '+blank.map(k=>(['visitas','conversas'].includes(k)?'uma ':'um ')+word[k][0]).join(' e ')+'. Informe '+(blank.length>1?'os totais reais do dia':'o total real do dia')+', se tiver.');
  if(less.length)text.push('Confira os números: '+less.join('; ')+'. Normalmente cada etapa tem quantidade igual ou menor que a anterior.');
  $('funnelHint').hidden=!text.length;$('funnelHint').textContent=text.join(' ');
 }
 $('recordForm').oninput=()=>{if($('preview')){preview();funnelHint()}};preview();funnelHint();
}
/* Janela de leitura: dados detalhados e explicação dos indicadores. */
let infoReturn=null;
function openInfo(title,html,text=false){if(!$('infoBack').classList.contains('open'))infoReturn=document.activeElement;$('infoTitle').textContent=title;$('infoBody').innerHTML=html;$('infoBox').classList.toggle('text',text);$('infoBack').classList.add('open');$('infoBox').scrollTop=0;$('infoClose').focus()}
function closeInfo(){if(busy&&sessionReady||!$('infoBack').classList.contains('open'))return;$('infoBack').classList.remove('open');if(infoReturn?.isConnected)infoReturn.focus();infoReturn=null}
function openDetail(key){const rows=filtered();openInfo(OmniReports.titleDesc[key][0]+' — dados detalhados','<p class="mini">Considera os filtros atuais. CAC com traço (—): nenhum novo cliente.</p>'+OmniReports.detailTable(key,OmniReports.sorted(rows,key),stats(rows)))}
function explain(k){
 const rows=filtered(),s=stats(rows),box=(f,r)=>'<div class="info-formula">'+f+'<strong>'+r+'</strong></div>',ul=a=>'<ul>'+a.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
 const cost='<p class="mini">Não é lucro: impostos, taxas e suas horas de atendimento não entram nesta conta.</p>';
 if(k==='roi')openInfo('ROI de mídia','<p>Mostra <b>quanto sobrou, em porcentagem, depois de pagar o anúncio</b>.</p>'+box('(Receita total − Investimento) ÷ Investimento',s.roi===null?'Sem investimento no período':'('+brl(s.revenue)+' − '+brl(s.spend)+') ÷ '+brl(s.spend)+' = '+pct(s.roi))+ul(['<b>Negativo:</b> o anúncio custou mais do que trouxe.','<b>0%:</b> empatou, a receita só pagou o anúncio.','<b>100%:</b> pagou o anúncio e sobrou o mesmo valor. Ex.: investiu R$ 100,00 e recebeu R$ 200,00.'])+cost,true);
 if(k==='roas')openInfo('ROAS','<p>Mostra <b>quanto entrou para cada R$ 1,00 investido em anúncio</b>.</p>'+box('Receita total ÷ Investimento',s.roas===null?'Sem investimento no período':brl(s.revenue)+' ÷ '+brl(s.spend)+' = '+mult(s.roas))+ul(['<b>Abaixo de 1x:</b> o anúncio custou mais do que trouxe.','<b>1x:</b> empatou.','<b>3x:</b> para cada R$ 1,00 investido, entraram R$ 3,00.'])+'<p>O ROAS conta tudo o que entrou. O ROI desconta o valor do anúncio.</p>'+cost,true);
 const m=indicators(rows,s).find(x=>x.k===k);
 if(STEPS[k]&&m){
  const about={cpc:['quanto custou, em média, cada clique no anúncio','Ajuda a comparar anúncios: com o mesmo gasto, CPC menor traz mais gente.','Cliques: use o total do dia no painel de anúncios (no Facebook e Instagram, o Gerenciador de Anúncios).'],visit:['quanto custou, em média, cada visita à página de vendas','Se há muito mais cliques do que visitas, a página pode estar lenta ou com link errado.','Visitas: use o total do dia no painel de anúncios ou na ferramenta de análise da página.'],checkout:['quanto custou, em média, cada pessoa que começou a comprar','Compare com o CPA: quanto mais próximos, mais gente que inicia o checkout termina a compra.','Checkouts: use o total do dia na plataforma de pagamento.'],cpl:['quanto custou, em média, cada contato recebido','Compare com quantos contatos viram clientes: lead barato que não compra sai caro.','Leads: use o total de formulários recebidos no dia.'],talk:['quanto custou, em média, cada conversa iniciada','Compare com quantas conversas viram venda.','Conversas: conte as iniciadas no dia a partir do anúncio.']}[k];
  openInfo(m.label,'<p>Mostra <b>'+about[0]+'</b>.</p>'+box('Investimento ÷ '+m.many[0].toUpperCase()+m.many.slice(1),m.value===null?m.hint:brl(m.spend)+' ÷ '+num(m.count)+' = '+brl(m.value))
  +(m.used<m.scope?'<p>'+(m.used?'A conta usa só os <b>'+m.used+' de '+m.scope+' lançamentos</b> em que essa informação foi preenchida, com o investimento desses mesmos dias.':'Nenhum dos '+m.scope+' lançamentos do período tem essa informação.')+' Em branco não é zero: contar como zero deixaria o custo maior do que é.</p>':'')
  +ul(['<b>Quanto menor, melhor.</b> '+about[1],about[2]])+cost,true);
 }
 if(k==='cpa'&&m){
  const what={'Captação de leads':'lead recebido','Agendamento':'sessão agendada','Venda de sessões':'sessão vendida','Venda de planos':'plano vendido','Venda de produtos':'produto vendido'}[m.goal]||'venda';
  openInfo(m.label,'<p>Mostra <b>quanto custou, em anúncio, cada resultado principal da campanha</b>'+(m.uniform?'. Neste período, cada '+what+' conta como uma conversão':'')+'.</p>'+box('Investimento ÷ Conversões',m.value===null?m.hint:brl(m.spend)+' ÷ '+num(m.count)+' = '+brl(m.value))+ul(['<b>Diferença para o CAC:</b> o CPA conta todas as conversões; o CAC conta só os novos clientes.','Se o CPA é maior que o preço da primeira venda, a campanha depende das vendas seguintes (Receita produto) para se pagar.','Campanhas com destinos ou objetivos diferentes não são somadas. Use o filtro Campanha para ver uma por vez.'])+cost,true);
 }
 if(k==='ticket'&&m)openInfo(m.label,'<p>Mostra <b>quanto cada venda principal da campanha rendeu, em média</b>.</p>'+box('Receita da venda principal ÷ Vendas',m.value===null?m.hint:brl(m.spend)+' ÷ '+num(m.count)+' = '+brl(m.value))+ul(['Conta só o que a campanha anuncia. Planos, pacotes e produtos comprados depois estão no card <b>Receita produto</b>.','Se houve desconto, vale o total realmente recebido.','Se for igual ao preço cadastrado, não houve desconto no período.']),true);
 if(k==='budget'){
  const list=data.Campanhas.filter(c=>!$('filterCampaign').value||c.id===$('filterCampaign').value),line=c=>{const spent=sum(all().filter(r=>r.campanhaId===c.id),'investimento'),b=n(c.orcamento);return '<p><b>'+esc(c.nome)+'</b></p>'+box('Realizado: '+brl(spent)+' · Previsto: '+(known(c.orcamento)?brl(b):'não definido'),b>0?'Saldo '+brl(round(b-spent))+' · Execução '+pct(spent/b):'Defina o orçamento para ver saldo e execução')};
  openInfo('Orçamento por campanha','<p>Compara <b>o que você planejou gastar com o que já gastou</b> em cada campanha.</p>'+ul(['<b>Previsto:</b> campo "Orçamento total previsto" no cadastro da campanha.','<b>Realizado:</b> soma do investimento de todos os lançamentos da campanha, desde o início. Não muda com o filtro de período, por isso pode ser maior que o card Investimento.','<b>Saldo:</b> previsto − realizado. Negativo significa que passou do planejado.','<b>Execução:</b> realizado ÷ previsto. Em 100%, o orçamento acabou.'])+list.slice(0,20).map(line).join(''),true);
 }
 if(k==='cac'){
  const result=!rows.length?'Sem lançamentos no período':s.customers===0?'Investiu '+brl(s.spend)+' e não houve novo cliente':brl(s.spend)+' ÷ '+num(s.customers)+' = '+brl(s.cac);
  openInfo('CAC — custo para conquistar um cliente','<p>Mostra <b>quanto você gastou em anúncio para conquistar cada novo cliente</b>.</p>'+box('Investimento ÷ Novos clientes',result)
  +ul(['<b>Novo cliente</b> é quem comprou de você pela primeira vez. Quem já era cliente não conta.','<b>Em branco conta como 0.</b> O gasto do dia entra na conta mesmo sem novos clientes. Se esquecer de preencher, o CAC aparece maior do que é.','<b>Quanto menor, melhor.</b> Compare com o que um cliente costuma pagar a você: se o CAC é R$ 50,00 e ele deixa R$ 290,00, o anúncio se paga.'])+cost,true);
 }
}
$('infoClose').onclick=closeInfo;$('infoBack').onclick=e=>{if(e.target===$('infoBack'))closeInfo()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-explain],[data-detail]');if(b&&!busy)b.dataset.explain?explain(b.dataset.explain):openDetail(b.dataset.detail)});
/* Dois cliques em qualquer linha de cadastro ou lançamento abrem a edição. */
document.addEventListener('dblclick',e=>{const t=e.target.closest('tr[data-row]');if(!t||e.target.closest('button'))return;getSelection()?.removeAllRanges();openForm(t.dataset.row,t.dataset.id)});
let formStart='';
const formState=()=>JSON.stringify([...new FormData($('recordForm'))]);
/* Fechamento pelo usuário: confirma antes de descartar o que foi digitado. */
function requestClose(){if(busy||!$('modalBack').classList.contains('open'))return;if(formState()!==formStart&&!confirm('Descartar as informações digitadas?'))return;closeForm()}
/* Sessão expirada com formulário aberto: renova o acesso sem perder os campos. */
function offerReconnect(){
 const e=$('formError');e.hidden=false;e.textContent=('Sua sessão Google expirou. O que você digitou continua aqui: reconecte com a mesma conta e clique em Salvar novamente.');
 const b=document.createElement('button');b.type='button';b.className='btn small';b.textContent='Reconectar ao Google';b.onclick=reconnect;e.append(b);
 const m=$('modalBack').firstElementChild;m.scrollTop=m.scrollHeight;
}
function reconnect(){
 if(busy||!store)return;
 if(!window.google?.accounts?.oauth2){notify('O login Google não carregou. Verifique sua conexão.',true);return}
 lock(true);
 const fail=()=>{lock(false);offerReconnect();notify('Não foi possível reconectar. Tente novamente.',true)};
 try{google.accounts.oauth2.initTokenClient({client_id:clientId,scope:SCOPE,callback:r=>{
  if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,SCOPE)){fail();return}
  store.token=r.access_token;lock(false);clearErrors();notify('Reconectado. Clique em Salvar para concluir.');
 },error_callback:fail}).requestAccessToken({prompt:''})}catch(e){fail()}
}
function closeForm(){if(busy&&sessionReady)return;$('modalBack').classList.remove('open');$('recordForm').oninput=null;original=null;snapshot=null;}
function formObject(){
 const f=Object.fromEntries(new FormData($('recordForm'))),r={...(original||{}),...f,id:draftId};
 const numberKeys=['preco','precoOferta','orcamento','investimento','conversas','sessoes','receitaSessoes','pacotes','receitaPacotes','cliques','visitas','checkout','leads','vendas','precoUnitario','receitaEfetiva','novosClientes','sessoesRealizadas','vendasAdicionais','receitaAdicional'];
 const counts=['conversas','sessoes','pacotes','cliques','visitas','checkout','leads','vendas','novosClientes','sessoesRealizadas','vendasAdicionais'];
 for(const k of numberKeys)if(k in f&&f[k]!==''){let x=Number(f[k]);if(!Number.isFinite(x)||x<0||counts.includes(k)&&!Number.isInteger(x))throw Error('Informe valores não negativos e quantidades inteiras.');r[k]=x;}
 if(formTab==='Campanhas'||formTab==='Produtos'){r.nome=r.nome.trim();if(!r.nome)throw Error('Informe um nome.');}
 if(formTab==='Campanhas'){
  if(!M.routes.includes(r.destino)||!M.goals.includes(r.objetivo))throw Error('Selecione destino e objetivo válidos.');
  if(!['Captação de leads','Agendamento'].includes(r.objetivo)&&(!r.produtoId||!known(r.precoOferta)))throw Error('Campanhas de venda precisam de uma sessão ou produto e do preço.');
  if(r.inicio&&r.fim&&r.inicio>r.fim)throw Error('A data final não pode preceder a inicial.');
  if(r.url&&!/^https?:\/\//i.test(r.url))throw Error('Informe uma URL http ou https.');
 }
 if(formTab==='Lancamentos'&&snapshot){
  Object.assign(r,snapshot,{versao:'4',campanhaId:original?.campanhaId||r.campanhaId});
  if(['Captação de leads','Agendamento'].includes(r.objetivoHistorico))Object.assign(r,{vendas:0,precoUnitario:0,receitaEfetiva:0});
 }
 return Object.fromEntries(schema[formTab].map(k=>[k,r[k]??'']));
}
async function sync(){if(busy||!sessionReady)return;clearErrors();lock(true);try{if(mode==='google')data=await store.load();render();notify('Dados atualizados.')}catch(e){onFail(e)}finally{lock(false)}}
async function submit(ev){
 ev.preventDefault();if(busy)return;clearErrors();let obj;try{obj=formObject()}catch(e){error(e.message,'formError');return}
 if(formTab==='Lancamentos'&&known(obj.novosClientes)){const sold=M.isNew(obj)?n(obj.vendas)+n(obj.vendasAdicionais):n(obj.sessoes)+n(obj.pacotes);if(n(obj.novosClientes)>sold&&!['Captação de leads','Agendamento'].includes(obj.objetivoHistorico)&&!confirm('Há mais novos clientes ('+num(obj.novosClientes)+') do que vendas ('+num(sold)+'). Isso reduz o CAC. Salvar assim mesmo?'))return;}
 lock(true);try{
  if(mode==='google'){await store.save(formTab,obj,original);try{data=await store.load()}catch(e){lock(false);closeForm();throw Error('Gravação confirmada, mas falhou a atualização da tela. Clique em Sincronizar. '+e.message)}}
  else{const a=data[formTab],i=a.findIndex(x=>x.id===obj.id);if(i>=0)a[i]=obj;else a.push(obj);}
  lock(false);closeForm();render();notify((mode==='google'?'Registro salvo no Google Sheets.':'Registro salvo na demonstração (temporário).')+(formTab==='Lancamentos'&&!inPeriod(obj)?' Ele tem data de '+showDate(obj.data)+', fora do período exibido.':''));
 }catch(e){if(e.status===401&&$('modalBack').classList.contains('open')){lock(false);offerReconnect()}else onFail(e)}finally{lock(false)}
}
async function remove(tab,id){
 if(busy)return;let r=data[tab].find(x=>x.id===id);if(!r)return;
 if(tab==='Campanhas'&&data.Lancamentos.some(x=>x.campanhaId===id))return error('Campanha vinculada a lançamentos. Encerre em vez de excluir.','notice');
 if(tab==='Produtos'&&(data.Campanhas.some(x=>x.produtoId===id)||data.Lancamentos.some(x=>x.produtoIdHistorico===id)))return error('Produto vinculado. Desative em vez de excluir.','notice');
 if(!confirm('Excluir definitivamente este registro?'))return;lock(true);
 try{if(mode==='google'){await store.remove(tab,r);data=await store.load()}else data[tab]=data[tab].filter(x=>x.id!==id);render();notify('Registro excluído.')}catch(e){onFail(e)}finally{lock(false)}
}
function switchTab(tab){currentTab=tab;document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id===tab));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));$('filters').hidden=['settings','products','campaigns'].includes(tab);$('pageTitle').textContent={dashboard:'Visão geral',campaigns:'Campanhas',products:'Sessões e produtos',entries:'Lançamentos',funnels:'Funis de conversão',insights:'Análises',settings:'Configurações'}[tab];$('pageSubtitle').textContent={dashboard:'Investimentos, conversões e resultados.',campaigns:'Onde e como você anuncia.',products:'O que você oferece em suas campanhas.',entries:'O registro diário de cada campanha.',funnels:'Do clique no anúncio até a venda.',insights:'Compare canais, produtos, campanhas e destinos.',settings:'Exportar, importar e planilha vinculada.'}[tab]}
function download(name,content,type){let u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function csv(){const cols=['data','campaign','channel','route','goal','product','investimento','cliques','conversas','visitas','checkout','leads','sessoes','vendas','precoUnitario','expected','initial','additional','revenue','customers','sessoesRealizadas','vendasAdicionais','receitaSessoes','pacotes','receitaPacotes','sessionRev','productRev'],names={sessionRev:'receita_sessao',productRev:'receita_produto'};const safe=v=>{let s=typeof v==='number'?String(v).replace('.',','):String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};download('omni_ads_v4.csv','\ufeff'+[cols.map(k=>names[k]||k).join(';'),...entryRows().map(r=>cols.map(k=>safe(r[k])).join(';'))].join('\r\n'),'text/csv;charset=utf-8')}
$('loginBtn').onclick=connect;$('demoBtn').onclick=()=>{data=example();mode='demo';enter()};$('logoutBtn').onclick=exit;$('syncBtn').onclick=sync;$('addCampaign').onclick=()=>openForm('Campanhas');$('addProduct').onclick=()=>openForm('Produtos');$('addEntry').onclick=$('quickEntry').onclick=()=>openForm('Lancamentos');$('recordForm').onsubmit=submit;$('recordForm').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);$('recordForm').addEventListener('focusin',e=>{if(e.target.type==='number'&&e.target.value==='0')e.target.select()});$('cancelModal').onclick=$('closeModal').onclick=requestClose;$('modalBack').onclick=e=>{if(e.target===$('modalBack'))requestClose()};document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('infoBack').classList.contains('open'))closeInfo();else requestClose()}});document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));document.addEventListener('click',e=>{let b=e.target.closest('[data-edit],[data-delete]');if(b){if(b.dataset.edit){closeInfo();openForm(b.dataset.edit,b.dataset.id);if(b.dataset.focus)$('f_'+b.dataset.focus)?.focus()}else remove(b.dataset.delete,b.dataset.id)}});
const filterIds=['filterCampaign','filterChannel','filterProduct'];filterIds.forEach(id=>$(id).onchange=render);$('clearFilters').onclick=()=>{filterIds.forEach(id=>$(id).value='');$('entrySearch').value='';$('entryClients').value='';setPeriod('month');render()};$('entrySearch').oninput=$('entryClients').onchange=()=>renderEntries();$('exportBtn').onclick=csv;$('backupBtn').onclick=()=>download('omni_ads_v4_backup.json',JSON.stringify({version:4,exportedAt:new Date().toISOString(),data},(k,v)=>k==='_row'?undefined:v,2),'application/json');$('openSheet').onclick=()=>{if(store?.id)window.open('https://docs.google.com/spreadsheets/d/'+encodeURIComponent(store.id)+'/edit','_blank','noopener');else notify('A demonstração não usa uma planilha.')};
/* Exportação e importação completas */
const T=OmniTransfer,totals=()=>'Sessões e produtos: '+data.Produtos.length+'. Campanhas: '+data.Campanhas.length+'. Lançamentos: '+data.Lancamentos.length+'.';let pending=null;
function saveWorkbook(content,name){download(name+'.xlsx',OmniReports.xlsx(T.exportSheets(content)),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}
function moment(){const d=new Date();return day()+'_'+String(d.getHours()).padStart(2,'0')+'h'+String(d.getMinutes()).padStart(2,'0')}
$('templateBtn').onclick=()=>{saveWorkbook({Produtos:[],Campanhas:[],Lancamentos:[]},'Omni_Ads_Modelo');notify('Modelo em branco gerado.')};
/* Lê a planilha do Google de novo antes de exportar, para não gerar cópia desatualizada. */
$('exportAll').onclick=async()=>{if(busy||!sessionReady)return;clearErrors();lock(true);try{if(mode==='google'){data=await store.load();render()}saveWorkbook(data,'Omni_Ads_Dados_'+moment());notify('Planilha gerada. '+totals())}catch(e){onFail(e)}finally{lock(false)}};
$('importBtn').onclick=()=>{if(!busy&&sessionReady){$('importFile').value='';$('importFile').click()}};
$('importFile').onchange=async()=>{
 const file=$('importFile').files[0];if(!file||busy||!sessionReady)return;clearErrors();lock(true);let ok=false;
 try{const book=await T.readFile(file);if(mode==='google'){data=await store.load();render()}pending={book,name:file.name,mode:'merge'};ok=true}catch(e){onFail(e)}finally{lock(false)}
 if(ok)reviewImport();
};
function reviewImport(){
 const p=pending,x=p.plan=T.plan(data,p.book,p.mode,uuid),replace=p.mode==='replace';
 const list=(a,max)=>'<ul>'+a.slice(0,max).map(t=>'<li>'+esc(t)+'</li>').join('')+(a.length>max?'<li>… e mais '+(a.length-max)+'</li>':'')+'</ul>';
 const changes=T.TABS.flatMap(t=>x.changes[t].map(q=>T.LABEL[t]+' · '+(q.before.nome||String(q.before.data).split('-').reverse().join('/')+' '+(campaign(q.before.campanhaId)?.nome||''))+' — '+q.diff.map(k=>T.title(t,k)+': '+(known(q.before[k])?q.before[k]:'(em branco)')+' → '+(known(q.r[k])?q.r[k]:'(em branco)')).join('; ')));
 const after=x.next.Lancamentos.map(r=>derived(r,x.next.Campanhas.find(c=>c.id===r.campanhaId))),now=all(),line=(l,a,b)=>'<tr><td>'+l+'</td><td>'+a+'</td><td>'+b+'</td></tr>';
 const html='<p class="mini">Arquivo: '+esc(p.name)+'. Nada foi gravado ainda.</p>'
 +'<fieldset class="import-mode"><label><input type="radio" name="importMode" value="merge"'+(replace?'':' checked')+'><span><b>Atualizar e acrescentar</b><br>Inclui o que é novo e altera o que mudou. O que não está no arquivo continua como está.</span></label><label><input type="radio" name="importMode" value="replace"'+(replace?' checked':'')+'><span><b>Substituir tudo</b><br>Os dados ficam iguais aos do arquivo. O que não está nele é removido.</span></label></fieldset>'
 +(x.errors.length?'<div class="import-box bad" role="alert"><b>Corrija '+(x.errors.length===1?'este ponto':'estes '+x.errors.length+' pontos')+' na planilha e importe de novo:</b>'+list(x.errors,100)+'</div>'
  :'<div class="table-wrap"><table><thead><tr><th>Dados</th><th>Novos</th><th>Alterados</th><th>Iguais</th><th>'+(replace?'Removidos':'Fora do arquivo')+'</th></tr></thead><tbody>'+T.TABS.map(t=>{const c=x.counts[t];return '<tr><td>'+T.LABEL[t]+'</td><td>'+c.add+'</td><td>'+c.change+'</td><td>'+c.same+'</td><td'+(c.remove?' class="negative"':'')+'>'+(replace?c.remove:c.keep)+'</td></tr>'}).join('')+'</tbody></table></div>'
  +'<div class="table-wrap"><table><thead><tr><th>Totais</th><th>Hoje</th><th>Depois de importar</th></tr></thead><tbody>'+line('Lançamentos',now.length,after.length)+line('Investimento',brl(sum(now,'investimento')),brl(sum(after,'investimento')))+line('Receita total',brl(sum(now,'revenue')),brl(sum(after,'revenue')))+'</tbody></table></div>')
 +(x.warnings.length?'<div class="import-box warn"><b>Vale conferir:</b>'+list(x.warnings,40)+'</div>':'')
 +(!x.errors.length&&changes.length?'<details class="more"><summary>Ver o que será alterado ('+changes.length+')</summary><div class="import-box">'+list(changes,200)+'</div></details>':'')
 +(x.errors.length||!x.writes?'':'<p class="mini">Antes de gravar, uma cópia dos dados atuais é baixada automaticamente.</p>')
 +'<div class="import-actions"><button class="btn" type="button" id="importCancel">Cancelar</button><button class="btn primary" type="button" id="importGo"'+(x.errors.length||!x.writes?' disabled':'')+'>'+(!x.errors.length&&!x.writes?'Nada a importar: dados iguais':'Importar')+'</button></div>';
 openInfo('Conferir importação',html);$('importCancel').onclick=closeInfo;$('importGo').onclick=applyImport;
 document.querySelectorAll('[name=importMode]').forEach(e=>e.onchange=()=>{if(busy)return;pending.mode=e.value;reviewImport();document.querySelector('[name=importMode]:checked').focus()});
}
async function applyImport(){
 if(busy||!pending?.plan||pending.plan.errors.length)return;const x=pending.plan;
 if(x.removes&&!confirm('Esta importação remove '+x.removes+(x.removes===1?' registro que não está':' registros que não estão')+' no arquivo. Continuar?'))return;
 lock(true);const base=data;
 try{
  if(T.TABS.some(t=>base[t].length))saveWorkbook(base,'Omni_Ads_Antes_da_importacao_'+moment());
  data=mode==='google'?await store.apply(base,x.next):x.next;pending=null;lock(false);closeInfo();$('clearFilters').click();setPeriod('all');render();
  notify('Importação concluída. '+totals()+(mode==='demo'?' (demonstração, temporário)':''));
 }catch(e){lock(false);closeInfo();pending=null;onFail(e)}finally{lock(false)}
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});$('installBtn').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else alert('No Chrome ou Edge, abra o menu do navegador e procure Instalar aplicativo. No iPhone, em Safari, use Compartilhar > Adicionar à Tela de Início.')};
if('serviceWorker' in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(console.warn));
render();

/* V4.1 — relatórios locais com os filtros atuais */
const reportDate=v=>v?String(v).split('-').reverse().join('/'):'Todos';
const reportChoice=id=>$(id).options[$(id).selectedIndex]?.text||'Todos';
function reportFilters(){return [
 ['De',reportDate($('fromDate').value)],['Até',reportDate($('toDate').value)],
 ['Campanha',reportChoice('filterCampaign')],['Canal',reportChoice('filterChannel')],['Sessão / produto',reportChoice('filterProduct').replace(/ \(\d+\)$/,'')],
 ['Origem',mode==='demo'?'Demonstração (dados fictícios)':'Google Drive do usuário']
]}
function reportHeader(tab){
 const div=document.createElement('div');div.className='report-print-header';
 div.innerHTML='<img src="./logo-oficial.png" alt="Espaço Omni"><div><h1>Omni Ads — '+(tab==='dashboard'?'Visão geral':'Análises')+'</h1><p>'+reportFilters().map(([k,v])=>esc(k)+': '+esc(v)).join(' · ')+'</p><p>Emitido em '+new Date().toLocaleString('pt-BR')+' · Resultado após mídia não representa lucro líquido.</p></div>';
 return div
}
function printReport(tab){
 if(!sessionReady||busy)return;
 const section=$(tab);let title=document.title;
 const h=reportHeader(tab);section.prepend(h);const details=[...section.querySelectorAll('details')],states=details.map(e=>e.open);details.forEach(e=>e.open=true);
 section.classList.add('print-selected');document.body.classList.add('omni-print');document.title='Omni Ads - '+(tab==='dashboard'?'Visão geral':'Análises')+' - '+day();
 let cleaned=false;const cleanup=()=>{if(cleaned)return;cleaned=true;h.remove();section.classList.remove('print-selected');document.body.classList.remove('omni-print');document.title=title;details.forEach((e,i)=>e.open=states[i]);window.removeEventListener('afterprint',cleanup)};
 window.addEventListener('afterprint',cleanup,{once:true});
 try{window.print()}catch(e){cleanup();error('Não foi possível abrir a impressão: '+e.message,'notice')}
}
const c=(label,type='text')=>[label,type];
const exportNumber=v=>known(v)?Number(v):null;
function reportSheet(name,columns,rows){return {name,columns,rows}}
function reportWorkbook(tab){
 const rows=filtered(),s=stats(rows);
 const context=reportSheet('Filtros',[c('Parâmetro'),c('Valor')],[...reportFilters(),['Emitido em',new Date().toLocaleString('pt-BR')],['Lançamentos no filtro',rows.length],['Observação','Receita sessão: venda de sessões. Receita produto: planos, pacotes e produtos, inclusive comprados depois da sessão. Resultado após mídia não é lucro líquido.'],['Novos clientes e CAC','Novos clientes em branco conta como 0.'],['Valores ausentes','Campos desconhecidos ou denominadores zero são exportados em branco.']]);
 const summary=reportSheet('Resumo',[c('Investimento','money'),c('Receita sessão','money'),c('Receita produto','money'),c('Receita total','money'),c('Resultado após mídia','money'),c('ROAS','ratio'),c('ROI mídia','pct'),c('Vendas','number'),c('Novos clientes','number'),c('CAC','money')],[[s.spend,s.sessionRev,s.productRev,s.revenue,s.result,s.roas,s.roi,sum(rows,'unitsSession')+sum(rows,'unitsProduct'),s.customers,s.cac]]);
 const metrics=reportSheet('Indicadores',[c('Indicador'),c('Valor','money'),c('Base do cálculo')],indicators(rows,s).map(x=>[x.label,x.value,x.hint]));
 const detail=reportSheet('Lançamentos',[c('Data','date'),c('Campanha'),c('Canal'),c('Destino'),c('Objetivo'),c('Produto'),c('Investimento','money'),c('Cliques','number'),c('Conversas','number'),c('Visitas','number'),c('Checkout','number'),c('Leads','number'),c('Sessões agendadas ou fechadas','number'),c('Sessões realizadas','number'),c('Sessões vendidas','number'),c('Produtos vendidos','number'),c('Preço praticado','money'),c('Quantidade × preço','money'),c('Recebido com desconto','money'),c('Receita sessão','money'),c('Receita produto','money'),c('Receita total','money'),c('Novos clientes','number'),c('Observação')],[...rows].sort((a,b)=>String(a.data).localeCompare(String(b.data))).map(r=>[r.data,r.campaign,r.channel,r.route,r.goal,r.product,exportNumber(r.investimento),exportNumber(r.cliques),exportNumber(r.conversas),exportNumber(r.visitas),exportNumber(r.checkout),exportNumber(r.leads),exportNumber(r.sessoes),exportNumber(r.sessoesRealizadas),r.unitsSession,r.unitsProduct,exportNumber(r.precoUnitario),exportNumber(r.expected),exportNumber(r.receitaEfetiva),r.sessionRev,r.productRev,r.revenue,exportNumber(r.customers),r.observacao||'']));
 if(tab==='dashboard'){
  const daily=reportSheet('Evolução diária',[c('Data','date'),c('Investimento','money'),c('Receita','money'),c('Resultado após mídia','money'),c('ROAS','ratio')],grouped(rows,'data').sort((a,b)=>a[0].localeCompare(b[0])).map(([d,rs])=>{let t=stats(rs);return [d,t.spend,t.revenue,t.result,t.roas]}));
  const base=all();
  const budget=reportSheet('Orçamento total',[c('Campanha'),c('Previsto total','money'),c('Realizado total','money'),c('Saldo','money'),c('Execução','pct')],data.Campanhas.filter(c=>!$('filterCampaign').value||c.id===$('filterCampaign').value).map(c=>{const spent=sum(base.filter(x=>x.campanhaId===c.id),'investimento'),b=known(c.orcamento)?n(c.orcamento):null;return [c.nome,b,spent,b===null?null:round(b-spent),rate(spent,b??0)]}));
  context.rows.push(['Orçamento total','Considera todos os lançamentos da campanha, independentemente do período, canal e produto filtrados.'],['Evolução diária','Contém todos os dias do filtro, como o gráfico da tela.']);
  return [context,summary,metrics,daily,budget,detail];
 }
 const analyses=[['channel','Por canal'],['product','Por sessão ou produto'],['campaign','Por campanha'],['route','Por destino']].map(([k,name])=>reportSheet(name,[c(name.slice(4)),c('Investimento','money'),c('Receita sessão','money'),c('Receita produto','money'),c('Receita total','money'),c('Resultado após mídia','money'),c('ROAS','ratio'),c('CAC','money'),c('Novos clientes','number'),c('Lançamentos','number')],OmniReports.sorted(rows,k).map(g=>[g.name,g.spend,g.sessionRev,g.productRev,g.revenue,g.result,g.roas,g.cac,g.customers,g.entries])));
 return [context,summary,metrics,...analyses,detail];
}
function exportReport(tab){
 if(!sessionReady||busy)return;
 try{
  const b=OmniReports.xlsx(reportWorkbook(tab)),url=URL.createObjectURL(b),a=document.createElement('a');
  a.href=url;a.download='Omni_Ads_'+(tab==='dashboard'?'Visao_Geral':'Analises')+'_'+day()+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);notify('Excel gerado com os filtros atuais.');
 }catch(e){error('Não foi possível gerar o Excel: '+e.message,'notice')}
}
$('dashboardPdf').onclick=()=>printReport('dashboard');$('dashboardXlsx').onclick=()=>exportReport('dashboard');
$('insightsPdf').onclick=()=>printReport('insights');$('insightsXlsx').onclick=()=>exportReport('insights');
