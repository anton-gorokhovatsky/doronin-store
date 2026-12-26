import { homePath, pagePath, priceText, productName, productPath, photoPath, available, selectVariant, variantName } from './scripts/model.js'

export const escape = value => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

const slogan = 'ТРЕНИРУЙСЯ Б%&#Ь — ТОГДА И ПОЛУЧИТСЯ!'
export const email = '7249541@mail.ru'

export function ticker(text = slogan, lang = 'ru') {
  const part = `<span class="repeat">${escape(text)}</span>`
  return `<div class="ticker">
    <span class="sr" lang="${lang}">${escape(text)}</span>
    <div class="ticker-line" aria-hidden="true" lang="${lang}">${part.repeat(16)}</div>
    <button class="motion" type="button" aria-label="Остановить бегущие строки" hidden></button>
  </div>`
}

export function footer(documents) {
  const links = documents.map(({slug, title}) => `<a href="${pagePath(slug)}">${escape(title)}</a>`)
  return `<footer>
    ${ticker()}
    <div class="contacts">
      <a class="email" href="mailto:${email}">${email}</a>
      <p>По любым вопросам и для заказа свяжитесь с нами по телефону, почте и в соцсетях.</p>
      <p>ИП Доронин В. В.<br>ИНН 344 406 202 270</p>
      <p>© 2026</p>
    </div>
    <nav class="policies wrap" aria-label="Информация о магазине">
      <div>${links.slice(0, 2).join('')}</div>
      <div>${links.slice(2).join('')}</div>
    </nav>
  </footer>`
}

function price(product) {
  return `<p class="price">${priceText(product.price)}${product.oldPrice
    ? ` <s><span class="sr">Прежняя цена </span>${priceText(product.oldPrice)}</s>` : ''}</p>`
}

function choices(product) {
  if (!product.sizes) return ''
  const selected = selectVariant(product)
  const group = (key, title, values) => `<fieldset>
    <legend>${title}</legend>
    <div class="choices">${values.map(value => {
      const disabled = key === 'size' ? !available(product, value) : !available(product, selected.size, value)
      return `<label><input type="radio" name="${product.id}-${key}" data-option="${key}" value="${value}"
        ${value === selected[key] ? 'checked' : ''} ${disabled ? 'disabled' : ''}>
        <span>${value}</span></label>`
    }).join('')}</div>
  </fieldset>`
  return `<div class="variants">
    ${group('size', 'Размер', product.sizes)}
    ${product.fits ? group('fit', 'Пол', Object.keys(product.fits)) : ''}
  </div>`
}

function add(product) {
  const name = variantName({ id: product.id, ...selectVariant(product) })
  return `<button class="button" type="button" data-add aria-label="В корзину — ${escape(name)}">
    <span>В корзину</span></button>`
}

function image(product, index, mode) {
  const hero = product.id === 'rug' && mode === 'card'
  const first = index === 0
  const portrait = product.id.startsWith('wide-') && first
  const size = product.id === 'rug' ? (first ? [1280, 852] : [1680, 1120])
    : portrait ? [714, 1280] : [1680, 1680]
  const source = photoPath(product, index)
  const sizes = hero ? '100vw' : mode === 'card' ? '(max-width: 960px) 100vw, 37.5vw' : '(max-width: 960px) 100vw, 560px'
  const responsive = index < 2
    ? `srcset="${photoPath(product, index, true)} 640w, ${source} ${size[0]}w" sizes="${sizes}"` : ''
  const priority = first && (hero || mode === 'gallery') ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'
  return `<img src="${source}" width="${size[0]}" height="${size[1]}" ${responsive} ${priority}
    alt="${mode === 'card' && !first ? '' : escape(product.photos[index])}">`
}

export function card(product) {
  const url = productPath(product)
  const name = escape(productName(product))
  return `<article class="card" data-product="${product.id}" id="${product.id}" aria-label="${name}">
    <a class="cover" href="${url}" aria-label="${name}">
      ${image(product, 0, 'card')}${product.photos.length > 1 ? image(product, 1, 'card') : ''}
    </a>
    <div class="summary">
      <h2><a href="${url}">${escape(product.name)}</a></h2>
      ${price(product)}
      ${product.label ? `<p class="description">${escape(product.label)}</p>` : ''}
    </div>
    ${choices(product)}
    <div class="actions">
      ${add(product)}
      <a class="button outline" href="${url}" aria-label="Подробнее — ${name}"><span>Подробнее</span></a>
    </div>
  </article>`
}

