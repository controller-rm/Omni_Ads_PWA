/* Omni Ads 4.1 — visualização e exportação local, sem enviar dados a terceiros. */
(function(root){
'use strict';
const M=root.OmniModel;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brl=v=>v===null||v===undefined?'—':Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const mult=v=>v===null?'—':v.toLocaleString('pt-BR',{maximumFractionDigits:2})+'x';
const count=v=>v===null?'—':v.toLocaleString('pt-BR');
const pct=v=>v===null?'—':v.toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:1});
const percentWidth=(value,max)=>Math.max(0,Math.min(100,max>0?100*value/max:0));
const titleDesc={
 channel:['Por canal','Onde a mídia gera mais receita?','Investimento e receita total, lado a lado.'],
 product:['Por sessão / produto','De onde vem a receita?','Receita de sessões e de produtos (planos, pacotes e outros), somada na sessão ou produto anunciado pela campanha.'],
 campaign:['Por campanha','Qual campanha gera saldo positivo?','Receita total menos investimento. Não é lucro líquido.'],
 route:['Por destino','Qual caminho tem melhor retorno?','ROAS; a linha pontilhada em 1x representa o equilíbrio da mídia.']
};
const keys=['channel','product','campaign','route'];
function groups(rows,key){
 const g=new Map();for(const r of rows){let k=r[key]||'Não informado';if(!g.has(k))g.set(k,[]);g.get(k).push(r)}
 return [...g].map(([name,rs])=>{return {name,...M.stats(rs),entries:rs.length}});
}
function sorted(rows,k){const a=groups(rows,k);const key={channel:'spend',product:'revenue',campaign:'result',route:'roas'}[k];return a.sort((a,b)=>(b[key]??-Infinity)-(a[key]??-Infinity)||a.name.localeCompare(b.name,'pt-BR'))}
function bar(label,value,max,cls='',format=brl,marker=null){
 return '<div class="analysis-bar-row"><span>'+esc(label)+'</span><div class="analysis-track">'+(marker!==null?'<i class="analysis-marker" style="left:'+percentWidth(marker,max)+'%"></i>':'')+'<i class="analysis-fill '+cls+'" style="width:'+percentWidth(value,max)+'%"></i></div><span class="analysis-bar-value">'+format(value)+'</span></div>'
}
function item(name,html){return '<div class="analysis-item"><div class="analysis-name">'+esc(name)+'</div>'+html+'</div>'}
function legend(items){return '<div class="analysis-legend">'+items.map(([color,label])=>'<span><i style="background:'+color+'"></i>'+esc(label)+'</span>').join('')+'</div>'}
function detailTable(key,rs,total){
 const first={channel:'Canal',product:'Sessão / produto',campaign:'Campanha',route:'Destino'}[key];
 const line=r=>[brl(r.spend),brl(r.sessionRev),brl(r.productRev),brl(r.revenue),'<span class="'+(r.result<0?'negative':'')+'">'+brl(r.result)+'</span>',mult(r.roas),pct(r.roi),count(r.customers)+(r.missingCustomers?'*':''),brl(r.cac)+(r.missingCustomers&&r.cac!==null?'*':'')];
 const tr=(name,r)=>'<tr><td>'+esc(name)+'</td>'+line(r).map(v=>'<td>'+v+'</td>').join('')+'</tr>';
 return '<div class="table-wrap"><table><thead><tr>'+[first,'Investimento','Receita sessão','Receita produto','Receita total','Resultado','ROAS','ROI','Novos clientes','CAC'].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rs.map(r=>tr(r.name,r)).join('')+'</tbody><tfoot>'+tr('Total',total)+'</tfoot></table></div>'+(total.missingCustomers?'<p class="mini">* Parcial: há venda sem "novos clientes" informado. O CAC mostrado é o valor máximo.</p>':'')
}
function analysis(rows){
 return keys.map(key=>{
 const rs=sorted(rows,key),[title,question,sub]=titleDesc[key];
 let highlight='',body='',leg='';
 if(rs.length){
  if(key==='channel'){
   const max=Math.max(1,...rs.flatMap(r=>[r.spend,r.revenue]));const top=rs.slice().sort((a,b)=>b.revenue-a.revenue)[0];
   highlight='<small>Maior receita</small><span>'+esc(top.name)+'</span><strong>'+brl(top.revenue)+'</strong>';
   body=rs.map(r=>item(r.name,bar('Investimento',r.spend,max,'gold')+bar('Receita',r.revenue,max))).join('');
   leg=legend([['#c59b57','Investimento'],['#137d70','Receita']]);
  }else if(key==='product'){
   const max=Math.max(1,...rs.map(r=>r.revenue)),top=rs[0];
   highlight='<small>Maior receita</small><span>'+esc(top.name)+'</span><strong>'+brl(top.revenue)+'</strong>';
   body=rs.map(r=>item(r.name+' · '+brl(r.revenue),'<div class="analysis-stack">'+[[r.sessionRev,'#137d70'],[r.productRev,'#507d9e']].map(([v,c])=>'<i style="width:'+percentWidth(v,max)+'%;background:'+c+'"></i>').join('')+'</div><div class="analysis-segments"><span>Sessão <b>'+brl(r.sessionRev)+'</b></span><span>Produto <b>'+brl(r.productRev)+'</b></span></div>')).join('');
   leg=legend([['#137d70','Receita sessão'],['#507d9e','Receita produto']]);
  }else if(key==='campaign'){
   const max=Math.max(1,...rs.map(r=>Math.abs(r.result))),top=rs[0];
   highlight='<small>Maior saldo após mídia</small><span>'+esc(top.name)+'</span><strong style="color:'+(top.result<0?'#a64040':'#146b5b')+'">'+brl(top.result)+'</strong>';
   body=rs.map(r=>item(r.name,'<div class="analysis-bar-row"><span>Saldo</span><div class="analysis-track"><i class="analysis-zero"></i><i class="analysis-fill '+(r.result<0?'red':'')+'" style="position:absolute;left:'+(r.result<0?50-50*Math.abs(r.result)/max:50)+'%;width:'+50*Math.abs(r.result)/max+'%"></i></div><span class="analysis-bar-value" style="color:'+(r.result<0?'#a64040':'#146b5b')+'">'+brl(r.result)+'</span></div>')).join('');
   leg=legend([['#ba5958','Negativo'],['#137d70','Positivo']]);
  }else{
   const max=Math.max(1.2,...rs.map(r=>r.roas??0)),top=rs.find(r=>r.roas!==null);
   highlight=top?'<small>Maior retorno por real</small><span>'+esc(top.name)+'</span><strong>'+mult(top.roas)+'</strong>':'<small>ROAS indisponível</small><span>Sem investimento informado</span>';
   body=rs.map(r=>item(r.name,r.roas===null?'<div class="mini">ROAS indefinido (sem investimento)</div>':bar('ROAS',r.roas,max,r.roas<1?'red':'',mult,1))).join('');
   leg=legend([['#ba5958','Abaixo de 1x'],['#137d70','1x ou mais'],['#805f2e','Equilíbrio de mídia: 1x']]);
  }
 }
 return '<article class="card analysis-card"><header><h2>'+title+'</h2><p class="analysis-question"><b>'+question+'</b><br>'+sub+'</p></header>'+(rs.length?'<div class="analysis-highlight">'+highlight+'</div>'+leg+'<div class="analysis-bars">'+body+'</div><button type="button" class="btn small analysis-open" data-detail="'+key+'">Ver dados detalhados ('+rs.length+')</button><div class="report-print-only">'+detailTable(key,rs,M.stats(rows))+'</div>':'<div class="empty">Nenhum lançamento no filtro selecionado.</div>')+'</article>'
 }).join('');
}
/* XLSX: Office Open XML com ZIP sem compressão, células numéricas e sem fórmulas externas. */
const enc=new TextEncoder(),xml=v=>esc(String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''));
const C={money:2,pct:3,ratio:4,number:5,date:6,wrap:7};
const column=i=>{let a='';for(;i>0;i=Math.floor((i-1)/26))a=String.fromCharCode(65+(i-1)%26)+a;return a};
const hdr='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const mainNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkgNS='http://schemas.openxmlformats.org/package/2006/relationships';
const typeNS='http://schemas.openxmlformats.org/package/2006/content-types';
const styles=hdr+'<styleSheet xmlns="'+mainNS+'"><numFmts count="5"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="0.0%"/><numFmt numFmtId="166" formatCode="0.00&quot;x&quot;"/><numFmt numFmtId="167" formatCode="#,##0"/><numFmt numFmtId="168" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF146D62"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>'+[164,165,166,167,168].map(i=>'<xf numFmtId="'+i+'" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>').join('')+'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
function cell(r,c,v,kind,isHeader){
 const pos=column(c)+r,st=isHeader?1:C[kind]||0;
 if(v===null||v===undefined||v==='')return '<c r="'+pos+'" s="'+st+'"/>';
 if(kind==='date'&&!isHeader&&/^\d{4}-\d{2}-\d{2}$/.test(v)){const d=Date.parse(v+'T00:00:00Z');if(Number.isFinite(d))return '<c r="'+pos+'" s="6"><v>'+((d-Date.UTC(1899,11,30))/86400000)+'</v></c>'}
 if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+pos+'" s="'+st+'"><v>'+v+'</v></c>';
 return '<c r="'+pos+'" s="'+st+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'
}
function worksheet(sheet){
 const columns=sheet.columns,rows=sheet.rows,range='A1:'+column(columns.length)+Math.max(1,rows.length+1);
 const sizes=columns.map(([l,k],i)=>{let width=Math.max(12,l.length+3,...rows.slice(0,100).map(r=>k==='text'||!k?String(r[i]??'').length+2:16));return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(sheet.wrap?95:55,width)+'" customWidth="1"/>'}).join('');
 return hdr+'<worksheet xmlns="'+mainNS+'"><dimension ref="'+range+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+sizes+'</cols><sheetData><row r="1">'+columns.map(([l],i)=>cell(1,i+1,l,'text',true)).join('')+'</row>'+rows.map((r,i)=>'<row r="'+(i+2)+'">'+columns.map(([l,k],j)=>cell(i+2,j+1,r[j],sheet.wrap?'wrap':k,false)).join('')+'</row>').join('')+'</sheetData>'+(sheet.wrap?'':'<autoFilter ref="'+range+'"/>')+(sheet.validations||'')+'</worksheet>'
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0});
function crc(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){
 let loc=[],central=[],offset=0,centralSize=0;
 const header=(size)=>{const b=new Uint8Array(size);return [b,new DataView(b.buffer)]};
 for(const [name,txt] of files){const fn=enc.encode(name),b=enc.encode(txt),sum=crc(b),[h,d]=header(30),[ch,cd]=header(46);
 d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint16(6,0x800,true);d.setUint32(14,sum,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,fn.length,true);
 cd.setUint32(0,0x02014b50,true);cd.setUint16(4,20,true);cd.setUint16(6,20,true);cd.setUint16(8,0x800,true);cd.setUint32(16,sum,true);cd.setUint32(20,b.length,true);cd.setUint32(24,b.length,true);cd.setUint16(28,fn.length,true);cd.setUint32(42,offset,true);
 loc.push(h,fn,b);central.push(ch,fn);offset+=h.length+fn.length+b.length;centralSize+=ch.length+fn.length;
 }
 const [e,d]=header(22);d.setUint32(0,0x06054b50,true);d.setUint16(8,files.length,true);d.setUint16(10,files.length,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);
 return new Blob([...loc,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function xlsx(sheets){
 const names=sheets.map(s=>s.name),files=[
 ['[Content_Types].xml',hdr+'<Types xmlns="'+typeNS+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
 ['_rels/.rels',hdr+'<Relationships xmlns="'+pkgNS+'"><Relationship Id="rId1" Type="'+relNS+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
 ['xl/workbook.xml',hdr+'<workbook xmlns="'+mainNS+'" xmlns:r="'+relNS+'"><sheets>'+names.map((n,i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
 ['xl/_rels/workbook.xml.rels',hdr+'<Relationships xmlns="'+pkgNS+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+relNS+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(names.length+1)+'" Type="'+relNS+'/styles" Target="styles.xml"/></Relationships>'],
 ['xl/styles.xml',styles],
 ...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',worksheet(s)])
 ];return zip(files);
}
root.OmniReports={titleDesc,detailTable,analysis,groups,sorted,xlsx};
})(typeof window==='undefined'?globalThis:window);
