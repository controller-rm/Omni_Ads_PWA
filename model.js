/* Omni Ads V4 — domínio de dados e indicadores. */
(function(root){
'use strict';
const schema={
 Campanhas:['id','nome','canal','objetivo','status','destino','produtoId','precoOferta','orcamento','inicio','fim','url'],
 Lancamentos:['id','data','campanhaId','investimento','conversas','sessoes','receitaSessoes','pacotes','receitaPacotes','versao','canalHistorico','destinoHistorico','objetivoHistorico','produtoIdHistorico','produtoHistorico','cliques','visitas','checkout','leads','vendas','precoUnitario','receitaEfetiva','novosClientes','sessoesRealizadas','vendasAdicionais','receitaAdicional','observacao','campanhaHistorica'],
 Produtos:['id','nome','tipo','preco','status']
};
const legacy={Campanhas:5,Lancamentos:9,Produtos:0};
const goals=['Venda de sessões','Venda de planos','Venda de produtos','Captação de leads','Agendamento'];
const routes=['WhatsApp','Página de vendas','Formulário','Checkout direto','Outro'];
const stages={
 'WhatsApp':[['cliques','Cliques no anúncio'],['conversas','Conversas iniciadas']],
 'Página de vendas':[['cliques','Cliques no anúncio'],['visitas','Visitas à página'],['checkout','Checkouts iniciados']],
 'Formulário':[['cliques','Cliques no anúncio'],['leads','Leads recebidos']],
 'Checkout direto':[['cliques','Cliques no anúncio'],['checkout','Checkouts iniciados']],
 'Outro':[['cliques','Cliques no anúncio'],['leads','Contatos recebidos']],
 'Histórico V3':[['conversas','Conversas iniciadas'],['sessoes','Sessões fechadas'],['pacotes','Pacotes vendidos']]
};
const n=v=>Number(v)||0, known=v=>v!==''&&v!==null&&v!==undefined;
const round=v=>Math.round((v+Number.EPSILON)*100)/100;
const isNew=r=>String(r.versao)==='4';
/* Receita sessão = venda principal de campanhas "Venda de sessões" (V3: receita de sessões).
   Receita produto = venda principal das demais campanhas + vendas de produto/plano depois da primeira (V3: pacotes). */
const SESSION='Venda de sessões';
/* Sem nenhuma venda no registro não há novo cliente: em branco vale zero. Com venda e em branco, é pendência. */
const buyers=(r,sold,revenue)=>known(r.novosClientes)?n(r.novosClientes):sold===0&&revenue===0?0:'';
function derived(r,c){
 if(!isNew(r))return {...r,route:'Histórico V3',goal:'Histórico V3',product:'Não informado (V3)',channel:c?.canal||'Não informado',campaign:c?.nome||'Campanha não localizada',revenue:round(n(r.receitaSessoes)+n(r.receitaPacotes)),initial:'',additional:'',sales:'',customers:buyers(r,n(r.sessoes)+n(r.pacotes),n(r.receitaSessoes)+n(r.receitaPacotes)),conversion:'',expected:'',sessionRev:n(r.receitaSessoes),productRev:n(r.receitaPacotes),unitsSession:n(r.sessoes),unitsProduct:n(r.pacotes),unitsMissing:false,converted:n(r.sessoes)+n(r.pacotes)};
 const initial=known(r.receitaEfetiva)?n(r.receitaEfetiva):round(n(r.vendas)*n(r.precoUnitario));
 const isSession=r.objetivoHistorico===SESSION,extra=n(r.receitaAdicional),conversion=r.objetivoHistorico==='Captação de leads'?r.leads:r.objetivoHistorico==='Agendamento'?r.sessoes:r.vendas;
 return {...r,sessionRev:isSession?initial:0,productRev:round((isSession?0:initial)+extra),unitsSession:isSession?n(r.vendas):0,unitsProduct:(isSession?0:n(r.vendas))+n(r.vendasAdicionais),unitsMissing:extra>0&&n(r.vendasAdicionais)===0,converted:conversion,route:r.destinoHistorico||'Outro',goal:r.objetivoHistorico,product:r.produtoHistorico||'Sem produto',channel:r.canalHistorico||'Não informado',campaign:r.campanhaHistorica||c?.nome||'Campanha não localizada',initial,additional:n(r.receitaAdicional),revenue:round(initial+n(r.receitaAdicional)),sales:known(r.vendas)?n(r.vendas):'',customers:buyers(r,n(r.vendas)+n(r.vendasAdicionais),round(initial+extra)),conversion,expected:round(n(r.vendas)*n(r.precoUnitario))};
}
const sum=(rows,k)=>round(rows.reduce((a,r)=>a+n(r[k]),0));
const complete=(rows,k)=>rows.length>0&&rows.every(r=>known(r[k]));
const rate=(a,b)=>b>0?a/b:null;
function stats(rows){
 const spend=sum(rows,'investimento'),revenue=sum(rows,'revenue');
 /* Com pendências, vale a soma informada. O CAC é então um teto: cada novo cliente que faltar informar só pode reduzi-lo. */
 const missing=rows.filter(r=>!known(r.customers)).length,buyersSum=sum(rows,'customers'),customers=rows.length&&(buyersSum>0||!missing)?buyersSum:null;
 const cost=k=>complete(rows,k)?rate(spend,sum(rows,k)):null;
 return {spend,revenue,sessionRev:sum(rows,'sessionRev'),productRev:sum(rows,'productRev'),missingCustomers:missing,result:round(revenue-spend),roas:rate(revenue,spend),roi:rate(revenue-spend,spend),cpc:cost('cliques'),cac:rate(spend,buyersSum),cpa:cost('conversion'),sales:complete(rows,'sales')?sum(rows,'sales'):null,customers,ticket:complete(rows,'sales')?rate(sum(rows,'initial'),sum(rows,'sales')):null};
}
function funnel(rows,route,goal){
 let fields=[...(stages[route]||stages.Outro)];
 if(route!=='Histórico V3'){
  if(goal==='Captação de leads'){if(!fields.some(x=>x[0]==='leads'))fields.push(['leads','Leads recebidos']);}
  else if(goal==='Agendamento')fields.push(['sessoes','Sessões agendadas']);
  else fields.push(['vendas','Vendas aprovadas']);
  if(goal==='Venda de sessões'||goal==='Agendamento')fields.push(['sessoesRealizadas','Sessões realizadas']);
 }
 return fields.map(([key,label],i)=>({key,label,value:complete(rows,key)?sum(rows,key):null,rate:i&&complete(rows,key)&&complete(rows,fields[i-1][0])?rate(sum(rows,key),sum(rows,fields[i-1][0])):null}));
}
root.OmniModel={schema,legacy,goals,routes,stages,n,known,round,isNew,SESSION,derived,sum,complete,rate,stats,funnel};
})(typeof window==='undefined'?globalThis:window);
