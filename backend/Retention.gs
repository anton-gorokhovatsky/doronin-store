// Daily clock in the private project. Shares SHEET_ID and HEADERS with doPost.
function previewRetention() { retention_(false) }
function maskClosedOrders() { retention_(true) }

function retentionPlan_(row, cutoff) {
  const [id, date, status, name, , phone] = row
  if (!/^D[0-9A-F]{15}$/.test(id) || !(date instanceof Date) ||
      !(date.getTime() > 0 && date.getTime() <= cutoff) ||
      (status !== 'Завершена' && status !== 'Отменена')) return
  const letter = String(name).normalize('NFC').match(/\p{L}/u)
  const digits = String(phone).replace(/\D/g, '')
  const values = [(letter ? letter[0] : '') + '***', '',
    '***' + (digits.length >= 4 ? digits.slice(-4) : ''), '', '', '']
  if (row[12] !== '' || values.some((v,i) => v !== row[i+3])) return values
}

function retention_(write) {
  const sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName('Заявки')
  function checkHeader() {
    if (!sheet || HEADERS.length !== 13 ||
        sheet.getRange(1,1,1,13).getValues()[0].some((v,i) => v !== HEADERS[i]))
      throw Error('Проверьте заголовки листа заявок')
  }
  checkHeader()
  const cutoff = Date.now() - 30 * 86400000
  const last = sheet.getLastRow()
  const counts = {due:0, changed:0, skipped:0}
  for (let first = 2; first <= last; first += 500) {
    const rows = sheet.getRange(first,1,Math.min(500,last-first+1),13).getValues()
    rows.forEach((row,i) => {
      if (!retentionPlan_(row,cutoff)) return
      counts.due++
      if (!write) return
      const lock = LockService.getScriptLock()
      if (!lock.tryLock(1000)) { counts.skipped++; return }
      try {
        checkHeader()
        const n = first+i
        const current = sheet.getRange(n,1,1,13).getValues()[0]
        const values = retentionPlan_(current,cutoff)
        if (!values || row[0] !== current[0]) { counts.skipped++; return }
        sheet.getRange(n,4,1,6).setValues([values])
        if (current[12] !== '') sheet.getRange(n,13).clearContent()
        SpreadsheetApp.flush()
        const after = sheet.getRange(n,1,1,13).getValues()[0]
        if (after[0] !== current[0] || after[12] !== '' || values.some((v,j) => v !== after[j+3]))
          throw Error('Проверьте результат маскирования')
        counts.changed++
      } finally { lock.releaseLock() }
    })
  }
  console.log(JSON.stringify(counts))
  if (counts.skipped) throw Error('Некоторые строки пропущены. Повторите проверку')
  return counts
}
