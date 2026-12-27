import {application,cartFingerprint} from './application.js'
import {bindTurn,hintTurns,previewTurn,stopTurn,leaveCatalog,reveal,photoPositions,movePhotos} from './motion.js'
import {order,ink,rug,tone,caption,price,pageInfo,brand,homeSign,notFound} from './content.js'
import {products,shirtPrint,cover} from '../src/data/catalog.js'
import {byId,available,parseCart,totals,changeCount,lineKey,cartStorageKey} from '../src/scripts/model.js'

const $ = (s, root=document) => root.querySelector(s)
const main = $('main'), bag=$('.bag'), basket=$('#basket'), viewer=$('#viewer')
const docs=JSON.parse($('#documents').textContent)
const {assets}=document.documentElement.dataset
const styled=getComputedStyle(document.documentElement).getPropertyValue('--bar')
const preview=document.documentElement.hasAttribute('data-preview')
const home=preview?'#/':assets
// Published links are real files with their own preview. The file:// study
// and older bookmarks still use the same path after a hash.
const locationKey=()=>location.hash.startsWith('#/')?location.hash.slice(1)
  : preview?'/':'/'+location.pathname.slice(assets.length).replace(/(^|\/)index\.html$/,'$1')+location.search
const query=()=>new URLSearchParams(locationKey().split('?')[1])
const route=()=>locationKey().split('?')[0].replace(/(^|\/)index\.html$/,'$1').replace(/\/?$/,'/')
const address=()=>home+locationKey().slice(1)
const e = x => String(x).replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
function prices(p){
  const current=price(p.price)
  const old=p.oldPrice ? price(p.oldPrice) : ''
  return `<span class="price">${current}${old ? ` <span class="sr">вместо </span><s>${old}</s>` : ''}</span>`
}
const src = (p,i,thumb=false) => assets+'images/'+p.id+'/'+(i+1)+(thumb && !rug(p) ? '-small':'')+'.webp'
const bagOutline='M6 9h12l1 10-1 1H6l-1-1zM9 9V7a3 3 0 0 1 6 0v2'
const paths={
  back:'M21 12H4M11 5l-7 7 7 7',
  prev:'M15.5 5.5 9 12l6.5 6.5',next:'M8.5 5.5 15 12l-6.5 6.5',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M5 5 19 19M5 19 19 5',
  list:'M4 7h16M4 12h16M4 17h16',
  grid:'M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z',
  bag:bagOutline,add:bagOutline+'M12 11.5v6M9 14.5h6',
}
function icon(key){
  const shape=key==='theme'
    ? '<circle cx="12" cy="12" r="6.5"/><path fill="currentColor" fill-opacity=".55" stroke="none" d="M12 5.5a6.5 6.5 0 0 0 0 13Z"/>'
    : `<path d="${paths[key]}"/>`
  return `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">${shape}</svg>`
}
const close = (name,overlay=false) => `<button class="icon close${overlay?' glass':''}" data-close aria-label="${name}">${icon('close')}</button>`
bag.insertAdjacentHTML('beforeend',icon('bag'))
$('.back').innerHTML=icon('back')
$('.theme').innerHTML=icon('theme')
$('.density').innerHTML=icon('plus')
const number = p => String(order.indexOf(p)+1).padStart(2,'0')
const fitName={Ж:'Женский',М:'Мужской'}
function href(p,c={}) {
  const q=new URLSearchParams()
  if(c.fit) q.set('fit',c.fit)
  if(c.size) q.set('size',c.size)
  return home+'tproduct/'+p.slug+'/'+(q.size?'?'+q:'')
}
// Browsing a different cut must not discard the size chosen for the first one.
const selected=new Map()
function saveChoice(p,{fit,size}){
  const sizes=selected.get(p.id)?.sizes||new Map()
  sizes.set(fit,size)
  selected.set(p.id,{fit,sizes})
}
function choiceFor(p,filter='all'){
  const choice=selected.get(p.id)
  const fit=p.fits&&filter!=='all'?(filter==='men'?'М':'Ж'):choice?.fit||''
  return {fit,size:choice?.sizes.get(fit)||''}
}
const catalogHref=p=>href(p,choiceFor(p,settings().filter))
const compact=matchMedia('(max-width: 56em)')
const filterLabels={all:'Всё',men:'Мужское',women:'Женское'}
function settings(){
  const q=query(), kind=q.get('filter'), view=q.get('view')
  return {filter:Object.hasOwn(filterLabels,kind)?kind:'all',view:['grid','index'].includes(view)?view:'both',
    zoom:Math.max(0,Math.min(2,Number.parseInt(q.get('zoom'),10)||0))}
}
function homeUrl({filter,view,zoom}){
  const q=new URLSearchParams()
  if(filter!=='all')q.set('filter',filter)
  if(view!=='both')q.set('view',view)
  if(zoom)q.set('zoom',zoom)
  return home+(q.size?'?'+q:'')
}
function stock(filter){
  return order.filter(p=>filter==='all'||(!rug(p)&&(!p.id.startsWith('tank-')||p.id==='tank-'+filter)))
}
const catalogFrames=new Map()
const picture=p=>{
  const frame=catalogFrames.get(p.id)??(rug(p)?1:cover(p))
  const alt=rug(p)?p.photos[0].split(' на борту')[0]:p.photos[frame]
  return `<div aria-hidden="true" class="picture${rug(p)?' carpet':''}"><img src="${src(p,frame,true)}" draggable="false" alt="${e(alt)}"></div>`
}
const num=p=>`<span class="nr">${number(p)}.</span>`
function productLink(p,pane,small,largest){
  // Let the browser use the visible number, label and prices in their
  // reading order. Retain the title and sale context on small screens.
  const open=largest?'<span class="open-photo" aria-hidden="true">'+icon('plus')+'</span>':''
  return `<a class="item" href="${catalogHref(p)}" data-id="${p.id}"${largest?' title="Открыть карточку товара"':''}>
    ${num(p)}${picture(p)}${open}<span class="legend${pane==='both'?' sr':''}"><span${small?' class="sr"':''}>${e(caption(p))}</span>${prices(p)}</span></a>`
}
const indexItem=p=>`<article data-id="${p.id}" class="entry">
  <a class="mini" href="${catalogHref(p)}" aria-label="${e(caption(p))}" tabindex="-1">${picture(p)}</a>
  <div class="record"><a class="ident" href="${catalogHref(p)}">${num(p)}<span>${e(caption(p))}</span>${prices(p)}</a>
  <div class="buy"></div></div></article>`
