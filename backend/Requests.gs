// Google Apps Script, V8. Deploy the output of scripts/receiver.js.
// No read route, no client-supplied prices, no contacts in responses or logs.
const HEADERS=['Номер заявки','Дата и время','Статус','Имя','Электронная почта','Телефон',
  'Telegram','Пункт выдачи Яндекс Маркета','Промокод','Состав заявки','Количество','Сумма, ₽','Комментарий менеджера']

function doPost(event){
  const started=Date.now()
  const reply=(status,id)=>ContentService.createTextOutput(JSON.stringify({status,id}))
    .setMimeType(ContentService.MimeType.JSON)
  const body=event&&event.postData&&event.postData.contents
  if(!body||body.length>12000)return reply('invalid')
  let data
  try{ data=JSON.parse(body) }catch(_){ return reply('invalid') }
  if(!data||typeof data.id!=='string'||!/^D[0-9A-F]{15}$/.test(data.id)||data.website!==''||
      data.consent!==true||Object.keys(invalidFields(data)).length)return reply('invalid')
  const order=makeOrder(data)
  if(!order)return reply('check')
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(10000))return reply('retry')
  let ticket,confirmed
  try{
    const sheet=SpreadsheetApp.openById(SHEET_ID).getSheetByName('Заявки')
    const last=sheet.getLastRow()
    if(!last||sheet.getRange(1,1,1,HEADERS.length).getValues()[0].some((v,i)=>v!==HEADERS[i]))return reply('retry')
    if(findOrderRow_(sheet,data.id,last))return reply('saved',data.id)
    const cache=CacheService.getScriptCache()
    const minute='requests:'+Math.floor(Date.now()/60000)
    const requests=Number(cache.get(minute))||0
    if(requests>=40)return reply('retry')
    cache.put(minute,String(requests+1),60)
    if(last===sheet.getMaxRows())sheet.insertRowsAfter(last,100)
    const values=[data.id,new Date(),'Новая',data.name,data.email,data.phone,data.telegram,
      data.delivery,data.promo,order.text,order.quantity,order.total,'']
    // Preformatted text columns plus a literal prefix for formula-like input.
    const safe=values.map(v=>typeof v==='string'&&/^[\s]*[=+\-@']/.test(v)?"'"+v:v)
    sheet.getRange(last+1,1,1,values.length).setValues([safe])
    SpreadsheetApp.flush()
    // Queue only the server-generated order. If readback fails the worker
    // checks the row independently. An existing ID never queues a second job.
    ticket=queueTelegram_(data.id,order)
    if(sheet.getRange(last+1,1).getValue()!==data.id)return reply('retry')
    confirmed={sheet,row:last+1}
  }catch(_){return reply('retry')}
  finally{lock.releaseLock()}
  // Never wait on Telegram while holding the spreadsheet lock.
  // The storefront waits 25 s. Defer to the clock if saving was slow.
  if(ticket&&Date.now()-started<12000)deliverTelegram_(ticket,confirmed)
  return reply('saved',data.id)
}

function findOrderRow_(sheet,id,last=sheet.getLastRow()){
  if(last<2)return
  return sheet.getRange(2,1,last-1,1).createTextFinder(id)
    .matchEntireCell(true).matchCase(true).findNext()?.getRow()
}

function makeOrder(data){
  if(!Array.isArray(data.items)||!data.items.length||data.items.length>50)return null
  const lines=[],seen=new Set()
  let total=0,quantity=0
  for(const item of data.items){
    if(!item||!Number.isInteger(item.count)||item.count<1||item.count>99)return null
    if([item.id,item.fit,item.size].some(v=>typeof v!=='string'||v.includes('/')))return null
    const key=[item.id,item.fit,item.size].join('/')
    const entry=STOCK[key]
    if(!Array.isArray(entry)||seen.has(key))return null
    seen.add(key)
    const [label,price]=entry
    lines.push(label+' × '+item.count+' · '+price*item.count+' ₽')
    total+=price*item.count
    quantity+=item.count
  }
  return total===data.total?{text:lines.join('\n'),quantity,total}:null
}
