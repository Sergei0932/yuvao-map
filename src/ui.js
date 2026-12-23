const esc=s=>String(s??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';')
const fmt=n=>n.toLocaleString('ru-RU')
const defaults=()=>({query:'',district:'',org:'',mu:'',kinds:new Set(),tab:'map',list:false})
let state=defaults(),model={rows:[],sections:new Map()},filtered=[],selected=null,limit=60,toastTimer
function notify(msg){
 $('notice').textContent=msg;$('notice').hidden=false
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').hidden=true,5000)
}
function btn(action,value,content,cls=''){
 return '<button class="'+cls+'" data-action="'+action+'" data-val="'+esc(value)+'">'+content+'</button>'
}
function opt(value,label,current){
 return '<option value="'+esc(value)+'" '+(current===value?'selected':'')+'>'+esc(label)+'</option>'
}
function rowButton(o){
 const detail=[o.parent?.name||o.district,o.r.root_id||'ID '+o.id].filter(Boolean).join(' · ')
 return btn('object',o.id,'<i style="--c:'+o.color+'">'+svg(o.icon)+'</i><span>'+esc(o.name)+'<small>'+esc(detail)+'</small></span>'+svg('right',16),'item'+(selected===o?' picked':''))
}
function countBy(rows,key){
 const counts=new Map()
 for(const o of rows)if(o[key])counts.set(o[key],(counts.get(o[key])||0)+1)
 return Array.from(counts).sort((a,b)=>b[1]-a[1])
}
function compute(){
 const s=state
 return model.rows.filter(o=>(!s.district||o.district===s.district)&&(!s.org||o.org===s.org)&&(!s.mu||o.mu===s.mu)&&(!s.query||o.search.includes(s.query)))
}
function render(){
 const s=state,all=compute(),subset=all.filter(o=>!s.kinds.size||s.kinds.has(o.k))
 filtered=subset.filter(o=>o.point)
 const lost=subset.filter(o=>!o.point),visible=s.tab==='map'?filtered:lost
 const source=all.filter(o=>!!o.point===(s.tab==='map'))
 $('scope').value=s.district
 $('tabs').innerHTML=btn('tab','map','На карте <b>'+fmt(filtered.length)+'</b>',s.tab==='map'?'on':'')+
 btn('tab','lost','Без локации <b>'+fmt(lost.length)+'</b>',s.tab==='lost'?'on':'')
 const scopeRows=model.rows.filter(o=>(!s.district||s.district===o.district)&&(!s.org||s.org===o.org))
 const orgs=countBy(scopeRows,'org'),mus=countBy(scopeRows,'mu')
 let content=''
 if(s.mu)content+=btn('mu',s.mu,svg('zone')+esc(model.sections.get(s.mu)?.name||s.mu),'chip')
 if(s.org)content+=btn('clearOrg','',esc(shortOrg(s.org))+svg('x'),'chip')
 if(s.district)content+=btn('district','',esc(s.district)+svg('x'),'chip')
 if(s.kinds.size)content+=btn('allKinds','','Сбросить типы '+svg('x',15),'chip')
 const list=s.list||s.query||s.tab==='lost'
 content+='<div class="heading"><h2>'+(list?'Объекты':'Типы объектов')+'</h2>'+btn('list','',svg(list?'filter':'list',16)+(list?'Типы':'Список'),'text')+'</div>'
 if(!visible.length){
  content+='<div class="empty">'+svg('pin',28)+'<h3>Нет подходящих объектов</h3>'+btn('reset','','Сбросить фильтры','text')+'</div>'
 }else if(list){
  content+=visible.slice(0,limit).map(rowButton).join('')
  if(visible.length>limit)content+=btn('more','','Показать ещё '+Math.min(60,visible.length-limit),'more')
 }else{
  content+=countBy(source,'k').map(([k,n])=>{
   const [label,color,icon]=styleOf(k)
   return btn('kind',k,'<i style="--c:'+color+'">'+svg(icon,19)+'</i><span>'+esc(label)+'</span><b>'+fmt(n)+'</b>','item type'+(s.kinds.has(k)?' picked':''))
  }).join('')
 }
 if(!list&&model.rows.length){
  content+='<div class="heading rule"><h2>Подчинённость</h2></div>'
  content+='<label>Организация<select id="org">'+opt('','Все организации',s.org)+orgs.map(([v,n])=>opt(v,shortOrg(v)+' · '+n,s.org)).join('')+'</select></label>'
  content+='<label>Мастер-участок<select id="mu" '+(!mus.length?'disabled':'')+'>'+opt('',mus.length?'Все участки':'Связи не загружены',s.mu)+mus.map(([v,n])=>opt(v,model.sections.get(v).name+' · '+n,s.mu)).join('')+'</select></label>'
 }
 $('body').innerHTML=content
 $('reset').hidden=!(s.district||s.org||s.mu||s.query||s.kinds.size)
 if($('org'))$('org').onchange=e=>{if(e.target.value)openOrg(e.target.value);else{s.org='';s.mu='';refresh()}}
 if($('mu'))$('mu').onchange=e=>{if(e.target.value)openMU(e.target.value);else{s.mu='';refresh()}}
 requestDraw()
}
function refresh(doFit=true){
 closeCard();limit=60;render();$('body').scrollTop=0
 if(doFit)fit(filtered,!state.district&&!state.org&&!state.mu&&!state.query&&!state.kinds.size)
}
function reset(){
 state=defaults();$('query').value='';refresh()
}
function chooseDistrict(name){
 state.mu='';state.org='';state.district=name;state.tab='map';refresh()
 if(name&&!filtered.length){
  const reg=regions.find(r=>r.name===name)
  if(reg)fit(reg.rings.flat().map(point=>({point})))
 }
}
function closeCard(){
 selected=null;hovered=null;$('card').hidden=true;$('card').innerHTML='';requestDraw()
}
function card(label,content){
 $('panel').classList.remove('open')
 $('card').hidden=false
 $('card').innerHTML='<div class="cardTop">'+esc(label)+btn('close','',svg('x',20),'close')+'</div>'+content
 $('card').scrollTop=0
}
function showGroup(rows,label){
 card(label,'<h1>'+fmt(rows.length)+' '+(rows.length===1?'объект':'в группе')+'</h1>'+rows.map(rowButton).join(''))
}
function field(key,val){
 return val?'<div class="field"><small>'+esc(key)+'</small><div>'+esc(val)+'</div></div>':''
}
function openObject(o){
 if(!o)return
 if(o.point)state.tab='map'
 if(o.point&&!filtered.includes(o)){state=defaults();$('query').value=''}
 selected=o;render()
 const r=o.r
 let content='<div class="badge" style="--c:'+o.color+'">'+svg(o.icon)+esc(o.label)+'</div><h1>'+esc(o.name)+'</h1>'
 if(r.address||r.address_text)content+='<p>'+esc(r.address||r.address_text)+'</p>'
 if(!o.point)content+='<p class="warn">Без локации · координаты и адрес не указаны</p>'
 content+='<div class="ids">'+field('ID',o.id)+field('root_id',r.root_id)+field('object_id',r.object_id)+'</div>'
 content+='<h3>Подчинённость</h3><div class="chain">'+btn('tree','',esc(o.dept),'text')+
 btn('office',o.district,esc(o.office),'text')+(o.org?btn('org',o.org,esc(shortOrg(o.org))+svg('right',15),'text'):field('Организация','Не сопоставлена'))+
 (o.mu?btn('mu',o.mu,esc(model.sections.get(o.mu).name)+(o.inherited?' · через родителя':'')+svg('right',15),'text'):field('Мастер-участок','Не назначен'))+
 (o.parent?btn('object',o.parent.id,'Родитель · '+esc(o.parent.name)+svg('right',15),'text'):field('Родитель',r.parent||r.parent_kind_code||'Не указан'))+
 field('parent_root_id',r.parent_root_id)+'</div>'
 if(o.children.length){
  const missing=o.children.filter(c=>!c.point)
  content+='<h3>Дочерние объекты · '+o.children.length+'</h3>'+o.children.filter(c=>c.point).map(rowButton).join('')
  if(missing.length)content+='<h4>Без локации · '+missing.length+'</h4>'+missing.map(rowButton).join('')
 }
 content+='<h3>Задания · '+o.jobs.length+'</h3>'+(o.jobs.length?o.jobs.map(j=>field(j.status,j.title)).join(''):'<p>Заданий нет</p>')
 content+='<h3>Параметры</h3>'+field('Район'+(o.estimated?' по координатам':''),o.district)+field('Округ',o.area)+field('Геометрия',o.shape)
 if(o.warning)content+='<p class="warn">Контур повреждён или обрезан. '+(o.point?'Показан только центр.':'Координат для показа нет.')+'</p>'
 if(o.point)content+=field('Долгота, широта · WGS 84',ll(o.point).map(n=>n.toFixed(7)).join(', '))
 content+=field('УНОМ',r.unom)+field('Подраздел',r.subsection)+field('Тип МАФ',r.maf_type_level1)+field('Вид сооружения',r.planar_structure_type)+field('Площадь, м²',r.total_area||r.area)+field('Протяжённость, м',r.distance)+field('Маршруты',r.routes)+field('Этажность',r.floor_qty)+field('Количество',r.quantity)
 card('Карточка объекта',content)
 if(o.point)fit([o],false,8)
}
function openOffice(name){
 state=defaults();$('query').value='';state.district=name;refresh()
 const rows=compute()
 const groups=countBy(rows,'org')
 const list=groups.map(([org,total])=>btn('org',org,'<i style="--c:#275edb">'+svg('org')+'</i><span>'+esc(shortOrg(org))+'<small>'+total+' объектов</small></span>'+svg('right',16),'item')).join('')
 card('Управа',btn('tree','','‹ Все управы','text')+'<h1>'+esc(rows[0].office)+'</h1>'+field('ОИВ',rows[0].dept)+'<h3>Подведомственные организации</h3>'+list+
  '<h3>Объекты района</h3>'+field('На карте',fmt(filtered.length))+field('Без локации',fmt(rows.length-filtered.length)))
 fit(filtered)
}
function openOrg(org){
 state.org=org;state.district=model.rows.find(o=>o.org===org)?.district||'';state.mu='';state.tab='map';refresh()
 const rows=compute().filter(o=>!state.kinds.size||state.kinds.has(o.k))
 const sections=countBy(rows,'mu'),missing=rows.filter(o=>!o.point)
 let html=btn('office',state.district,'‹ '+esc(rows[0].office),'text')+'<h1>'+esc(shortOrg(org))+'</h1>'+field('ОИВ',countBy(rows,'dept').map(([d])=>d.replace('Ведомственный ОИВ: ','')).join(', ')||'Нет данных')+field('Управа',countBy(rows,'office').map(([u])=>u).join(', ')||'Нет данных')
 html+='<h3>Мастер-участки · '+sections.length+'</h3>'
 html+=sections.map(([id,n])=>btn('mu',id,esc(model.sections.get(id).name)+' · '+n+svg('right'),'text')).join('')||'<p>Связи не загружены</p>'
 html+='<h3>Без локации · '+missing.length+'</h3>'+missing.map(rowButton).join('')
 html+='<h3>На карте · '+(rows.length-missing.length)+'</h3>'+rows.filter(o=>o.point).map(rowButton).join('')
 card('Организация',html)
 fit(filtered)
}
function openMU(id){
 const m=model.sections.get(id)
 if(!m)return
 state.mu=id;state.tab='map';state.list=false;state.org=m.rows[0].org;state.district=m.rows[0].district;state.kinds.clear();state.query='';$('query').value=''
 refresh()
 const lost=m.rows.filter(o=>!o.point),located=m.rows.filter(o=>o.point)
 let content=btn('org',m.rows[0].org,'‹ '+esc(shortOrg(m.rows[0].org)),'text')+'<h1>'+esc(m.name)+'</h1>'+field('Управа',m.rows[0].office)
 const yards=located.filter(o=>o.k==='yard')
 const jobs=m.rows.flatMap(o=>o.jobs)
 content+='<div class="summary">'+btn('yards',id,svg('yard')+'Дворы · '+yards.length,'text')+btn('jobs',id,svg('task')+'Задания · '+jobs.length,'text')+'</div>'
 content+='<h3>Дворовые территории</h3>'+yards.map(rowButton).join('')
 content+='<h3>Без локации · '+lost.length+'</h3>'+lost.map(rowButton).join('')+'<h3>Другие объекты на карте · '+(located.length-yards.length)+'</h3>'+located.filter(o=>o.k!=='yard').map(rowButton).join('')
 card('Мастер-участок',content);fit(filtered)
}
function layerMenu(){
 $('layers').innerHTML='<h3>Слои карты</h3>'+[['areas','Районы',showDistricts],['org-layer','Организации',showOrg],['mu-layer','Мастер-участки',showMU],['shapes','Контуры объектов',showShapes]].map(([k,v,on])=>'<label><input id="'+k+'" type="checkbox" '+(on?'checked':'')+'>'+v+'</label>').join('')+
 '<h3>Районы ЮВАО</h3>'+btn('district','','Все районы','area')+regions.map(d=>btn('district',d.name,esc(d.name)+'<b>'+model.rows.filter(o=>o.district===d.name&&o.point).length+'</b>','area')).join('')
 $('layers').onchange=()=>{showDistricts=$('areas').checked;showShapes=$('shapes').checked;showOrg=$('org-layer').checked;showMU=$('mu-layer').checked;requestDraw()}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]')
 if(!e.target.closest('#layers,#layer'))$('layers').hidden=true
 if(!b)return
 const v=b.dataset.val
 switch(b.dataset.action){
  case 'object':openObject(model.byId.get(v));break
  case 'close':closeCard();render();break
  case 'tab':state.tab=v;state.list=false;refresh(false);break
  case 'list':state.list=!state.list;if(state.tab==='lost'||state.query){state.tab='map';state.query='';$('query').value='';state.list=false}render();break
  case 'more':limit+=60;render();break
  case 'kind':if(state.kinds.has(v))state.kinds.delete(v);else state.kinds.add(v);refresh();break
  case 'allKinds':state.kinds.clear();refresh();break
  case 'reset':reset();break
  case 'org':state.query='';$('query').value='';state.kinds.clear();state.district='';openOrg(v);break
  case 'mu':openMU(v);break
  case 'yards':state.kinds=new Set(['yard']);state.list=true;render();fit(filtered);break
  case 'jobs':{
   const m=model.sections.get(v)
   card('Задания участка',btn('mu',v,'‹ '+esc(m.name),'text')+m.rows.flatMap(o=>o.jobs.map(j=>btn('object',o.id,'<span>'+esc(j.title)+'<small>'+esc(o.name)+' · '+esc(j.status)+'</small></span>'+svg('right',16),'item'))).join(''));break
  }
  case 'clearOrg':state.org='';state.mu='';refresh();break
  case 'district':$('layers').hidden=true;chooseDistrict(v);break
  case 'tree':openHierarchy();break
  case 'office':openOffice(v);break
 }
})
for(const el of [$('body'),$('card')]){
 el.onmouseover=e=>{const b=e.target.closest('[data-action="object"]');hovered=b?model.byId.get(b.dataset.val):null;requestDraw()}
 el.onmouseleave=()=>{hovered=null;requestDraw()}
}
$('scope').onchange=e=>chooseDistrict(e.target.value)
$('query').oninput=e=>{state.query=e.target.value.trim().toLowerCase();refresh()}
$('reset').onclick=()=>reset()
$('mobile').onclick=()=>{$('panel').classList.toggle('open');closeCard()}
$('layer').onclick=()=>{layerMenu();$('layers').hidden=!$('layers').hidden}
$('hierarchy').onclick=openHierarchy
function openHierarchy(){
 reset()
 let content='<h1>Префектура ЮВАО</h1><p>12 управ · 12 ГБУ · '+model.sections.size+' мастер-участков</p>'
 for(const d of regions){
  const rows=model.rows.filter(o=>o.district===d.name)
  const n=rows.filter(o=>o.point).length
  content+=btn('office',d.name,'<i style="--c:#275edb">'+svg('org')+'</i><span>'+esc(d.name)+'<small>'+n+' на карте · '+(rows.length-n)+' без локации</small></span>'+svg('right',15),'item')
 }
 card('Органы власти',content)
 fit(filtered,true)
}
$('provider').onclick=()=>{
 $('modal').innerHTML='<h1>Подложка карты</h1><p>Локальная схема ЮВАО работает без сети. В демонстрационной модели показаны условные городские объекты.</p><button id="offline">Схема OpenStreetMap</button><h3>Яндекс Карты</h3><p>Нужен ключ JavaScript API 2.1 и интернет. Ключ используется только в этой вкладке. Для загрузки карты браузер подключается к Яндексу.</p><input id="key" type="password" placeholder="Ключ JavaScript API" autocomplete="off"><button id="connect" class="primary">Подключить Яндекс Карты</button>'
 $('dialog').showModal()
 $('offline').onclick=()=>{localMap();$('dialog').close()}
 $('connect').onclick=async()=>{
  const key=$('key').value.trim()
  if(!key)return $('key').focus()
  $('dialog').close();$('key').value=''
  try{await setYandex(key)}catch{localMap();notify('Не удалось подключить Яндекс Карты. Проверьте ключ, домен и доступ к сети.')}
 }
}
$('dialog').querySelector('.close').onclick=()=>$('dialog').close()
document.onkeydown=e=>{if(e.key==='Escape'){closeCard();$('layers').hidden=true;$('panel').classList.remove('open')}}
async function start(){
 for(const i of document.querySelectorAll('[data-icon]'))i.innerHTML=svg(i.dataset.icon,21)
 regions=boundaries(window.districts?await unpack(window.districts):[])
 $('scope').innerHTML=opt('','Весь ЮВАО','')+regions.map(r=>opt(r.name,r.name,'')).join('')
 model=buildModel(scenario(anchors),regions)
 reset()
 if(window.streets){base=await unpack(window.streets);requestDraw()}
}
start().catch(e=>notify('Ошибка открытия карты. '+e.message))
