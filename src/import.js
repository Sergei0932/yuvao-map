// Local-only XLSX reader. Central directory lets us skip styles, images and macros.
async function inflate(bytes,format='gzip'){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format))
 return new Response(stream).text()
}
async function unpack(data){
 return JSON.parse(await inflate(Uint8Array.from(atob(data),c=>c.charCodeAt(0))))
}
async function workbook(file){
 const bytes=await file.arrayBuffer(), view=new DataView(bytes)
 const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true), utf=new TextDecoder()
 let tail=bytes.byteLength-22
 while(tail>=0 && u32(tail)!==0x06054b50)tail--
 if(tail<0)throw Error('Не удалось открыть '+file.name)
 const entries=new Map()
 for(let i=0,p=u32(tail+16);i<u16(tail+10);i++){
  if(u32(p)!==0x02014b50)throw Error('Повреждённый архив')
  const name=utf.decode(bytes.slice(p+46,p+46+u16(p+28)))
  entries.set(name,p)
  p+=46+u16(p+28)+u16(p+30)+u16(p+32)
 }
 async function xml(name){
  const pos=entries.get(name)
  if(pos==null)return null
  const head=u32(pos+42), start=head+30+u16(head+26)+u16(head+28)
  if(u32(pos+24)>150000000)throw Error('Слишком большой лист')
  const data=bytes.slice(start,start+u32(pos+20))
  const s=u16(pos+10)===0?utf.decode(data):await inflate(data,'deflate-raw')
  const document=new DOMParser().parseFromString(s,'application/xml')
  if(document.querySelector('parsererror'))throw Error('Ошибка XML в '+file.name)
  return document
 }
 const strings=Array.from((await xml('xl/sharedStrings.xml'))?.getElementsByTagName('si')||[],e=>e.textContent)
 const sheet=await xml('xl/worksheets/sheet1.xml')
 if(!sheet)throw Error('Нет первого листа в '+file.name)
 const keys={}, rows=[]
 for(const row of sheet.getElementsByTagName('row')){
  const item={}
  for(const cell of row.children){
   const col=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]
   if(!col||col.length>2)continue
   const type=cell.getAttribute('t'), v=cell.getElementsByTagName('v')[0]?.textContent
   const val=type==='s'?strings[+v]:type==='inlineStr'?cell.textContent:v
   if(row.getAttribute('r')==='1')keys[col]=val?.trim()
   else if(val && /^[a-z_0-9]+$/.test(keys[col]||''))item[keys[col]]=val
  }
  if(Object.keys(item).length)rows.push(item)
 }
 const columns=Object.values(keys)
 if(columns.includes('kind') && columns.includes('id') && !columns.includes('task_id') && (columns.includes('geo_data')||!columns.includes('mu_id')))return {objects:rows.map(clean)}
 if(columns.includes('mu_id')&&columns.includes('root_id'))return {links:rows}
 if(columns.includes('task_id')&&columns.includes('root_id'))return {tasks:rows}
 throw Error('Нет ожидаемых столбцов в '+file.name)
}
function clean(r){
 const out={}
 for(const k of 'id root_id object_id name parent parent_root_id parent_kind_code address address_text unom administrative_area district department organization geo_data geodata_center section subsection mu_id mu_name uprava oiv'.split(' ')){
  if(r[k])out[k]=String(r[k]).trim()
 }
 out.kind=r.kind?.split(/\s/)[0]||'other'
 let attrs=r.attributes||''
 if(r.geodata_center==='SRID=4326' && /^POINT\s*\(/i.test(attrs)){
  out.geodata_center+=';'+attrs
  attrs=r.calc_attributes||''
  out.department=/ОИВ/i.test(r.grbs)?r.grbs:''
 }
 for(const k of ['okrug_list','district_list','maf_type_level1','total_area','area','quantity','routes','floor_qty','distance','planar_structure_type']){
  const val=attrs.match(new RegExp("['\"]"+k+"['\"]\\s*:\\s*(?:['\"]([^'\"]+)['\"]|([0-9.]+))"))
  if(val)out[k]=val[1]||val[2]
 }
 return out
}
function mergeData(old,add){
 const result={}
 for(const [table,id] of [['objects','id'],['links','root_id'],['tasks','task_id']]){
  const m=new Map()
  for(const row of [...(old[table]||[]),...(add[table]||[])]){
   if(row[id])m.set(table==='links'?(row.kind||'')+':'+row[id]:row[id],row)
  }
  result[table]=Array.from(m.values())
 }
 return result
}
