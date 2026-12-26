// Shared by the browser and the generated Apps Script receiver.
export function invalidFields(data) {
  const issues = {}
  for (const [name,limit] of Object.entries({name:100, email:254, phone:36, telegram:80, delivery:500, promo:64})) {
    const value=data[name]
    if(typeof value==='string'&&value.length>limit){
      issues[name]='Сократите текст до '+limit+' символов.'
    }else if(typeof value!=='string'||/[\u0000-\u0008\u000b-\u001f]/.test(value)){
      issues[name]='Проверьте это поле.'
    }else if(!value.trim()&&name!=='telegram'&&name!=='promo'){
      issues[name]='Заполните это поле.'
    }
  }
  if(!issues.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)){
    issues.email='Укажите адрес электронной почты в формате name@example.com.'
  }
  if(!issues.phone&&(!/^\+?[\d ()\u00a0.\-]+$/.test(data.phone)||!/^\d{7,15}$/.test(data.phone.replace(/\D/g,'')))){
    issues.phone='Укажите номер с кодом страны (от 7 до 15 цифр).'
  }
  return issues
}
