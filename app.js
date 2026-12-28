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
function exit(){store=null;mode='';sessionReady=false;data={Campanhas:[],Lancamentos:[],Produtos:[]};closeForm();$('app').inert=true;$('loginScreen').classList.remove('hide');$('loginBtn').disabled=false;clearErrors();status();render()}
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
const all=()=>data.Lancamentos.map(r=>derived(r,campaign(r.campanhaId)));
function filtered(){return all().filter(r=>(!$('fromDate').value||r.data>=$('fromDate').value)&&(!$('toDate').value||r.data<=$('toDate').value)&&(!$('filterCampaign').value||r.campanhaId===$('filterCampaign').value)&&(!$('filterChannel').value||r.channel===$('filterChannel').value)&&(!$('filterProduct').value||r.product===$('filterProduct').value))}
function opts(list,val){return list.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(v)===String(val)?'selected':'')+'>'+esc(t)+'</option>').join('')}
function updateFilter(id,options){let val=$(id).value;$(id).innerHTML=opts([['','Todos'],...options],val);if(!options.some(x=>x[0]===val))$(id).value=''}
const unique=(rs,k)=>[...new Set(rs.map(r=>r[k]).filter(Boolean))].sort().map(x=>[x,x]);
function table(head,rows){return '<table><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join(''):'<tr><td class="empty" colspan="'+head.length+'">Nenhum registro encontrado.</td></tr>')+'</tbody></table>'}
const btns=(tab,id)=>'<button class="btn small" data-edit="'+tab+'" data-id="'+esc(id)+'">Editar</button> <button class="btn small danger" data-delete="'+tab+'" data-id="'+esc(id)+'">Excluir</button>';
function grouped(rows,key){let g=new Map();rows.forEach(r=>{let k=r[key]||'Não informado';if(!g.has(k))g.set(k,[]);g.get(k).push(r)});return [...g]}
function groupFunnels(rows){let g=new Map();for(const r of rows){let k=JSON.stringify([r.route,r.goal]);if(!g.has(k))g.set(k,[]);g.get(k).push(r)}return [...g]}
function render(){
 let base=all();updateFilter('filterCampaign',data.Campanhas.map(c=>[c.id,c.nome]));updateFilter('filterChannel',unique(base,'channel'));updateFilter('filterProduct',unique(base,'product'));let rows=filtered(),s=stats(rows);
 let cards=[['Investimento',brl(s.spend),'Total de mídia'],['Receita atribuída',brl(s.revenue),'Oferta + vendas posteriores + legado'],['Resultado após mídia',brl(s.result),'Antes dos demais custos'],['ROAS',mult(s.roas),'Receita por real investido'],['ROI de mídia',pct(s.roi),'Não é lucro líquido'],['Vendas da oferta',num(s.sales),'Somente dados completos V4'],['Novos clientes',num(s.customers),'Contagem informada'],['CAC',brl(s.cac),'Investimento por novo cliente']];
 $('stats').innerHTML=cards.map(([l,v,h])=>'<div class="card stat"><small>'+l+'</small><strong>'+v+'</strong><span class="hint">'+h+'</span></div>').join('');
 const leads=rows.filter(r=>r.route==='Formulário'||r.goal==='Captação de leads'),whats=rows.filter(r=>r.route==='WhatsApp'||r.route==='Histórico V3');
 const subCost=(rs,k)=>complete(rs,k)?rate(sum(rs,'investimento'),sum(rs,k)):null;
 const uniform=groupFunnels(rows).length===1&&rows[0]?.route!=='Histórico V3';
 $('metrics').innerHTML=[['CPC · por clique',brl(s.cpc)],['CPL · por lead (grupos aplicáveis)',brl(subCost(leads,'leads'))],['Custo por conversa (WhatsApp / V3)',brl(subCost(whats,'conversas'))],['CPA · objetivo homogêneo',brl(uniform?s.cpa:null)],['Ticket médio da oferta',brl(s.ticket)],['Receita de vendas posteriores',brl(sum(rows,'additional'))]].map(([l,v])=>'<div class="metric-row"><span>'+l+'</span><b>'+v+'</b></div>').join('')+'<p class="mini">Indicadores sem dados completos ou com denominador zero são exibidos como —.</p>';
 let days=grouped(rows,'data').sort((a,b)=>a[0].localeCompare(b[0])).slice(-12),max=Math.max(1,...days.flatMap(([d,rs])=>[sum(rs,'investimento'),sum(rs,'revenue')]));
 $('chart').innerHTML=days.length?days.map(([d,rs])=>{let a=sum(rs,'revenue'),b=sum(rs,'investimento');return '<div class="bar-col"><div class="bar-pair"><div class="bar" title="Receita: '+brl(a)+'" style="height:'+100*a/max+'%"></div><div class="bar cost" title="Investimento: '+brl(b)+'" style="height:'+100*b/max+'%"></div></div><div class="bar-label">'+esc(d.slice(8)+'/'+d.slice(5,7))+'</div></div>'}).join(''):'<div class="empty">Cadastre um lançamento para visualizar o gráfico.</div>';
 $('printDaily').innerHTML=table(['Data','Investimento','Receita atribuída','Resultado após mídia','ROAS'],grouped(rows,'data').sort((a,b)=>String(a[0]).localeCompare(String(b[0]))).map(([d,rs])=>{const t=stats(rs);return [esc(String(d).split('-').reverse().join('/')),brl(t.spend),brl(t.revenue),brl(t.result),mult(t.roas)]}));
 $('budgets').innerHTML=table(['Campanha','Previsto total','Realizado total','Saldo','Execução'],data.Campanhas.filter(c=>!$('filterCampaign').value||c.id===$('filterCampaign').value).map(c=>{const r=base.filter(x=>x.campanhaId===c.id),spent=sum(r,'investimento'),budget=n(c.orcamento),p=rate(spent,budget);return [esc(c.nome),known(c.orcamento)?brl(budget):'—',brl(spent),known(c.orcamento)?(budget-spent<0?'<b class="negative">'+brl(budget-spent)+'</b>':brl(budget-spent)):'—',pct(p)+'<div class="budget-progress"><i'+((p||0)>1?' class="over"':'')+' style="width:'+Math.min(100,(p||0)*100)+'%"></i></div>']}));
 $('campaignTable').innerHTML=table(['Campanha','Canal','Destino','Objetivo','Produto','Preço oferta','Orçamento','Status','Ações'],data.Campanhas.map(c=>[esc(c.nome),esc(c.canal),esc(c.destino||'A configurar'),esc(c.objetivo),esc(product(c.produtoId)?.nome||'—'),known(c.precoOferta)?brl(c.precoOferta):'—',known(c.orcamento)?brl(c.orcamento):'—','<span class="tag">'+esc(c.status)+'</span>',btns('Campanhas',c.id)]));
 $('productTable').innerHTML=table(['Produto','Tipo','Preço referência','Status','Ações'],data.Produtos.map(p=>[esc(p.nome),esc(p.tipo),brl(p.preco),esc(p.status),btns('Produtos',p.id)]));
 $('entryTable').innerHTML=table(['Data','Campanha / produto','Destino','Investimento','Conversão','Preço histórico','Receita oferta','Vendas posteriores (R$)','Receita total','Ações'],[...rows].sort((a,b)=>String(b.data).localeCompare(String(a.data))).map(r=>[esc(String(r.data).split('-').reverse().join('/')),esc(r.campaign)+'<br><span class="mini">'+esc(r.product)+'</span>',esc(r.route),brl(r.investimento),num(r.conversion),known(r.precoUnitario)?brl(r.precoUnitario):'—',known(r.initial)?brl(r.initial)+(known(r.receitaEfetiva)?'':'<br><span class="mini">Calculada</span>'):'—',known(r.additional)?brl(r.additional):'—',brl(r.revenue),btns('Lancamentos',r.id)]));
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
 const r=original||{};let title={Campanhas:'campanha',Produtos:'produto',Lancamentos:'lançamento'}[tab];$('modalTitle').textContent=(original?'Editar ':tab==='Campanhas'?'Nova ':'Novo ')+title;
 let html='';
 if(tab==='Produtos')html=field('nome','Nome do produto ou serviço','text',r.nome,'required maxlength="160"')+sel('tipo','Tipo',choices(['Sessão','Plano terapêutico','Produto digital','Curso','Serviço','Outro'],r.tipo),r.tipo||'Sessão')+numeric('preco','Preço de referência (R$)',r.preco??0,false,true)+sel('status','Status',choices(['Ativo','Inativo']),r.status||'Ativo');
 if(tab==='Campanhas'){
  html=group('Identificação e estratégia')+field('nome','Nome da campanha','text',r.nome,'required maxlength="160"')+sel('canal','Canal de divulgação',choices(['Facebook','Instagram','WhatsApp','Google Ads','Google','TikTok','Outros'],r.canal),r.canal||'Facebook')+sel('destino','Destino',[['','Selecione…'],...choices(M.routes,r.destino)],r.destino)+sel('objetivo','Objetivo comercial',[['','Selecione…'],...choices(M.goals,r.objetivo)],r.objetivo)+group('Produto e oferta')+sel('produtoId','Produto ofertado',[['','Sem produto / captação'],...data.Produtos.filter(p=>p.status==='Ativo'||p.id===r.produtoId).map(p=>[p.id,p.nome])],r.produtoId)+numeric('precoOferta','Preço da oferta (R$)',r.precoOferta??'')+numeric('orcamento','Orçamento total previsto (R$)',r.orcamento??'')+field('inicio','Data inicial','date',r.inicio||'')+field('fim','Data final','date',r.fim||'')+field('url','URL de destino','url',r.url||'')+sel('status','Status',choices(['Ativa','Pausada','Encerrada']),r.status||'Ativa')+'<div class="hint-box">Mudanças nesta campanha valem apenas para novos lançamentos. Os dados históricos V4 mantêm o preço, produto e caminho originais.</div>';
 }
 if(tab==='Lancamentos'){
  if(original&&!M.isNew(r)){
   html='<div class="hint-box">Registro histórico V3. Os campos e valores originais são preservados; não atribuímos destino, produto ou preço sem sua confirmação.</div>'+field('data','Data','date',r.data,'required')+sel('campanhaId','Campanha',data.Campanhas.map(c=>[c.id,c.nome]),r.campanhaId)+numeric('investimento','Investimento (R$)',r.investimento,false,true)+numeric('conversas','Conversas iniciadas',r.conversas,true,true)+numeric('sessoes','Sessões fechadas',r.sessoes,true,true)+numeric('receitaSessoes','Receita de sessões (R$)',r.receitaSessoes,false,true)+numeric('pacotes','Pacotes vendidos',r.pacotes,true,true)+numeric('receitaPacotes','Receita de pacotes (R$)',r.receitaPacotes,false,true);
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
 /* Essencial à vista; o restante em "Mais detalhes". */
 const required=k=>k==='leads'&&goal==='Captação de leads'||k==='sessoes'&&goal==='Agendamento';
 const count=([k,l])=>numeric(k,l,r[k]??'',true,required(k)),late=stageFields.filter(([k])=>k==='sessoesRealizadas');
 const price=r.precoUnitario??c?.precoOferta??p?.preco??0;
 const open=!!original&&(['receitaEfetiva','sessoesRealizadas','observacao'].some(k=>known(r[k]))||n(r.vendasAdicionais)>0||n(r.receitaAdicional)>0||sale&&known(c?.precoOferta)&&n(price)!==n(c.precoOferta));
 $('entryDynamic').innerHTML='<div class="entry-context"><b>'+esc(route)+'</b> · '+esc(goal)+' · '+esc(snapshot.produtoHistorico||'Sem produto vinculado')+'</div>'
  +stageFields.filter(x=>!late.includes(x)).map(count).join('')
  +(sale?numeric('vendas','Vendas aprovadas',r.vendas??0,true,true):'')
  +explained(numeric('novosClientes','Novos clientes',r.novosClientes??'',true),'Só quem comprou de você pela primeira vez.')
  +'<div class="money-box" id="preview"></div>'
  +'<details class="more" id="moreDetails"'+(open?' open':'')+'><summary>Mais detalhes (opcional)<small>'+(sale?'Preço ou desconto diferente, vendas posteriores':'Vendas posteriores')+(late.length?', sessões realizadas':'')+' e observação</small></summary><div class="form-grid">'
  +(sale?numeric('precoUnitario','Preço unitário praticado (R$)',price,false,true)+explained(numeric('receitaEfetiva','Receita real da oferta (R$)',r.receitaEfetiva??''),'Preencha só se houve desconto: total recebido pelas vendas da oferta. Em branco, o sistema calcula vendas × preço. Informe 0 apenas se a receita foi zero.'):'')
  +late.map(count).join('')
  +group('Vendas posteriores')
  +explained(numeric('vendasAdicionais','Quantidade de vendas posteriores',r.vendasAdicionais??'',true),'Ex.: depois da sessão inicial, a cliente contratou um plano.')
  +explained(numeric('receitaAdicional','Receita de vendas posteriores (R$)',r.receitaAdicional??0,false,true),'Somente o valor adicional, sem repetir o que já foi contabilizado. Se não houve, deixe zero.')
  +'<div class="hint-box">Exemplo: sessão paga de R$ 27,00 e plano de R$ 290,00 com abatimento dessa sessão. Registre R$ 263,00 de receita posterior. Total: R$ 290,00 (não R$ 317,00).</div>'
  +'<div class="field full"><label for="f_observacao">Observação</label><input id="f_observacao" name="observacao" type="text" maxlength="250" value="'+esc(r.observacao||'')+'"></div></div></details>';
 function preview(){let expected=round(n(fv('vendas'))*n(fv('precoUnitario'))),eff=fv('receitaEfetiva')===''?expected:n(fv('receitaEfetiva')),total=round(eff+n(fv('receitaAdicional')));$('preview').innerHTML=[['Receita total',total,sale?num(n(fv('vendas')))+' × '+brl(n(fv('precoUnitario')))+(eff!==expected?' · com ajuste':'')+(n(fv('receitaAdicional'))?' + posteriores':''):'Vendas posteriores'],['Resultado após mídia',round(total-n(fv('investimento'))),'Receita menos investimento']].map(([l,v,h])=>'<div><small>'+l+'</small><strong'+(v<0?' class="negative"':'')+'>'+brl(v)+'</strong><small class="muted">'+h+'</small></div>').join('')}
 $('recordForm').oninput=()=>{if($('preview'))preview()};preview();
}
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
  if(!['Captação de leads','Agendamento'].includes(r.objetivo)&&(!r.produtoId||!known(r.precoOferta)))throw Error('Campanhas de venda precisam de produto e preço da oferta.');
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
 lock(true);try{
  if(mode==='google'){await store.save(formTab,obj,original);try{data=await store.load()}catch(e){lock(false);closeForm();throw Error('Gravação confirmada, mas falhou a atualização da tela. Clique em Sincronizar. '+e.message)}}
  else{const a=data[formTab],i=a.findIndex(x=>x.id===obj.id);if(i>=0)a[i]=obj;else a.push(obj);}
  lock(false);closeForm();render();notify(mode==='google'?'Registro salvo no Google Sheets.':'Registro salvo na demonstração (temporário).');
 }catch(e){if(e.status===401&&$('modalBack').classList.contains('open')){lock(false);offerReconnect()}else onFail(e)}finally{lock(false)}
}
async function remove(tab,id){
 if(busy)return;let r=data[tab].find(x=>x.id===id);if(!r)return;
 if(tab==='Campanhas'&&data.Lancamentos.some(x=>x.campanhaId===id))return error('Campanha vinculada a lançamentos. Encerre em vez de excluir.','notice');
 if(tab==='Produtos'&&(data.Campanhas.some(x=>x.produtoId===id)||data.Lancamentos.some(x=>x.produtoIdHistorico===id)))return error('Produto vinculado. Desative em vez de excluir.','notice');
 if(!confirm('Excluir definitivamente este registro?'))return;lock(true);
 try{if(mode==='google'){await store.remove(tab,r);data=await store.load()}else data[tab]=data[tab].filter(x=>x.id!==id);render();notify('Registro excluído.')}catch(e){onFail(e)}finally{lock(false)}
}
function switchTab(tab){currentTab=tab;document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id===tab));document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));$('filters').hidden=['settings','products','campaigns'].includes(tab);$('pageTitle').textContent={dashboard:'Visão geral',campaigns:'Campanhas',products:'Produtos e ofertas',entries:'Lançamentos',funnels:'Funis de conversão',insights:'Análises',settings:'Configurações'}[tab];$('pageSubtitle').textContent={dashboard:'Investimentos, conversões e resultados.',campaigns:'Onde e como você anuncia.',products:'O que você oferece em suas campanhas.',entries:'O registro diário de cada campanha.',funnels:'Do clique no anúncio até a venda.',insights:'Compare canais, produtos, campanhas e destinos.',settings:'Planilha vinculada e cópia de segurança.'}[tab]}
function download(name,content,type){let u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500)}
function csv(){const cols=['data','campaign','channel','route','goal','product','investimento','cliques','conversas','visitas','checkout','leads','sessoes','vendas','precoUnitario','expected','initial','additional','revenue','customers','sessoesRealizadas','vendasAdicionais','receitaSessoes','pacotes','receitaPacotes'];const safe=v=>{let s=typeof v==='number'?String(v).replace('.',','):String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};download('omni_ads_v4.csv','\ufeff'+[cols.join(';'),...filtered().map(r=>cols.map(k=>safe(r[k])).join(';'))].join('\r\n'),'text/csv;charset=utf-8')}
$('loginBtn').onclick=connect;$('demoBtn').onclick=()=>{data=example();mode='demo';enter()};$('logoutBtn').onclick=exit;$('syncBtn').onclick=sync;$('addCampaign').onclick=()=>openForm('Campanhas');$('addProduct').onclick=()=>openForm('Produtos');$('addEntry').onclick=$('quickEntry').onclick=()=>openForm('Lancamentos');$('recordForm').onsubmit=submit;$('recordForm').addEventListener('invalid',e=>{const d=e.target.closest('details');if(d)d.open=true},true);$('recordForm').addEventListener('focusin',e=>{if(e.target.type==='number'&&e.target.value==='0')e.target.select()});$('cancelModal').onclick=$('closeModal').onclick=requestClose;$('modalBack').onclick=e=>{if(e.target===$('modalBack'))requestClose()};document.addEventListener('keydown',e=>{if(e.key==='Escape')requestClose()});document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));document.addEventListener('click',e=>{let b=e.target.closest('[data-edit],[data-delete]');if(b){if(b.dataset.edit)openForm(b.dataset.edit,b.dataset.id);else remove(b.dataset.delete,b.dataset.id)}});
const filterIds=['fromDate','toDate','filterCampaign','filterChannel','filterProduct'];filterIds.forEach(id=>$(id).onchange=render);$('clearFilters').onclick=()=>{filterIds.forEach(id=>$(id).value='');render()};$('exportBtn').onclick=csv;$('backupBtn').onclick=()=>download('omni_ads_v4_backup.json',JSON.stringify({version:4,exportedAt:new Date().toISOString(),data},(k,v)=>k==='_row'?undefined:v,2),'application/json');$('openSheet').onclick=()=>{if(store?.id)window.open('https://docs.google.com/spreadsheets/d/'+encodeURIComponent(store.id)+'/edit','_blank','noopener');else notify('A demonstração não usa uma planilha.')};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});$('installBtn').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null}else alert('No Chrome ou Edge, abra o menu do navegador e procure Instalar aplicativo. No iPhone, em Safari, use Compartilhar > Adicionar à Tela de Início.')};
if('serviceWorker' in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(console.warn));
render();

