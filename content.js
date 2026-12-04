// Capture the original text nodes before the catalog and other lists are drawn.
const siteContent = (() => {
  const fields = {texts: [], photos: [], links: []};
  const bindings = [];
  let previews = {};

  function bind(group, key, title, label, value, apply) {
    fields[group].push({key, title, label, value});
    bindings.push(data => apply(data[group]?.[key] ?? value));
  }
  function attribute(element, attr, key, title) {
    const value = element.getAttribute(attr);
    bind('texts', key, title, attr === 'placeholder' ? 'Подсказка · ' + value : 'Описание · ' + value,
      value, text => element.setAttribute(attr, text));
  }

  bind('texts', 'page-title', 'Страница', 'Название вкладки', document.title, value => document.title = value);
  const description = document.querySelector('meta[name="description"]');
  bind('texts', 'page-description', 'Страница', 'Описание страницы', description.content, value => description.content = value);

  const names = {mock:'Сообщение о макете', top:'Шапка', hero:'Первый экран', perks:'Преимущества',
    ft:'Подвал', fab:'Плавающая кнопка', dlg:'Карточка товара', lb:'Просмотр фото'};
  const regions = document.querySelectorAll('.mock, header.hd, main section, footer.ft, .fab, #dlg, #lb');
  for (const region of regions) {
    const prefix = region.id || region.classList[0];
    const title = names[prefix] || region.querySelector('h2').textContent.trim();
    const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
    let node, i = 0;
    while ((node = walker.nextNode())) {
      const raw = node.nodeValue;
      const parent = node.parentElement;
      if (!raw.trim() || parent.closest('svg, #master-open, a[href^="tel:"], #menu-sub, #cmore, #dlg-add, #form [type="submit"]')) continue;
      if (parent.matches('option') && !parent.hasAttribute('value')) parent.value = raw.trim();
      const originalNode = node;
      bind('texts', prefix + '-' + i++, title, '', raw.trim(), value => {
        originalNode.nodeValue = raw.replace(/\S[\s\S]*\S|\S/, () => value);
      });
    }
    const described = [region, ...region.querySelectorAll('[aria-label], img[alt], [placeholder]')];
    described.forEach((element, index) => {
      for (const attr of ['aria-label', 'alt', 'placeholder']) {
        if (element.getAttribute(attr)) attribute(element, attr, prefix + '-' + attr + '-' + index, title);
      }
    });
    region.querySelectorAll('img[src]').forEach((img, index) => {
      bind('photos', prefix + '-' + index, title, img.alt || 'Фото ' + (index + 1),
        img.getAttribute('src'), path => img.setAttribute('src', photoSrc(path)));
    });
  }

  const links = new Map();
  for (const anchor of document.querySelectorAll('a[href^="https://"], a[href^="tel:"]')) {
    const href = anchor.getAttribute('href');
    if (!links.has(href)) links.set(href, []);
    links.get(href).push(anchor);
  }
  for (const [href, anchors] of links) {
    if (href.startsWith('tel:')) {
      const original = anchors[0].textContent.trim();
      const numbers = anchors.map(a => (a.querySelector('span') || a).lastChild);
      bind('links', 'phone', 'Контакты', 'Телефон во всех разделах', original, value => {
        let digits = value.replace(/\D/g, '');
        if (/^\d{10}$/.test(digits)) digits = '7' + digits;
        if (/^8\d{10}$/.test(digits)) digits = '7' + digits.slice(1);
        anchors.forEach((a, i) => {
          a.href = value === original ? href : 'tel:+' + digits;
          numbers[i].nodeValue = value;
        });
      });
    } else {
      bind('links', 'url-' + fields.links.length, 'Контакты', anchors[0].textContent.trim(), href, value => {
        if (/^https?:\/\//i.test(value)) anchors.forEach(a => a.href = value);
      });
    }
  }

  const defaults = {};
  function defineText(key, value, title = 'Подписи и кнопки') {
    defaults[key] = value;
    fields.texts.push({key:'ui-' + key, title, value});
  }
  function text(key) {
    return window.SITE_DATA.texts?.['ui-' + key] ?? defaults[key];
  }
  function photoSrc(path) {
    return previews[path] ? 'data:image/jpeg;base64,' + previews[path] : path;
  }
  function apply(data, uploaded = previews) {
    previews = uploaded;
    bindings.forEach(update => update(data));
  }
  return {fields, defineText, text, photoSrc, apply};
})();
