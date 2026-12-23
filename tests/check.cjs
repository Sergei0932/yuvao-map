const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
global.window=global
for(const f of ['data/anchors','data/districts','src/base-data','src/geometry','src/model','src/scenario'])
 vm.runInThisContext(fs.readFileSync(f+'.js','utf8'))
async function test(){
 const regions=boundaries(await unpack(districts))
 const generated=scenario(anchors),model=buildModel(generated,regions)
 assert.deepEqual(generated,scenario(anchors))
 assert.equal(model.sections.size,36)
 assert.equal(new Set(model.rows.map(o=>o.district)).size,12)
 assert.equal(new Set(model.rows.map(o=>o.org)).size,12)
 assert.equal(new Set(model.rows.map(o=>o.k)).size,19)
 for(const key of ['id','object_id','root_id'])assert.equal(new Set(model.rows.map(o=>o.r[key])).size,model.rows.length)
 for(const o of model.rows){
  assert(o.org&&o.mu&&o.dept&&o.office&&o.inSE)
  if(o.r.parent_root_id)assert(o.parent&&o.parent.mu===o.mu)
  assert(!o.warning)
  if(o.point){
   const reg=regions.find(d=>d.name===o.district)
   assert(reg.rings.reduce((a,r)=>a!==inside(...o.point,r),false),o.r.name)
   assert(o.r.geo_data.startsWith('SRID=4326;'))
   assert(o.r.geodata_center.startsWith('SRID=4326;POINT'))
  }else assert(!o.r.address&&!o.r.address_text&&!o.r.geodata_center&&!o.r.geo_data)
 }
 for(const m of model.sections.values()){
  assert(m.rows.some(o=>!o.point&&o.parent)&&m.rows.some(o=>!o.point&&!o.parent))
  assert(m.rows.some(o=>o.jobs.length)&&m.rows.some(o=>!o.jobs.length))
  assert.equal(m.rows.filter(o=>o.k==='yard').length,4)
  m.box=groupBounds(m.rows)
 }
 for(const a of model.sections.values())for(const b of model.sections.values())if(a!==b){
  const [l,t,r,u]=a.box,[x,y,z,w]=b.box
  assert(r<x||l>z||u<y||t>w)
 }
 assert.equal(model.rows.flatMap(o=>o.jobs).length,generated.tasks.length)
 assert(!parseGeometry('SRID=3857;POINT (37 55)'))
 assert(!parseGeometry('POLYGON ((37 55,38 55,38 56,37 56))'))
 assert(!locate({address:'Адрес'}).point)
 console.log('Объектов',model.rows.length,'на карте',model.rows.filter(o=>o.point).length,
  'без локации',model.rows.filter(o=>!o.point).length,'заданий',generated.tasks.length)
}
test().catch(error=>{console.error(error);process.exitCode=1})
