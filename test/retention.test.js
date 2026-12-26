import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { receiver } from '../scripts/receiver.js'

const now = Date.parse('2026-12-26T19:00:00Z')
const cutoff = now - 30 * 86400000
function closed(status = 'Завершена', date = cutoff) {
  return ['D000000000000001', new Date(date), status, '  Ёлка Примерова', 'fake@example.org',
    "'+7 000 000-01-02", '@example', 'Тестовый пункт', 'CODE', 'Майка × 2', 2, 11000, 'Обратный звонок']
}

// Only the generated Apps Script runs the decision and the writes. No live sheet.
function setup(...orders) {
  const log = [], writes = [], rows = [[], ...orders]
  const state = { log, writes, rows, locked:false }
  const clock = class extends Date { static now() { return now } }
  Object.defineProperty(clock, Symbol.hasInstance, { value: obj => obj instanceof Date })
  const sheet = {
    getLastRow: () => rows.length,
    getRange(r,c,h=1,w=1) {
      function write(values) {
        assert.equal(state.locked, true)
        assert.ok(r > 1 && h === 1 && ((c === 4 && w === 6) || (c === 13 && w === 1)))
        writes.push([r,c])
        rows[r-1].splice(c-1,w,...values)
      }
      return {
        getValues: () => rows.slice(r-1,r-1+h).map(row => row.slice(c-1,c-1+w)),
        setValues([values]) { write(values) },
        clearContent() { write(['']) },
      }
    },
  }
  const api = {
    Date: clock,
    console: { log: data => log.push(JSON.parse(data)) },
    SpreadsheetApp: {
      openById(id) {
        assert.equal(id,'fake-id')
        return { getSheetByName(name) { assert.equal(name,'Заявки'); return sheet } }
      },
      flush() { assert.ok(state.locked) },
    },
    LockService: {
      getScriptLock: () => ({
        tryLock() {
          state.onLock?.()
          state.locked = !state.busy
          return state.locked
        },
        releaseLock() { state.locked = false },
      }),
    },
  }
  rows[0] = Array.from(runInNewContext(receiver('fake-id') + '\nHEADERS',api))
  return Object.assign(state, {preview:api.previewRetention, run:api.maskClosedOrders})
}

test('Срок отсчитывается от подачи с точностью до миллисекунды, без округления к полуночи', () => {
  const data = [closed(), closed('Отменена', cutoff-1), closed('Завершена',cutoff+1),
    ...['В работе','Новая','Подтверждена','Завершен',''].map(s=>closed(s,cutoff-1)),
    closed('Отменена',NaN), closed('Завершена',now+1), closed(), closed(), closed()]
  data.at(-3)[1] = '01.09.2025'
  data.at(-2)[1] = 0
  data.at(-1)[0] = 'всего'
  data[1][3] = '  ён '
  data[1][5] = '001234567'
  const original = structuredClone(data)
  const s = setup(...data)
  s.preview()
  assert.deepEqual(s.log, [{due:2,changed:0,skipped:0}])
  assert.deepEqual(data,original)
  assert.deepEqual(s.writes,[])
  s.run()
  assert.deepEqual(s.log.at(-1), {due:2,changed:2,skipped:0})
  assert.deepEqual(s.writes,[[2,4],[2,13],[3,4],[3,13]])
  assert.deepEqual(data[0],[...original[0].slice(0,3),'Ё***','','***0102','','','',...original[0].slice(9,12),''])
  assert.deepEqual(data[1],[...original[1].slice(0,3),'ё***','','***4567','','','',...original[1].slice(9,12),''])
  assert.deepEqual(data.slice(2),original.slice(2))
  s.run()
  assert.deepEqual(s.log.at(-1),{due:0,changed:0,skipped:0})
  assert.equal(s.writes.length,4)
  assert.equal(s.locked,false)
})

test('Открытая заявка ждёт закрытия, новый комментарий не остаётся в старой строке', () => {
  const r = closed('В работе',cutoff-1000)
  const s = setup(r)
  s.run()
  assert.deepEqual(s.writes,[])
  r[2] = 'Завершена'
  s.run()
  assert.equal(r[3],'Ё***')
  r[12] = 'Повторный звонок'
  s.run()
  assert.equal(r[12],'')
  assert.equal(r[5],'***0102')
})

test('Повторная проверка не трогает подменённую, открытую или свежую строку', () => {
  for (const [col,value] of [[0,'D000000000000002'],[1,new Date(now)],[2,'В работе']]) {
    const s = setup(closed())
    s.onLock = () => { s.rows[1][col] = value }
    assert.throws(s.run,/пропущены/)
    assert.equal(s.locked,false)
    assert.deepEqual(s.writes,[])
  }
  const s = setup(closed())
  s.busy = true
  assert.throws(s.run,/пропущены/)
  s.rows[0][3] = 'Сумма'
  assert.throws(s.run,/заголовки/)
  assert.deepEqual(s.writes,[])
})

test('Пустой лист и переход через 500 строк, имя без букв и повреждённый номер', () => {
  const empty = setup()
  empty.run()
  assert.deepEqual(empty.log,[{due:0,changed:0,skipped:0}])
  const r = closed()
  r[3] = '=123'
  r[5] = '++123'
  r[12] = ''
  const s = setup(...Array.from({length:500},() => closed('Новая')),r)
  s.run()
  assert.deepEqual(s.writes,[[502,4]])
  assert.deepEqual(r.slice(3,9),['***','','***','','',''])
  s.run()
  assert.equal(s.writes.length,1)
})
