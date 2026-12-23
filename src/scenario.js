// Each anchor supplies only the street orientation and district. All operational
// features, their relations and work orders are generated in this module.
function scenario(points){
 const objects=[],links=[],tasks=[]
 const coords=p=>ll(p).map(n=>n.toFixed(9)).join(' ')
 const point=p=>'SRID=4326;POINT ('+coords(p)+')'
 const ring=ps=>'('+[...ps,ps[0]].map(coords).join(', ')+')'
 const surface=ps=>Math.abs(ps.reduce((n,[x,y],i)=>{const [u,v]=ps[(i+1)%ps.length];return n+x*v-y*u},0))/2
 const mean=ps=>[0,1].map(i=>ps.reduce((s,p)=>s+p[i],0)/ps.length)
 const box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
 const job=(o,title,status='Назначено')=>tasks.push({task_id:String(81000000+tasks.length),root_id:o.root_id,kind:o.kind,title,status})
 for(const [index,[district,street,x,y,angle,width]] of points.entries()){
  const seq=index+1,unit=String(seq).padStart(2,'0')
  const org='ГБУ «Городской сервис · '+district+'»'
  const meta={oiv:'Префектура ЮВАО',uprava:'Управа района '+district,organization:org}
  const link={mu_id:'MU-'+unit,mu_name:'МУ № '+unit,...meta}
  const cos=Math.cos(angle),sin=Math.sin(angle)
  const pos=([u,v])=>[x+cos*u-sin*v,y+sin*u+cos*v]
  function add(kind,name,geo,parent,extra={}){
   const key=seq*1000+local++
   const r={kind,id:String(61000000+key),root_id:String(7100000000+key),object_id:String(8100000000+key),
    name,administrative_area:'ЮВАО',district,...meta,...extra}
   if(parent)Object.assign(r,{parent_kind_code:parent.kind,parent_root_id:parent.root_id,parent:parent.name})
   else links.push({root_id:r.root_id,kind,...link})
   if(geo){
    const center=geo.center||mean(geo.parts[0])
    r.geodata_center=point(center)
    if(!geo.parts)r.geo_data=r.geodata_center
    else{
     const parts=geo.parts.map(ps=>'('+ring(ps)+')')
     r.geo_data='SRID=4326;'+(parts.length===1?'POLYGON '+parts[0]:'MULTIPOLYGON ('+parts.join(', ')+')')
     r.total_area=geo.parts.reduce((n,ps)=>n+surface(ps),0).toFixed(2)
    }
    r.address_text=r.address||street
   }
   objects.push(r);return r
  }
  let local=1
  const road=add('odh',street+' · отрезок '+unit,{parts:[box(-width,-10,width*2,20).map(pos)]},null,{distance:String(2*width)})
  add('carriageway','Проезжая часть',null,road,{distance:String(2*width),area:String(16*width)})
  add('sidewalks','Тротуар вдоль улицы',null,road,{distance:String(2*width),area:String(5*width)})
  add('margin','Обочина',null,road,{distance:String(2*width)})
  const stop=add('stops','Остановка «Квартал '+unit+'»',{parts:[box(-width*.65,5,16,4).map(pos)]},road,{routes:String(300+seq)+', '+String(500+seq)})
  if(seq%3===0)job(stop,'Очистить остановочную площадку','В работе')
  if(seq%2===0)add('stops','Остановка «Квартал '+unit+'» · обратное направление',null,road)
  for(let i=0;i<4;i++){
   const h=i%2?1:-1,v=i<2?1:-1,no=index*4+i+1
   const depth=75+(seq*13+i*7)%21
   // Offset the common property line on either side of the road.
   const split=width*((seq*7+(v>0?3:12))%19-9)/100
   const mirror=(seq+3*i)%5<2
   const at=([u,z])=>pos([split+(h*width-split)*(mirror?90-u:u)/90,v*(10+z)])
   const shapeAt=([u,z])=>pos([split+(h*width-split)*u/90,v*(10+z)])
   const poly=(ps,center)=>({parts:[ps.map(at)],center:center?at(center):undefined})
   const rect=(...args)=>poly(box(...args))
   const address=street+', двор № '+no
   const yard=add('yard','Двор № '+no,{parts:[[[0,0],[90,0],[90,depth-7],[83,depth],[39,depth],[34,depth-5],[0,depth-5]].map(shapeAt)],center:at([44,31])},null,{address})
   const floor=[9,12,16,17,22][no%5]
   add('building','Жилой корпус '+(i+1),poly(no%3===0?[[8,depth-24],[60,depth-24],[60,depth-12],[8,depth-12]]:[[7,depth-25],[64,depth-25],[64,depth-10],[36,depth-10],[36,depth-13],[7,depth-13]]),yard,{address,floor_qty:String(floor)})
   const mno=add('container','Контейнерная площадка № '+no,rect(5,6,8,5),yard,{address})
   add('dts','Пешеходная дорожка',poly([[18,0],[21,0],[21,21],[32,32],[32,depth-25],[29,depth-25],[29,33],[18,22]],[24,26]),yard)
   add('lawn','Газон у дома',{parts:[box(3,18,11,26).map(at),box(38,40,22,8).map(at)],center:at([49,44])},yard)
   add('flowers_garden','Цветник у входа',poly(no%3===0?Array.from({length:12},(_,k)=>[46+8*Math.cos(k*Math.PI/6),9+4*Math.sin(k*Math.PI/6)]):[[38,5],[58,5],[54,11],[39,13],[35,9]]),yard)
   add('ppi','Понижение бордюра',{center:at([19.5,1])},yard)
   const pitch=rect(50+no%6,16,25+(seq+i)%4,18+no%5)
   const play=add('planar_structure',no%2?'Детская площадка':'Спортивная площадка',pitch,yard,{planar_structure_type:no%2?'Детская':'Спортивная'})
   const bench=add('little_form','Скамейка у подъезда',null,yard,{maf_type_level1:'Скамейка',quantity:String(1+no%3)})
   add('little_form','Урна у площадки',null,yard,{maf_type_level1:'Урна',quantity:'1'})
   if(i===0){
    add('storage_place','Крытая велопарковка',rect(65,4,14,6),yard)
    job(yard,'Проверить качество уборки двора','В работе')
    job(bench,'Закрепить планку спинки')
   }
   if(i===1){
    const garden=add('ozn','Зелёная зона',poly([[63,41],[86,41],[86,depth-15],[70,depth-7],[67,depth-16]]),yard)
    if(seq%3===1)add('water_building','Декоративный пруд',poly([[69,48],[76,44],[83,48],[82,56],[75,59],[70,56]]),garden)
    job(mno,'Проверить состояние ограждения','Выполнено')
   }
   if(i===2){
    add('improvement_object','Площадка для отдыха',rect(66,41,17,13),yard)
    job(play,'Осмотреть покрытие площадки')
   }
   if(i===3&&seq%2===1)add('ice_rink','Сезонный каток',pitch,play)
  }
  // An item attached directly to the section, with no address or parent.
  add('ppi','Тактильный указатель · '+unit,null,null,{quantity:'1'})
 }
 return {objects,links,tasks}
}