function catalog(){
  leaveCatalog()
  const prefs=settings(), {filter,view,zoom}=prefs
  const set=stock(filter)
  const isSmall=compact.matches
  const pane=isSmall?(view==='index'?'index':'grid'):view
  const last=isSmall?2:1
  const scale=Math.min(zoom,last)
  const dense=$('.density'), layout=$('.layout')
  const resize=()=>{
    const smaller=scale===last||(scale===1&&history.state?.shrinking)
    const next=scale+(smaller?-1:1)
    $('path',dense).setAttribute('d',paths[smaller?'minus':'plus'])
    dense.style.setProperty('--step',scale)
    const change=smaller?'Уменьшить фотографии':'Увеличить фотографии'
    const label=change+'. '+(!next?'Общий вид':next===2?'По одной вещи в ряду':!isSmall&&pane==='grid'?'По три вещи в ряду':'По две вещи в ряду')
    dense.title=label; dense.setAttribute('aria-label',label)
    dense.onclick=()=>update({...prefs,zoom:next},dense,smaller)
  }
  dense.disabled=pane==='index'
  layout.hidden=false
  layout.innerHTML=icon(pane==='grid'?'list':'grid')
  const label=pane==='grid'?'Показать список с ценами и размерами':'Показать сетку товаров'
  layout.title=label;layout.setAttribute('aria-label',label)
  layout.onclick=()=>update({...prefs,view:pane==='grid'?(isSmall?'index':'both'):'grid',zoom:isSmall?zoom:0},layout)
  resize()
  const nav=$('.categories')
  if(!nav.querySelector('[data-filter]')){
    nav.innerHTML=Object.entries(filterLabels).map(([key,title])=>`<a data-filter="${key}"><span>${title}</span></a>`).join('')
  }
  for(const a of nav.children){
    const key=a.dataset.filter
    a.href=homeUrl({...prefs,filter:key})
    if(filter===key)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  main.innerHTML=`<h1 class="sr">${brand}</h1><div class="shop ${pane} scale-${scale} ${filter}">
  ${pane==='index'?'':`<div class="rack">${set.map(p=>productLink(p,pane,isSmall,scale===last)).join('')}</div>`}
  ${pane==='grid'?'':`<section class="index" aria-label="Список с ценами и размерами"><div class="lines">${set.map(indexItem).join('')}</div></section>`}
  </div>`
  function update(opts,control,shrinking=history.state?.shrinking){
    const before=photoPositions()
    const listTop=$('.both .index')?.scrollTop||0
    const bar=$('header').getBoundingClientRect().bottom
    const anchor=control===dense&&scrollY>0&&[...main.querySelectorAll('.rack .item')].find(item=>item.getBoundingClientRect().bottom>bar+44)
    history.replaceState({...history.state,shrinking},'',homeUrl(opts))
    catalog()
    control.focus({preventScroll:true})
    const item=anchor&&!(pane==='both'&&opts.zoom===0)&&$('.item[data-id="'+anchor.dataset.id+'"]',main)
    if(item)window.scrollBy(0,item.getBoundingClientRect().top-bar-8)
    else window.scrollTo(0,0)
    if(listTop&&$('.both .index'))$('.both .index').scrollTop=listTop
    movePhotos(before)
  }
  // Use catalogue numbers for identity, visible order for placement.
  if(pane==='both')$('.lines',main).style.setProperty('--share',set.length/order.length)
  main.querySelectorAll('.entry').forEach(el=>{
    const p=byId.get(el.dataset.id)
    purchase(p,$('.buy',el),false)
  })
  const mark=id=>main.querySelectorAll('[data-id]').forEach(n=>n.classList.toggle('match',n.dataset.id===id))
  const turns=[]
  for(const node of main.querySelectorAll('[data-id]')){
    const product=byId.get(node.dataset.id)
    if(product.turntable){
      turns.push(bindTurn($('.picture',node),product,src,catalogFrames.get(product.id)??0,i=>catalogFrames.set(product.id,i)))
    }
    // A freshly rendered item can appear under a stationary cursor.
    let hovered=false
    node.onpointermove=ev=>{
      if(hovered||ev.pointerType!=='mouse'||ev.buttons)return
      hovered=true
      mark(product.id)
      if(product.turntable){
        const photo=$('.item[data-id="'+product.id+'"] img')||$('.mini img',node)
        previewTurn(photo,product,src,catalogFrames.get(product.id))
      }
    }
    node.onpointerleave=ev=>{
      if(!hovered||ev.pointerType!=='mouse')return
      hovered=false
      mark(null)
      if(product.turntable)stopTurn()
    }
    node.onfocusin=()=>mark(node.dataset.id)
    node.onfocusout=()=>mark(null)
  }
  hintTurns(turns)
}
function rememberProduct(p,choice,mode,writeMode=false){
  const next=productUrl(p,choice,mode)
  if(address()!==next||writeMode&&history.state?.mode!==mode){
    history.replaceState(writeMode?{...history.state,mode}:history.state,'',next)
  }
}
function purchase(p,box,full){
  const attr=full?'detail-':'row-'
  const filter=full?'all':settings().filter
  const filtered=p.fits&&filter!=='all'
  const c={...choiceFor(p,filter)}
  const choice=(name,values,label)=>`<fieldset class="${name}"><legend class="sr">${label}</legend>
    ${values.map(v=>`<label><input type="radio" name="${attr+p.id+name}" data-choice="${name}" value="${v}"><span>${name==='fit'?fitName[v]:v}</span></label>`).join('')}
  </fieldset>`
  box.innerHTML=`<div class="choose">
    ${p.fits&&!filtered?choice('fit',Object.keys(p.fits),'Крой'):''}
    ${p.sizes?choice('size',p.sizes,'Размер'):''}
    <button class="add"><span></span>${full?'':icon('add')}</button>${full?`<button class="dock" aria-haspopup="dialog"><span class="counter"></span>${icon('bag')}</button>`:''}</div><p class="issue" role="status"></p>`
  const add=$('.add',box), issue=$('.issue',box)
  if(full) $('.dock',box).onclick=()=>{populate();open(basket,$('.dock',box))}
  function draw(){
    const need=p.fits&&!c.fit?'fit':p.sizes&&!c.size?'size':''
    for(const input of box.querySelectorAll('input')){
      const key=input.dataset.choice
      input.checked=c[key]===input.value
      input.disabled=key==='size'&&(!available(p,input.value,c.fit)||!!p.fits&&!c.fit)
    }
    if(p.fits) $('.size',box).hidden=!c.fit
    const action=need==='fit'?'Выберите крой':need?'Выберите размер':'В корзину'
    add.disabled=!!need
    add.setAttribute('aria-label','В корзину. '+caption(p))
    add.classList.toggle('pending',!!need)
    $('span',add).textContent=full?action:'В корзину'
    if(need&&full)add.setAttribute('aria-label',action+'. '+caption(p))
    if(!filtered||c.size)saveChoice(p,c)
    issue.textContent=''
    delete issue.dataset.limit
    if(full)rememberProduct(p,c,history.state?.mode||query().get('mode'))
  }
  box.onchange=ev=>{
    const n=ev.target
    if(!n.dataset.choice)return
    c[n.dataset.choice]=n.value
    if(n.dataset.choice==='fit')c.size=selected.get(p.id)?.sizes.get(c.fit) || c.size
    if(!available(p,c.size,c.fit))c.size=''
    draw()
    if(!full)for(const link of main.querySelectorAll(`.item[data-id="${p.id}"],.entry[data-id="${p.id}"] a`)){
      link.href=href(p,c)
    }
  }
  add.onclick=()=>{
    if((p.fits&&!c.fit)||!available(p,c.size,c.fit)){
      const opt=$(p.fits&&!c.fit?'.fit input:enabled':'.size input:enabled',box)
      opt?.focus();issue.textContent=p.fits&&!c.fit?'Выберите крой':'Выберите размер'
      return
    }
    const row={id:p.id,...c}
    if(cart.find(x=>lineKey(row)===lineKey(x))?.count===99){issue.dataset.limit=lineKey(row);issue.textContent='В корзине уже 99 штук. Это максимум.';return}
    change(row,1);populate();open(basket,add)
  }
  draw()
}

let cart = []
const cartKey = preview ? 'doronin.index.local' : cartStorageKey
let unsaved=false
function readCart(){
  try{ cart=parseCart(localStorage.getItem(cartKey)) }catch{ unsaved=true }
}
function bagText(){
  const qty=totals(cart).quantity
  for(const btn of document.querySelectorAll('.bag,.dock')){
    const value=btn.matches('.dock')?String(qty).padStart(2,'0'):String(qty)
    const counter=$('.counter',btn)
    const next=qty||btn.matches('.dock')?value:''
    if(counter.textContent!==next){
      counter.textContent=next
      if(next)reveal(counter,4)
    }
    btn.setAttribute('aria-label','Корзина. Товаров — '+value)
  }
  for(const issue of document.querySelectorAll('.issue[data-limit]')){
    if(!cart.some(row=>lineKey(row)===issue.dataset.limit&&row.count===99)){
      issue.textContent=''
      delete issue.dataset.limit
    }
  }
}
function change(row,count){
  cart=changeCount(cart,row,count)
  saveCart()
}
function saveCart(){
  try{
    localStorage.setItem(cartKey,JSON.stringify(cart))
    unsaved=false
  }catch{ unsaved=true }
  bagText()
}
function heading(name, id, label) {
  return `<div class="bar"><h2 tabindex="-1" id="${id}-title">${name}</h2>${close(label)}</div>`
}
function line(p, choice, extra) {
  return `<a href="${href(p, choice)}" class="row"><img alt="" src="${src(p, cover(p), true)}">
    <span>${e(caption(p))}${choice?.size ? `<small>${choice.fit ? fitName[choice.fit] + ' крой · ' : ''}${choice.size}</small>` : ''}</span>
    <span class="amount">${extra}</span></a>`
}
let basketOrigin
function open(dialog, trigger) {
  if(dialog===basket)basketOrigin={page:address(),id:trigger.closest('.entry')?.dataset.id}
  trigger.focus({preventScroll:true})
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('h2:not([hidden] *), [data-close]:not([hidden] *)', dialog).focus({preventScroll: true})
}
// A breakpoint can replace the catalog row or hide the original bag button.
// Let native focus restoration and navigation take precedence.
basket.addEventListener('close',()=>{
  const lost=()=>document.activeElement===document.body||basket.contains(document.activeElement)
  if(basket.open||!lost()||basketOrigin?.page!==address())return
  if(basketOrigin.id)restore({...position(),focused:basketOrigin.id,fromIndex:true})
  if(lost()){
    const target=bag.getClientRects().length?bag:$('.dock')
    target?.focus()
  }
})
const request=application({
  basket,heading,home,receiver:basket.dataset.receiver,getCart:()=>cart,
  showCart:warning=>populate(warning),
  complete:reviewed=>{
    // A different tab may already have changed the selection.
    if(!unsaved)readCart()
    if(cartFingerprint(cart)===reviewed){cart=[];saveCart()}
    else bagText()
  }
})
function populate(feedback=''){
  if(request.active()){request.update();return}
  // Restore a control by product + fit + size, even if a different tab
  // removed a preceding item. Keep the announcement node in the modal.
  const active=basket.open?document.activeElement:null
  const order=active?.closest('.order')
  const scroll=basket.scrollTop
  const total=totals(cart)
  const warning=[feedback,unsaved?'Не удалось сохранить корзину. После обновления страницы изменения пропадут.':''].filter(Boolean).join(' ')
  $('.basket-content').innerHTML=heading('Корзина','basket','Закрыть корзину')+cart.map((row,i)=>{
    const p=byId.get(row.id)
    const name=e([caption(p),row.fit&&fitName[row.fit].toLowerCase()+' крой',row.size&&'размер '+row.size].filter(Boolean).join(', '))
    return `<div class="order" data-row="${i}" data-key="${e(lineKey(row))}">${line(p,row,price(p.price*row.count))}
      <div class="adjust">
        <button data-change="-1" aria-label="Уменьшить количество. ${name}" ${row.count===1?'disabled':''}>${icon('minus')}</button>
        <span>${row.count}</span>
        <button data-change="1" aria-label="Увеличить количество. ${name}" ${row.count===99?'disabled':''}>${icon('plus')}</button>
        <button data-change="remove" aria-label="Удалить. ${name}"><span>Удалить</span></button>
      </div>
    </div>`
  }).join('')+(cart.length?`<p class="total">Итого <span>${price(total.price)}</span></p>
    <p class="notice">${basket.hasAttribute('data-test-form')?'Сумма указана без учёта доставки.':'Стоимость доставки и детали заявки вы обсудите с менеджером.'}</p>`:'<p class="empty">Корзина пуста</p>')+
    `<p class="issue">${warning}</p>`+(cart.length?
      '<button class="primary" data-apply><span>Оставить заявку</span></button><button class="under" data-close><span>Продолжить выбор</span></button>':
      '<button class="primary" data-close><span>Продолжить выбор</span></button>')
  refreshRetry(basket)
  const message=cart.length?'Товаров в корзине — '+total.quantity+'. Итого — '+price(total.price)+'.':'Корзина пуста.'
  $('#status').textContent=warning?message+' '+warning:message
  if(!active||!$('.basket-content').contains(active)&&active.isConnected)return
  let target
  if(order){
    const same=cart.findIndex(row=>lineKey(row)===order.dataset.key)
    const index=same<0?Math.min(+order.dataset.row,cart.length-1):same
    const dest=$('[data-row="'+index+'"]',basket)
    if(dest)target=active.matches('.row')?$('.row',dest)
      : $('[data-change="'+active.dataset.change+'"]:enabled',dest)||$('button:enabled',dest)
  }else if(active.matches('.close,h2'))target=$(active.matches('h2')?'h2':'.close',basket)
  basket.scrollTop=scroll
  const focus=target||$('.primary',basket)
  focus.focus({preventScroll:true})
  const rect=focus.getBoundingClientRect()
  if(rect.top<0||rect.bottom>innerHeight)focus.scrollIntoView({block:'nearest'})
}
bag.onclick=()=>{populate();open(basket,bag)}
basket.addEventListener('click',event=>{
  const button=event.target.closest('[data-change]')
  if(!button)return
  const item=cart[+button.closest('.order').dataset.row]
  button.focus({preventScroll:true})
  const delta=button.dataset.change==='remove'?-item.count:+button.dataset.change
  change(item,delta)
  populate()
  const row=[...basket.querySelectorAll('.order')].find(el=>el.dataset.key===lineKey(item))
  reveal(row?.querySelector('.adjust>span'),delta>0?5:-5)
  reveal(row?.querySelector('.amount'),delta>0?5:-5)
})
window.addEventListener('storage',event=>{
  if(!unsaved&&(!event.key||event.key===cartKey)){
    readCart()
    bagText()
    if(basket.open)populate()
  }
})
readCart()
bagText()

let flushDetail=()=>{}
function gallery(p, firstFrame) {
  const panel = $('.gallery')
  const pic = $('.view-photo img', panel)
  const count = p.photos.length
  const patterned = p.turntable
  const arrows = `<div class="pager">
    <button class="icon" data-step="-1" aria-label="Предыдущее фото">${icon('prev')}</button>
    <output aria-live="polite"></output>
    <button class="icon" data-step="1" aria-label="Следующее фото">${icon('next')}</button>
  </div>`
  $('.nav-photo', panel).innerHTML = arrows
  viewer.innerHTML = close('Закрыть фотографию',true) +
    '<div class="large"><button class="zoom" aria-label="Увеличить фото" aria-pressed="false"><img alt="" draggable="false"></button></div>' + arrows
  const large = $('.large', viewer)
  const zoom = $('.zoom', viewer)
  let frame = firstFrame
  // Photos and disclosure share one history entry. Commit ordinary changes
  // immediately, but coalesce rapid repeats to stay within WebKit's limit.
  const spec=$('#spec')
  let timer, lastWrite=-Infinity, burst=0
  const changed=()=>(history.state?.frame??firstFrame)!==frame||!!history.state?.expanded!==!spec.hidden
  flushDetail=()=>{
    clearTimeout(timer)
    if(!panel.isConnected||!changed())return
    history.replaceState({...history.state,frame,expanded:!spec.hidden},'')
    const now=performance.now()
    burst=now-lastWrite>1000?1:burst+1
    lastWrite=now
  }
  function saveDetail(){
    clearTimeout(timer)
    if(!changed())return
    if(burst<3||performance.now()-lastWrite>=350)flushDetail()
    else timer=setTimeout(flushDetail,230)
  }
  function magnify(on) {
    zoom.setAttribute('aria-pressed', on)
    zoom.setAttribute('aria-label', on ? 'Уменьшить фото' : 'Увеличить фото')
    large.scrollTo((large.scrollWidth - large.clientWidth) / 2, (large.scrollHeight - large.clientHeight) / 2)
  }
  function show(n,save=true) {
    frame = (n % count + count) % count
    for (const root of [panel, viewer]) {
      if (root === viewer && !viewer.open) continue
      const img = root === viewer ? $('img', root) : pic
      if(!panel.hidden||root===viewer)img.src = src(p, frame)
      else img.dataset.src=src(p,frame)
      img.alt = p.photos[frame]
      img.parentElement.setAttribute('aria-description',img.alt)
      $('output',root).textContent=(frame+1)+' / '+count
      const dots=$('.dots',root)
      if(dots) [...dots.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===frame)))
    }
    if (viewer.open) magnify(false)
    if(save)saveDetail()
  }
  // Opposite faces, macro details and a portrait have different aspect ratios.
  // Reserve the same stage and leave each photograph uncropped.
  function preload() {
    for (const i of [(frame+count-1)%count,(frame+1)%count]) {
      const img = new Image()
      img.src = src(p, i)
    }
  }
  const dots=$('.dots')
  dots.innerHTML=p.photos.map((description,i)=>'<button aria-label="Фото '+(i+1)+'. '+e(description)+'"><span></span></button>').join('')
  ;[...dots.children].forEach((el,i)=>el.onclick=()=>show(i))
  for(const [i,tile] of document.querySelectorAll('.sheet button').entries()){
    tile.onclick=()=>{show(i);open(viewer,tile);show(i)}
  }
  show(frame,false)

  for (const root of [panel, viewer]) {
    const target = $('.view-photo, .zoom', root)
    for (const button of root.querySelectorAll('[data-step]')) {
      button.onclick = () => show(frame + Number(button.dataset.step))
    }
    root.onkeydown = ev => {
      if (ev.altKey || ev.metaKey || ev.ctrlKey || (ev.target===zoom&&zoom.matches('[aria-pressed=true]'))) return
      if (['ArrowLeft', 'ArrowRight'].includes(ev.key)) {
        ev.preventDefault()
        show(frame + (ev.key === 'ArrowRight' ? 1 : -1))
      }
    }
    let start = null, dragged = false
    target.onpointerdown = ev => {
      if (!ev.isPrimary || ev.button !== 0 || target.matches('[aria-pressed="true"]')) return
      if(patterned&&!navigator.connection?.saveData)preload()
      start = {x: ev.clientX, y: ev.clientY, frame}
      dragged = false
      target.setPointerCapture(ev.pointerId)
    }
    target.onpointermove = ev => {
      if (!start || !ev.isPrimary) return
      const dx = start.x - ev.clientX
      if (!dragged && (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(start.y - ev.clientY))) return
      dragged = true
      const steps = patterned ? Math.round(dx / Math.max(32, target.clientWidth / 9)) : (Math.abs(dx) > 30 ? Math.sign(dx) : 0)
      const next = start.frame + steps
      if (((next % count) + count) % count !== frame) show(next,false)
    }
    target.onpointerup = target.onpointercancel = () => {
      if(start&&start.frame!==frame)show(frame)
      start = null
    }
    target.onclick = ev => {
      if (ev.detail && dragged) { dragged = false; return }
      if (viewer.open) magnify(zoom.getAttribute('aria-pressed') !== 'true')
      else { open(viewer, target); show(frame,false) }
    }
  }
  // Native dialog focus restoration is synchronous. Do not steal focus
  // from a radio button if the customer has already moved on.
  viewer.onclose = () => { if (!viewer.open) magnify(false) }
  return saveDetail
}


