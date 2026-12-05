const MASTER_URL = 'https://script.google.com/macros/s/AKfycbxolLAUhS5nfifrUzJNwjkqVo2pkv1sMbHe7AjxA_tVotAyZN9uVIW9KSZ5pg5V-qlN/exec';
const sides = {sweet:'Сладкое', savory:'Закуски'};
const galleryGroups = {cakes:'Торты', bento:'Бенто', sets:'Наборы и пирожные', snack:'Закуски', zoo:'Зоопарк'};
const fillGroups = {classic:'Классика', choco:'Шоколадные', berry:'Ягодные', unusual:'Необычные'};
const sections = {
  cat:'Товары каталога', fills:'Начинки и цены за кг', gallery:'Мои работы', reviews:'Отзывы',
  shots:'Скриншоты отзывов', certs:'Сертификаты', faq:'Вопросы и ответы',
  texts:'Тексты страницы', photos:'Фотографии страницы', links:'Ссылки и телефон'
};
function categoryOptions(side) {
  return Object.fromEntries(CATS[side].map(([key]) => [key, siteContent.text('cat-' + key)]));
}
const fields = {
  cat:[['s','Сторона',sides], ['c','Раздел',categoryOptions], ['n','Название'], ['p','Цена','number'],
    ['u','Единица',{'₽/кг':'₽/кг','₽/шт':'₽/шт','₽':'₽','по составу':'По составу бокса','по запросу':'Цена по запросу'}], ['f','Цена от','checkbox'],
    ['w','Вес или подпись'], ['d','Описание','long'], ['i','Фотографии','images']],
  fills:[['n','Название'], ['p','Цена за кг, ₽','number'], ['d','Состав','long'], ['t','Группа',fillGroups], ['i','Фото разреза','image']],
  gallery:[['c','Раздел',galleryGroups], ['i','Фото работы','image']],
  shots:[['c','Подпись'], ['i','Скриншот','image']],
  certs:[['c','Название'], ['i','Сертификат','image']],
  reviews:[['n','Автор'], ['d','Дата'], ['t','Текст отзыва','long']],
  faq:[['q','Вопрос'], ['a','Ответ','long']]
};
const published = structuredClone(window.SITE_DATA);
let publishedPhotos = {};
const dialog = document.createElement('dialog');
dialog.className = 'master-dialog';
dialog.setAttribute('aria-labelledby','master-title');
document.body.append(dialog);
const draftKey = 'tortyok-editor-v1-' + (MASTER_URL ? 'live' : 'demo');
const authKey = draftKey + '-session';
let state, files, dirty, token, busy = false;
function el(tag, text, attrs={}) {
  const node=document.createElement(tag);
  if(text!==undefined) node.textContent=text;
  for(const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
  return node;
}
function button(label, fn, primary=false) {
  const b=el('button',label,{type:'button'});
  if(primary) b.className='primary';
  b.onclick=fn;
  return b;
}
function page(title,back) {
  const header=el('header');
  if(back) header.append(button('Назад',back));
  header.append(el('h2',title,{id:'master-title'}),button('Закрыть',()=>dialog.close()));
  const body=el('div',undefined,{class:'master-body'});
  dialog.replaceChildren(header,body);
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  return body;
}
async function api(payload) {
  const res=await fetch(MASTER_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),signal:AbortSignal.timeout(110000)});
  if(!res.ok) throw Error('Связь с сервером прервалась.');
  return await res.json();
}
function dbWrite(value) {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(draftKey,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('editor');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('editor',value===undefined?'readonly':'readwrite'), store=tx.objectStore('editor');
      const action=value===undefined?store.get('draft'):value===null?store.delete('draft'):store.put(value,'draft');
      tx.oncomplete=()=>{db.close();resolve(action.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
async function enter() {
  const draft = await dbWrite();
  state = draft?.state || structuredClone(published);
  files = draft?.files || {};
  dirty = Boolean(draft);
  menu();
}
function login(message = '') {
  const body = page('Вход для мастера');
  const form = el('form');
  const msg = el('p', message, {role:'status'});
  const submit = el('button', MASTER_URL ? 'Войти' : 'Войти в демо-режим', {type:'submit', class:'primary'});
  const input = el('input', undefined, {type:'password', required:'', autocomplete:'current-password'});
  if (MASTER_URL) {
    const label = el('label','Пароль мастера');
    label.append(input);
    form.append(label);
  } else {
    form.append(el('p','Можно попробовать все разделы без пароля. Черновик хранится в этом браузере.'));
  }
  form.append(submit,msg);
  body.append(form);
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      if (MASTER_URL) {
        const result = await api({a:'login', pw:input.value});
        if (!result.ok) throw Error(result.err === 'locked' ? 'Повторите через 15 минут.' : 'Проверьте пароль.');
        token = result.token;
        sessionStorage.setItem(authKey, token);
        input.value = '';
      }
      await enter();
    } catch (error) {
      msg.textContent = error.message || 'Не удалось открыть редактор.';
    } finally { submit.disabled = false; }
  };
}
async function openEditor() {
  if (busy) return;
  if (MASTER_URL) {
    token = sessionStorage.getItem(authKey);
    if (token) {
      try {
        if ((await api({a:'check', token})).ok) { await enter(); return; }
      } catch { /* The login screen allows retrying. */ }
      sessionStorage.removeItem(authKey);
      token = null;
    }
  }
  login();
}
document.getElementById('master-open').onclick = event => { event.preventDefault(); openEditor(); };
if (new URLSearchParams(location.search).has('master')) openEditor();

function menu(message = '') {
  const body = page('Режим мастера');
  const nav = el('div', undefined, {class:'choices'});
  for (const [key,label] of Object.entries(sections)) nav.append(button(label, () => list(key)));
  const status = el('p', message || (dirty ? 'Черновик сохранён в этом браузере.' : ''), {role:'status'});
  const publish = button(MASTER_URL ? 'Опубликовать изменения' : 'Сохранить и посмотреть на странице', save, true);
  publish.disabled = !dirty;
  body.append(nav,status,publish);
  if (dirty) body.append(button('Сбросить черновик', async () => {
    if (!confirm('Сбросить все неопубликованные изменения?')) return;
    try {
      await dbWrite(null);
      renderSite(published, publishedPhotos);
      await enter();
    } catch { status.textContent = 'Не удалось сбросить черновик.'; }
  }));
  body.append(button('Выйти', () => { sessionStorage.removeItem(authKey); token = null; dialog.close(); }));
}
async function record(next, stage = {}) {
  const used = new Set([...Object.values(next.photos), ...next.cat.flatMap(row => row.i),
    ...next.fills.map(row => row.i), ...next.gallery.map(row => row.i), ...next.shots.map(row => row.i), ...next.certs.map(row => row.i)]);
  const pending = Object.fromEntries(Object.entries({...files,...stage}).filter(([path]) => used.has(path)));
  await dbWrite({state:next, files:pending});
  state = next;
  files = pending;
  dirty = true;
}
function list(key, filter = '', message = '') {
  const body = page(sections[key], () => menu());
  const input = el('input', undefined, {type:'search', placeholder:'Поиск', 'aria-label':'Поиск'});
  const status = el('p', message, {role:'status'});
  input.value = filter;
  body.append(input,status);
  const rows = fields[key] ? state[key] : siteContent.fields[key];
  if (fields[key]) body.append(button('Добавить', () => edit(key,-1,input.value), true));
  const result = el('div', undefined, {class:'master-list'});
  body.append(result);
  function draw() {
    result.replaceChildren();
    rows.forEach((row,i) => {
      let title;
      if (!fields[key]) title = row.title + ' · ' + (row.label || state[key][row.key] || row.value);
      else if (key === 'cat') title = sides[row.s] + ' · ' + categoryOptions(row.s)[row.c] + ' · ' + row.n;
      else if (key === 'gallery') title = galleryGroups[row.c] + ' · Фото ' + (i + 1);
      else title = row.n || row.q || row.c;
      if (!title.toLowerCase().includes(input.value.toLowerCase())) return;
      const item = el('div', undefined, {class:'master-row'});
      const open = button(title, () => edit(key,i,input.value));
      if (['gallery','shots','certs'].includes(key)) {
        open.prepend(el('img', undefined, {src:photoURL(row.i), alt:'', loading:'lazy', class:'master-thumb'}));
      }
      item.append(open);
      if (key === 'cat' || key === 'gallery') {
        for (const [step,label] of [[-1,'Выше'],[1,'Ниже']]) {
          let target = i + step;
          while (key === 'cat' && rows[target] && rows[target].s !== row.s) target += step;
          const move = button(label, async () => {
            const next = structuredClone(state);
            [next[key][i],next[key][target]] = [next[key][target],next[key][i]];
            try {
              await record(next);
              list(key,input.value,'Порядок сохранён в черновике.');
            } catch { status.textContent = 'Не удалось сохранить порядок.'; }
          });
          move.disabled = !rows[target];
          move.setAttribute('aria-label', label + ' · ' + title);
          item.append(move);
        }
      }
      result.append(item);
    });
  }
  input.oninput = draw;
  draw();
}
function photoURL(path) {
  const b64 = files[path] || publishedPhotos[path];
  return b64 ? 'data:image/jpeg;base64,' + b64 : path;
}
async function resize(file){
  const bitmap=await createImageBitmap(file);
  const ratio=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  return canvas.toDataURL('image/jpeg',.84).split(',')[1];
}
function images(label, value, many, stage, changed) {
  let paths=[].concat(value||[]).filter(Boolean);
  const box=el('fieldset');box.append(el('legend',label));
  const preview=el('div'),input=el('input',undefined,{type:'file',accept:'image/*','aria-label':label});
  if(many)input.multiple=true;
  const msg=el('p','',{role:'status'});box.append(preview,input,msg);
  function paint(){
    preview.replaceChildren();
    paths.forEach((path,index)=>{
      const img=el('img',undefined,{src:stage[path]?'data:image/jpeg;base64,'+stage[path]:photoURL(path),alt:label});
      preview.append(img);
      if(many) preview.append(button('Убрать фото '+(index+1),()=>{paths.splice(index,1);paint();changed(paths)}));
    });
  }
  input.onchange=async()=>{
    const saveButton=box.closest('form').querySelector('[type=submit]');
    box.disabled=true;saveButton.disabled=true;
    try{
      const added=[];
      for(const file of input.files){
        const path='img/u/c/'+crypto.randomUUID().replaceAll('-','')+'.jpg';
        stage[path]=await resize(file);added.push(path);
      }
      paths=many?paths.concat(added):added;changed(many?paths:paths[0]);paint();msg.textContent='';
    }catch{msg.textContent='Не удалось прочитать фото. Выберите JPG, PNG или WebP.'}
    finally{box.disabled=false;saveButton.disabled=false;input.value=''}
  };
  paint();return box;
}
function edit(key, index, filter) {
  const back = message => list(key, filter, message);
  const body = page(index < 0 ? 'Добавить · ' + sections[key] : sections[key], () => back());
  const form = el('form');
  const fixed = !fields[key];
  const field = fixed && siteContent.fields[key][index];
  const original = fixed ? state[key][field.key] ?? field.value : state[key][index];
  const row = fixed ? {value:original} : structuredClone(original || {});
  if (key === 'cat' && index < 0) row.id = crypto.randomUUID();
  const type = !fixed ? '' : key === 'photos' ? 'image' : key === 'texts' ? 'long' : field.key === 'phone' ? 'tel' : 'url';
  const schema = fields[key] || [['value',field.label || field.title,type]];
  const stage = {};
  let updateCategories;
  for (const [name,label,kind] of schema) {
    if (kind === 'images' || kind === 'image') {
      form.append(images(label,row[name],kind === 'images',stage,value => row[name] = value));
      continue;
    }
    const wrapper = el('label',label);
    let input;
    if (typeof kind === 'function' || (kind && typeof kind === 'object')) {
      input = el('select');
      const setOptions = () => {
        const options = typeof kind === 'function' ? kind(row.s) : kind;
        input.replaceChildren(...Object.entries(options).map(([value,title]) => el('option',title,{value})));
        input.value = Object.hasOwn(options, row[name]) ? row[name] : Object.keys(options)[0];
        row[name] = input.value;
      };
      if (name === 'c' && key === 'cat') updateCategories = setOptions;
      setOptions();
    } else {
      input = el(kind === 'long' ? 'textarea' : 'input');
      if (input.tagName === 'INPUT') input.type = kind || 'text';
      if (kind === 'number') { input.min = '0'; input.step = '1'; }
      if (kind === 'checkbox') input.checked = Boolean(row[name]);
      else input.value = row[name] ?? (kind === 'number' ? 0 : '');
      input.required = kind !== 'checkbox' && !(key === 'cat' && ['w','d'].includes(name));
    }
    const read = () => {
      if (kind === 'checkbox') row[name] = Number(input.checked);
      else row[name] = kind === 'number' ? Number(input.value) : input.value;
      if (name === 's') updateCategories?.();
    };
    input.oninput = read;
    input.onchange = read;
    read();
    wrapper.append(input);
    form.append(wrapper);
  }
  const msg = el('p','',{role:'status'});
  const submit = el('button','Сохранить в черновик',{type:'submit',class:'primary'});
  form.append(msg,submit);
  body.append(form);
  async function finish(next) {
    submit.disabled = true;
    try {
      await record(next,stage);
      back('Изменения сохранены в черновике.');
    } catch { msg.textContent = 'Не удалось сохранить черновик в этом браузере.'; }
    finally { submit.disabled = false; }
  }
  form.onsubmit = event => {
    event.preventDefault();
    if (schema.some(([name,,kind]) => (kind === 'images' && !row[name]?.length) || (kind === 'image' && !row[name]))) {
      msg.textContent = 'Добавьте фото.';
      return;
    }
    if (type === 'tel' && (!/^\+?[\d ()-]+$/.test(row.value) || !/^[0-9]{7,15}$/.test(row.value.replace(/\D/g,'')))) {
      msg.textContent = 'Проверьте номер телефона.';
      return;
    }
    if (key === 'links' && type === 'url' && !/^https?:\/\//i.test(row.value)) {
      msg.textContent = 'Введите ссылку с https:// или http://.';
      return;
    }
    const next = structuredClone(state);
    if (fixed) next[key][field.key] = row.value;
    else next[key][index < 0 ? next[key].length : index] = row;
    finish(next);
  };
  if (!fixed && index >= 0) form.append(button('Удалить', () => {
    if (!confirm('Удалить эту запись из черновика?')) return;
    const next = structuredClone(state);
    next[key].splice(index,1);
    finish(next);
  }));
}

async function save() {
  if (busy) return;
  if (!MASTER_URL) {
    renderSite(state,files);
    menu('Демо-режим. Страница обновлена в этой вкладке. Черновик сохранён в браузере, публикация отключена.');
    return;
  }
  busy = true;
  const body = page('Публикация');
  body.append(el('p','Сохраняю изменения…',{role:'status'}));
  dialog.querySelector('header button').disabled = true;
  try {
    const result = await api({a:'save',base:state.rev,token,data:state,
      files:Object.entries(files).map(([path,b64]) => ({path,b64}))});
    if (result.err === 'auth') {
      sessionStorage.removeItem(authKey); token = null;
      login('Срок входа истёк. Черновик сохранён, войдите снова.');
      return;
    }
    if (!result.ok) {
      const errors = {
        conflict:'Сайт уже изменился. Черновик сохранён. Обновите страницу и сбросьте устаревший черновик перед следующей правкой.',
        too_big:'Слишком большой объём данных.', too_many_files:'Слишком много новых фото за одну публикацию.',
        no_gh_token:'Публикация ещё не подключена.'
      };
      throw Error(errors[result.err] || 'Сервер отклонил публикацию. Черновик сохранён.');
    }
    state.rev = result.rev;
    Object.assign(published,structuredClone(state));
    Object.assign(publishedPhotos,files);
    renderSite(published,publishedPhotos);
    files = {};
    dirty = false;
    await dbWrite(null);
    menu('Страница обновлена. Посетители увидят изменения после обновления GitHub Pages.');
  } catch (error) { menu(error.message); }
  finally { busy = false; }
}
dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
