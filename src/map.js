const $=id=>document.getElementById(id)
const camera={x:1700,y:500,s:.045}
const canvas=$('canvas'),ctx=canvas.getContext('2d'),view=$('view')
let cachedBase=null,cachedKey=''
let drawPending=false,showDistricts=true,showShapes=true,showMU=true,showOrg=true,hovered=null
const size=()=>[view.clientWidth,view.clientHeight]
const zoomLevel=()=>Math.log2(camera.s*88200)
function requestDraw(){
 if(!drawPending){drawPending=true;requestAnimationFrame(draw)}
}
function move(x,y,s){
 Object.assign(camera,{x,y,s:Math.max(.002,Math.min(s,12))})
 if(ym)ym.setCenter(ll([x,y]).reverse(),Math.max(7,Math.min(20,Math.round(zoomLevel()))),{duration:0})
 requestDraw()
}
function zoom(factor,u,v){
 if(ym){ym.setZoom(ym.getZoom()+Math.sign(factor-1));return}
 const [w,h]=size(),{x,y,s}=camera,next=Math.max(.002,Math.min(s*factor,12))
 move(x+((u??w/2)-w/2)*(1/s-1/next),y+((v??h/2)-h/2)*(1/s-1/next),next)
}
function fit(rows,whole=false,max=3.5){
 const bounds=whole?[-7100,-8000,13500,9200]:groupBounds(rows)
 if(!bounds)return
 const [l,t,r,b]=bounds,[w,h]=size()
 move((l+r)/2,(t+b)/2,Math.min(max,(w*.83)/Math.max(r-l,1),(h*.77)/Math.max(b-t,1)))
}
function cluster(rows,project,s){
 // Screen-space groups subdivide automatically. Coincident points open as a list.
 const buckets=new Map(),groups=[],radius=s<.08?55:s<.3?46:36
 for(const o of rows){
  if(!o.point)continue
  const [x,y]=project(o.point)
  const a=Math.floor(x/radius),b=Math.floor(y/radius)
  let hit
  for(let u=a-1;u<=a+1&&!hit;u++)for(let v=b-1;v<=b+1&&!hit;v++)
   hit=buckets.get(u+','+v)?.find(g=>Math.hypot(g.x-x,g.y-y)<radius)
  if(hit){
   hit.rows.push(o);hit.x+=(x-hit.x)/hit.rows.length;hit.y+=(y-hit.y)/hit.rows.length
  }else{
   const group={x,y,rows:[o]},key=a+','+b
   groups.push(group)
   if(!buckets.has(key))buckets.set(key,[])
   buckets.get(key).push(group)
  }
 }
 return groups
}
function drawUnion(context,rows,s){
 // Dissolve overlapping polygons visually without spanning gaps or holes.
 const mask=document.createElement('canvas')
 mask.width=canvas.width;mask.height=canvas.height
 const c=mask.getContext('2d')
 c.setTransform(context.getTransform());c.fillStyle='#4264da';c.strokeStyle='#294dc9';c.lineWidth=4/s
 const parts=rows.filter(o=>o.polygon).map(o=>o.drawPath??=new Path2D(o.path))
 for(const p of parts)c.stroke(p)
 c.globalCompositeOperation='destination-out'
 for(const p of parts)c.fill(p,'evenodd')
 c.globalCompositeOperation='destination-over';c.globalAlpha=.13
 for(const p of parts)c.fill(p,'evenodd')
 context.save();context.resetTransform();context.drawImage(mask,0,0);context.restore()
}
function draw(){
 drawPending=false
 const [w,h]=size(),dpr=Math.min(window.devicePixelRatio||1,2)
 if(!w||!h)return
 if(ym)syncCamera()
 const {x,y,s}=camera,sy=ym?camera.sy:s
 const project=([a,b])=>[w/2+(a-x)*s,h/2+(b-y)*sy]
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h)
 ctx.save();ctx.translate(w/2,h/2);ctx.scale(s,sy);ctx.translate(-x,-y)
 if(!ym){
  const key=[w,h,dpr,s,x,y,base.length].join(',')
  if(cachedKey!==key){
   cachedBase=document.createElement('canvas')
   cachedBase.width=canvas.width;cachedBase.height=canvas.height
   const c=cachedBase.getContext('2d')
   c.setTransform(ctx.getTransform())
   drawBase(c,s,x,y,w,h);cachedKey=key
  }
  ctx.save();ctx.resetTransform();ctx.drawImage(cachedBase,0,0);ctx.restore()
  $('attribution').lastChild.textContent=(x< -8600||x>13800||y< -8500||y>9600)?' · Вне схемы ЮВАО. Доступны Яндекс Карты':' · Схема ЮВАО'
 }
 if(showDistricts&&s>.016)for(const d of regions){
  const p=d.drawPath??=new Path2D(d.path)
  ctx.strokeStyle=state.district===d.name?'#265ef5':'#6385acaa'
  ctx.lineWidth=(state.district===d.name?2.3:1.15)/s
  if(state.district===d.name){ctx.fillStyle='#367bff12';ctx.fill(p,'evenodd')}
  ctx.setLineDash([5/s,4/s]);ctx.stroke(p);ctx.setLineDash([])
 }
 const rows=filtered.filter(o=>o.point)
 const sectionView=state.mu&&model.sections.get(state.mu)
 if(showMU&&(s>.12||sectionView))for(const m of sectionView?[sectionView]:model.sections.values()){
  if(m.rows.some(o=>rows.includes(o)))drawUnion(ctx,m.rows,s)
 }
 for(const o of rows){
  const focus=o===selected||o===hovered
  if(!o.path||!focus&&(!showShapes||s<.15))continue
  if(o.box&&(o.box[0]>x+w/2/s||o.box[2]<x-w/2/s||o.box[1]>y+h/2/sy||o.box[3]<y-h/2/sy))continue
  const p=o.drawPath??=new Path2D(o.path)
  ctx.fillStyle=o.color+(focus?'75':'3b');ctx.strokeStyle=focus?'#142d60':o.color;ctx.lineWidth=(focus?3:1.8)/s
  if(o.polygon)ctx.fill(p,'evenodd')
  ctx.stroke(p)
 }
 ctx.restore()
 const pins=$('pins'),frag=document.createDocumentFragment()
 function pin(x,y,cls,content,title,click){
  if(x<-50||y<-50||x>w+50||y>h+50)return
  const b=document.createElement('button')
  b.className=cls;b.style.left=x+'px';b.style.top=y+'px';b.innerHTML=content;b.title=title;b.setAttribute('aria-label',title)
  b.onclick=click;frag.appendChild(b);return b
 }
 const groups=cluster(rows,project,s)
 if(showDistricts&&s>.022&&s<.21)for(const d of regions){
  const [a,b]=project([d.x,d.y])
  const width=6.7*d.name.length+15
  const off=[0,32,-32,54,-54].find(dy=>!groups.some(g=>Math.abs(a-g.x)<width/2+21&&Math.abs(b+dy-g.y)<30))
  if(off!=null)pin(a,b+off,'areaLabel',esc(d.name),d.name,()=>chooseDistrict(d.name))
 }
 for(const g of groups){
  const {x:a,y:b,rows:members}=g,n=members.length
  const active=members.includes(selected)||members.includes(hovered)
  const o=members[0],cls=(n>1?'cluster':'marker')+(active?' active':'')
  const el=pin(a,b,cls,n>1?fmt(n):svg(o.icon,18),n>1?'Объектов в группе · '+fmt(n):o.name,()=>{
   if(n===1)return openObject(o)
   const distinct=new Set(members.map(o=>o.point.join(',')))
   if(distinct.size===1||s>=8)return showGroup(members,'Объекты в одной точке')
   const saved=camera.s
   fit(members,false,11)
   if(camera.s<=saved*1.1)move(x+(a-w/2)/s,y+(b-h/2)/sy,saved*2.6)
  })
  if(el)el.style.setProperty('--pin',n>1?'#275edb':o.color)
 }
 if(showOrg&&s>=.065&&s<.32&&!state.mu&&!state.org){
  const occupied=[]
  for(const [org,total] of countBy(rows,'org')){
   const candidates=rows.filter(o=>o.org===org).map(o=>project(o.point))
   for(const [a,b] of candidates){
    const c=b-43
    if(a<120||a>w-120||c<40||c>h-40||occupied.some(([u,v])=>Math.abs(u-a)<234&&Math.abs(v-c)<36)||groups.some(g=>Math.abs(g.x-a)<128&&Math.abs(g.y-c)<35))continue
    occupied.push([a,c])
    pin(a,c,'orgLabel',svg('org',15)+'<span>'+esc(shortOrg(org))+'</span><b>'+total+'</b>',org,()=>openOrg(org))
    break
   }
  }
 }
 if(s>.08&&!state.mu&&showMU)for(const m of model.sections.values()){
  const b=groupBounds(m.rows.filter(o=>rows.includes(o)))
  if(b){const [u,v]=project([(b[0]+b[2])/2,b[1]]);pin(u,v-27,'muLabel',esc(m.name),m.name,()=>openMU(m.id))}
 }
 pins.replaceChildren(frag)
 const dist=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000,20000,50000].filter(n=>n*s<=108).at(-1)||1
 $('scale').style.width=dist*s+'px';$('scale').textContent=dist>=1000?dist/1000+' км':dist+' м'
 $('scale').hidden=!!ym
}
let pointer=null
canvas.onpointerdown=e=>{
 if(ym)return
 canvas.setPointerCapture(e.pointerId)
 pointer={x:e.clientX,y:e.clientY,a:camera.x,b:camera.y}
}
canvas.onpointermove=e=>{
 if(pointer)move(pointer.a-(e.clientX-pointer.x)/camera.s,pointer.b-(e.clientY-pointer.y)/camera.s,camera.s)
}
canvas.onpointerup=e=>{
 if(pointer&&Math.hypot(pointer.x-e.clientX,pointer.y-e.clientY)<4){
  const [w,h]=size(),{x,y,s}=camera
  ctx.save();ctx.resetTransform()
  const hits=filtered.filter(o=>o.drawPath&&o.polygon&&(o===selected||showShapes&&s>=.15)&&ctx.isPointInPath(o.drawPath,(e.offsetX-w/2)/s+x,(e.offsetY-h/2)/s+y,'evenodd'))
  ctx.restore()
  if(hits.length===1)openObject(hits[0]);else if(hits.length)showGroup(hits,'Объекты под курсором')
 }
 pointer=null
}
canvas.onpointercancel=()=>pointer=null
view.addEventListener('wheel',e=>{
 if(ym||$('layers').contains(e.target))return
 e.preventDefault()
 const b=view.getBoundingClientRect()
 zoom(Math.pow(2,Math.max(-1,Math.min(1,-e.deltaY*.006))),e.clientX-b.left,e.clientY-b.top)
},{passive:false})
$('plus').onclick=()=>zoom(1.7)
$('minus').onclick=()=>zoom(1/1.7)
$('fit').onclick=()=>fit(filtered)
new ResizeObserver(()=>{if(ym)ym.container.fitToViewport();requestDraw()}).observe(view)
