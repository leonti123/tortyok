let D = window.SITE_DATA;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const rub = n => n.toLocaleString("ru-RU").replace(/ /g, " ");
const {text, photoSrc} = siteContent;
const big = src => photoSrc(src.startsWith("img/u/") ? src : src.replace(/\.jpg$/, "-b.jpg"));
const priceOf = x => x.u === "по запросу" ? "Цена по запросу" : x.u === "по составу" ? "Цена по составу" : (x.f ? text("from") + " " : "") + rub(x.p) + " " + x.u;

const CATS = {
  sweet: [["cakes", "Торты"], ["bento", "Бенто"], ["mousse", "Муссовые и пирожные"], ["gifts", "Капкейки и наборы"], ["candy", "Конфеты и печенье"]],
  savory: [["boxes", "Гастробоксы и канапе"], ["brus", "Брускетты и профитроли"], ["salad", "Салаты и закусочные торты"], ["bake", "Перепечи и выпечка"]]
};
for (const options of Object.values(CATS)) {
  for (const [key, name] of options) siteContent.defineText("cat-" + key, name, "Разделы каталога");
}
const captions = {
  sweet: $("#menu-sub").textContent,
  all: "Всё", more: "Показать ещё", details: "Подробнее", from: "от", chosen: "В заявке",
  add: $("#dlg-add").textContent, remove: "Убрать из заявки", removeShort: "Убрать",
  photo: "Фото", work: "Работа Оксаны", certificate: "Сертификат", reviewShot: "Отзыв в переписке",
  submit: $("#form [type=submit]").textContent, sending: "Отправляю…",
  invalidName: "Напишите, как к вам обращаться", invalidPhone: "Проверьте номер: 11 цифр, например 8 912 000-00-00",
  savory: "Закуски считаю поштучно: соберу бокс на любое число гостей. Перепечи, брускетты и канапе можно добавить к торту."
};
for (const [key, caption] of Object.entries(captions)) siteContent.defineText(key, caption);
let side = "sweet", cat = "all", cn = 0;
const mob = () => matchMedia("(max-width:640px)").matches;
const lim = (d, m) => mob() ? m : d;
const cart = new Map();