const current=()=>products.find(p=>route()==='/tproduct/'+p.slug+'/')
const onIndex=()=>route()==='/'
function productUrl(p,c,mode) {
  const base=href(p,c)
  return mode&&mode!=='thing'?base+(base.includes('?')?'&':'?')+'mode='+mode:base
}
// WebKit can leave the scene sharp under a composited panel. Only paint
// the already-loaded photo through the shared filter inside that panel.
let sceneObserver
function frostPanel(scene,panel){
  if(!CSS.supports('-webkit-backdrop-filter','blur(1px)')||!window.ResizeObserver||$('.frost',scene))return
  const layer=document.createElement('div')
  layer.className='frost'
  layer.setAttribute('aria-hidden','true')
  layer.inert=true
  const images=[...scene.querySelectorAll('img')]
  const draw=()=>{
    if(!scene.isConnected||layer.isConnected||!images.every(img=>img.naturalWidth))return
    for(const node of [...scene.children])layer.append(node.cloneNode(true))
    for(const img of layer.querySelectorAll('img'))img.alt=''
    const clip=()=>{
      const {offsetTop:y,offsetLeft:x,offsetWidth:w,offsetHeight:h}=panel
      layer.style.clipPath='inset('+[y,scene.offsetWidth-x-w,scene.offsetHeight-y-h,x].join('px ')+'px)'
    }
    scene.append(layer)
    clip()
    sceneObserver=new ResizeObserver(clip)
    sceneObserver.observe(scene)
    sceneObserver.observe(panel)
  }
  for(const img of images)if(!img.naturalWidth)img.addEventListener('load',draw,{once:true})
  draw()
}
function detail(p,state){
  const q=query()
  if(q.has('fit')||q.has('size')){
    const fit=Object.hasOwn(p.fits||{},q.get('fit'))?q.get('fit'):''
    const size=q.get('size')||''
    saveChoice(p,{fit,size:(!p.fits||fit)&&available(p,size,fit)?size:''})
  }
  const modes=[['thing','Вещь'],['sheet','Все фото']]
  if(ink(p)||rug(p))modes.push(['scene','Съёмка'])
  const screens=$('.categories')
  screens.innerHTML=modes.map(([key,label])=>`<button data-screen="${key}"><span>${label}</span></button>`).join('')
  const scene=ink(p)||rug(p)
  const print=p.photos.findIndex(x=>x.startsWith('Надпись'))
  const related=ink(p)?order.filter(ink):p.id.startsWith('believe-')?order.filter(x=>x.id.startsWith('believe-')):[]
  const meta=p.detail?p.label.split(', ').slice(1).join(', '):p.id==='tee'?p.label:''
  const note=meta.charAt(0).toUpperCase()+meta.slice(1)
  const inscription=p.id.startsWith('believe-')?shirtPrint:p.photos[0].match(/«[^»]+»/)?.[0]
  main.innerHTML=`<article class="detail" data-id="${p.id}">
    <section class="gallery" aria-label="Фотографии товара">
      <button class="view-photo" aria-label="Открыть фото на весь экран"><img draggable="false" alt=""></button>
      <div class="nav-photo"></div><div class="dots" role="group" aria-label="Выбрать фотографию"></div>
    </section>
    <div class="sheet" hidden>${p.photos.map((desc,i)=>`<div class="frame"><span>${i+1}.</span><button data-photo="${i}" aria-label="Увеличить фото ${i+1}. ${e(desc)}"><img loading="lazy" alt="${e(desc)}" data-src="${src(p,i)}"></button></div>`).join('')}</div>
    ${scene?`<div hidden class="scene"><img class="portrait" data-src="${src(p,rug(p)?1:0)}" alt="${e(p.photos[rug(p)?1:0])}">${print<0?'':`<div class="type-crop"><img data-src="${src(p,print)}" alt="${e(p.photos[print])}"></div>`}</div>`:''}
    <section class="details">
      <div class="heading"><h1>${num(p)} ${e(caption(p))}</h1>${prices(p)}</div>
      <div id="spec" tabindex="-1" hidden>
        ${note?`<p>${e(note)}</p>`:''}${p.detail?`<p>${e(p.detail)}.</p>`:''}
        ${inscription?`<p>${e(inscription)}</p>`:''}
      </div>
      <div class="purchase"></div>
      <div class="small-links">
        <button class="facts" aria-expanded="false" aria-controls="spec terms"><span>Подробнее</span></button>
        ${related.length?`<nav aria-label="Цвет">${related.map(x=>`<a href="${href(x)}" data-sibling ${x===p?'aria-current="page"':''}><span>${tone(x)}</span></a>`).join('')}</nav>`:''}
      </div>
      <div id="terms" hidden>
        <a href="${home}shipping-payment/">${docs['shipping-payment'].title}</a><a href="${home}return/">Возврат</a>
      </div>
    </section></article>`
  purchase(p,$('.purchase'),true)

  const reflect=(mode,writeMode=false)=>{
    const active=modes.some(([s])=>s===mode)?mode:'thing'
    const detail=$('.detail')
    detail.dataset.mode=active
    $('.details',detail).classList.toggle('glass',active==='scene')
    screens.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.screen===active))
    for(const [key,name] of Object.entries({thing:'.gallery',sheet:'.sheet',scene:'.scene'})){
      const view=$(name,detail)
      if(!view)continue
      view.hidden=key!==active
      if(!view.hidden)for(const image of view.querySelectorAll('img[data-src]')){
        image.src=image.dataset.src
        image.removeAttribute('data-src')
      }
    }
    if(active==='scene')frostPanel($('.scene',detail),$('.details',detail))
    rememberProduct(p,choiceFor(p),active,writeMode)
    refreshRetry(main)
  }
  for(const button of screens.querySelectorAll('button'))button.onclick=()=>{
    if(button.getAttribute('aria-pressed')==='true')return
    reflect(button.dataset.screen,true)
    scrollTo(0,0)
    reveal($('.detail>:is(.gallery,.sheet,.scene):not([hidden])'))
  }
  reflect(state.mode||q.get('mode'))
  const saveDetail=gallery(p,state.frame??cover(p))
  const facts=$('.facts'), spec=$('#spec'), terms=$('#terms')
  function expand(show){
    spec.hidden=terms.hidden=!show
    facts.setAttribute('aria-expanded',show)
    $('span',facts).textContent=show?'Свернуть':'Подробнее'
  }
  expand(!!state.expanded)
  facts.onclick=()=>{
    expand(spec.hidden)
    saveDetail()
    if(!spec.hidden){
      reveal(spec,4)
      reveal(terms,4)
      const panel=$('.details')
      const header=$('header')
      const top=()=>Math.max(0,header.getBoundingClientRect().bottom)
      const tall=panel.offsetHeight+15>innerHeight-top()
      // When only service links are revealed, keep their toggle in view.
      const content=spec.offsetHeight>0
      const region=tall&&!content?terms:panel
      region.scrollIntoView({block:tall&&content?'start':'nearest'})
      const rect=facts.getBoundingClientRect()
      if(rect.top<top()||rect.bottom>innerHeight){
        if(content){
          spec.focus({preventScroll:true})
          spec.scrollIntoView({block:'nearest'})
        }else facts.scrollIntoView({block:'nearest'})
      }
    }else facts.scrollIntoView({block:'nearest'})
  }
}
// If one rendition is missing, use the same angle at another resolution.
// Keep a retry alongside the controls if neither image is available.
function refreshRetry(root){
  const failed=()=>[...root.querySelectorAll('img[data-unavailable]')].filter(img=>!img.closest('[hidden]'))
  const notice=$('.retry',root)
  if(!failed().length){notice?.remove();return}
  if(notice)return
  const panel=document.createElement('p')
  panel.className='retry'
  panel.innerHTML='<span role="alert">Не удалось загрузить фото.</span> <button>Попробовать ещё раз</button>'
  $('button',panel).onclick=()=>{
    const first=root.querySelector('img[data-unavailable]:not([hidden] img)')
    first?.closest('a,button')?.focus()
    const urls=new Set(failed().map(img=>img.dataset.unavailable))
    for(const img of document.querySelectorAll('img[data-unavailable]')){
      const url=img.dataset.unavailable
      if(!urls.has(url))continue
      delete img.dataset.unavailable
      img.src=url
    }
    for(const area of [main,basket,viewer])refreshRetry(area)
  }
  root.prepend(panel)
}
document.addEventListener('error',event=>{
  const img=event.target
  if(!(img instanceof HTMLImageElement)||!img.isConnected)return
  const path=img.getAttribute('src')||''
  const [,id,index]=path.match(/\/images\/([\w-]+)\/(\d+)(?:-small)?\.webp$/)||[]
  const product=byId.get(id)
  if(!product)return
  const original=img.dataset.fallback===path?img.dataset.original:path
  const other=path.endsWith('-small.webp')?path.replace('-small.webp','.webp'):path.replace('.webp','-small.webp')
  if(path!==other&&img.dataset.fallback!==path){
    img.dataset.original=path
    img.dataset.fallback=other
    img.src=other
    return
  }
  img.dataset.unavailable=original
  refreshRetry(img.closest('dialog')||main)
},true)
document.addEventListener('load',event=>{
  const img=event.target
  if(!(img instanceof HTMLImageElement))return
  delete img.dataset.fallback
  delete img.dataset.original
  if(img.dataset.unavailable){
    delete img.dataset.unavailable
    refreshRetry(img.closest('dialog')||main)
  }
},true)

