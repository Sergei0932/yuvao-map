// Pick separated street segments in residential neighbourhoods. Run from the project root.
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib')
const mapLayer=name=>JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync('data/'+name+'.js','utf8').split("'")[1],'base64')))
vm.runInThisContext(fs.readFileSync('src/model.js','utf8'))
const areas=boundaries(mapLayer('districts')),streets=mapLayer('streets')
const homes=streets.filter(a=>a[0]==='house'&&a[1]==='apartments')
const segments=[]
for(const [kind,type,,,box,path,name] of streets){
 if(kind!=='road'||!name||!/^(residential|tertiary|secondary|living_street|unclassified)$/.test(type))continue
 const pts=path.slice(1).trim().split(/\s+/).map(s=>s.split(',').map(Number))
 for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
  const [a,b]=pts[i],[c,d]=pts[j],len=Math.hypot(c-a,d-b)
  if(len>330&&j>i+1)break
  if(len<98)continue
  const dx=(c-a)/len,dy=(d-b)/len,x=(a+c)/2,y=(b+d)/2
  if(pts.slice(i+1,j).some(([p,q])=>Math.abs((p-a)*dy-(q-b)*dx)>4))continue
  const close=homes.filter(h=>Math.abs(h[2]-x)<165&&Math.abs(h[3]-y)<165)
  const score=Math.min(210,len)/40+close.length+(type==='residential'?2:0)
  segments.push({x,y,dx,dy,name,score,len})
 }
}
segments.sort((a,b)=>b.score-a.score)
const chosen=[]
for(const area of areas){
 const candidates=segments.filter(({x,y,dx,dy})=>{
  if(Math.abs(x-area.x)>5800||Math.abs(y-area.y)>5800)return false
  return [[0,0],[100,100],[100,-100],[-100,100],[-100,-100],[100,0],[-100,0],[0,100],[0,-100]].every(([u,v])=>
    area.rings.reduce((a,r)=>a!==inside(x+dx*u-dy*v,y+dy*u+dx*v,r),false))
 })
 const picks=[]
 for(const spacing of [1200,850,590,350])for(const s of candidates){
  if(picks.length===3)break
  if([...picks,...chosen].some(t=>Math.hypot(t.x-s.x,t.y-s.y)<spacing))continue
  if(spacing>590&&picks.some(t=>t.name===s.name))continue
  picks.push({...s,area:area.name})
 }
 if(picks.length!==3)throw Error('Insufficient anchors in '+area.name)
 chosen.push(...picks)
 console.log(area.name,picks.map(t=>t.name).join(' / '))
}
const points=chosen.map(s=>[s.area,s.name,+s.x.toFixed(2),+s.y.toFixed(2),+Math.atan2(s.dy,s.dx).toFixed(6),Math.min(96,Math.round(s.len/2))])
fs.writeFileSync('data/anchors.js','const anchors=[\n'+points.map(p=>' '+JSON.stringify(p)).join(',\n')+'\n]\n')
