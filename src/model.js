const types={
 container:['Места накопления отходов','#0d9385','bin'],yard:['Дворовые территории','#3767df','yard'],
 storage_place:['Велопарковки','#7951c9','bike'],odh:['Дорожное хозяйство','#d58125','road'],
 building:['Здания','#547392','home'],dts:['Дорожно-тропиночная сеть','#a46238','path'],
 lawn:['Газоны','#73a828','grass'],ozn:['Озеленение','#379959','leaf'],flowers_garden:['Цветники','#d64a85','flower'],
 planar_structure:['Плоскостные сооружения','#9750b9','zone'],stops:['Остановки','#1966bd','bus'],
 little_form:['МАФ и благоустройство','#bc6436','bench'],water_building:['Водоёмы','#0688c4','water'],
 ppi:['Доступная среда','#6e58d6','walk'],ice_rink:['Катки','#3189ae','snow'],
 improvement_object:['Иные объекты благоустройства','#b5587c','zone'],sidewalks:['Тротуары','#7a7772','walk'],
 carriageway:['Проезжие части','#66788e','road'],margin:['Обочины','#93654d','road']
}
const styleOf=k=>Object.hasOwn(types,k)?types[k]:[k,'#3064dc','pin']
function inside(x,y,ring){
 let yes=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes
 }
 return yes
}
function boundaries(data){
 return data.map(([name,x,y,path])=>({name,x,y,path,rings:path.split('M').slice(1).map(s=>s.trim().replace(/Z$/,'').split(/\s+/).map(v=>v.split(',').map(Number)))}))
}
const shortOrg=s=>(s||'').replace(/государственное бюджетное учреждение (?:города Москвы|г\. Москвы)/i,'ГБУ').replaceAll('"','').replace(/[«»]/g,'').trim()
function buildModel(data,regions){
 const roots=new Map(),assignments=new Map(),jobs=new Map()
 for(const l of data.links)assignments.set((l.kind||'')+':'+l.root_id,l)
 for(const j of data.tasks){
  const key=(j.kind||'')+':'+j.root_id
  if(!jobs.has(key))jobs.set(key,[])
  jobs.get(key).push(j)
 }
 const rows=data.objects.map(r=>{
  const loc=locate(r),k=r.kind,[label,color,icon]=styleOf(k)
  const reg=loc.point&&regions.find(d=>d.rings.reduce((a,b)=>a!==inside(...loc.point,b),false))
  const district=(r.district||r.district_list||'').replace(/^муниципальный округ /i,'').split(' (')[0]
  const key=k+':'+r.root_id,other=':'+r.root_id
  const link=assignments.get(key)||assignments.get(other)||{}
  const o={...loc,r,k,color,icon,label,id:r.id,children:[],jobs:[...jobs.get(key)||[],...jobs.get(other)||[]],
   name:r.name||r.address||r.address_text||label+' № '+(r.root_id||r.id),
   district:district||reg?.name,estimated:!district&&!!reg,
   area:r.administrative_area||r.okrug_list||'',inSE:!!reg||/ЮВАО/.test(r.administrative_area||r.okrug_list||''),
   org:link.organization||r.organization,dept:link.oiv||r.oiv||r.department,office:link.uprava||r.uprava,
   mu:link.mu_id||r.mu_id,muName:link.mu_name||r.mu_name}
  if(k==='little_form'&&r.maf_type_level1==='Урна')o.icon='bin'
  if(r.root_id)roots.set(key,roots.has(key)?null:o)
  return o
 })
 for(const o of rows){
  const r=o.r,p=roots.get(r.parent_kind_code+':'+r.parent_root_id)
  if(p&&o!==p){o.parent=p;p.children.push(o)}
 }
 for(const o of rows){
  const seen=new Set([o])
  for(let p=o.parent;p&&!seen.has(p);p=p.parent){
   seen.add(p)
   if(!o.mu&&p.mu){o.mu=p.mu;o.muName=p.muName;o.inherited=true}
   if(!o.point&&!o.area&&p.inSE){o.inSE=true;o.district||=p.district;o.viaParent=true}
  }
 }
 const sections=new Map()
 for(const o of rows)if(o.mu){
  if(!sections.has(o.mu))sections.set(o.mu,{id:o.mu,name:o.muName||'МУ № '+o.mu,rows:[]})
  const m=sections.get(o.mu)
  if(o.muName)m.name=o.muName
  m.rows.push(o)
 }
 for(const m of sections.values())if(m.rows.some(o=>o.inSE))for(const o of m.rows){
  if(!o.point&&!o.area&&!o.inSE){o.inSE=true;o.viaSection=true}
 }
 for(const o of rows)o.search=[o.name,o.id,o.r.root_id,o.r.object_id,o.r.parent_root_id,o.r.parent,o.r.address,o.r.unom,o.label,o.k,o.district,o.mu,o.muName,o.org,o.office,o.dept].join(' ').toLowerCase()
 return {rows,sections,byId:new Map(rows.map(o=>[o.id,o]))}
}