function updateMetadata(path,p,doc){
  const info=pageInfo(path,p,doc)
  document.title=info.title
  if(preview)return
  const canonical=$('link[rel=canonical]')
  const root=new URL(assets,canonical.href)
  canonical.href=new URL(path.slice(1),root).href
  $('meta[name=description]').content=info.description
  const fields={title:info.title,url:canonical.href,description:info.description,
    image:new URL(info.image,root).href,'image:width':info.width,'image:height':info.height,'image:alt':info.alt}
  for(const [name,value] of Object.entries(fields))$('meta[property="og:'+name+'"]').content=value
}

function position(){
  const item=document.activeElement.closest('.entry,.item')
  return {
    focused:item?.dataset.id,
    fromIndex:item?.matches('.entry'),
    scroll:scrollY,
    listScroll:$('.index:not(.shop)')?.scrollTop||0
  }
}
function restore(state){
  const list=$('.index:not(.shop)')
  if(list)list.scrollTop=state.listScroll||0
  scrollTo(0,state.scroll||0)
  let focus
  if(state.sourceLink){
    const block=state.fromDetails?$('#terms'):state.fromDocument?$('.document'):$('footer')
    if(block)focus=[...block.querySelectorAll('a')].find(link=>link.getAttribute('href')===state.sourceLink)
  }
  if(!focus&&state.focused){
    const items=[...main.querySelectorAll('.entry,.item')].filter(el=>el.dataset.id===state.focused)
    const item=items.find(el=>el.matches(state.fromIndex?'.entry':'.item'))||items[0]
    if(item)focus=item.matches('.item')?item:$('.ident',item)
  }
  if(focus){
    focus.focus({preventScroll:true})
    const r=focus.getBoundingClientRect()
    const top=$('header').getBoundingClientRect().bottom
    if(r.bottom<top||r.top>innerHeight)focus.scrollIntoView({block:'center'})
  }else if((!onIndex()||state.inFlow)&&!$('.categories').contains(document.activeElement))main.focus({preventScroll:true})
}

