/* Omni Ads — exportação e importação completas por planilha Excel (.xlsx). Tudo é processado no aparelho. */
(function(root){
'use strict';
const M=root.OmniModel,{schema,n,known,round}=M,TABS=['Produtos','Campanhas','Lancamentos'];
const plain=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const norm=v=>String(v??''),NOSALE=['Captação de leads','Agendamento'];
const LISTS={canal:['Facebook','Instagram','WhatsApp','Google Ads','Google','TikTok','Outros'],destino:M.routes,objetivo:M.goals,tipo:['Sessão','Plano terapêutico','Produto digital','Curso','Serviço','Outro'],ativo:['Ativo','Inativo'],ativa:['Ativa','Pausada','Encerrada']};
/* [campo, título na planilha, tipo, lista, lista fechada]. Campos iniciados por @ são nomes que apontam para outro cadastro. */
const COLS={
 Produtos:[['nome','Nome','text'],['tipo','Tipo','text','tipo'],['preco','Preço (R$)','money'],['status','Status','text','ativo',1],['id','ID (não altere)','text']],
 Campanhas:[['nome','Nome','text'],['canal','Canal','text','canal'],['destino','Destino','text','destino',1],['objetivo','Objetivo','text','objetivo',1],['@produto','Sessão ou produto','text'],['precoOferta','Preço na campanha (R$)','money'],['orcamento','Orçamento (R$)','money'],['inicio','Início','date'],['fim','Fim','date'],['url','URL','text'],['status','Status','text','ativa',1],['id','ID (não altere)','text'],['produtoId','ID do produto','text']],
 Lancamentos:[['data','Data','date'],['@campanha','Campanha','text'],['investimento','Investimento (R$)','money'],['cliques','Cliques','number'],['conversas','Conversas','number'],['visitas','Visitas','number'],['checkout','Checkouts','number'],['leads','Leads','number'],['sessoes','Sessões agendadas ou fechadas','number'],['vendas','Vendas','number'],['precoUnitario','Preço unitário (R$)','money'],['receitaEfetiva','Total recebido com desconto (R$)','money'],['novosClientes','Novos clientes','number'],['sessoesRealizadas','Sessões realizadas','number'],['receitaAdicional','Receita produto adicional (R$)','money'],['vendasAdicionais','Produtos adicionais vendidos','number'],['observacao','Observação','text'],['receitaSessoes','V3: receita sessão (R$)','money'],['pacotes','V3: pacotes vendidos','number'],['receitaPacotes','V3: receita pacotes (R$)','money'],['canalHistorico','Canal no lançamento','text','canal'],['destinoHistorico','Destino no lançamento','text','destino',1],['objetivoHistorico','Objetivo no lançamento','text','objetivo',1],['produtoHistorico','Produto no lançamento','text'],['campanhaHistorica','Nome da campanha no lançamento','text'],['versao','Versão','text'],['id','ID (não altere)','text'],['campanhaId','ID da campanha','text'],['produtoIdHistorico','ID do produto no lançamento','text']]
};
const SHEET={Produtos:'Sessões e produtos',Campanhas:'Campanhas',Lancamentos:'Lançamentos'},LABEL=SHEET;
const letter=i=>{let a='';for(;i>0;i=Math.floor((i-1)/26))a=String.fromCharCode(65+(i-1)%26)+a;return a};
/* ---------- Exportação ---------- */
const HELP=[
 ['O que é','Contém todos os dados do Omni Ads. Serve como cópia de segurança, para levar os dados a outra conta ou para preencher tudo de uma vez.'],
 ['Como importar','No Omni Ads: Configurações > Importar planilha. Antes de gravar, o sistema mostra o que será incluído, alterado ou removido.'],
 ['Ordem para preencher','1) Sessões e produtos. 2) Campanhas. 3) Lançamentos.'],
 ['Registro novo','Deixe as colunas de ID em branco: o sistema cria. Em Campanhas, escolha a sessão ou produto pelo nome. Em Lançamentos, escolha a campanha pelo nome.'],
 ['Registro existente','Não altere a coluna "ID (não altere)". É ela que evita registros repetidos.'],
 ['Lançamento novo: obrigatório','Data, Campanha e Investimento (0 se não houve gasto). Em campanhas de leads, também Leads. Em campanhas de agendamento, também Sessões agendadas ou fechadas.'],
 ['Lançamento novo: automático','Se ficarem em branco: Vendas = 0, Preço unitário = preço da campanha. Canal, destino, objetivo e produto do lançamento vêm da campanha.'],
 ['Em branco ou zero','Em branco significa "não informado". Zero significa que não houve. Exceção: Novos clientes em branco conta como 0.'],
 ['Total recebido com desconto','Preencha só se houve desconto. Em branco, o sistema calcula vendas × preço unitário.'],
 ['Receita produto adicional','Plano, pacote ou produto comprado depois da primeira venda. Informe só o valor adicional.'],
 ['Colunas "V3"','Usadas apenas pelos registros antigos. Não preencha em lançamentos novos.'],
 ['Datas e valores','Datas no formato dia/mês/ano. Quantidades são números inteiros. Nenhum valor pode ser negativo.'],
 ['Nomes de abas e colunas','Não renomeie. A ordem das colunas pode mudar.']];
function exportSheets(data){
 const find=(tab,id)=>data[tab].find(x=>norm(x.id)===norm(id));
 const get=(tab,r,k)=>k==='@produto'?find('Produtos',r.produtoId)?.nome??'':k==='@campanha'?find('Campanhas',r.campanhaId)?.nome??'':k==='versao'?(M.isNew(r)?'V4':known(r.versao)?r.versao:'V3'):r[k]??'';
 const lists=Object.entries(LISTS),names={canal:'Canal',destino:'Destino',objetivo:'Objetivo',tipo:'Tipo',ativo:'Status do produto',ativa:'Status da campanha'};
 const sheets=TABS.map(tab=>{
  const rules=[];COLS[tab].forEach(([k,,kind,list,closed],i)=>{
   const a=letter(i+1),ref=a+'2:'+a+'5000';let f='';
   if(list){const j=lists.findIndex(x=>x[0]===list);f='Listas!$'+letter(j+1)+'$2:$'+letter(j+1)+'$'+(LISTS[list].length+1)}
   if(k==='@produto')f="'"+SHEET.Produtos+"'!$A$2:$A$5000";if(k==='@campanha')f='Campanhas!$A$2:$A$5000';
   if(f)rules.push('<dataValidation type="list" allowBlank="1" showErrorMessage="'+(closed||k[0]==='@'?1:0)+'" errorStyle="warning" errorTitle="Omni Ads" error="Escolha um item da lista." sqref="'+ref+'"><formula1>'+f+'</formula1></dataValidation>');
  });
  return {name:SHEET[tab],columns:COLS[tab].map(([,l,kind])=>[l,kind]),rows:data[tab].map(r=>COLS[tab].map(([k])=>get(tab,r,k))),validations:rules.length?'<dataValidations count="'+rules.length+'">'+rules.join('')+'</dataValidations>':''};
 });
 const max=Math.max(...lists.map(x=>x[1].length));
 return [{name:'Instruções',columns:[['Assunto','text'],['Como funciona','text']],rows:HELP,wrap:true},...sheets,{name:'Listas',columns:lists.map(([k])=>[names[k],'text']),rows:Array.from({length:max},(_,i)=>lists.map(x=>x[1][i]??''))}];
}
/* ---------- Leitura do .xlsx ---------- */
async function inflate(bytes){
 if(typeof DecompressionStream==='undefined')throw Error('Este navegador não consegue ler planilhas Excel. Atualize-o ou use Chrome, Edge, Firefox ou Safari recentes.');
 let s;try{s=new DecompressionStream('deflate-raw')}catch{throw Error('Atualize o navegador para importar planilhas Excel.')}
 const rd=new Blob([bytes]).stream().pipeThrough(s).getReader(),parts=[];let size=0;
 for(;;){const {done,value}=await rd.read();if(done)break;size+=value.length;if(size>80e6){rd.cancel();throw Error('Planilha grande demais para importar.')}parts.push(value)}
 return new Uint8Array(await new Blob(parts).arrayBuffer());
}
function unzip(buffer){
 const b=new Uint8Array(buffer),d=new DataView(buffer),files=new Map();let e=b.length-22;
 while(e>=0&&d.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('O arquivo não é uma planilha .xlsx válida. No Excel ou Google Sheets, salve ou baixe como .xlsx.');
 let p=d.getUint32(e+16,true);
 for(let i=d.getUint16(e+10,true);i>0;i--){
  if(d.getUint32(p,true)!==0x02014b50)throw Error('A planilha está danificada.');
  const method=d.getUint16(p+10,true),size=d.getUint32(p+20,true),nl=d.getUint16(p+28,true),off=d.getUint32(p+42,true),name=new TextDecoder().decode(b.subarray(p+46,p+46+nl));
  files.set(name.replace(/^\//,''),async()=>{const o=off+30+d.getUint16(off+26,true)+d.getUint16(off+28,true),raw=b.subarray(o,o+size);return new TextDecoder().decode(method===0?raw:method===8?await inflate(raw):(()=>{throw Error('Compactação não suportada na planilha.')})())});
  p+=46+nl+d.getUint16(p+30,true)+d.getUint16(p+32,true);
 }
 return files;
}
const els=(node,name)=>[...node.getElementsByTagNameNS('*',name)];
const parse=t=>{const x=new DOMParser().parseFromString(t,'application/xml');if(x.getElementsByTagName('parsererror').length)throw Error('A planilha está danificada.');return x};
const richText=node=>els(node,'t').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
async function readXlsx(buffer){
 const z=unzip(buffer),open=async p=>{const f=z.get(p);if(!f)throw Error('O arquivo não é uma planilha .xlsx válida.');return parse(await f())};
 const wb=await open('xl/workbook.xml'),rels=new Map(els(await open('xl/_rels/workbook.xml.rels'),'Relationship').map(r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 const shared=z.has('xl/sharedStrings.xml')?els(await open('xl/sharedStrings.xml'),'si').map(richText):[],d1904=['1','true'].includes(els(wb,'workbookPr')[0]?.getAttribute('date1904')),sheets=[];
 for(const s of els(wb,'sheet')){
  const rid=[...s.attributes].find(a=>a.localName==='id'&&a.name!=='sheetId')?.value,t=rels.get(rid)||'';if(!t.includes('worksheets'))continue;
  const doc=await open(t.startsWith('/')?t.slice(1):'xl/'+t),rows=[];let line=0;
  for(const r of els(doc,'row')){
   line=Number(r.getAttribute('r'))||line+1;const cells=[];let c=0;
   for(const x of [...r.childNodes].filter(q=>q.localName==='c')){
    const ref=x.getAttribute('r');c=ref?[...ref.replace(/\d+/g,'')].reduce((a,q)=>a*26+q.charCodeAt(0)-64,0):c+1;if(c>200)break;
    const type=x.getAttribute('t'),kids=[...x.childNodes],v=kids.find(q=>q.localName==='v')?.textContent,f=kids.some(q=>q.localName==='f');let value='';
    if(type==='inlineStr')value=richText(x);else if(type==='s')value=shared[Number(v)]??'';
    else if(type==='e')value={bad:'contém o erro '+v};else if(v===undefined||v==='')value=f&&type!=='str'?{bad:'tem fórmula sem resultado; abra e salve o arquivo no Excel'}:'';
    else if(type==='str'||type==='d')value=v;else if(type==='b')value=v==='1'?'Sim':'Não';else value=Number(v);
    cells[c-1]=value;
   }
   rows.push({line,cells});
  }
  sheets.push({name:s.getAttribute('name'),rows});
 }
 return {sheets,d1904};
}
/* Reconhece abas e colunas tanto do modelo quanto da planilha "Omni Ads — Dados" baixada do Google. */
function toBook({sheets,d1904}){
 const names=sheets.map(s=>plain(s.name));
 if(names.includes('resumo')&&names.includes('filtros'))throw Error('Este arquivo é um relatório, com cálculos e filtros. Para importar, use o arquivo de "Exportar todos os dados" ou o modelo em branco.');
 const alias={produtos:'Produtos',[plain(SHEET.Produtos)]:'Produtos',campanhas:'Campanhas',lancamentos:'Lancamentos'},book={tabs:{},errors:[],warnings:[],d1904};
 for(const s of sheets){
  const tab=alias[plain(s.name)];if(!tab){if(!['instrucoes','listas'].includes(plain(s.name))&&s.rows.some(r=>r.cells.some(known)))book.warnings.push('A aba "'+s.name+'" não é reconhecida e será ignorada.');continue}
  if(book.tabs[tab]){book.errors.push('Há mais de uma aba para '+LABEL[tab]+'.');continue}
  const match=v=>typeof v!=='string'?null:COLS[tab].find(([k,l])=>plain(l)===plain(v))?.[0]||schema[tab].find(k=>k.toLowerCase()===v.trim().toLowerCase())||null;
  const at=s.rows.findIndex((r,i)=>i<10&&r.cells.filter(match).length>=2);
  if(at<0){if(s.rows.some(r=>r.cells.some(known)))book.errors.push('Aba '+s.name+': não encontrei a linha de títulos. Use os títulos do modelo.');else book.tabs[tab]={keys:[],rows:[]};continue}
  const head=s.rows[at].cells,keys=[];
  for(let i=0;i<head.length;i++){const k=match(head[i]);if(k&&keys.includes(k))book.errors.push('Aba '+s.name+': coluna "'+head[i]+'" repetida.');keys[i]=k;if(!k&&known(head[i])&&typeof head[i]==='string')book.warnings.push('Aba '+s.name+': a coluna "'+head[i]+'" não é reconhecida e será ignorada.')}
  const rawVersion=head.some(v=>v==='versao');
  book.tabs[tab]={keys:keys.filter(Boolean),rawVersion,rows:s.rows.slice(at+1).filter(r=>r.cells.some((v,i)=>keys[i]&&known(v)&&v!==''&&(typeof v!=='string'||v.trim()))).map(r=>({line:r.line,raw:Object.fromEntries(keys.map((k,i)=>[k,r.cells[i]??'']).filter(x=>x[0]))}))};
 }
 if(!Object.keys(book.tabs).length&&!book.errors.length)throw Error('Não encontrei as abas Sessões e produtos, Campanhas ou Lançamentos neste arquivo.');
 return book;
}
function jsonBook(text){
 let j;try{j=JSON.parse(text)}catch{throw Error('O arquivo JSON está danificado.')}
 const d=j?.data;if(!d||TABS.some(t=>!Array.isArray(d[t])))throw Error('Este JSON não é um backup do Omni Ads.');
 return {errors:[],warnings:[],tabs:Object.fromEntries(TABS.map(t=>[t,{keys:schema[t],rawVersion:true,rows:d[t].map((r,i)=>({line:i+2,raw:Object.fromEntries(schema[t].map(k=>[k,r?.[k]??'']))}))}]))};
}
async function readFile(file){
 if(file.size>15e6)throw Error('Arquivo grande demais (máximo de 15 MB).');
 if(/\.json$/i.test(file.name))return jsonBook(await file.text());
 if(!/\.xlsx$/i.test(file.name))throw Error('Use um arquivo .xlsx. No Excel ou Google Sheets, salve ou baixe nesse formato.');
 return toBook(await readXlsx(await file.arrayBuffer()));
}
/* ---------- Valores ---------- */
function toNumber(v){
 if(typeof v==='number')return v;let s=String(v).replace(/R\$|\s|\u00a0/g,'');
 if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
 return /^-?\d*\.?\d+$/.test(s)?Number(s):NaN;
}
function toDate(v,d1904){
 let y,m,d;if(typeof v==='number'){if(!(v>=1&&v<200000))return null;const t=new Date(Date.UTC(1899,11,30)+(Math.floor(v)+(d1904?1462:0))*864e5);[y,m,d]=[t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate()]}
 else{const s=String(v).trim();let q=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);if(q)[y,m,d]=q.slice(1,4).map(Number);else if(q=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/))[d,m,y]=q.slice(1,4).map(Number);else return null}
 const t=new Date(Date.UTC(y,m-1,d));return y>=2000&&y<=2100&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?t.toISOString().slice(0,10):null;
}
/* ---------- Conferência: monta o resultado final sem gravar nada ---------- */
function plan(base,book,mode,newId){
 const errors=[...book.errors],warnings=[...book.warnings],broken=new Set(),next={},touched={},index={},replace=mode==='replace';
 if(replace)for(const t of TABS)if(!book.tabs[t])errors.push('Para substituir tudo, o arquivo precisa da aba "'+SHEET[t]+'".');
 const strip=(tab,r)=>Object.fromEntries(schema[tab].map(k=>[k,r[k]??'']));
 const byName=(tab,name)=>next[tab].filter(x=>plain(x.nome)===plain(name));
 const link=(tab,row,nameKey,idKey,keys,fail,what)=>{ // nome escolhido na planilha prevalece; sem correspondência, vale o ID
  const id=norm(row.raw[idKey]).trim(),name=norm(row.raw[nameKey]).trim(),byId=id&&next[tab].find(x=>norm(x.id)===id);
  if(keys.includes(nameKey)&&name&&!/^nenhum/i.test(name)){
   if(byId&&plain(byId.nome)===plain(name))return id;const hit=byName(tab,name);
   if(hit.length===1)return norm(hit[0].id);if(hit.length>1){fail('há mais de um cadastro chamado "'+name+'" em '+LABEL[tab]+'; informe o ID');return ''}
   if(byId)return id;fail(what+' "'+name+'" não existe na aba '+SHEET[tab]);return '';
  }
  if(keys.includes(nameKey)&&byId)return ''; // nome apagado de propósito
  return id;
 };
 for(const tab of TABS){
  const old=base[tab].map(r=>strip(tab,r)),oldById=new Map(old.map(r=>[norm(r.id),r])),sheet=book.tabs[tab],done=[],seen=new Map(),names=new Map();
  next[tab]=replace?[]:old.map(r=>({...r}));touched[tab]={add:0,change:0,same:0,remove:0,keep:0};index[tab]=[];
  if(!sheet){touched[tab].keep=old.length;if(replace)next[tab]=old;continue}
  const kinds=new Map(COLS[tab].map(c=>[c[0],c]));
  for(const row of sheet.rows){
   const at=SHEET[tab]+', linha '+row.line+': ',failed=new Set(),before0=errors.length,bad=m=>errors.push(at+m),keys=sheet.keys,raw=row.raw;
   for(const k of keys)if(raw[k]?.bad){bad('"'+kinds.get(k)[1]+'" '+raw[k].bad);raw[k]='';failed.add(k)}
   let id=norm(raw.id).trim(),typed=!id,before=id?oldById.get(id):null;
   const name=norm(raw.nome).trim();
   if(!id&&tab!=='Lancamentos'&&name){ // cadastro digitado sem ID: reaproveita o que já tem o mesmo nome
    const hit=old.filter(x=>plain(x.nome)===plain(name));if(hit.length>1){bad('já existe mais de um cadastro chamado "'+name+'"; informe o ID');continue}
    if(hit.length){before=hit[0];id=norm(before.id)}
   }
   if(id){if(seen.has(id)){bad((typed?'nome':'ID')+' repetido (também na linha '+seen.get(id)+')');continue}seen.set(id,row.line)}
   if(tab!=='Lancamentos'){if(!name){bad('informe o nome');continue}if(typed){if(names.has(plain(name))){bad('nome repetido (também na linha '+names.get(plain(name))+')');continue}}names.set(plain(name),row.line)}
   const r=before?{...before}:Object.fromEntries(schema[tab].map(k=>[k,'']));
   for(const k of keys){
    if(k==='id'||k[0]==='@')continue;const [,label,kind,list,closed]=kinds.get(k);let v=raw[k];if(typeof v==='string'&&!v.trim())v='';
    if(k==='versao'){r.versao=sheet.rawVersion?norm(v):!known(v)||/^v?4$/i.test(v)?'4':/^v?3/i.test(v)?'':norm(v);continue}
    if(v===''){if(!(typed&&before))r[k]='';continue} // sem ID, casado pelo nome: em branco mantém o que já existe
    if(before&&norm(v)===norm(before[k])){r[k]=before[k];continue}
    if(kind==='money'||kind==='number'){let x=toNumber(v);if(!Number.isFinite(x)){failed.add(k);bad('"'+label+'" não é um número ("'+v+'")');continue}
     if(Math.abs(x-round(x))<1e-6)x=round(x);if(x<0){failed.add(k);bad('"'+label+'" não pode ser negativo');continue}if(kind==='number'&&!Number.isInteger(x)){bad('"'+label+'" precisa ser um número inteiro');continue}r[k]=x}
    else if(kind==='date'){const x=toDate(v,book.d1904);if(!x){failed.add(k);bad('"'+label+'" não é uma data válida ("'+v+'"); use dia/mês/ano');continue}r[k]=x}
    else{let x=norm(v);if(typed)x=x.trim();if(list){const hit=LISTS[list].find(o=>plain(o)===plain(x));if(hit)x=hit;else if(closed&&(typed||before))bad('"'+label+'" inválido ("'+x+'"); use uma opção da aba Listas');else if(closed||typed)warnings.push(at+'"'+label+'" com valor fora da lista ("'+x+'").')}r[k]=x}
   }
   if(tab==='Produtos'&&typed&&!before){r.tipo=r.tipo||'Sessão';r.status=r.status||'Ativo';if(!known(r.preco))bad('informe o preço')}
   if(tab==='Campanhas'){
    if((keys.includes('@produto')||keys.includes('produtoId'))&&!(typed&&before&&!norm(raw['@produto']).trim()&&!norm(raw.produtoId).trim()))r.produtoId=link('Produtos',row,'@produto','produtoId',keys,bad,'a sessão ou produto');
    const p=next.Produtos.find(x=>norm(x.id)===norm(r.produtoId));
    if(r.produtoId&&!p){if(base.Produtos.some(x=>norm(x.id)===norm(r.produtoId)))bad('a sessão ou produto desta campanha não está no arquivo');else warnings.push(at+'produto vinculado não localizado.')}
    if(typed&&!before){r.status=r.status||'Ativa';if(!r.canal)bad('informe o canal');if(!known(r.precoOferta)&&p)r.precoOferta=p.preco}
    if(typed){if(!r.destino||!r.objetivo)bad('informe destino e objetivo');else if(!NOSALE.includes(r.objetivo)&&(!r.produtoId||!known(r.precoOferta)))bad('campanha de venda precisa de sessão ou produto e do preço')}
    if(r.inicio&&r.fim&&r.inicio>r.fim)bad('a data final vem antes da inicial');
    if(r.url&&!/^https?:\/\//i.test(r.url)&&norm(before?.url)!==norm(r.url))bad('a URL precisa começar com http:// ou https://');
   }
   if(tab==='Lancamentos'){
    if(keys.includes('@campanha')||keys.includes('campanhaId'))r.campanhaId=link('Campanhas',row,'@campanha','campanhaId',keys,bad,'a campanha');
    const c=next.Campanhas.find(x=>norm(x.id)===norm(r.campanhaId));
    if(!r.campanhaId){if(!norm(raw['@campanha']).trim()&&!failed.has('@campanha'))bad('informe a campanha')}
    else if(!c){if(typed||base.Campanhas.some(x=>norm(x.id)===norm(r.campanhaId)))bad('a campanha deste lançamento não está no arquivo');else warnings.push(at+'campanha não localizada.')}
    if(!r.data&&!failed.has('data'))bad('informe a data');
    if(typed&&!known(r.investimento)&&!failed.has('investimento'))bad('informe o investimento (0 se não houve gasto)');
    if(M.isNew(r)&&c&&!broken.has(norm(c.id))){
     const hist=['canalHistorico','destinoHistorico','objetivoHistorico','produtoIdHistorico','produtoHistorico','campanhaHistorica'],moved=before&&norm(before.campanhaId)!==norm(r.campanhaId)&&hist.every(k=>norm(before[k])===norm(r[k]));
     const fresh=!r.objetivoHistorico&&!r.destinoHistorico;
     if(fresh||moved){
      if(!M.goals.includes(c.objetivo)||!M.routes.includes(c.destino))bad('a campanha "'+c.nome+'" precisa ter destino e objetivo');
      else{const p=next.Produtos.find(x=>norm(x.id)===norm(c.produtoId)),auto={canalHistorico:c.canal,destinoHistorico:c.destino,objetivoHistorico:c.objetivo,campanhaHistorica:c.nome,produtoIdHistorico:c.produtoId||'',produtoHistorico:p?.nome||''};for(const k of hist)if(moved||!r[k])r[k]=auto[k]}
     }
     if(fresh){if(!known(r.receitaAdicional))r.receitaAdicional=0;if(!NOSALE.includes(r.objetivoHistorico)){if(!known(r.vendas))r.vendas=0;if(!known(r.precoUnitario))r.precoUnitario=known(c.precoOferta)?c.precoOferta:0}}
     if(NOSALE.includes(r.objetivoHistorico)&&(fresh||moved)){if(n(r.vendas)>0)bad('campanha de '+r.objetivoHistorico.toLowerCase()+' não recebe Vendas; use Receita produto adicional');Object.assign(r,{vendas:0,precoUnitario:0,receitaEfetiva:0})}
     if(typed&&r.objetivoHistorico==='Captação de leads'&&!known(r.leads))bad('informe os leads (0 se não houve)');
     if(typed&&r.objetivoHistorico==='Agendamento'&&!known(r.sessoes))bad('informe as sessões agendadas (0 se não houve)');
     const sold=n(r.vendas)+n(r.vendasAdicionais);if(!NOSALE.includes(r.objetivoHistorico)&&n(r.novosClientes)>sold)warnings.push(at+'mais novos clientes ('+r.novosClientes+') do que vendas ('+sold+').');
    }
   }
   r.id=id;done.push({r,before,line:row.line,at,broken:errors.length>before0});
  }
  if(tab==='Lancamentos'){ // digitados sem ID: conteúdo idêntico ao que já existe não é repetido
   const used=new Set(done.map(x=>x.r.id).filter(Boolean)),sig=r=>schema[tab].filter(k=>k!=='id').map(k=>norm(r[k])).join('\u0001'),free=new Map(),days=new Set(old.map(r=>r.data+'|'+r.campanhaId));
   for(const o of old)if(!used.has(norm(o.id))){const s=sig(o);free.set(s,[...(free.get(s)||[]),o])}
   for(const x of done)if(!x.r.id){const o=free.get(sig(x.r))?.shift();if(o){x.r.id=norm(o.id);x.before=o}else if(days.has(x.r.data+'|'+x.r.campanhaId))warnings.push(x.at+'já existe lançamento desta campanha nesta data; será incluído mais um.')}
  }
  const t=touched[tab],pos=new Map(next[tab].map((r,i)=>[norm(r.id),i]));
  for(const x of done){
   if(!x.r.id)x.r.id=newId();if(x.broken)broken.add(norm(x.r.id));const diff=x.before?schema[tab].filter(k=>norm(x.before[k])!==norm(x.r[k])):[];
   if(!x.before)t.add++;else if(diff.length)t.change++;else t.same++;
   if(diff.length)index[tab].push({r:x.r,before:x.before,diff});
   if(replace)next[tab].push(x.r);else if(pos.has(x.r.id))next[tab][pos.get(x.r.id)]=x.r;else next[tab].push(x.r);
  }
  const kept=new Set(done.map(x=>x.r.id)),left=old.filter(r=>!kept.has(norm(r.id))).length;if(replace)t.remove=left;else t.keep=left;
 }
 return {next,counts:touched,changes:index,errors,warnings,writes:TABS.reduce((a,t)=>a+touched[t].add+touched[t].change+touched[t].remove,0),removes:TABS.reduce((a,t)=>a+touched[t].remove,0)};
}
const title=(tab,k)=>COLS[tab].find(c=>c[0]===k)?.[1]||k;
root.OmniTransfer={TABS,LABEL,COLS,exportSheets,readFile,plan,title};
})(typeof window==='undefined'?globalThis:window);
