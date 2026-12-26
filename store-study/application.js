import {invalidFields} from './request.js'
import {price} from './content.js'
import {totals} from '../src/scripts/model.js'
import {reveal} from './motion.js'

// Contacts stay in this document's form and never enter the saved cart or URL.
// Cart rows restored from storage can have a different property order.
export const cartFingerprint=rows=>JSON.stringify(rows.map(({id,size,fit,count})=>[id,size,fit,count]))
const fields=[
  ['name','Как к вам обращаться?','text','name'],
  ['phone','Телефон с кодом страны','tel','tel'],
  ['email','Электронная почта','email','email'],
  ['telegram','Имя пользователя в Telegram','text','off',true],
  ['delivery','Город и адрес пункта выдачи Яндекс Маркета','textarea','off'],
  ['promo','Промокод','text','off',true],
]
const confirmLabel='Отправить заявку'
const changed='Корзина изменилась. Проверьте состав заявки перед отправкой.'
const retry='Не удалось подтвердить отправку. Проверьте подключение и повторите попытку на этой странице, не меняя данные.'

function control([name,label,type,auto,optional]){
  const attributes=`id="request-${name}" name="${name}" autocomplete="${auto}" aria-describedby="error-${name}" ${optional?'':'required'}`
  return `<div class="field"><label for="request-${name}">${label}${optional?' <small>необязательно</small>':''}</label>
    ${type==='textarea'?`<textarea rows="1" ${attributes}></textarea>`:`<input type="${type}" ${attributes}>`}
    <p class="issue" id="error-${name}"></p></div>`
}

