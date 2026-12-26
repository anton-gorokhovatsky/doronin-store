// Only the owner sets script properties. No bot credentials, pairing code
// or recipient come from doPost. The standalone script stays private.
const TELEGRAM_BOT='doronin_store_orders_bot'
const JOB_PREFIX='tg.order.'
const TELEGRAM_TOKEN_KEY='TELEGRAM_BOT_TOKEN'

function telegramApi_(token,method,payload){
  try{
    const response=UrlFetchApp.fetch('https://api.telegram.org/bot'+token+'/'+method,{
      method:'post',contentType:'application/json',payload:JSON.stringify(payload),
      followRedirects:false,muteHttpExceptions:true,timeoutSeconds:4
    })
    const body=JSON.parse(response.getContentText())
    if(response.getResponseCode()===200&&body.ok===true)return {result:body.result}
    if(body.ok===false&&Number.isInteger(body.error_code))
      return {code:body.error_code,after:Number(body.parameters?.retry_after)||0}
  }catch(_){ /* Fetch errors can include the token in the URL. */ }
  return {code:'unknown'}
}

function telegramToken_(props){
  const token=props.getProperty(TELEGRAM_TOKEN_KEY)||''
  return /^[1-9]\d{4,15}:[A-Za-z0-9_-]{20,128}$/.test(token)?token:''
}

function telegramRecipient_(props,token){
  const recipient=props.getProperty('TELEGRAM_RECIPIENT')||''
  return token&&/^\d+:[1-9]\d{0,15}$/.test(recipient)&&recipient.split(':')[0]===token.split(':')[0]
    ?recipient:''
}

function telegramMessage_(recipient,text,button,suffix){
  const url='https://docs.google.com/spreadsheets/d/'+SHEET_ID+'/edit'+suffix
  return {chat_id:recipient.split(':')[1],text,protect_content:true,
    link_preview_options:{is_disabled:true},
    reply_markup:{inline_keyboard:[[{text:button,url}]]}}
}

function telegramAccepted_(response,message){
  const sent=response.result
  return !!sent&&sent.chat?.type==='private'&&String(sent.chat.id)===message.chat_id&&sent.message_id>0
}

// Only the owner's clock trigger reads updates, and only during setup.
function pairTelegram_(props,token){
  const code=props.getProperty('TELEGRAM_PAIRING')
  if(!/^[a-f0-9]{32}$/.test(code||''))return
  const bot=telegramApi_(token,'getMe',{}).result
  if(!bot?.is_bot||bot.username!==TELEGRAM_BOT||String(bot.id)!==token.split(':')[0])
    throw Error('Проверьте токен бота магазина.')
  const updates=telegramApi_(token,'getUpdates',{timeout:0,limit:100}).result
  if(!Array.isArray(updates))throw Error('Не удалось проверить команду привязки.')
  const chats=new Set()
  for(const {message:m} of updates){
    if(m?.chat?.type==='private'&&Number.isSafeInteger(m.chat.id)&&m.chat.id>0&&
       m.from?.id===m.chat.id&&m.from.is_bot===false&&!m.forward_origin&&
       m.text==='/start '+code&&Math.abs(Date.now()/1000-m.date)<86400)chats.add(m.chat.id)
  }
  if(chats.size!==1)return
  const recipient=bot.id+':'+[...chats][0]
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(2000))return
  try{
    if(props.getProperty('TELEGRAM_RECIPIENT')||props.getProperty('TELEGRAM_PAIRING')!==code||
       telegramToken_(props)!==token)return
    props.setProperty('TELEGRAM_RECIPIENT',recipient)
    props.deleteProperty('TELEGRAM_PAIRING')
  }finally{lock.releaseLock()}
  const message=telegramMessage_(recipient,'Уведомления подключены.\nНовые заявки из магазина будут приходить в этот чат.',
    'Открыть таблицу','')
  if(!telegramAccepted_(telegramApi_(token,'sendMessage',message),message))
    throw Error('Чат привязан. Проверьте, пришло ли сообщение о подключении.')
}

function telegramText_(id,order){
  const money=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,'\u00a0')+'\u00a0₽'
  const lines=order.text.replace(/ × (\d+) · (\d+) ₽/g,(_,count,sum)=>' ×\u00a0'+count+' · '+money(sum))
  return 'Новая заявка №\u00a0'+id+'\n\n'+lines+'\n\nИтого '+money(order.total)
}

function queueTelegram_(id,order){
  try{
    const props=PropertiesService.getScriptProperties()
    const recipient=telegramRecipient_(props,telegramToken_(props))
    if(!recipient)return
    const ticket=JOB_PREFIX+id
    props.setProperty(ticket,JSON.stringify({recipient,text:telegramText_(id,order),attempts:0,at:0}))
    return ticket
  }catch(_){console.error('Не удалось поставить уведомление в очередь',id)}
}

