/* Google Sheets adapter — migração aditiva; nunca sobrescreve cabeçalhos desconhecidos. */
(function(root){
'use strict';
const {schema}=root.OmniModel;
const API='https://sheets.googleapis.com/v4/spreadsheets',DRIVE='https://www.googleapis.com/drive/v3/files',NAME='Omni Ads — Dados';
const col=i=>{let a='';for(;i>0;i=Math.floor((i-1)/26))a=String.fromCharCode(65+(i-1)%26)+a;return a};
const addr=(tab,range)=>"'"+tab+"'!"+range;
const norm=v=>String(v??'');
function headerPlan(tab,rows){
 const expected=schema[tab],head=rows[0]||[];
 if(head.length===0&&rows.slice(1).some(r=>r.some(v=>norm(v)!=='')))throw Error('Aba '+tab+' possui dados sem cabeçalho. Nenhuma alteração realizada.');
 for(let i=0;i<head.length;i++)if(norm(head[i])!==expected[i])throw Error('Cabeçalho incompatível em '+tab+' / '+col(i+1)+'. Faça backup e contate o administrador.');
 if(rows.slice(1).some(r=>r.slice(head.length).some(v=>norm(v)!=='')))throw Error('Dados sem cabeçalho em '+tab+'. Migração interrompida.');
 return head.length<expected.length?{range:addr(tab,col(head.length+1)+'1:'+col(expected.length)+'1'),values:[expected.slice(head.length)]}:null;
}
class Store{
 constructor(token,fetcher=(...args)=>window.fetch(...args)){this.token=token;this.fetcher=fetcher;this.id='';this.data={};this.meta=null;}
 async api(url,method='GET',body){const resp=await this.fetcher(url,{method,headers:{Authorization:'Bearer '+this.token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});let d;try{d=await resp.json()}catch{d={}}if(!resp.ok){let e=Error(d.error?.message||'Erro Google '+resp.status);e.status=resp.status;throw e}return d;}
 async details(){return this.api(API+'/'+this.id+'?fields=spreadsheetId,properties.title,sheets.properties');}
 async rows(tab){const d=await this.api(API+'/'+this.id+'/values/'+encodeURIComponent("'"+tab+"'")+'?valueRenderOption=UNFORMATTED_VALUE');return d.values||[];}
 async locate(){
  const q="'me' in owners and name = '"+NAME+"' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false";let files=[],page='';
  do{const p=new URLSearchParams({q,fields:'nextPageToken,files(id,name,createdTime)',pageSize:'100',spaces:'drive'});if(page)p.set('pageToken',page);const d=await this.api(DRIVE+'?'+p);files.push(...(d.files||[]));page=d.nextPageToken||''}while(page);
  if(files.length>1)throw Error('Há mais de uma planilha Omni Ads — Dados na sua conta. Contate o administrador para escolher a base correta; nenhuma foi alterada.');
  if(files.length){this.id=files[0].id;return}
  const d=await this.api(API,'POST',{properties:{title:NAME,locale:'pt_BR',timeZone:'America/Sao_Paulo'},sheets:Object.keys(schema).map(title=>({properties:{title,gridProperties:{frozenRowCount:1,columnCount:Math.max(30,schema[title].length),rowCount:1000}}}))});this.id=d.spreadsheetId;
 }
 async migrate(){
  let meta=await this.details(),existing=new Map(meta.sheets.map(s=>[s.properties.title,s.properties]));
  // Validate all existing sheets first, without writing anything.
  const plans=[],requests=[];
  for(const tab of Object.keys(schema)){
   if(!existing.has(tab)){requests.push({addSheet:{properties:{title:tab,gridProperties:{rowCount:1000,columnCount:Math.max(30,schema[tab].length),frozenRowCount:1}}}});plans.push({range:addr(tab,'A1:'+col(schema[tab].length)+'1'),values:[schema[tab]]});continue}
   const p=existing.get(tab);const rows=await this.rows(tab);const plan=headerPlan(tab,rows);if(plan)plans.push(plan);
   if(p.gridProperties.columnCount<schema[tab].length)requests.push({appendDimension:{sheetId:p.sheetId,dimension:'COLUMNS',length:schema[tab].length-p.gridProperties.columnCount}});
  }
  if(requests.length)await this.api(API+'/'+this.id+':batchUpdate','POST',{requests});
  if(plans.length)await this.api(API+'/'+this.id+'/values:batchUpdate','POST',{valueInputOption:'RAW',data:plans});
  return plans.length;
 }
 async load(){
  const p=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});for(const tab of Object.keys(schema))p.append('ranges',addr(tab,'A:'+col(schema[tab].length)));
  const d=await this.api(API+'/'+this.id+'/values:batchGet?'+p),data={};
  Object.keys(schema).forEach((tab,i)=>{const rows=d.valueRanges?.[i]?.values||[];if(headerPlan(tab,rows))throw Error('Estrutura incompleta em '+tab+'. Reconecte.');let ids=new Set();data[tab]=rows.slice(1).map((r,j)=>({...Object.fromEntries(schema[tab].map((k,l)=>[k,r[l]??''])),_row:j+2})).filter(r=>{if(!r.id){if(schema[tab].some(k=>String(r[k])!==''))throw Error('Registro sem ID em '+tab+' linha '+r._row);return false}if(ids.has(String(r.id)))throw Error('ID duplicado em '+tab);ids.add(String(r.id));return true});});this.data=data;return data;
 }
 async save(tab,obj,original){
  await this.load();const list=this.data[tab],found=list.find(r=>r.id===obj.id);
  if(original){if(!found||schema[tab].some(k=>norm(found[k])!==norm(original[k])))throw Error('Registro alterado em outro dispositivo. Sincronize e abra novamente.');}
  else if(found){if(schema[tab].every(k=>norm(found[k])===norm(obj[k])))return;throw Error('ID já existente.')}
  if(tab==='Lancamentos'&&!this.data.Campanhas.some(c=>c.id===obj.campanhaId))throw Error('Campanha não encontrada.');
  if(tab==='Campanhas'&&obj.produtoId&&!this.data.Produtos.some(p=>p.id===obj.produtoId))throw Error('Produto não encontrado.');
  const values=[schema[tab].map(k=>obj[k]??'')],range=original?addr(tab,'A'+found._row+':'+col(schema[tab].length)+found._row):addr(tab,'A:'+col(schema[tab].length));
  if(original)await this.api(API+'/'+this.id+'/values/'+encodeURIComponent(range)+'?valueInputOption=RAW','PUT',{values});
  else await this.api(API+'/'+this.id+'/values/'+encodeURIComponent(range)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{values});
 }
 /* Importação: grava todas as abas em um único pedido ao Google, que aceita tudo ou nada. */
 async apply(base,next){
  const tabs=Object.keys(schema),same=(tab,a,b)=>schema[tab].every(k=>norm(a[k])===norm(b[k])),equal=(a,b)=>tabs.every(t=>{const m=new Map(b[t].map(r=>[norm(r.id),r]));return a[t].length===b[t].length&&a[t].every(r=>m.has(norm(r.id))&&same(t,r,m.get(norm(r.id))))});
  await this.load();if(!equal(base,this.data))throw Error('Os dados mudaram em outro aparelho depois da conferência. Nada foi gravado. Sincronize e importe novamente.');
  const meta=await this.details(),updates=[],requests=[];
  for(const tab of tabs){
   const width=schema[tab].length,last=col(width),rows=new Map(this.data[tab].map(r=>[norm(r.id),r])),keep=new Set(next[tab].map(r=>norm(r.id))),line=r=>schema[tab].map(k=>r[k]??''),fresh=[];
   for(const r of next[tab]){const o=rows.get(norm(r.id));if(!o)fresh.push(line(r));else if(!same(tab,o,r))updates.push({range:addr(tab,'A'+o._row+':'+last+o._row),values:[line(r)]})}
   for(const o of this.data[tab])if(!keep.has(norm(o.id)))updates.push({range:addr(tab,'A'+o._row+':'+last+o._row),values:[Array(width).fill('')]});
   if(fresh.length){
    const start=Math.max(1,...this.data[tab].map(r=>r._row))+1,end=start+fresh.length-1,p=meta.sheets.find(s=>s.properties.title===tab).properties,missing=end-p.gridProperties.rowCount;
    if(missing>0)requests.push({appendDimension:{sheetId:p.sheetId,dimension:'ROWS',length:missing+200}});
    updates.push({range:addr(tab,'A'+start+':'+last+end),values:fresh});
   }
  }
  if(requests.length)await this.api(API+'/'+this.id+':batchUpdate','POST',{requests});
  if(updates.length)await this.api(API+'/'+this.id+'/values:batchUpdate','POST',{valueInputOption:'RAW',data:updates});
  let saved;try{saved=await this.load()}catch(e){const x=Error('Os dados foram gravados, mas a conferência final falhou. Clique em Sincronizar. '+e.message);x.status=e.status;throw x}
  if(!equal(next,saved))throw Error('A gravação terminou, mas a planilha ficou diferente do arquivo. Clique em Sincronizar, confira e, se preciso, importe a cópia baixada antes da importação.');
  return saved;
 }
 async remove(tab,original){
  await this.load();const found=this.data[tab].find(r=>r.id===original.id);
  if(!found||schema[tab].some(k=>norm(found[k])!==norm(original[k])))throw Error('Registro alterado. Sincronize primeiro.');
  if(tab==='Campanhas'&&this.data.Lancamentos.some(r=>r.campanhaId===found.id))throw Error('Campanha possui lançamentos. Encerre a campanha em vez de excluí-la.');
  if(tab==='Produtos'&&(this.data.Campanhas.some(c=>c.produtoId===found.id)||this.data.Lancamentos.some(r=>r.produtoIdHistorico===found.id)))throw Error('Produto vinculado. Desative o produto em vez de excluí-lo.');
  const meta=await this.details(),sheet=meta.sheets.find(s=>s.properties.title===tab).properties;
  // Clear only this row, preserving physical row positions and all other rows.
  await this.api(API+'/'+this.id+'/values/'+encodeURIComponent(addr(tab,'A'+found._row+':'+col(schema[tab].length)+found._row))+':clear','POST',{});
 }
}
root.OmniStore={Store,headerPlan,col,NAME};
})(typeof window==='undefined'?globalThis:window);
