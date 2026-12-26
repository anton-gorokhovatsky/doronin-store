import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { receiver } from '../scripts/receiver.js'
import { products } from '../src/data/catalog.js'
import { available, totals } from '../src/scripts/model.js'
import { invalidFields } from '../store-study/request.js'

const sheetId = 'test_private-sheet'
const request = {
  id: 'D000000000000001', consent: true, website: '',
  name: 'Тест', email: 'test@example.org', phone: '+7 (000) 000-00-00',
  telegram: '@example', delivery: 'Тестовый пункт выдачи', promo: 'TEST',
  items: [
    { id: 'longsleeve', fit: 'Ж', size: 'XS', count: 2 },
    { id: 'believe-black', fit: '', size: '', count: 1 },
  ],
  total: 20777,
}

// Run exactly the script prepared for deployment, with local stand-ins for
// Google services. Writes become visible only after a successful flush.
function fixture() {
  const rows = []
  const cache = new Map()
  const state = { rows, fail: '', locked: false, writes: 0, capacity: 1, now: 59000 }
  const properties = state.properties = new Map()
  state.logs = []
  state.calls = []
  const propertyStore = {
    getProperty: key => properties.get(key) ?? null,
    setProperty(key, value) {
      if (state.fail === 'queue') throw Error('Unavailable properties')
      properties.set(key, value)
    },
    getProperties: () => Object.fromEntries(properties),
    deleteProperty: key => properties.delete(key),
  }
  let pending
  const lock = {
    tryLock() {
      state.locked = state.fail !== 'busy'
      return state.locked
    },
    releaseLock() { state.locked = false },
  }
  const sheet = {
    getLastRow: () => rows.length,
    getSheetId: () => 789,
    getMaxRows: () => state.capacity,
    insertRowsAfter(row, count) { state.capacity = row + count },
    getRange(row, col, height = 1, width = 1) {
      const values = () => rows.slice(row - 1, row - 1 + height)
        .map(line => line.slice(col - 1, col - 1 + width))
      return {
        getValue: () => row > 1 && state.fail === 'verify' ? '' : values()[0][0],
        getValues: values,
        createTextFinder(value) {
          return {
            matchEntireCell(on) { this.entire = on; return this },
            matchCase(on) { this.exact = on; return this },
            findNext() {
              if (!this.entire || !this.exact) throw Error('Expected an exact request ID lookup')
              const index = values().findIndex(line => line.includes(value))
              return index < 0 ? null : { getRow: () => row + index }
            },
          }
        },
        setValues([line]) {
          if (state.fail === 'write') throw Error('Write failed')
          if (!state.locked || row > state.capacity || row !== rows.length + 1 ||
              col !== 1 || height !== 1 || width !== line.length) throw Error('Unexpected append')
          state.writes++
          pending = Array.from(line)
        },
      }
    },
  }
  const services = {
    console: { error: (...args) => state.logs.push(args.join(' ')) },
    PropertiesService: { getScriptProperties: () => propertyStore },
    UrlFetchApp: {
      fetch(url, options) {
        const method = url.split('/').pop()
        const body = JSON.parse(options.payload)
        state.calls.push({ method, body, locked: state.locked, rows: rows.length, url, options })
        const response = state.api(method, body)
        return { getResponseCode: () => response.error_code || 200,
          getContentText: () => JSON.stringify(response) }
      },
    },
    Date: class extends Date { static now() { return state.now } },
    LockService: { getScriptLock: () => lock },
    CacheService: { getScriptCache: () => ({ get: key => cache.get(key), put: (key, value) => cache.set(key, value) }) },
    SpreadsheetApp: {
      openById(id) {
        if (state.fail === 'open' || id !== sheetId) throw Error('Unavailable spreadsheet')
        return { getSheetByName: name => name === 'Заявки' ? sheet : null }
      },
      flush() {
        if (state.fail === 'flush' || !state.locked || !pending) throw Error('Flush failed')
        if (state.fail === 'slow') state.now += 13000
        rows.push(pending)
        pending = undefined
      },
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: text => ({ setMimeType: type => ({ type, text }) }),
    },
  }
  const headers = runInNewContext(receiver(sheetId) + '\nHEADERS', services)
  state.tick = services.telegramTick
  rows.push([...headers])
  assert.equal(services.doGet, undefined)
  state.post = (data = request) => {
    const contents = typeof data === 'string' ? data : JSON.stringify(data)
    const response = services.doPost({ postData: { contents } })
    assert.equal(state.locked, false)
    assert.equal(response.type, 'application/json')
    return JSON.parse(response.text)
  }
  return state
}

test('Для сборки обработчика обязателен идентификатор таблицы', () => {
  for (const id of [undefined, null, true, 12, '', 'one/two', 'name with spaces']) {
    assert.throws(() => receiver(id))
  }
})