function deliverTelegram_(ticket,confirmed){
  const id=ticket.slice(JOB_PREFIX.length)
  try{
    const props=PropertiesService.getScriptProperties()
    const lock=LockService.getScriptLock()
    if(!lock.tryLock(1000))return
    let token,job
    try{
      token=telegramToken_(props)
      job=JSON.parse(props.getProperty(ticket)||'null')
      if(!job||job.at===null||job.at>Date.now()||job.recipient!==telegramRecipient_(props,token))return
      // Recheck by ID on the next attempt if the sheet has been reordered.
      // Claim before sending so two workers cannot send the same order.
      job.at=null
      delete job.error
      job.claimed=Date.now()
      job.attempts++
      props.setProperty(ticket,JSON.stringify(job))
    }finally{lock.releaseLock()}
    let result={code:'sheet',after:0}
    try{
      const sheet=confirmed?.sheet||SpreadsheetApp.openById(SHEET_ID).getSheetByName('Заявки')
      const row=confirmed?.row||findOrderRow_(sheet,id)
      if(row){
        const suffix='#gid='+sheet.getSheetId()+'&range=A'+row+':M'+row
        const message=telegramMessage_(job.recipient,job.text,'Открыть заявку',suffix)
        result=telegramApi_(token,'sendMessage',message)
        if(telegramAccepted_(result,message)){
          props.deleteProperty(ticket)
          return
        }
      }
    }catch(_){ /* If sending started, keep the actual response. */ }
    // sendMessage has no idempotency key. A lost answer may mean delivered.
    // Only retry a known rejection or a failed sheet read automatically.
    const retry=result.code==='sheet'||result.code===429||result.code>=500
    if(retry&&job.attempts<5){
      job.at=Date.now()+1000*Math.max(result.after,60*Math.pow(2,job.attempts-1))
    }
    job.error=result.code||'unknown'
    props.setProperty(ticket,JSON.stringify(job))
    if(job.at===null)console.error('Проверьте уведомление о заявке',id,job.error)
  }catch(_){console.error('Сбой уведомления о заявке',id)}
}

// Explicit recovery when persistence failed. Never forward a spreadsheet
// cell verbatim. Rebuild the lines from the catalogue and check J, K and L.
function restoreOrder_(id){
  const sheet=SpreadsheetApp.openById(SHEET_ID).getSheetByName('Заявки')
  const row=findOrderRow_(sheet,id)
  if(!row)return
  const [lines,quantity,total]=sheet.getRange(row,10,1,3).getValues()[0]
  if(typeof lines!=='string')return
  const items=lines.split('\n').map(line=>{
    const match=line.match(/^(.+) × (\d{1,2}) · \d+ ₽$/)
    if(!match)return null
    const key=Object.keys(STOCK).find(key=>STOCK[key][0]===match[1])
    if(!key)return null
    const [item,fit,size]=key.split('/')
    return {id:item,size,fit,count:Number(match[2])}
  })
  const order=makeOrder({items,total})
  if(order&&order.text===lines&&order.quantity===quantity)return order
}

// Manual retry requires a private chat check first. Restoring a missing
// job is a separate operation because delivered jobs are also absent.
function telegramRetry_(props,recipient,command,id){
  if(!/^D[0-9A-F]{15}$/.test(id||''))return
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(1000))return
  try{
    if(props.getProperty(command)!==id)return
    props.deleteProperty(command)
    const key=JOB_PREFIX+id
    const job=JSON.parse(props.getProperty(key)||'null')
    let text
    if(command==='TELEGRAM_RESTORE'&&!job){
      const order=restoreOrder_(id)
      if(order)text=telegramText_(id,order)
    }else if(command==='TELEGRAM_RETRY'&&job?.at===null&&job.recipient===recipient&&
        (job.error||Date.now()-job.claimed>420000)){
      text=job.text
    }
    if(text)props.setProperty(key,JSON.stringify({recipient,text,attempts:0,at:0}))
    else console.error('Проверьте номер заявки и состояние уведомления',id)
  }finally{lock.releaseLock()}
}

// Run once a minute. Only the owner can request manual recovery.
function telegramTick(){
  const props=PropertiesService.getScriptProperties()
  const token=telegramToken_(props)
  if(!token)return
  if(!props.getProperty('TELEGRAM_RECIPIENT'))return pairTelegram_(props,token)
  const recipient=telegramRecipient_(props,token)
  if(!recipient)throw Error('Привязка чата не соответствует боту.')
  for(const key of ['TELEGRAM_RETRY','TELEGRAM_RESTORE'])
    telegramRetry_(props,recipient,key,props.getProperty(key))
  const all=props.getProperties()
  let batch=0
  for(const key of Object.keys(all)){
    if(!key.startsWith(JOB_PREFIX))continue
    const job=JSON.parse(all[key])
    if(job.recipient!==recipient||job.at===null||job.at>Date.now())continue
    deliverTelegram_(key)
    if(++batch===10)break
  }
}