function render(){
  if(!styled)return
  sceneObserver?.disconnect()
  const before=photoPositions()
  leaveCatalog()
  const state=history.state||{}
  const path=route()
  const p=current()
  const doc=docs[path.slice(1,-1)]
  const isShop=onIndex()
  const sign=$('footer .sign')
  if(sign.hasAttribute('aria-current')!==isShop)sign.outerHTML=homeSign(home,isShop)
  const missing=!isShop&&!p&&!doc?.html
  if(!missing){
    // Normalize old links only after matching to a known path.
    if(location.hash.startsWith('#/')||(!preview&&location.pathname.endsWith('/index.html'))){
      const q=locationKey().split('?')[1]
      const url=home+path.slice(1)+(q?'?'+q:'')
      if(!preview||location.hash!==url)history.replaceState(history.state,'',url)
    }
    updateMetadata(path,p,doc)
  }
  $('header').hidden=missing
  $('.density').hidden=$('.layout').hidden=!isShop
  $('.back').hidden=isShop
  $('.back').setAttribute('aria-label',state.inFlow?'Назад':'К витрине')
  $('.back').href=state.source||state.home?.url||home
  if(!isShop)$('.categories').innerHTML=''
  $('.categories').setAttribute('aria-label',p?'Просмотр товара':'Каталог')
  if(p)detail(p,state)
  else if(doc?.html){
    main.innerHTML=`<div class="document">${doc.html}</div>`
  }else if(isShop)catalog()
  else{
    document.title=notFound+' — '+brand
    main.replaceChildren($('#missing').content.cloneNode(true))
  }
  bagText()
  restore(state)
  return movePhotos(before)
}
history.scrollRestoration='manual'
document.addEventListener('click',ev=>{
  if(!styled)return
  const dialog=ev.target.closest('dialog')
  if(dialog&&ev.target.closest('[data-close]')){dialog.close();return}
  if(dialog&&dialog===ev.target){
    const r=dialog.getBoundingClientRect()
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close()
    return
  }
  const link=ev.target.closest('a')
  if(!link||link.target==='_blank'||ev.defaultPrevented||ev.metaKey||ev.altKey||ev.ctrlKey||ev.shiftKey)return
  if(link.matches('.skip')){ev.preventDefault();main.focus();return}
  const dest=link.getAttribute('href')
  if(!dest?.startsWith(home))return
  ev.preventDefault()
  dialog?.close()
  flushDetail()
  const prev={...history.state,...position()}
  if(onIndex()){
    prev.focused=link.closest('[data-id]')?.dataset.id
    prev.fromIndex=!!link.closest('.entry')
    prev.home={url:address()}
  }
  if(link.matches('[data-return]')&&prev.inFlow){history.back();return}
  if(dest===address()){
    if(!link.matches('[data-filter]')){scrollTo(0,0);main.focus({preventScroll:true})}
    return
  }
  prev.sourceLink=link.closest('#terms,footer,.document')?dest:null
  prev.fromDocument=!!link.closest('.document')
  prev.fromDetails=!!link.closest('#terms')
  history.replaceState(prev,'')
  const sibling=link.hasAttribute('data-sibling')
  const state={home:prev.home,inFlow:true,source:address()}
  if(onIndex()&&catalogFrames.has(prev.focused))state.frame=catalogFrames.get(prev.focused)
  if(link.hasAttribute('data-filter')){
    state.shrinking=prev.shrinking
    state.listScroll=prev.listScroll
  }
  if(link.hasAttribute('data-filter')||link.matches('.sign,[data-return],.missing a')){
    state.home=null
    state.inFlow=false
    state.source=null
  }
  if(sibling){
    state.mode=prev.mode||query().get('mode')
    state.frame=prev.frame
    state.expanded=prev.expanded
    state.scroll=prev.scroll
    state.inFlow=prev.inFlow
    state.source=prev.source
  }
  history[sibling?'replaceState':'pushState'](state,'',dest)
  const moved=render()
  if(sibling)$('[data-sibling][aria-current]')?.focus({preventScroll:true})
  if(!moved&&!link.dataset.filter)reveal(main,sibling?0:5)
})
window.addEventListener('popstate',()=>{
  for(const modal of document.querySelectorAll('dialog[open]'))modal.close()
  render()
})
compact.addEventListener('change',()=>{
  if(!styled||!onIndex())return
  const saved=position()
  catalog()
  restore(saved)
})
document.addEventListener('keydown',ev=>{
  if(styled&&onIndex()&&!$('dialog[open]')&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&ev.key==='+'&&!ev.repeat){
    const item=$('.item:focus:has(.open-photo)')||$('.item:hover:has(.open-photo)')
    if(item){ev.preventDefault();item.click();return}
  }
  if(!styled||ev.key!=='Escape'||$('dialog[open]')||onIndex())return
  const expanded=$('.facts[aria-expanded=true]')
  if(expanded){
    expanded.click()
    expanded.focus({preventScroll:true})
    return
  }
  $('.back').click()
})
render()