/* V4.1 — relatórios locais com os filtros atuais */
const reportDate=v=>v?String(v).split('-').reverse().join('/'):'Todos';
const reportChoice=id=>$(id).options[$(id).selectedIndex]?.text||'Todos';
function reportFilters(){return [
 ['De',reportDate($('fromDate').value)],['Até',reportDate($('toDate').value)],
 ['Campanha',reportChoice('filterCampaign')],['Canal',reportChoice('filterChannel')],['Produto',reportChoice('filterProduct')],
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
 const rows=filtered(),s=stats(rows),leads=rows.filter(r=>r.route==='Formulário'||r.goal==='Captação de leads'),whats=rows.filter(r=>r.route==='WhatsApp'||r.route==='Histórico V3');
 const subCost=(rs,k)=>complete(rs,k)?rate(sum(rs,'investimento'),sum(rs,k)):null;
 const uniform=groupFunnels(rows).length===1&&rows[0]?.route!=='Histórico V3';
 const context=reportSheet('Filtros',[c('Parâmetro'),c('Valor')],[...reportFilters(),['Emitido em',new Date().toLocaleString('pt-BR')],['Lançamentos no filtro',rows.length],['Observação','Receita atribuída inclui oferta, vendas posteriores e legado. Resultado após mídia não é lucro líquido.'],['Valores ausentes','Campos desconhecidos ou denominadores zero são exportados em branco.']]);
 const summary=reportSheet('Resumo',[c('Investimento','money'),c('Receita atribuída','money'),c('Resultado após mídia','money'),c('ROAS','ratio'),c('ROI mídia','pct'),c('Vendas da oferta','number'),c('Novos clientes','number'),c('CAC','money')],[[s.spend,s.revenue,s.result,s.roas,s.roi,s.sales,s.customers,s.cac]]);
 const indicators=reportSheet('Indicadores',[c('CPC','money'),c('CPL aplicável','money'),c('Custo por conversa','money'),c('CPA objetivo homogêneo','money'),c('Ticket médio da oferta','money'),c('Receita vendas posteriores','money')],[[s.cpc,subCost(leads,'leads'),subCost(whats,'conversas'),uniform?s.cpa:null,s.ticket,sum(rows,'additional')]]);
 const detail=reportSheet('Lançamentos',[c('Data','date'),c('Campanha'),c('Canal'),c('Destino'),c('Objetivo'),c('Produto'),c('Investimento','money'),c('Cliques','number'),c('Conversas','number'),c('Visitas','number'),c('Checkout','number'),c('Leads','number'),c('Sessões agendadas / legado','number'),c('Sessões realizadas','number'),c('Vendas oferta','number'),c('Preço praticado','money'),c('Receita calculada','money'),c('Receita real informada','money'),c('Receita oferta considerada','money'),c('Vendas posteriores','number'),c('Receita posterior','money'),c('Receita legada','money'),c('Receita total','money'),c('Novos clientes','number'),c('Observação')],[...rows].sort((a,b)=>String(a.data).localeCompare(String(b.data))).map(r=>[r.data,r.campaign,r.channel,r.route,r.goal,r.product,exportNumber(r.investimento),exportNumber(r.cliques),exportNumber(r.conversas),exportNumber(r.visitas),exportNumber(r.checkout),exportNumber(r.leads),exportNumber(r.sessoes),exportNumber(r.sessoesRealizadas),exportNumber(r.sales),exportNumber(r.precoUnitario),exportNumber(r.expected),exportNumber(r.receitaEfetiva),exportNumber(r.initial),exportNumber(r.vendasAdicionais),exportNumber(r.additional),M.isNew(r)?null:r.revenue,r.revenue,exportNumber(r.customers),r.observacao||'']));
 if(tab==='dashboard'){
  const daily=reportSheet('Evolução diária',[c('Data','date'),c('Investimento','money'),c('Receita','money'),c('Resultado após mídia','money'),c('ROAS','ratio')],grouped(rows,'data').sort((a,b)=>a[0].localeCompare(b[0])).map(([d,rs])=>{let t=stats(rs);return [d,t.spend,t.revenue,t.result,t.roas]}));
  const base=all();
  const budget=reportSheet('Orçamento total',[c('Campanha'),c('Previsto total','money'),c('Realizado total','money'),c('Saldo','money'),c('Execução','pct')],data.Campanhas.filter(c=>!$('filterCampaign').value||c.id===$('filterCampaign').value).map(c=>{const spent=sum(base.filter(x=>x.campanhaId===c.id),'investimento'),b=known(c.orcamento)?n(c.orcamento):null;return [c.nome,b,spent,b===null?null:round(b-spent),rate(spent,b??0)]}));
  context.rows.push(['Orçamento total','Considera todos os lançamentos da campanha, independentemente do período, canal e produto filtrados.'],['Evolução diária','Excel contém todos os dias do filtro; o gráfico da tela mostra até 12 dias.']);
  return [context,summary,indicators,daily,budget,detail];
 }
 const analyses=[['channel','Por canal'],['product','Por produto'],['campaign','Por campanha'],['route','Por destino']].map(([k,name])=>reportSheet(name,[c(name.slice(4)),c('Investimento','money'),c('Receita oferta','money'),c('Receita posterior','money'),c('Receita legada','money'),c('Receita total','money'),c('Resultado após mídia','money'),c('ROAS','ratio'),c('CAC','money'),c('Novos clientes','number'),c('Vendas oferta','number'),c('Lançamentos','number')],OmniReports.sorted(rows,k).map(g=>[g.name,g.spend,g.initial,g.additional,g.legacy,g.revenue,g.result,g.roas,g.cac,g.customers,g.sales,g.entries])));
 return [context,summary,indicators,...analyses,detail];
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
