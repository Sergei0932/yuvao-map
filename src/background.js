let base=[],regions=[],ym=null
function drawBase(ctx,s,cx,cy,w,h){
 const vw=w/(2*s),vh=h/(2*s)
 const visible=([l,t,r,b])=>l<=cx+vw&&t<=cy+vh&&r>=cx-vw&&b>=cy-vh
 const labels=[],roads=[],seen=new Set()
 ctx.lineJoin=ctx.lineCap='round'
 const fills={park:'#cde8c6',green:'#c3e4c4',grass:'#d1eac9',water:'#a7d6f5',house:'#e2ded9',parking:'#e6e5e2'}
 for(const row of base){
  const [type,kind,x,y,box,d,name]=row
  if(type==='metro'||!d||!visible(box))continue
  if((type==='house'||type==='parking')&&s<.115||['sidewalk','path','drive'].includes(type)&&s<.23)continue
  if(type==='grass'&&s<.09&&(box[2]-box[0])<150)continue
  let major=/primary|secondary|trunk|motorway/.test(kind)
  if(type==='road'&&!major&&s<.075&&!kind.includes('tertiary'))continue
  const p=row.path??=new Path2D(d)
  if(fills[type]){
   ctx.fillStyle=fills[type];ctx.fill(p,'evenodd')
   if(type==='house'&&s>.6){ctx.lineWidth=.85/s;ctx.strokeStyle='#c9c4bd';ctx.stroke(p)}
   if(type==='house'&&s>1.3&&name)labels.push([x,y,String(name),10,'#7c7982'])
  }else if(type==='road'||type==='drive'){
   const width=major?Math.max(2.8,11*s):Math.max(1.3,5*s)
   roads.push([p,width,major])
   if(name&&s>(major?.095:.47)&&!seen.has(name)&&Math.abs(x-cx)<vw*.92&&Math.abs(y-cy)<vh*.93){
    labels.push([x,y,name,major?12:11,'#777e8a']);seen.add(name)
   }
  }else{
   ctx.lineWidth=Math.max(.85/s,1.3);ctx.strokeStyle=type==='stream'?'#9bc7ea':type==='rail'||type==='tram'?'#c9c7c1':'#fff'
   ctx.stroke(p)
  }
 }
 for(const edge of [true,false])for(const [p,width,major] of roads){
  ctx.strokeStyle=edge?'#dbd9d4':major?'#fff5cd':'white';ctx.lineWidth=(width+(edge?1.5:0))/s;ctx.stroke(p)
 }
 const boxes=[]
 function label(x,y,name,sz,ink,weight=500){
  const u=(x-cx)*s,v=(y-cy)*s
  ctx.font=weight+' '+sz+'px Arial'
  const half=ctx.measureText(name).width/2
  if(boxes.some(([a,b,r])=>Math.abs(a-u)<r+half+8&&Math.abs(b-v)<18))return
  boxes.push([u,v,half])
  ctx.save();ctx.translate(x,y);ctx.scale(1/s,1/s);ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.strokeStyle='#ffffffed';ctx.lineWidth=3.5;ctx.strokeText(name,0,0);ctx.fillStyle=ink;ctx.fillText(name,0,0);ctx.restore()
 }
 for(const row of base)if(row[0]==='metro'&&s>.15)label(row[2],row[3],'Ⓜ '+row[6],12,'#8e5861',600)
 for(const l of labels)label(...l)
}
async function setYandex(key){
 if(!key)return
 if(!window.ymaps)await new Promise((ok,fail)=>{
  const tag=document.createElement('script')
  tag.src='https://api-maps.yandex.ru/2.1/?lang=ru_RU&apikey='+encodeURIComponent(key)
  tag.onload=ok;tag.onerror=fail
  document.head.append(tag)
  setTimeout(()=>fail(Error('Таймаут подключения')),15000)
 })
 await new Promise((ok,fail)=>{ymaps.ready(ok,fail);setTimeout(fail,15000)})
 if(ym)ym.destroy()
 ym=new ymaps.Map('ya',{center:ll([camera.x,camera.y]).reverse(),zoom:Math.round(zoomLevel()),controls:[]},{suppressMapOpenBlock:false})
 ym.events.add(['boundschange','actiontick','actionend','sizechange'],()=>requestDraw())
 $('view').classList.add('online')
 $('attribution').hidden=true
 $('provider').querySelector('span').textContent='Яндекс Карты'
 ym.container.fitToViewport()
 requestDraw()
}
function localMap(){
 if(ym){ym.destroy();ym=null}
 $('view').classList.remove('online')
 $('attribution').hidden=false
 $('provider').querySelector('span').textContent='Подложка'
 requestDraw()
}
function syncCamera(){
 const [lat,lon]=ym.getCenter()
 const [x,y]=xy([lon,lat])
 const proj=ym.options.get('projection'),z=ym.getZoom()
 const [u,v]=proj.toGlobalPixels([lat,lon],z)
 const [u1]=proj.toGlobalPixels([lat,lon+.001],z)
 const [,v1]=proj.toGlobalPixels([lat-.001,lon],z)
 Object.assign(camera,{x,y,s:(u1-u)/62.8,sy:(v1-v)/111.31})
}
