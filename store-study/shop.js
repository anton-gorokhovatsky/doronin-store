import {bindTurn,hintTurns,previewTurn,stopTurn,leaveCatalog,reveal} from './motion.js'
import {products,shirtPrint} from '../src/data/catalog.js'
import {byId,available,parseCart,totals,changeCount,lineKey,cartStorageKey} from '../src/scripts/model.js'

const $ = (s, root=document) => root.querySelector(s)
const main = $('main'), bag=$('.bag'), basket=$('#basket'), viewer=$('#viewer')
const docs=JSON.parse($('#documents').textContent)
const {assets,entry}=document.documentElement.dataset
// Old Pages links can include a size and cut. Keep that selection on first load.
if(entry)history.replaceState(null,'',assets+'#'+entry+location.search)
const e = x => String(x).replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const price = n => n.toLocaleString('ru-RU')+' ₽'
function prices(p,plain=false){
  const current=price(p.price)
  const old=p.oldPrice ? price(p.oldPrice) : ''
  if(plain)return old ? current+' вместо '+old : current
  return `<span class="price">${current}${old ? ` <span class="sr">вместо </span><s>${old}</s>` : ''}</span>`
}
const src = (p,i,thumb=false) => assets+'images/'+p.id+'/'+(i+1)+(thumb && (i<2||p.turntable) && !rug(p) ? '-small':'')+'.webp'
const paths={back:'M21 12H4M11 5l-7 7 7 7',prev:'M15.5 5.5 9 12l6.5 6.5',next:'M8.5 5.5 15 12l-6.5 6.5',plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  close:'M5 5 19 19M5 19 19 5',list:'M4 7h16M4 12h16M4 17h16',bag:'M6 9h12l1 10-1 1H6l-1-1zM9 9V7a3 3 0 0 1 6 0v2',
  grid:'M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z',
  add:'M5 8h14l1 12-1 1H5l-1-1zM9 8V6a3 3 0 0 1 6 0v2M12 11v7m-3.5-3.5h7'}
const icon = key => `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`
const arrow = (name='next')=>icon(name)
const close = name => `<button class="icon close" data-close aria-label="${name}">${icon('close')}</button>`
bag.insertAdjacentHTML('beforeend',icon('bag'))
$('.back').innerHTML=icon('back')
const docLinks = () => Object.keys(docs).map(k=>`<a href="#/${k}/">${docs[k].title}</a>`).join('')
const order=['wide-black','wide-pink','wide-white','tee','longsleeve','tank-men','tank-women','believe-pink','rug','believe-black'].map(id=>byId.get(id))
const number = p => String(order.indexOf(p)+1).padStart(2,'0')
const ink=p=>p.id.startsWith('wide-')
const rug=p=>p.id==='rug'
const cover=p=>ink(p)?1:0
const tone=p=>p.label?.split(',')[0].replace('черный','чёрный')
const caption=p=>p.id.startsWith('tank-')?p.label[0].toUpperCase()+p.label.slice(1)+' майка':
  ink(p)?p.name.slice(p.name.indexOf('«')+1,-1).replace('Черная','Чёрная'):p.id.startsWith('believe-')?'BELIVE · '+tone(p).replace(/(ый|ий)$/,'ая'):p.name
const fitName={Ж:'Женский',М:'Мужской'}
function href(p,c={}) {
  const q=new URLSearchParams()
  if(c.fit) q.set('fit',c.fit)
  if(c.size) q.set('size',c.size)
  return '#/tproduct/'+p.slug+'/'+(q.size?'?'+q:'')
}
const query=()=>new URLSearchParams(location.hash.split('?')[1])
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
const pageTitle='Доронин в деле — магазин'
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
  return '#/'+(q.size?'?'+q:'')
}
function stock(filter){
  return order.filter(p=>filter==='all'||(!rug(p)&&(!p.id.startsWith('tank-')||p.id==='tank-'+filter)))
}
const catalogFrames=new Map()
const picture=p=>{
  const frame=catalogFrames.get(p.id)??(rug(p)?1:cover(p))
  const alt=rug(p)?p.photos[0].split(' на борту')[0]:p.photos[frame]
  return `<div class="picture${rug(p)?' carpet':''}"><img src="${src(p,frame,true)}" draggable="false" alt="${e(alt)}"></div>`
}
const num=p=>`<span class="nr">${number(p)}.</span>`
function productLink(p){
  return `<a class="item" href="${catalogHref(p)}" data-id="${p.id}" aria-label="${number(p)}. ${e(caption(p))}, ${prices(p,true)}">
    ${num(p)}${picture(p)}<span class="legend"><span>${e(caption(p))}</span>${prices(p)}</span></a>`
}
const indexItem=p=>`<article data-id="${p.id}" class="entry">
  <a class="mini" href="${catalogHref(p)}" aria-label="${e(caption(p))}" tabindex="-1">${picture(p)}</a>
  <div class="record"><a class="ident" href="${catalogHref(p)}">${num(p)}<span>${e(caption(p))}</span>${prices(p)}</a>
  <div class="buy"></div></div></article>`