test('Заявка попадает только в заданный лист, в ответе нет контактов', () => {
  const { post, rows } = fixture()
  assert.deepEqual(post({ ...request, sheetId: 'other', sheetName: 'other' }), { status: 'saved', id: request.id })
  assert.equal(rows.length, 2)
  const [id, date, status, ...cells] = rows[1]
  assert.equal(id, request.id)
  assert.ok(Number.isFinite(date.getTime()))
  assert.equal(status, 'Новая')
  assert.deepEqual(cells.slice(0, 6), [request.name, request.email, "'" + request.phone,
    "'" + request.telegram, request.delivery, request.promo])
  assert.match(cells[6], /Лонгслив, женский крой, XS × 2 · 13000 ₽/)
  assert.match(cells[6], /BELIVE · чёрная × 1 · 7777 ₽/)
  assert.deepEqual(cells.slice(7), [3, request.total, ''])
})

test('Формулы в полях контактов и доставки остаются текстом', () => {
  const { post, rows } = fixture()
  const inputs = ['  =1+1', '=test@example.org', request.phone, '@example', '-1', "'промо"]
  const [name, email, phone, telegram, delivery, promo] = inputs
  assert.equal(post({ ...request, name, email, phone, telegram, delivery, promo }).status, 'saved')
  assert.deepEqual(rows[1].slice(3, 9), inputs.map(value => "'" + value))
})

test('Невалидные данные и заявки без согласия не записываются', () => {
  const { post, rows } = fixture()
  for (const data of ['{', null, [], ' '.repeat(12001), { ...request, id: '' },
    { ...request, consent: false }, { ...request, consent: 'true' }, { ...request, website: 'filled' }]) {
    assert.deepEqual(post(data), { status: 'invalid' })
  }
  for (const [field, value] of Object.entries({
    name: ' ', email: 'x@', phone: '12', telegram: 42, delivery: '', promo: 'a'.repeat(65),
  })) {
    const data = { ...request, [field]: value }
    assert.ok(invalidFields(data)[field])
    assert.deepEqual(post(data), { status: 'invalid' }, field)
  }
  assert.equal(rows.length, 1)
  assert.equal(post({ ...request, telegram: '', promo: '' }).status, 'saved')
})

test('Приёмник сверяет цены и все доступные варианты с каталогом', () => {
  const { post, rows } = fixture()
  const items = []
  for (const p of products) {
    for (const fit of p.fits ? Object.keys(p.fits) : ['']) {
      for (const size of p.sizes || ['']) {
        if (available(p, size, fit)) items.push({ id: p.id, size, fit, count: 1, price: 0 })
      }
    }
  }
  const { quantity, price } = totals(items)
  assert.equal(post({ ...request, items, total: price }).status, 'saved')
  assert.equal(rows[1][9].split('\n').length, items.length)
  assert.deepEqual(rows[1].slice(10, 12), [quantity, price])
})

test('Неверные суммы, недоступные варианты и повтор позиций отклоняются до записи', () => {
  const { post, rows } = fixture()
  const [item] = request.items
  for (const items of [[], [null], [item, item], [{ ...item, fit: 'М' }],
    [{ ...item, id: 'unknown' }], [{ ...item, fit: 'Ж/' }], [{ ...item, size: 'L' }],
    ...[0, -1, 1.5, 100, '2'].map(count => [{ ...item, count }])]) {
    const total = items.reduce((sum, line) => sum + 6500 * (line?.count || 0), 0)
    assert.deepEqual(post({ ...request, items, total }), { status: 'check' })
  }
  assert.deepEqual(post({ ...request, total: 1 }), { status: 'check' })
  assert.equal(rows.length, 1)
})

test('Повтор после сбоя подтверждения не записывает вторую строку', () => {
  const state = fixture()
  state.fail = 'verify'
  assert.deepEqual(state.post(), { status: 'retry' })
  state.fail = ''
  assert.deepEqual(state.post(), { status: 'saved', id: request.id })
  assert.deepEqual(state.post(), { status: 'saved', id: request.id })
  assert.equal(state.rows.length, 2)
  assert.equal(state.writes, 1)
})

test('Занятый приёмник и ошибки таблицы не выдают подтверждение', () => {
  for (const step of ['busy', 'open', 'write', 'flush', 'header']) {
    const state = fixture()
    state.fail = step
    if (step === 'header') state.rows[0][5] = 'Другие данные'
    assert.deepEqual(state.post(), { status: 'retry' }, step)
    assert.equal(state.rows.length, 1, step)
  }
})