function arrows() {
  return `<button type="button" class="arrow prev" data-step="-1" aria-label="Предыдущее фото"></button>
    <button type="button" class="arrow next" data-step="1" aria-label="Следующее фото"></button>`
}

export function detail(product) {
  return `<nav aria-label="Витрина" class="back-bar">
    <a class="back" href="${homePath}" data-back><span aria-hidden="true">←</span> <span>Все товары</span></a>
    <a class="cross" href="${homePath}" data-back aria-label="Закрыть карточку и вернуться в каталог"></a>
  </nav>
  <main class="detail wrap" data-product="${product.id}" id="main">
    <section class="gallery" aria-label="Фотографии товара">
      <div class="slides">
        ${product.photos.map((alt, i) => `<button type="button" class="photo" data-show="${i}" aria-label="Увеличить фото ${i + 1}. ${escape(alt)}">
          ${image(product, i, 'gallery')}</button>`).join('')}
        ${arrows()}
      </div>
      <div class="thumbnails">
        ${product.photos.map((alt, i) => `<button type="button" aria-label="Фото ${i + 1}. ${escape(alt)}"
          aria-pressed="${i === 0}" data-thumb="${i}">
          <img width="40" height="40" alt="" src="${photoPath(product, i, true)}" loading="lazy"></button>`).join('')}
      </div>
      <p class="sr" role="status" data-caption></p>
    </section>
    <div class="details">
      <h1>${escape(product.name)}</h1>
      ${price(product)}
      ${choices(product)}
      <div class="buy">
        <div class="quantity">
          <button type="button" class="minus" data-count="-1" aria-label="Уменьшить количество"></button>
          <input type="number" inputmode="numeric" min="1" max="99" value="1" aria-label="Количество">
          <button type="button" class="plus" data-count="1" aria-label="Увеличить количество"></button>
        </div>
        ${add(product)}
      </div>
      ${product.detail || product.label ? `<p class="description">${escape(product.detail || product.label)}</p>` : ''}
    </div>
  </main>
  <dialog class="viewer" aria-label="Просмотр фотографий">
    <button type="button" class="cross" autofocus aria-label="Закрыть фотографию" data-close></button>
    <button type="button" class="zoom" aria-label="Увеличить" aria-pressed="false"><img alt=""></button>
    ${arrows()}
    <p class="sr" role="status" data-caption></p>
  </dialog>`
}

export function cart() {
  return `<button class="bag" aria-label="Корзина" aria-haspopup="dialog" type="button" hidden>
    <svg viewBox="0 0 42 46" width="42" height="46" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true">
      <path d="M7.5 12h27v29h-27zM14 16V9a7 7 0 0 1 14 0v7"/>
    </svg><span></span>
  </button>
  <div class="toast" role="status"></div>
  <dialog class="cart" aria-labelledby="cart-name" aria-describedby="demo">
    <div class="cart-bar">
      <button class="cross" type="button" aria-label="Закрыть корзину" data-close></button>
    </div>
    <section class="cart-sheet" aria-labelledby="cart-name">
      <h2 tabindex="-1" id="cart-name" autofocus>Ваш заказ:</h2>
      <div class="lines"></div>
      <div class="subtotal" role="status"></div>
      <div class="checkout">
        <p id="demo">Это демоверсия. Не вводите личные данные. Оформить заказ и применить промокод пока нельзя.</p>
        <label>Как к вам можно обращаться?<input autocomplete="off" type="text"></label>
        <label>Ваш e-mail<input autocomplete="off" type="email"></label>
        <label>Ваш телефон<span class="phone"><span aria-hidden="true">🇷🇺   +7</span>
          <input type="tel" autocomplete="off" placeholder="(000) 000-00-00" aria-label="Ваш телефон, код страны +7"></span></label>
        <label><span class="sr">Telegram-аккаунт</span><input autocomplete="off" type="text" placeholder="Telegram-аккаунт"></label>
        <label>Доставка<span class="hint">Мы отправим заказ в пункт выдачи Яндекс Маркет</span>
          <textarea rows="3" autocomplete="off" placeholder="Введите адрес удобного вам пункта выдачи Яндекс Маркет"></textarea></label>
        <label>Промокод<input autocomplete="off" type="text" placeholder="Введите промокод"></label>
        <p class="total"><span>Итого</span> <span data-total></span></p>
        <button class="button" type="button" aria-describedby="demo" data-demo><span>Оформить заказ</span></button>
        <p class="receipt" role="status"></p>
      </div>
      <button class="button outline" type="button" data-close hidden><span>Вернуться к покупкам</span></button>
    </section>
  </dialog>`
}