function catalog(){
  leaveCatalog()
  const previous=$('.shop')
  const ids=new Set([...main.querySelectorAll('.item,.entry')].map(el=>el.dataset.id))
  document.title=pageTitle
  const prefs=settings(), {filter,view,zoom}=prefs
  const set=stock(filter)
  const isSmall=compact.matches
  const pane=isSmall?(view==='index'?'index':'grid'):view
  const scale=Math.min(zoom,isSmall?2:1)
  const dense=$('.density'), layout=$('.layout')
  const resize=()=>{
    const smaller=scale===(isSmall?2:1)||(scale===1&&history.state?.shrinking)
    dense.innerHTML=icon(smaller?'minus':'plus')
    const label=smaller?'Уменьшить фотографии':'Увеличить фотографии'
    dense.title=label; dense.setAttribute('aria-label',label)
    dense.onclick=()=>update({...prefs,zoom:scale+(smaller?-1:1)},dense,smaller)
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
  main.innerHTML=`<h1 class="sr">Доронин в деле. Магазин</h1><div class="shop ${pane} scale-${scale} ${filter}">
  ${pane==='index'?'':`<div class="rack">${set.map(productLink).join('')}</div>`}
  ${pane==='grid'?'':`<section class="index" aria-label="Список с ценами и размерами">${set.map(indexItem).join('')}</section>`}
  </div>`
  if(previous){
    if(!previous.classList.contains(pane)||!previous.classList.contains('scale-'+scale))reveal($('.shop'))
    else for(const node of main.querySelectorAll('.item,.entry')){
      if(!ids.has(node.dataset.id))reveal(node,6)
    }
  }
  function update(opts,control,shrinking=false){
    history.replaceState({...history.state,shrinking},'',homeUrl(opts))
    catalog()
    control.focus({preventScroll:true})
    window.scrollTo(0,0)
  }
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
  if(location.hash!==next||writeMode&&history.state?.mode!==mode){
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
    if(cart.find(x=>lineKey(row)===lineKey(x))?.count===99){issue.textContent='В корзине уже 99 штук. Это максимум.';return}
    change(row,1);populate();open(basket,add)
  }
  draw()
}

let cart = []
const cartKey = document.documentElement.hasAttribute('data-preview') ? 'doronin.index.local' : cartStorageKey
function readCart() {
  try { cart = parseCart(localStorage.getItem(cartKey)) } catch {}
}
function bagText() {
  const qty=totals(cart).quantity
  for (const btn of document.querySelectorAll('.bag,.dock'))btn.setAttribute('aria-label','Корзина. Товаров — '+qty)
  document.querySelectorAll('.counter').forEach(el=>{el.textContent=el.closest('.dock')?String(qty).padStart(2,'0'):qty||''})
}
function change(row, count) {
  cart = changeCount(cart, row, count)
  try { localStorage.setItem(cartKey, JSON.stringify(cart)) } catch {}
  bagText()
}
function heading(name, id, label) {
  return `<div class="bar"><h2 tabindex="-1" id="${id}-title">${name}</h2>${close(label)}</div>`
}
function line(p, choice, extra) {
  return `<a href="${href(p, choice)}" class="row"><img alt="" src="${src(p, cover(p), true)}">
    <span>${e(caption(p))}${choice?.size ? `<small>${choice.fit ? fitName[choice.fit] + ' крой · ' : ''}${choice.size}</small>` : ''}</span>
    ${extra}</a>`
}
function open(dialog, trigger) {
  trigger.focus({preventScroll:true})
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
  $('h2, [data-close]', dialog).focus({preventScroll: true})
}
function populate() {
  const total = totals(cart)
  basket.innerHTML = heading('Корзина', 'basket', 'Закрыть корзину') + cart.map((row, i) => {
    const p = byId.get(row.id)
    return `<div class="order" data-row="${i}">${line(p, row, price(p.price * row.count))}
      <div class="adjust">
        <button data-change="-1" aria-label="Уменьшить количество" ${row.count === 1 ? 'disabled' : ''}><span>−</span></button>
        <span>${row.count}</span>
        <button data-change="1" aria-label="Увеличить количество" ${row.count === 99 ? 'disabled' : ''}><span>+</span></button>
        <button data-change="remove"><span>Удалить</span></button>
      </div>
    </div>`
  }).join('') + (cart.length ? `<p class="total">Итого <span>${price(total.price)}</span></p>
    <p class="demo">Это демоверсия. Оформить и оплатить заказ пока нельзя.</p>` : '<p class="empty">Корзина пуста</p>') +
    '<button class="primary" data-close><span>Продолжить выбор</span></button>'
  $('#status').textContent = cart.length ? 'Итого в корзине — ' + price(total.price) : 'Корзина пуста'
}
bag.onclick = () => { populate(); open(basket, bag) }
basket.addEventListener('click', event => {
  const button = event.target.closest('[data-change]')
  if (!button) return
  const i = +button.closest('.order').dataset.row
  const action = button.dataset.change
  change(cart[i], action === 'remove' ? -cart[i].count : +action)
  populate()
  const dest = $('[data-row="' + Math.min(i, cart.length - 1) + '"]', basket)
  const target = dest && ($('[data-change="' + action + '"]:enabled', dest) || $('button:enabled', dest))
  ;(target || $('.primary', basket)).focus()
})
window.addEventListener('storage', event => {
  if (!event.key || event.key === cartKey) {
    readCart()
    bagText()
    if (basket.open) populate()
  }
})
readCart()
bagText()

function gallery(p, firstFrame) {
  const panel = $('.gallery')
  const pic = $('.view-photo img', panel)
  const count = p.photos.length
  const patterned = p.turntable
  const arrows = `<div class="pager">
    <button class="icon" data-step="-1" aria-label="Предыдущее фото">${arrow('prev')}</button>
    <output aria-live="polite"></output>
    <button class="icon" data-step="1" aria-label="Следующее фото">${arrow()}</button>
  </div>`
  $('.nav-photo', panel).innerHTML = arrows
  viewer.innerHTML = close('Закрыть фотографию') +
    '<div class="large"><button class="zoom" aria-label="Увеличить фото" aria-pressed="false"><img alt="" draggable="false"></button></div>' + arrows
  const large = $('.large', viewer)
  const zoom = $('.zoom', viewer)
  let frame = firstFrame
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
      img.src = src(p, frame)
      img.alt = p.photos[frame]
      img.parentElement.setAttribute('aria-description',img.alt)
      $('output',root).textContent=(frame+1)+' / '+count
      const dots=$('.dots',root)
      if(dots) [...dots.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===frame)))
    }
    if (viewer.open) magnify(false)
    if (save && history.state?.frame !== frame) history.replaceState({...history.state, frame}, '')
  }
  // Opposite faces, macro details and a portrait have different aspect ratios.
  // Reserve the same stage and leave each photograph uncropped.
  function preload() {
    for (let i = 0; i < count; i++) if (i !== frame) {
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
  if (patterned) preload()
  for (const root of [panel, viewer]) {
    const target = $('.view-photo, .zoom', root)
    for (const button of root.querySelectorAll('[data-step]')) {
      button.onclick = () => show(frame + Number(button.dataset.step))
    }
    root.onkeydown = ev => {
      if (ev.altKey || ev.metaKey || ev.ctrlKey) return
      if (['ArrowLeft', 'ArrowRight'].includes(ev.key)) {
        ev.preventDefault()
        show(frame + (ev.key === 'ArrowRight' ? 1 : -1))
      }
    }
    let start = null, dragged = false
    target.onpointerdown = ev => {
      if (!ev.isPrimary || ev.button !== 0 || target.matches('[aria-pressed="true"]')) return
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
      else { open(viewer, target); show(frame) }
    }
  }
  // Native dialog focus restoration is synchronous. Do not steal focus
  // from a radio button if the customer has already moved on.
  viewer.onclose = () => { if (!viewer.open) magnify(false) }
}


const route=()=>location.hash.slice(1).split('?')[0]||'/'
const current=()=>products.find(p=>route()==='/tproduct/'+p.slug+'/')
const onIndex=()=>route()==='/'
function productUrl(p,c,mode) {
  const base=href(p,c)
  return mode&&mode!=='thing'?base+(base.includes('?')?'&':'?')+'mode='+mode:base
}
function detail(p,state){
  const q=query()
  if(q.has('fit')||q.has('size')){
    const fit=Object.hasOwn(p.fits||{},q.get('fit'))?q.get('fit'):''
    const size=q.get('size')||''
    saveChoice(p,{fit,size:(!p.fits||fit)&&available(p,size,fit)?size:''})
  }
  document.title=caption(p)+' — Доронин в деле'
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
    <div class="sheet" hidden>${p.photos.map((desc,i)=>`<div class="frame"><span>${i+1}.</span><button data-photo="${i}" aria-label="Увеличить фото ${i+1}. ${e(desc)}"><img loading="lazy" alt="${e(desc)}" src="${src(p,i)}"></button></div>`).join('')}</div>
    ${scene?`<div hidden class="scene"><img class="portrait" src="${src(p,rug(p)?1:0)}" alt="${e(p.photos[rug(p)?1:0])}">${print<0?'':`<div class="type-crop"><img src="${src(p,print)}" alt="${e(p.photos[print])}"></div>`}</div>`:''}
    <section class="details">
      <div class="heading"><h1>${num(p)} ${e(caption(p))}</h1>${prices(p)}</div>
      <div class="purchase"></div>
      <div class="small-links">
        <button class="facts" aria-expanded="false" aria-controls="spec"><span>Подробнее</span></button>
        ${related.length?`<nav aria-label="Цвет">${related.map(x=>`<a href="${href(x)}" data-sibling ${x===p?'aria-current="page"':''}><span>${tone(x)}</span></a>`).join('')}</nav>`:''}
      </div>
      <div id="spec" hidden>
      ${note?`<p>${e(note)}</p>`:''}${p.detail?`<p>${e(p.detail)}.</p>`:''}
      ${inscription?`<p>${e(inscription)}</p>`:''}
      <a href="#/shipping-payment/">Оплата и доставка</a> · <a href="#/return/">Возврат</a>
      </div>
    </section></article>`
  purchase(p,$('.purchase'),true)
  gallery(p,state.frame??cover(p))
  const reflect=(mode,writeMode=false)=>{
    const active=modes.some(([s])=>s===mode)?mode:'thing'
    const detail=$('.detail')
    detail.dataset.mode=active
    screens.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',el.dataset.screen===active))
    for(const [key,name] of Object.entries({thing:'.gallery',sheet:'.sheet',scene:'.scene'})){
      if($(name))$(name).hidden=key!==active
    }
    rememberProduct(p,choiceFor(p),active,writeMode)
  }
  for(const button of screens.querySelectorAll('button'))button.onclick=()=>{
    if(button.getAttribute('aria-pressed')==='true')return
    reflect(button.dataset.screen,true)
    scrollTo(0,0)
    reveal($('.detail>:is(.gallery,.sheet,.scene):not([hidden])'))
  }
  reflect(state.mode||q.get('mode'))
  if(state.expanded){$('#spec').hidden=false;$('.facts').setAttribute('aria-expanded','true')}
  $('.facts').onclick=ev=>{
    const spec=$('#spec')
    spec.hidden=!spec.hidden
    ev.currentTarget.setAttribute('aria-expanded',!spec.hidden)
    history.replaceState({...history.state,expanded:!spec.hidden},'')
    if(!spec.hidden){
      reveal(spec,4)
      spec.scrollIntoView({block:'nearest'})
    }
  }
}
function render(){
  leaveCatalog()
  const state=history.state||{}
  const p=current()
  const doc=docs[route().slice(1,-1)]
  const isShop=!p&&!doc?.html
  $('.density').hidden=$('.layout').hidden=!isShop
  $('.back').hidden=isShop
  $('.back').setAttribute('aria-label',state.inFlow?'Назад':'К витрине')
  $('.back').href=state.source||state.home?.hash||'#/'
  if(!isShop)$('.categories').innerHTML=''
  $('.categories').setAttribute('aria-label',p?'Просмотр товара':'Каталог')
  $('footer').hidden=!!p
  if(p)detail(p,state)
  else if(doc?.html){
    document.title=doc.title+' — Доронин в деле'
    main.innerHTML=`<div class="document"><p class="demo">Это демоверсия. Заказы пока не принимаются.</p>${doc.html}</div>`
  }else catalog()
  if(!p)$('footer').innerHTML=`<nav><a class="sign" href="#/" aria-label="Доронин в деле. К витрине">Доронин в деле</a>${docLinks()}<a href="mailto:7249541@mail.ru">7249541@mail.ru</a></nav>`
  bagText()
  scrollTo(0,state.scroll||0)
  const target=state.focused&&[...main.querySelectorAll('[data-id]')].find(x=>x.dataset.id===state.focused&&x.classList.contains(state.fromIndex?'entry':'item'))
  if(target){
    const a=target.matches('a')?target:$('.ident',target)
    a.focus({preventScroll:true})
    const r=a.getBoundingClientRect()
    if(r.bottom<64||r.top>innerHeight)a.scrollIntoView({block:'center'})
  }else if(location.hash&&!$('.categories').contains(document.activeElement))main.focus({preventScroll:true})
}
history.scrollRestoration='manual'
document.addEventListener('click',ev=>{
  const dialog=ev.target.closest('dialog')
  if(dialog&&ev.target.closest('[data-close]')){dialog.close();return}
  if(dialog&&dialog===ev.target){
    const r=dialog.getBoundingClientRect()
    if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)dialog.close()
    return
  }
  const link=ev.target.closest('a')
  if(!link||ev.metaKey||ev.altKey||ev.ctrlKey||ev.shiftKey)return
  if(link.matches('.skip')){ev.preventDefault();main.focus();return}
  if(!link.hash.startsWith('#/'))return
  ev.preventDefault()
  dialog?.close()
  const prev={...history.state,scroll:window.scrollY}
  if(onIndex()){
    prev.focused=link.closest('[data-id]')?.dataset.id
    prev.fromIndex=!!link.closest('.entry')
    prev.home={hash:location.hash||'#/',scroll:prev.scroll,focused:prev.focused,fromIndex:prev.fromIndex}
  }
  if(onIndex()||prev.scroll!==(history.state?.scroll||0))history.replaceState(prev,'')
  if(link.matches('[data-return]')&&prev.inFlow){history.back();return}
  const sibling=link.hasAttribute('data-sibling')
  const state={home:prev.home,inFlow:true}
  if(onIndex()&&catalogFrames.has(prev.focused))state.frame=catalogFrames.get(prev.focused)
  if(link.hasAttribute('data-filter')){
    if(link.hash===(location.hash||'#/'))return
    state.home=null
    state.inFlow=false
  }
  if(sibling){
    state.mode=prev.mode||query().get("mode")
    state.frame=prev.frame
    state.expanded=prev.expanded
    state.scroll=prev.scroll
    state.inFlow=prev.inFlow
  }
  if(Object.hasOwn(docs,link.hash.slice(2,-1)))state.source=location.hash||'#/'
  const address=link.hash
  history[sibling?'replaceState':'pushState'](state,'',address)
  render()
  if(sibling)$('[data-sibling][aria-current]')?.focus({preventScroll:true})
  if(!link.dataset.filter)reveal(main,sibling?0:5)
})
window.addEventListener('popstate',()=>{
  for(const modal of document.querySelectorAll('dialog[open]'))modal.close()
  render()
})
compact.addEventListener('change',()=>{if(onIndex())catalog()})
document.addEventListener('keydown',ev=>{
  if(ev.key!=='Escape'||$('dialog[open]')||onIndex())return
  const expanded=$('.facts[aria-expanded=true]')
  if(expanded){expanded.click();expanded.focus();return}
  $('.back').click()
})
render()