test('Минутный лимит не блокирует повторы и сбрасывается в начале следующей минуты', () => {
  const state = fixture()
  const send = i => state.post({ ...request, id: 'D' + String(i).padStart(15, '0') })
  for (let i = 1; i <= 40; i++) assert.equal(send(i).status, 'saved')
  assert.equal(send(41).status, 'retry')
  assert.equal(send(1).status, 'saved')
  assert.equal(state.writes, 40)
  state.now += 1000
  assert.equal(send(41).status, 'saved')
  assert.equal(state.writes, 41)
})

const fakeToken = '123456789:' + 'X'.repeat(35)
const pairing = 'a'.repeat(32)
const recipient = '123456789:909'
const telegramKey = 'tg.order.' + request.id
const start = { date: 59, chat: { id: 909, type: 'private' }, from: { id: 909, is_bot: false },
  text: '/start ' + pairing }
const sent = { ok: true, result: { chat: start.chat, message_id: 11 } }

function connected() {
  const state = fixture()
  state.properties.set('TELEGRAM_BOT_TOKEN', fakeToken)
  state.properties.set('TELEGRAM_RECIPIENT', recipient)
  state.api = () => sent
  return state
}

test('Привязка только владельцу по одноразовой команде в личном чате нужного бота', () => {
  const s = fixture()
  s.tick()
  assert.equal(s.calls.length, 0)
  s.properties.set('TELEGRAM_BOT_TOKEN', fakeToken)
  s.properties.set('TELEGRAM_PAIRING', pairing)
  const bot = { id: 123456789, is_bot: true, username: 'other_bot' }
  const updates = [
    { ...start, text: '/start' }, { ...start, from: { id: 555, is_bot: false } },
    { ...start, date: -90000 }, { ...start, forward_origin: {} },
    { ...start, chat: { ...start.chat, type: 'group' } },
  ].map(message => ({ message }))
  s.api = method => method === 'getMe' ? { ok: true, result: bot } :
    method === 'getUpdates' ? { ok: true, result: updates } : sent
  assert.throws(s.tick, /токен/)
  bot.username = 'doronin_store_orders_bot'
  s.tick()
  assert.equal(s.properties.has('TELEGRAM_RECIPIENT'), false)
  assert.equal(s.post({ ...request, chat_id: 101, TELEGRAM_RECIPIENT: recipient }).status, 'saved')
  assert.equal(s.properties.has(telegramKey), false)
  updates.push({ message: start }, { message: { ...start,
    from: { id: 555, is_bot: false }, chat: { id: 555, type: 'private' } } })
  s.tick()
  assert.equal(s.properties.has('TELEGRAM_RECIPIENT'), false)
  updates.pop()
  s.tick()
  assert.equal(s.properties.get('TELEGRAM_RECIPIENT'), recipient)
  assert.equal(s.properties.has('TELEGRAM_PAIRING'), false)
  const calls = s.calls.length
  assert.equal(s.calls.at(-1).body.chat_id, '909')
  assert.match(s.calls.at(-1).body.text, /Уведомления подключены/)
  s.tick()
  assert.equal(s.calls.length, calls)
})

test('В Telegram уходит только подтверждённая заявка без контактов, с кнопкой к её строке', () => {
  const s = connected()
  const data = { ...request, chat_id: -999, text: request.phone, token: 'injected' }
  for (const step of ['busy', 'open', 'write', 'flush']) {
    const failed = connected()
    failed.fail = step
    assert.equal(failed.post().status, 'retry')
    assert.equal(failed.calls.length, 0)
  }
  assert.equal(s.post({ ...data, consent: false }).status, 'invalid')
  assert.equal(s.post({ ...data, total: 0 }).status, 'check')
  assert.deepEqual(s.post(data), { status: 'saved', id: request.id })
  s.post(data)
  s.tick()
  assert.equal(s.calls.length, 1)
  const { url, body, locked, rows, options } = s.calls[0]
  assert.equal(locked, false)
  assert.equal(rows, 2)
  assert.equal(options.followRedirects, false)
  assert.ok(options.timeoutSeconds <= 5)
  assert.equal(url, 'https://api.telegram.org/bot' + fakeToken + '/sendMessage')
  assert.equal(body.chat_id, '909')
  assert.equal(body.text.replaceAll('\u00a0', ' '),
    'Новая заявка № D000000000000001\n\nЛонгслив, женский крой, XS × 2 · 13 000 ₽\nBELIVE · чёрная × 1 · 7 777 ₽\n\nИтого 20 777 ₽')
  assert.deepEqual(body.reply_markup.inline_keyboard, [[{ text: 'Открыть заявку',
    url: 'https://docs.google.com/spreadsheets/d/' + sheetId + '/edit#gid=789&range=A2:M2' }]])
  assert.equal(s.properties.has(telegramKey), false)
  for (const key of ['name', 'email', 'phone', 'telegram', 'delivery', 'promo']) {
    assert.ok(!JSON.stringify(body).includes(request[key]))
  }
})

