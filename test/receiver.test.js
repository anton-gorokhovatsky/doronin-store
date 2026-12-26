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
