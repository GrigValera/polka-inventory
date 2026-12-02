const seeds = [
  { id:'BR-104', name:'Ремень городской', quantity:24, minimum:8 },
  { id:'NB-220', name:'Блокнот в тканевой обложке', quantity:6, minimum:10 },
  { id:'CP-031', name:'Кружка керамическая', quantity:31, minimum:12 },
  { id:'PG-007', name:'Упаковка подарочная', quantity:0, minimum:6 },
  { id:'BG-481', name:'Сумка для покупок', quantity:18, minimum:6 }
];
const key = 'polka.inventory.v1';
const by = id => document.getElementById(id);
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(data?.items) && Array.isArray(data?.moves)) return data;
  } catch {}
  return { items: seeds, moves: [] };
}
let state = load();
let edited = null;

function save(next) {
  try { localStorage.setItem(key, JSON.stringify(next)); }
  catch { by('form-error').textContent = 'Не удалось сохранить изменение. Проверьте настройки хранения данных браузера.'; return false; }
  state = next;
  render();
  return true;
}
const make = (tag, text, className) => {
  const node = document.createElement(tag);
  if(text !== undefined) node.textContent = text;
  if(className) node.className = className;
  return node;
};
const isLow = item => item.quantity <= item.minimum;
function render() {
  const { items, moves } = state;
  by('total-products').textContent = items.length;
  by('total-units').textContent = items.reduce((n,item) => n + item.quantity,0);
  by('total-low').textContent = items.filter(isLow).length;
  const query = by('search').value.trim().toLocaleLowerCase('ru');
  const shown = items.filter(item => (!by('low-only').checked || isLow(item)) &&
    (item.id + ' ' + item.name).toLocaleLowerCase('ru').includes(query));
  by('rows').replaceChildren(...(shown.length ? shown.map(item => {
    const row = make('article');
    const title = make('div');
    title.append(make('h3',item.name),make('small',item.id));
    const amount = make('span',item.quantity + ' шт.','qty');
    const change = make('button','Изменить','quiet');
    change.type='button'; change.setAttribute('aria-label','Изменить остаток: '+item.name);
    change.addEventListener('click',() => openEditor(item));
    row.append(title,amount,change);
    if(isLow(item)) row.append(make('span','Пополнить','flag'));
    return row;
  }) : [make('p','Ничего не найдено. Измените поиск или снимите фильтр.')]));
  const format = new Intl.DateTimeFormat('ru-RU',{dateStyle:'medium',timeStyle:'short'});
  by('moves').replaceChildren(...(moves.length ? moves.map(move => {
    const row=make('li');
    const time=make('time',format.format(new Date(move.time)));time.dateTime=move.time;
    row.append(make('span',move.name),make('strong',(move.delta>=0?'+':'') + move.delta + ' шт.'),time);
    return row;
  }) : [make('li','Движений пока нет. Измените остаток, чтобы увидеть запись.')]));
}

function openEditor(item) {
  edited=item;
  by('form-error').textContent='';
  by('dialog-title').textContent=item?'Изменить остаток':'Добавить товар';
  by('editing-item').textContent=item ? item.name+' · '+item.quantity+' шт. на складе' : 'Укажите данные для учёта на складе.';
  by('editor-fields').innerHTML=item
    ? '<label class="field">Операция<select name="op"><option value="in">Приход</option><option value="out">Расход</option></select></label><label class="field">Количество<input autofocus required name="delta" type="number" min="1" max="100000" step="1"></label>'
    : '<label class="field">Название<input autofocus required name="name" maxlength="80"></label><label class="field">Артикул<input required name="id" maxlength="24"></label><label class="field">Начальный остаток<input required name="quantity" type="number" min="0" max="100000" step="1" value="0"></label><label class="field">Порог пополнения<input required name="minimum" type="number" min="0" max="100000" step="1" value="5"></label>';
  by('editor').showModal();
}
by('add').addEventListener('click',()=>openEditor(null));
by('close').addEventListener('click',()=>by('editor').close());
by('search').addEventListener('input',render);
by('low-only').addEventListener('change',render);
by('edit-form').addEventListener('submit',event=>{
  event.preventDefault();
  const values=Object.fromEntries(new FormData(event.currentTarget));
  const current=load();
  const reject=text=>{by('form-error').textContent=text;};
  let item,delta;
  if(edited) {
    const latest=current.items.find(row=>row.id===edited.id);
    if(!latest) return reject('Эта позиция больше недоступна.');
    delta=Number(values.delta)*(values.op==='out'?-1:1);
    if(latest.quantity+delta<0) return reject('Расход больше остатка. На складе '+latest.quantity+' шт.');
    if(latest.quantity+delta>100000) return reject('Максимальный остаток — 100 000 штук.');
    item={...latest,quantity:latest.quantity+delta};
  } else {
    const id=values.id.trim().toUpperCase(),name=values.name.trim();
    if(!id||!name)return reject('Введите артикул и название.');
    if(current.items.some(row=>row.id===id))return reject('Такой артикул уже есть.');
    item={id,name,quantity:Number(values.quantity),minimum:Number(values.minimum)};delta=item.quantity;
  }
  const items=edited?current.items.map(row=>row.id===item.id?item:row):[item,...current.items];
  const moves=delta?[{name:item.name,delta,time:new Date().toISOString()},...current.moves].slice(0,150):current.moves;
  if(!save({items,moves}))return;
  by('editor').close();
  by('inventory-status').textContent=edited?'Остаток обновлён.':'Товар добавлен.';
  by('add').focus({preventScroll:true});
});
by('export').addEventListener('click',()=>{
  const escape=value=>{const text=String(value);return '"'+(/^[=+@\-\t\r]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';};
  const rows=[['Артикул','Товар','Остаток','Порог'],...state.items.map(({id,name,quantity,minimum})=>[id,name,quantity,minimum])];
  const href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(escape).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const anchor=make('a');anchor.href=href;anchor.download='polka-zapasy.csv';anchor.click();
  setTimeout(()=>URL.revokeObjectURL(href),1000);
});
window.addEventListener('storage',event=>{if(event.key===key){state=load();render();}});
render();