test('Сбой проверки записи не теряет уведомление и не размножает заявку', () => {
  const s = connected()
  s.fail = 'verify'
  assert.equal(s.post().status, 'retry')
  assert.equal(s.calls.length, 0)
  s.fail = ''
  assert.equal(s.post().status, 'saved')
  s.tick()
  s.tick()
  assert.equal(s.writes, 1)
  assert.equal(s.calls.length, 1)
})

test('Отложенная отправка учитывает retry_after, перестановку строк и параллельный запуск', () => {
  const s = connected()
  s.api = () => {
    s.tick()
    return { ok: false, error_code: 429, parameters: { retry_after: 180 } }
  }
  assert.equal(s.post().status, 'saved')
  s.now += 179999
  s.tick()
  assert.equal(s.calls.length, 1)
  s.rows.splice(1, 0, ['D000000000000002'])
  s.now++
  s.api = () => sent
  s.tick()
  assert.equal(s.calls.length, 2)
  assert.match(s.calls.at(-1).body.reply_markup.inline_keyboard[0][0].url, /range=A3:M3$/)
  assert.equal(s.properties.has(telegramKey), false)
})

test('Потерянный ответ не вызывает слепой повтор, секрет и контакты не попадают в журнал', () => {
  const s = connected()
  s.api = () => { throw Error(fakeToken + request.phone) }
  assert.equal(s.post().status, 'saved')
  s.post()
  s.now += 86400000
  s.tick()
  assert.equal(s.calls.length, 1)
  assert.match(s.logs.join(), /unknown/)
  assert.ok(!s.logs.join().includes(fakeToken))
  assert.ok(!s.logs.join().includes(request.phone))
  assert.ok(!s.properties.get(telegramKey).includes(request.phone))
  s.api = () => sent
  s.properties.set('TELEGRAM_RETRY', request.id)
  s.tick()
  s.tick()
  assert.equal(s.calls.length, 2)
  assert.equal(s.properties.has(telegramKey), false)
  assert.equal(s.properties.has('TELEGRAM_RETRY'), false)
})

test('Повторы ограничены, смена получателя не раскрывает предыдущие заявки', () => {
  const s = connected()
  s.api = () => ({ ok: false, error_code: 503 })
  assert.equal(s.post().status, 'saved')
  for (let i = 0; i < 10; i++) {
    s.now += 3600000
    s.tick()
  }
  assert.equal(s.calls.length, 5)
  assert.match(s.logs.join(), /503/)
  s.properties.set('TELEGRAM_RECIPIENT', '123456789:888')
  s.properties.set('TELEGRAM_RETRY', request.id)
  s.tick()
  assert.equal(s.calls.length, 5)
  s.fail = 'queue'
  assert.equal(s.post({ ...request, id: 'D000000000000002' }).status, 'saved')
  assert.equal(s.writes, 2)
  assert.equal(s.calls.length, 5)
})

test('После медленной записи отправкой занимается только таймер', () => {
  const s = connected()
  s.fail = 'slow'
  assert.equal(s.post().status, 'saved')
  assert.equal(s.calls.length, 0)
  s.tick()
  assert.equal(s.calls.length, 1)
  assert.equal(s.properties.has(telegramKey), false)
})

test('При сбое очереди только явное восстановление берёт проверенный состав из таблицы', () => {
  const s = connected()
  s.fail = 'queue'
  assert.equal(s.post().status, 'saved')
  s.fail = ''
  s.properties.set('TELEGRAM_RETRY', request.id)
  s.tick()
  assert.equal(s.calls.length, 0)
  s.properties.set('TELEGRAM_RESTORE', request.id)
  s.tick()
  s.tick()
  assert.equal(s.calls.length, 1)
  assert.ok(!s.calls[0].body.text.includes(request.email))
  assert.match(s.calls[0].body.text, /20 777 ₽/)
  for (const [col, value] of [[11, 999], [10, 666], [9, request.phone]]) {
    const original = s.rows[1][col]
    s.rows[1][col] = value
    s.properties.set('TELEGRAM_RESTORE', request.id)
    s.tick()
    s.rows[1][col] = original
    assert.equal(s.calls.length, 1)
  }
})

test('Прерванная отправка восстанавливается после паузы и ручной сверки', () => {
  const s = connected()
  s.fail = 'slow'
  s.post()
  const job = JSON.parse(s.properties.get(telegramKey))
  s.properties.set(telegramKey, JSON.stringify({ ...job, at: null, claimed: s.now }))
  s.properties.set('TELEGRAM_RETRY', request.id)
  s.tick()
  s.now += 600000
  s.tick()
  assert.equal(s.calls.length, 0)
  s.properties.set('TELEGRAM_RETRY', request.id)
  s.tick()
  assert.equal(s.calls.length, 1)
  assert.equal(s.properties.has(telegramKey), false)
})