export function application({basket,heading,home,receiver,getCart,complete,showCart}){
  const testForm=basket.hasAttribute('data-test-form')
  const summary=basket.querySelector('.basket-content')
  const live=basket.querySelector('#status')
  const panel=document.createElement('div')
  panel.className='request'
  panel.hidden=true
  basket.append(panel)
  let sending=false, lastBody, lastId, reviewed, receipt
  const activate=()=>{
    summary.hidden=true
    panel.hidden=false
    basket.setAttribute('aria-labelledby','request-title')
    basket.querySelector('.retry')?.remove()
    if(basket.open){
      basket.scrollTop=0
      panel.querySelector('h2').focus({preventScroll:true})
      reveal(panel,8)
    }
  }
  const back=warning=>{
    if(sending)return
    panel.hidden=true
    summary.hidden=false
    basket.setAttribute('aria-labelledby','basket-title')
    showCart(warning)
    const target=summary.querySelector('[data-apply]')||summary.querySelector('h2')
    target.focus()
    if(warning)live.textContent=warning
    reveal(target.closest('.basket-content').querySelector('.total'),-6)
  }
  function showReceipt(id){
    const title=testForm?'Тестовая заявка отправлена':'Заявка отправлена'
    const note=testForm?'':'Менеджер свяжется с вами, чтобы уточнить детали заказа.'
    panel.innerHTML=heading(title,'request','Закрыть')+`
      <p class="receipt">Номер заявки <strong>${id}</strong></p>
      ${note?`<p>${note}</p>`:''}
      <button class="primary" data-close><span>Продолжить выбор</span></button>`
    activate()
    live.textContent=title+'. Номер заявки '+id+'. '+note
    receipt=id
  }
  function start(){
    if(!getCart().length||sending)return
    if(!panel.querySelector('form'))createForm()
    reviewed=cartFingerprint(getCart())
    const {quantity,price:sum}=totals(getCart())
    panel.querySelector('.total').innerHTML=`<span>${quantity} шт.</span> · <span>${price(sum)}</span>`
    live.textContent=''
    activate()
  }
  function createForm(){
    panel.innerHTML=heading('Заявка','request','Закрыть форму')+`
      <div class="review"><button type="button" class="under" data-return-cart><span>К корзине</span></button><p class="total"></p></div>
      <form novalidate method="post">
        ${testForm?'<p class="notice">В этой форме указывайте только вымышленные данные.</p>':''}
        ${fields.map(control).join('')}
        <input hidden name="website" autocomplete="off" tabindex="-1">
        ${testForm?'':'<p class="notice">Менеджер свяжется с вами и уточнит сумму с учётом доставки.</p>'}
        <div class="consent"><input type="checkbox" id="consent" name="consent" required aria-describedby="error-consent">
          <label for="consent">Даю согласие на обработку персональных данных</label>
          <p class="issue" id="error-consent"></p>
          <div class="consent-links">
            <a href="${home}consent/" target="_blank" rel="noopener">Текст согласия</a>
            <a href="${home}policy/" target="_blank" rel="noopener">Политика конфиденциальности</a>
          </div>
        </div>
        <p class="issue problem" role="alert" tabindex="-1"></p>
        <button class="primary" type="submit"><span>${confirmLabel}</span></button>
      </form>`
    const form=panel.querySelector('form')
    const submit=form.querySelector('button')
    const problem=form.querySelector('.problem')
    // Chrome keeps the textarea's rows height during autofill, even with field-sizing.
    const delivery=form.elements.delivery
    function fitAddress(){
      delivery.style.height=''
      if(CSS.supports('field-sizing:content')&&!delivery.matches(':autofill'))return
      const {scrollHeight,clientHeight,offsetHeight}=delivery
      if(scrollHeight>clientHeight)delivery.style.height=scrollHeight+offsetHeight-clientHeight+'px'
    }
    delivery.addEventListener('input',()=>{
      fitAddress()
      // WebKit can leave the caret below the dialog or inside the scrolled textarea after a paste.
      requestAnimationFrame(()=>{
        if(document.activeElement!==delivery)return
        if(delivery.selectionStart===delivery.value.length)delivery.scrollTop=delivery.scrollHeight
        const {top,bottom}=delivery.getBoundingClientRect()
        if(top<0||bottom>innerHeight)delivery.scrollIntoView({block:'nearest'})
      })
    })
    if(window.ResizeObserver){
      let width=0
      new ResizeObserver(([{contentRect}])=>{
        if(width===contentRect.width)return
        width=contentRect.width
        if(width)fitAddress()
      }).observe(delivery)
    }
    const returnButton=panel.querySelector('[data-return-cart]')
    returnButton.onclick=()=>back('')
    if(!receiver){
      problem.textContent='В этой версии отправка заявок отключена.'
      submit.disabled=true
    }
    function report(input,message){
      form.querySelector('#error-'+input.name).textContent=message
      if(message)input.setAttribute('aria-invalid','true')
      else input.removeAttribute('aria-invalid')
    }
    form.oninput=event=>{
      if(event.target.hasAttribute('aria-invalid'))report(event.target,'')
      if(receiver)problem.textContent=''
    }
    function busy(value){
      if(value)submit.focus()
      sending=value
      for(const field of form.elements)if(field!==submit)field.disabled=value
      returnButton.disabled=value
      submit.setAttribute('aria-disabled',String(value))
      submit.querySelector('span').textContent=value?'Отправляем…':confirmLabel
      live.textContent=value?'Отправляем заявку.':''
    }
    form.onsubmit=async event=>{
      event.preventDefault()
      if(!receiver||sending)return
      const items=getCart()
      if(!items.length||reviewed!==cartFingerprint(items))return back(changed)
      const data=Object.fromEntries([...new FormData(form)].map(([key,v])=>[key,v.trim()]))
      // Keep pasted international numbers intact. Normalize typographic separators only.
      data.phone=data.phone.replace(/[‐‑‒–—−]/g,'-').replace(/\s/g,' ')
      data.consent=form.elements.consent.checked
      const issues=invalidFields(data)
      if(!data.consent)issues.consent='Чтобы отправить заявку, подтвердите согласие на обработку данных.'
      for(const el of form.querySelectorAll('input:not([hidden]),textarea'))report(el,issues[el.name]||'')
      const invalid=form.querySelector('[aria-invalid=true]')
      problem.textContent=''
      if(invalid){
        invalid.focus({preventScroll:true})
        const target=invalid.closest('.field')||invalid
        target.scrollIntoView({block:'center'})
        return
      }

      const payload={...data,items:items.map(({id,size,fit,count})=>({id,size,fit,count})),total:totals(items).price}
      const body=JSON.stringify(payload)
      if(body!==lastBody){
        lastId='D'+crypto.randomUUID().replaceAll('-','').slice(-15).toUpperCase()
        lastBody=body
      }
      busy(true)
      const controller=new AbortController()
      const timer=setTimeout(()=>controller.abort(),25000)
      let reply
      try{
        const response=await fetch(receiver,{
          method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
          body:JSON.stringify({...payload,id:lastId})
        })
        if(response.ok)reply=await response.json()
      }catch{ /* The row may already exist. Keep the ID when retrying. */ }
      finally{clearTimeout(timer);busy(false)}
      if(reply?.status==='saved'&&reply.id===lastId){
        complete(reviewed)
        showReceipt(lastId)
        lastBody=lastId=reviewed=undefined
        return
      }
      if(basket.open&&reviewed!==cartFingerprint(getCart()))return back(changed)
      if(reply?.status==='check')return back('Не удалось проверить товары и цены. Обновите страницу и проверьте корзину. Форму придётся заполнить заново.')
      problem.textContent=reply?.status==='invalid'?'Проверьте данные в заявке и попробуйте ещё раз.':retry
      if(basket.open)problem.focus()
    }
  }
  basket.addEventListener('click',ev=>{
    if(ev.target.closest('[data-apply]'))start()
  })
  basket.addEventListener('close',()=>{
    if(basket.open||sending)return
    if(receipt){panel.replaceChildren();receipt=undefined}
    panel.hidden=true
    summary.hidden=false
    basket.setAttribute('aria-labelledby','basket-title')
  })
  return {
    active:()=>!panel.hidden,
    update(){
      if(sending||receipt)return
      if(!panel.hidden&&reviewed!==cartFingerprint(getCart()))back(changed)
    }
  }
}
