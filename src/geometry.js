// Local metric grid of the offline background. The original coordinates stay intact.
const xy=([lon,lat])=>[(lon-37.757)*62800,(55.706-lat)*111310]
const ll=([x,y])=>[37.757+x/62800,55.706-y/111310]
function parseGeometry(s){
 if(!s)return null
 const m=s.trim().match(/^(?:SRID=4326;)?(POINT|POLYGON|MULTIPOLYGON|LINESTRING|MULTILINESTRING)\s*(\(.+\))$/is)
 if(!m)return null
 const type=m[1].toUpperCase()
 try{
  const arr=JSON.parse(m[2].replaceAll('(','[').replaceAll(')',']').replace(/([-+\d.eE]+)\s+([-+\d.eE]+)/g,'[$1,$2]'))
  const check=p=>{if(p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90)throw Error();return xy(p)}
  if(type==='POINT')return arr.length===1?{type,point:check(arr[0])}:null
  const polygon=type.endsWith('POLYGON')
  const rings=type==='MULTIPOLYGON'?arr.flat():type==='LINESTRING'?[arr]:arr
  let path='',xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity
  for(const ring of rings){
   if(ring.length<(polygon?4:2)||polygon&&String(ring[0])!==String(ring.at(-1)))return null
   path+='M'+ring.map(p=>{
    const [x,y]=check(p)
    xmin=Math.min(x,xmin);xmax=Math.max(x,xmax);ymin=Math.min(y,ymin);ymax=Math.max(y,ymax)
    return x.toFixed(4)+','+y.toFixed(4)
   }).join(' ')+(polygon?'Z':'')
  }
  return path?{type,path,polygon,box:[xmin,ymin,xmax,ymax],point:[(xmin+xmax)/2,(ymin+ymax)/2]}:null
 }catch{return null}
}
function locate(r){
 const geom=parseGeometry(r.geo_data),center=parseGeometry(r.geodata_center)
 const point=geom?.type==='POINT'?geom.point:center?.type==='POINT'?center.point:geom?.point
 return {point,path:geom?.path,box:geom?.box,polygon:geom?.polygon,shape:geom?.type||(point?'Центр объекта':'Без локации'),warning:!!r.geo_data&&!geom}
}
function groupBounds(rows){
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
 for(const o of rows)if(o.point){
  const [x,y]=o.point,[x1,y1,x2,y2]=o.box||[x,y,x,y]
  l=Math.min(l,x1,x);r=Math.max(r,x2,x);t=Math.min(t,y1,y);b=Math.max(b,y2,y)
 }
 return l===Infinity?null:[l,t,r,b]
}
