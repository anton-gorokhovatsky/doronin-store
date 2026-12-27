import {products,cover} from '../src/data/catalog.js'

export const order=['wide-black','wide-pink','wide-white','tee','longsleeve','tank-men','tank-women','believe-pink','rug','believe-black'].map(id=>products.find(p=>p.id===id))
export const ink=p=>p.id.startsWith('wide-')
export const rug=p=>p.id==='rug'
export const tone=p=>p.label?.split(',')[0].replace('черный','чёрный')
export const caption=p=>p.id.startsWith('tank-')?p.label[0].toUpperCase()+p.label.slice(1)+' майка':
  ink(p)?p.name.slice(p.name.indexOf('«')+1,-1).replace('Черная','Чёрная'):p.id.startsWith('believe-')?'BELIVE · '+tone(p).replace(/(ый|ий)$/,'ая'):p.name

export const price=n=>n.toLocaleString('ru-RU')+' ₽'
export const brand='Магазин мерча Виктора Доронина'
export function homeSign(home, isCatalog) {
  const name='Доронин в деле'
  return isCatalog
    ? `<span class="sign" aria-current="page">${name}</span>`
    : `<a class="sign" href="${home}" aria-label="${name}. К витрине">${name}</a>`
}
export const notFound='Страница не найдена'
const descriptions={
  '/shipping-payment/':'Как оставить заявку, указать адрес пункта выдачи Яндекс Маркета и узнать стоимость доставки.',
  '/return/':'Как вернуть товар и какие данные понадобятся.',
  '/oferta/':'Кто принимает заявки, что вы обсудите с менеджером и как изменить или отменить заявку.',
  '/policy/':'Какие данные собирает магазин и как их использует.',
  '/consent/':'Какие данные нужны для рассмотрения заявки и как отозвать согласие на их обработку.',
}
export function pageInfo(path, product, doc){
  const photo=product||order.find(p=>rug(p))
  const title=product?caption(product):doc?.title
  const description=product
    ? price(product.price)+'. '+(product.turntable?caption(product)+' с ковровым узором':rug(product)?product.photos[0].split(' на борту')[0]:caption(product)+'. '+product.detail)+'.'
    : descriptions[path] || 'Футболки с надписями. Футболка, майки и лонгслив с ковровым узором. И сам ковёр.'
  return {
    title:title?title+' — '+brand:brand,
    description,
    image:'share/'+photo.id+'.jpg',
    alt:photo.photos[cover(photo)],
    width:1200,
    height:rug(photo)?799:1200,
  }
}