/* ---------- side switch (board + menu) ---------- */
function setSide(s, fromBoard) {
  side = s; cat = "all"; cn = 0;
  $("#board").classList.toggle("is-savory", s === "savory");
  $("#menu").dataset.side = s;
  $$(".switch button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.side === s)));
  $("#menu-sub").textContent = text(s);
  renderTabs(); renderCat();
}
$$(".switch button").forEach(b => b.addEventListener("click", () => setSide(b.dataset.side)));
$("#board").addEventListener("click", () => setSide(side === "sweet" ? "savory" : "sweet", true));

/* ---------- catalog ---------- */
function renderTabs() {
  const list = D.cat.filter(x => x.s === side);
  $("#tabs").innerHTML = [["all"], ...CATS[side]].map(([c]) =>
    `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${h(text(c === "all" ? "all" : "cat-" + c))}<i>${c === "all" ? list.length : list.filter(x => x.c === c).length}</i></button>`).join("");
}
$("#tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; cat = b.dataset.c; cn = 0; renderTabs(); renderCat(); });
function renderCat() {
  const all = D.cat.filter(x => x.s === side && (cat === "all" || x.c === cat));
  const n = cn || lim(12, 6), list = all.slice(0, n);
  $("#cmore").hidden = all.length <= n; $("#cmore").textContent = text("more") + " " + (all.length - n);
  $("#grid").innerHTML = list.map(x => `<button type="button" class="card${cart.has(x.id) ? " in" : ""}" data-id="${h(x.id)}">
    <span class="card__img"><img src="${h(photoSrc(x.i[0]))}" alt="${h(x.n)}" loading="lazy" width="480" height="600"><span class="card__price">${h(priceOf(x))}</span></span>
    <span class="card__b"><span class="card__n">${h(x.n)}</span><span class="card__w">${h(x.w)}</span><span class="card__add">${h(text(cart.has(x.id) ? "chosen" : "details"))}</span></span></button>`).join("");
}
$("#cmore").addEventListener("click", () => { cn = Infinity; renderCat(); });
$("#grid").addEventListener("click", e => { const c = e.target.closest(".card"); if (c) openItem(c.dataset.id); });

const dlg = $("#dlg");
let cur = null;
function openItem(id) {
  cur = D.cat.find(x => x.id === id); if (!cur) return;
  $("#dlg-n").textContent = cur.n; $("#dlg-w").textContent = cur.w; $("#dlg-p").textContent = priceOf(cur); $("#dlg-d").textContent = cur.d;
  const show = i => {
    const caption = cur.captions?.[cur.i[i]] || "";
    $("#dlg-caption").textContent = caption;
    $("#dlg-caption").hidden = !caption;
    $("#dlg-img").src = big(cur.i[i]);
    $("#dlg-img").alt = caption || cur.n; $$("#dlg-thumbs button").forEach((b, k) => b.setAttribute("aria-pressed", String(k === i))); };
  $("#dlg-thumbs").innerHTML = cur.i.length > 1 ? cur.i.map((s, k) => `<button type="button" aria-label="${h(cur.captions?.[s] || (text("photo") + " " + (k + 1)))}"><img src="${h(photoSrc(s))}" alt=""></button>`).join("") : "";
  $$("#dlg-thumbs button").forEach((b, k) => b.addEventListener("click", () => show(k)));
  show(0);
  $("#dlg-add").textContent = text(cart.has(cur.id) ? "remove" : "add");
  dlg.showModal();
}
$("#dlg-add").addEventListener("click", () => {
  if (cart.has(cur.id)) cart.delete(cur.id); else cart.set(cur.id, cur.n + " (" + priceOf(cur) + ")");
  renderBasket(); renderCat(); dlg.close();
});
$$("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }));

function renderBasket() {
  $("#basket").hidden = cart.size === 0;
  $("#blist").innerHTML = [...cart].map(([id, t]) => `<li><span>${h(t)}</span><button type="button" data-id="${h(id)}" aria-label="${h(text("removeShort"))}">×</button></li>`).join("");
}
$("#blist").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { cart.delete(b.dataset.id); renderBasket(); renderCat(); } });

/* ---------- fillings ---------- */
let ft = "all", fn = 0;
function renderFills() {
  const sel = $("#f-fill").value;
  const all = D.fills.filter(f => ft === "all" || f.t === ft), n = fn || lim(99, 6);
  $("#fmore").hidden = all.length <= n;
  $("#flist").innerHTML = all.slice(0, n).map(f =>
    `<li><button type="button" class="fill${sel === f.n ? " sel" : ""}" data-t="${f.t}" data-n="${h(f.n)}">${f.i ? `<img class="fill__photo" src="${h(photoSrc(f.i))}" alt="Торт в разрезе" width="600" height="440" loading="lazy">` : ""}<span class="fill__h"><b>${h(f.n)}</b><span>${rub(f.p)} ₽/кг</span></span><p>${h(f.d)}</p></button></li>`).join("");
}
$("#ftabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ft = b.dataset.t; fn = 0; $$("#ftabs button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); renderFills(); });
$("#fmore").addEventListener("click", () => { fn = Infinity; renderFills(); });
$("#flist").addEventListener("click", e => { const b = e.target.closest(".fill"); if (!b) return; const f = $("#f-fill"); f.value = f.value === b.dataset.n ? "" : b.dataset.n; renderFills(); });

/* ---------- gallery ---------- */
let gc = "all", gn = 12;
function renderGal() {
  const list = D.gallery.filter(g => gc === "all" || g.c === gc);
  $("#gal").innerHTML = list.slice(0, gn).map(g => `<button type="button" data-src="${h(g.i)}"><img src="${h(photoSrc(g.i))}" alt="${h(text("work"))}" loading="lazy" width="480" height="600"></button>`).join("");
  $("#gmore").hidden = list.length <= gn;
}
$("#gtabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; gc = b.dataset.c; gn = 12; $$("#gtabs button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); renderGal(); });
$("#gmore").addEventListener("click", () => { gn += 12; renderGal(); });
const lb = $("#lb");
const zoom = src => { $("#lb-img").src = src; lb.showModal(); };
$("#gal").addEventListener("click", e => { const b = e.target.closest("button"); if (b) zoom(big(b.dataset.src)); });

/* ---------- certs, reviews, shots, faq ---------- */
function renderRest() {
  $("#certs").innerHTML = D.certs.map(c => `<button type="button" data-src="${h(c.i)}"><img src="${h(photoSrc(c.i))}" alt="${h(text("certificate"))}: ${h(c.c)}" loading="lazy">${h(c.c)}</button>`).join("");
  const rn = window.__rn || lim(99, 3); $("#rmore").hidden = D.reviews.length <= rn;
  $("#rgrid").innerHTML = D.reviews.slice(0, rn).map(r => `<article class="rev"><div class="rev__h"><span class="rev__a" aria-hidden="true">${h(r.n[0])}</span><div><b>${h(r.n)}</b><small>${h(r.d)}</small></div></div><p>${h(r.t)}</p></article>`).join("");
  $("#shots").innerHTML = D.shots.map(s => `<button type="button" data-src="${h(s.i)}"><img src="${h(photoSrc(s.i))}" alt="${h(text("reviewShot"))}" loading="lazy">${h(s.c)}</button>`).join("");
  $("#faqs").innerHTML = D.faq.map((f, i) => `<details${i === 0 ? " open" : ""}><summary>${h(f.q)}</summary><p>${h(f.a)}</p></details>`).join("");
}
$("#rmore").addEventListener("click", () => { window.__rn = Infinity; renderRest(); });
["#certs", "#shots"].forEach(s => $(s).addEventListener("click", e => { const b = e.target.closest("button"); if (b) zoom(photoSrc(b.dataset.src)); }));

/* ---------- quick links into the form ---------- */
document.addEventListener("click", e => {
  const a = e.target.closest("[data-what]"); if (!a) return;
  const sel = $("#f-what"); [...sel.options].forEach(o => { if (o.value === a.dataset.what) sel.value = o.value; });
});

/* ---------- lead form ---------- */
const LEAD_URL = "https://script.google.com/macros/s/AKfycbyYL-5Efs2IVaV21DR0vo_miRFu9eYyJ6sxBTcgbwQzOV9YMlehHD3QPIePGv_AfGb3Lw/exec";
const form = $("#form"), sent = $("#sent"), failed = $("#failed"), sendBtn = form.querySelector('[type="submit"]');
form.addEventListener("input", e => { if (e.target.setCustomValidity) e.target.setCustomValidity(""); sent.hidden = failed.hidden = true; });
form.addEventListener("submit", async e => {
  e.preventDefault(); if (sendBtn.disabled) return;
  const f = form.elements;
  if (f.name.value.trim().length < 2) f.name.setCustomValidity(text("invalidName"));
  if (!/^(?:[78]\d{10}|\d{10})$/.test(f.phone.value.replace(/\D/g, ""))) f.phone.setCustomValidity(text("invalidPhone"));
  if (!form.reportValidity()) return;
  const clean = s => s.trim().replace(/\s*\n\s*/g, "; ");
  const comment = clean(f.comment.value);
  const order = [...cart.values()].join("; ");
  const details = ["Сайт Торты ОК", "что: " + (order || f.what.selectedOptions[0].textContent), f.when.value.trim() && "когда: " + clean(f.when.value), f.filling.value.trim() && "начинка: " + clean(f.filling.value), f.text.value.trim() && "надпись: " + clean(f.text.value), "связь: " + form.querySelector('[name="contact"]:checked').labels[0].textContent.trim(), comment].filter(Boolean).join(", ");
  const payload = {site: location.hostname, name: f.name.value.trim(), phone: f.phone.value.replace(/\D/g, "").replace(/^(\d{10})$/, "7$1").replace(/^8(\d{10})$/, "7$1"), details, comment, website: f.website.value};
  sendBtn.disabled = true; sendBtn.textContent = text("sending"); sent.hidden = failed.hidden = true;
  try {
    const r = await fetch(LEAD_URL, {method: "POST", headers: {"Content-Type": "text/plain;charset=utf-8"}, body: JSON.stringify(payload), signal: AbortSignal.timeout(20000)});
    if (!r.ok || (await r.json()).ok !== true) throw new Error("lead");
    form.reset(); cart.clear(); renderBasket(); renderCat(); renderFills(); sent.hidden = false;
    if (!payload.website) window.ym?.(114897548, "reachGoal", "lead");
  } catch { failed.hidden = false; }
  finally { sendBtn.textContent = text("submit"); sendBtn.disabled = false; }
});

/* ---------- floating button ---------- */
const fab = $(".fab");
const fabTick = () => { const o = $("#order").getBoundingClientRect(); fab.classList.toggle("show", scrollY > 800 && o.top > innerHeight * .6); };
addEventListener("scroll", fabTick, {passive: true}); fabTick();

function renderSite(data = D, uploaded) {
  D = window.SITE_DATA = data;
  siteContent.apply(data, uploaded);
  $("#menu-sub").textContent = text(side);
  sendBtn.textContent = text(sendBtn.disabled ? "sending" : "submit");
  for (const id of cart.keys()) {
    const item = D.cat.find(x => x.id === id);
    if (item) cart.set(id, item.n + " (" + priceOf(item) + ")");
    else cart.delete(id);
  }
  renderTabs(); renderCat(); renderFills(); renderGal(); renderRest(); renderBasket();
}
renderSite();

document.addEventListener("click", event => {
  const link = event.target.closest("a[href]");
  if (link && (link.protocol === "tel:" || ["max.ru", "vk.me", "wa.me", "t.me"].includes(link.hostname))) window.ym?.(114897548, "reachGoal", "contact");
});
