// The gallery order is also the order in the mobile carousel.
// Only consecutive views shot around the same garment form a turntable.
const angles = [
  'вид спереди, на груди надпись «Тренируйся, б%&#ь → тогда и получится!»',
  'вид спереди в три четверти',
  'вид сбоку',
  'вид со спины в три четверти',
  'вид со спины, по центру орнамент',
  'вид со спины в три четверти с другой стороны',
  'вид с другого бока',
  'вид спереди в три четверти с другой стороны',
]

function patterned(name) {
  return { turntable: true, photos: angles.map(angle => name + ' с ковровым узором, ' + angle) }
}

export const shirtPrint = 'ONLY DO SHIT YOU BELIVE IN'

// The first wide-shirt photo is a portrait. Use the same garment frame
// in the shop and when measuring the catalogue thumbnails.
export const cover = product => product.id.startsWith('wide-') ? 1 : 0

function believe(color) {
  return [
    color + ' футболка с белой надписью «' + shirtPrint + '» на спине',
    color + ' футболка спереди, без рисунка',
  ]
}

function wide(color, model, print, seam, reverse = false) {
  return [
    model,
    color + ' футболка с рукописной надписью на груди',
    color + ' футболка со спины, без рисунка',
    ...(reverse ? [seam, print] : [print, seam]),
  ]
}

const front = 'Плотный хлопок, швы наружу, надпись спереди'
const back = 'Плотный хлопок, швы наружу, надпись на спине'
const slogan = 'Футболка ' + shirtPrint
const offer = { name: slogan, price: 7777, oldPrice: 10000, detail: back }

export const products = [
  {
    id: 'rug', slug: '840694551052-kovyor', name: 'Ковёр', price: 20000,
    photos: [
      'Красный ковёр с надписью «Тренируйся, б%&#ь → тогда и получится!» на борту микроавтобуса',
      'Трое бегунов держат ковёр перед микроавтобусом',
      'Бегун завернулся в ковёр и стоит перед микроавтобусом',
    ],
  },
  {
    id: 'tee', slug: '720539011572-futbolka', name: 'Футболка', price: 4500,
    label: 'унисекс', sizes: ['XS', 'S', 'M', 'L', 'XXL', 'XXXL'], soldOut: ['L'],
    ...patterned('Футболка'),
  },
  {
    id: 'tank-men', slug: '926632770312-maika', name: 'Майка', price: 5500,
    label: 'мужская', sizes: ['S', 'M', 'XL', 'XXL', 'XXXL'], soldOut: ['XL'],
    ...patterned('Мужская майка'),
  },
  {
    id: 'tank-women', slug: '558538919702-maika', name: 'Майка', price: 5500,
    label: 'женская', sizes: ['XS', 'S', 'M'], ...patterned('Женская майка'),
  },
  {
    id: 'longsleeve', slug: '147757691682-longsliv', name: 'Лонгслив', price: 6500,
    label: 'мужской или женский', sizes: ['XS', 'S', 'M', 'L'],
    fits: { 'Ж': ['XS', 'S'], 'М': ['S', 'M'] },
    ...patterned('Лонгслив'),
  },
  {
    id: 'believe-pink', slug: '310718837142-futbolka-only-do-shit-you-believe-in',
    ...offer, label: 'розовый, унисекс, оверсайз', photos: believe('Розовая'),
  },
  {
    id: 'wide-white', slug: '511280278242-futbolka-belaya-futbolka-oversaiz',
    name: 'Футболка «Белая футболка оверсайз»', price: 10000,
    label: 'белый, унисекс, оверсайз', detail: front,
    photos: wide('Белая', 'Мужчина в белой футболке на футбольном поле',
      'Надпись «Белая футболка оверсайз» крупным планом', 'Наружный шов на белой ткани'),
  },
  {
    id: 'wide-pink', slug: '404508471252-futbolka-rozovaya-futbolka-oversaiz',
    name: 'Футболка «Розовая футболка оверсайз»', price: 10000,
    label: 'розовый, унисекс, оверсайз', detail: front,
    photos: wide('Розовая', 'Женщина в розовой футболке на футбольном поле',
      'Надпись «Розовая футболка оверсайз» крупным планом', 'Наружный шов на розовой ткани'),
  },
  {
    id: 'wide-black', slug: '814369749222-futbolka-chernaya-futbolka-oversaiz',
    name: 'Футболка «Черная футболка оверсайз»', price: 10000,
    label: 'черный, унисекс, оверсайз', detail: front,
    photos: wide('Чёрная', 'Женщина в чёрной футболке и кепке',
      'Надпись «Чёрная футболка оверсайз» крупным планом', 'Наружный шов на чёрной ткани'),
  },
  {
    id: 'believe-black', slug: '490756403292-futbolka-only-do-shit-you-believe-in',
    ...offer, label: 'черный, унисекс, оверсайз', photos: believe('Чёрная'),
  },
]
