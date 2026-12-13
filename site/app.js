'use strict';

/* ---------- Konfiguration ---------- */
// Zusatzfelder je Terminart. map: true = Klick öffnet Google Maps
const FIELDS = {
  customer:    { label: 'Kunde', type: 'text' },
  phone:       { label: 'Telefonnummer', type: 'tel' },
  address:     { label: 'Adresse', type: 'text', map: true },
  fromAddress: { label: 'Adresse von', type: 'text', map: true },
  toAddress:   { label: 'Adresse nach', type: 'text', map: true },
  chain:       { label: 'Filiale von', type: 'select', options: ['Rossmann', 'DM'] },
  city:        { label: 'Stadt', type: 'text' },
  branch:      { label: 'Filiale (Adresse)', type: 'text', map: true },
};
// fields: [Feld, Pflicht?]
const CUSTOMER = [['customer', true], ['address', true], ['phone', false]];
const CUSTOMER_PHONE = [['customer', true], ['address', true], ['phone', true]];
const TYPES = [
  { id: 'uebersiedlung', name: 'Übersiedlung',      color: '#1f5fa8', fields: [['customer', true], ['fromAddress', true], ['toAddress', true], ['phone', true]] },
  { id: 'transport',     name: 'Transport',         color: '#0e7c86', fields: CUSTOMER },
  { id: 'hv',            name: 'HV aufstellen',     color: '#6a3fb5', fields: CUSTOMER },
  { id: 'punsch',        name: 'Punschlieferungen', color: '#b3261e', fields: CUSTOMER },
  { id: 'raeumung',      name: 'Räumungen',         color: '#8a5a2b', fields: CUSTOMER_PHONE },
  { id: 'besichtigung',  name: 'Besichtigung',      color: '#1f7a4d', fields: CUSTOMER_PHONE },
  { id: 'dove',          name: 'Dove Tour',         color: '#c2185b', fields: [['chain', true], ['city', true], ['branch', true]] },
  { id: 'wahlplakat',    name: 'Wahlplakatständer', color: '#b4651a', fields: CUSTOMER },
  { id: 'lager',         name: 'Lager',             color: '#5f6b7a', fields: [] },
];
const OTHER = { id: '', name: 'Sonstiges', color: '#98a2b3', fields: [['customer', false], ['address', false], ['phone', false]] };
const typeById = id => TYPES.find(t => t.id === id) || OTHER;
const ALL_FIELDS = Object.keys(FIELDS);
const mapUrl = a => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}`;
const routeUrl = (a, b) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(a)}&destination=${encodeURIComponent(b)}`;
function eventTitle(ev) {
  if (ev.customer) return ev.customer;
  if (ev.chain) return `${ev.chain} ${ev.city || ''}`.trim();
  return ev.note?.split('\n')[0] || typeById(ev.type).name;
}
function eventPlace(ev) {
  if (ev.fromAddress) return `${ev.fromAddress} → ${ev.toAddress}`;
  return ev.address || ev.branch || '';
}

/* ---------- Speicher (vorerst nur auf diesem Gerät) ---------- */
const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem('termine.' + key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) { localStorage.setItem('termine.' + key, JSON.stringify(value)); },
};
let events = store.get('events', []);
let settings = Object.assign({
  people: ['Thomas'],
  remindDay: true, remindDayTime: '18:00',
  remindBefore: true, remindMinutes: 60,
  onlyMine: false, me: '',
}, store.get('settings', {}));
const saveEvents = () => store.set('events', events);
const saveSettings = () => store.set('settings', settings);

/* ---------- Datums-Helfer ---------- */
const pad = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7)); // Montag
const fmtLong = d => d.toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtShort = d => d.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
const fmtMonth = d => d.toLocaleDateString('de-AT', { month: 'long', year: 'numeric' });
const todayIso = () => isoDate(new Date());
const eventStart = ev => new Date(`${ev.date}T${ev.start}`);

/* ---------- Zustand ---------- */
let view = 'day';
let cursor = new Date(); cursor.setHours(0, 0, 0, 0);
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function filtered() {
  const p = $('#filterPerson').value, t = $('#filterType').value;
  return events.filter(e => (!p || e.person === p) && (!t || e.type === t));
}
function eventsOn(iso, list) {
  return list.filter(e => e.date === iso).sort((a, b) => a.start.localeCompare(b.start));
}

/* ---------- Auswahllisten ---------- */
function fillSelect(sel, items, placeholder) {
  const keep = sel.value;
  sel.innerHTML = (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') +
    items.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
  if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
}
function refreshSelects() {
  const people = settings.people.map(p => [p, p]);
  const types = TYPES.map(t => [t.id, t.name]);
  fillSelect($('#filterPerson'), people, 'Alle Personen');
  fillSelect($('#filterType'), types, 'Alle Terminarten');
  fillSelect($('#formEvent').type, types);
  fillSelect($('#formEvent').person, people, 'Bitte wählen …');
}

/* ---------- Darstellung ---------- */
function eventHtml(ev) {
  const t = typeById(ev.type);
  const title = eventTitle(ev);
  const meta = [ev.person, eventPlace(ev)].filter(Boolean).join(' · ');
  return `<button class="event" style="--c:${t.color}" data-id="${esc(ev.id)}">
    <span class="time">${esc(ev.start)}–${esc(ev.end)}</span>
    <span class="info"><span class="badge" style="--c:${t.color}">${esc(t.name)}</span>
      <span class="title">${esc(title)}</span><div class="meta">${esc(meta)}</div></span>
  </button>`;
}
function dayGroupHtml(d, list, heading) {
  const iso = isoDate(d);
  const evs = eventsOn(iso, list);
  return `<section class="day-group">
    ${heading ? `<h4 class="${iso === todayIso() ? 'today' : ''}">${esc(heading)}</h4>` : ''}
    ${evs.length ? evs.map(eventHtml).join('') : '<div class="empty">Keine Termine</div>'}
  </section>`;
}

function render() {
  document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  const list = filtered();
  const v = $('#view');
  if (view === 'day') {
    $('#rangeTitle').textContent = fmtLong(cursor);
    v.innerHTML = dayGroupHtml(cursor, list, '');
  } else if (view === 'week') {
    const s = startOfWeek(cursor), e = addDays(s, 6);
    $('#rangeTitle').textContent = `${s.toLocaleDateString('de-AT')} – ${e.toLocaleDateString('de-AT')}`;
    v.innerHTML = [...Array(7)].map((_, i) => { const d = addDays(s, i); return dayGroupHtml(d, list, fmtShort(d)); }).join('');
  } else {
    $('#rangeTitle').textContent = fmtMonth(cursor);
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const s = startOfWeek(first);
    let html = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(d => `<div class="wd">${d}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const d = addDays(s, i), iso = isoDate(d);
      if (i >= 35 && d.getMonth() !== cursor.getMonth()) break;
      const evs = eventsOn(iso, list);
      const chips = evs.slice(0, 3).map(ev => {
        const t = typeById(ev.type);
        return `<span class="chip" style="--c:${t.color}">${esc(ev.start)} ${esc(eventTitle(ev))}</span>`;
      }).join('');
      html += `<button class="cell ${d.getMonth() !== cursor.getMonth() ? 'other' : ''} ${iso === todayIso() ? 'today' : ''}" data-date="${iso}">
        <span class="num">${d.getDate()}</span>${chips}${evs.length > 3 ? `<div class="more">+${evs.length - 3}</div>` : ''}</button>`;
    }
    v.innerHTML = `<div class="month">${html}</div>`;
  }
}

function move(dir) {
  if (view === 'day') cursor = addDays(cursor, dir);
  else if (view === 'week') cursor = addDays(cursor, 7 * dir);
  else cursor = new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1);
  render();
}

/* ---------- Termin-Formular ---------- */
const form = $('#formEvent');
let editingId = null;

function updateExtraFields() {
  const t = typeById(form.type.value);
  const box = form.querySelector('.extra');
  const values = {};
  box.querySelectorAll('[name]').forEach(el => values[el.name] = el.value);
  box.innerHTML = t.fields.map(([k, req]) => {
    const f = FIELDS[k];
    const input = f.type === 'select'
      ? `<select name="${k}"><option value="">Bitte wählen …</option>${f.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>`
      : `<input type="${f.type}" name="${k}" autocomplete="off">`;
    return `<label>${esc(f.label)}${req ? ' *' : ''}${input}</label>`;
  }).join('');
  box.hidden = !t.fields.length;
  box.querySelectorAll('[name]').forEach(el => { if (values[el.name]) el.value = values[el.name]; });
}
function openForm(ev) {
  editingId = ev?.id || null;
  refreshSelects();
  $('#formTitle').textContent = ev ? 'Termin bearbeiten' : 'Neuer Termin';
  form.reset();
  const base = ev || { type: TYPES[0].id, date: isoDate(cursor), start: '08:00', end: '09:00',
    person: settings.me && settings.people.includes(settings.me) ? settings.me : '' };
  for (const k of ['type', 'date', 'start', 'end', 'person', 'note']) form[k].value = base[k] || '';
  form.querySelector('.extra').innerHTML = '';
  updateExtraFields();
  form.querySelectorAll('.extra [name]').forEach(el => el.value = base[el.name] || '');
  form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  $('#formError').hidden = true;
  $('#btnDelete').hidden = !ev;
  $('#dlgEvent').showModal();
}
function validate() {
  const t = typeById(form.type.value);
  const required = ['type', 'date', 'start', 'end', 'person', ...t.fields.filter(([, r]) => r).map(([k]) => k)];
  const missing = [];
  form.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  for (const k of required) {
    if (!form[k].value.trim()) { form[k].classList.add('invalid'); missing.push(form[k].closest('label').firstChild.textContent.replace('*', '').trim()); }
  }
  const errors = [];
  if (missing.length) errors.push('Bitte ausfüllen: ' + missing.join(', '));
  if (form.start.value && form.end.value && form.end.value <= form.start.value) {
    form.end.classList.add('invalid'); errors.push('Das Ende muss nach dem Beginn liegen.');
  }
  $('#formError').textContent = errors.join(' ');
  $('#formError').hidden = !errors.length;
  return !errors.length;
}
form.addEventListener('submit', e => {
  e.preventDefault();
  if (!validate()) return;
  const t = typeById(form.type.value);
  const data = {};
  for (const k of ['type', 'date', 'start', 'end', 'person', 'note']) data[k] = form[k].value.trim();
  const own = t.fields.map(([k]) => k);
  for (const k of ALL_FIELDS) data[k] = own.includes(k) ? form[k].value.trim() : '';
  if (editingId) {
    const i = events.findIndex(x => x.id === editingId);
    events[i] = { ...events[i], ...data, updated: Date.now() };
  } else {
    events.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()), ...data, created: Date.now() });
  }
  saveEvents();
  $('#dlgEvent').close();
  cursor = parseDate(data.date);
  render();
});
form.type.addEventListener('change', updateExtraFields);
form.addEventListener('input', e => e.target.classList.remove('invalid'));
$('#btnCancel').onclick = () => $('#dlgEvent').close();
$('#btnDelete').onclick = () => {
  if (!editingId || !confirm('Diesen Termin wirklich löschen?')) return;
  events = events.filter(x => x.id !== editingId);
  saveEvents(); $('#dlgEvent').close(); render();
};

/* ---------- Details ---------- */
let detailId = null;
function openDetail(id) {
  const ev = events.find(x => x.id === id); if (!ev) return;
  detailId = id;
  const t = typeById(ev.type);
  const rows = [
    ['Terminart', `<span class="badge" style="--c:${t.color}">${esc(t.name)}</span>`],
    ['Datum', esc(fmtLong(parseDate(ev.date)))],
    ['Zeit', `${esc(ev.start)} – ${esc(ev.end)} Uhr`],
    ['Zuständig', esc(ev.person)],
  ];
  for (const [k] of t.fields) {
    const v = ev[k]; if (!v) continue;
    const f = FIELDS[k];
    if (k === 'phone') rows.push([f.label, `<a href="tel:${esc(v.replace(/[^\d+]/g, ''))}">${esc(v)}</a>`]);
    else if (f.map) rows.push([f.label, `<a href="${mapUrl(v)}" target="_blank" rel="noopener">${esc(v)}</a>`]);
    else rows.push([f.label, esc(v)]);
  }
  if (ev.fromAddress && ev.toAddress) rows.push(['Route', `<a href="${routeUrl(ev.fromAddress, ev.toAddress)}" target="_blank" rel="noopener">Strecke in Google Maps</a>`]);
  if (ev.note) rows.push(['Notiz', esc(ev.note).replace(/\n/g, '<br>')]);
  $('#detailBody').innerHTML = `<div class="detail"><h3>${esc(eventTitle(ev))}</h3>
    <dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`;
  $('#dlgDetail').showModal();
}
$('#btnDetailClose').onclick = () => $('#dlgDetail').close();
$('#btnDetailEdit').onclick = () => { $('#dlgDetail').close(); openForm(events.find(x => x.id === detailId)); };

/* ---------- Einstellungen ---------- */
const sForm = $('#formSettings');
function openSettings() {
  sForm.people.value = settings.people.join('\n');
  sForm.remindDay.checked = settings.remindDay;
  sForm.remindDayTime.value = settings.remindDayTime;
  sForm.remindBefore.checked = settings.remindBefore;
  sForm.remindMinutes.value = settings.remindMinutes;
  sForm.onlyMine.checked = settings.onlyMine;
  fillSelect(sForm.me, settings.people.map(p => [p, p]), '–');
  sForm.me.value = settings.me;
  updateNotifyButton();
  $('#dlgSettings').showModal();
}
sForm.addEventListener('submit', () => {
  const people = [...new Set(sForm.people.value.split('\n').map(s => s.trim()).filter(Boolean))];
  settings = {
    people: people.length ? people : settings.people,
    remindDay: sForm.remindDay.checked, remindDayTime: sForm.remindDayTime.value || '18:00',
    remindBefore: sForm.remindBefore.checked, remindMinutes: Math.max(5, Number(sForm.remindMinutes.value) || 60),
    onlyMine: sForm.onlyMine.checked, me: sForm.me.value,
  };
  saveSettings(); refreshSelects(); render();
});
sForm.people.addEventListener('input', () => {
  const keep = sForm.me.value;
  fillSelect(sForm.me, sForm.people.value.split('\n').map(s => s.trim()).filter(Boolean).map(p => [p, p]), '–');
  sForm.me.value = keep;
});
$('#btnSettingsCancel').onclick = () => $('#dlgSettings').close();

$('#btnExport').onclick = () => {
  const blob = new Blob([JSON.stringify({ version: 1, events, settings }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `termine-sicherung-${todayIso()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('#fileImport').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.events)) throw new Error();
    if (!confirm(`${data.events.length} Termine wiederherstellen? Die Termine auf diesem Gerät werden dabei ersetzt.`)) return;
    events = data.events; saveEvents();
    if (data.settings) { settings = { ...settings, ...data.settings }; saveSettings(); }
    $('#dlgSettings').close(); refreshSelects(); render();
  } catch { alert('Diese Datei ist keine gültige Sicherung.'); }
  e.target.value = '';
};

/* ---------- Erinnerungen ---------- */
function updateNotifyButton() {
  const b = $('#btnNotify');
  if (!('Notification' in window)) { b.disabled = true; b.textContent = 'Benachrichtigungen werden hier nicht unterstützt'; return; }
  b.disabled = Notification.permission !== 'default';
  b.textContent = { granted: 'Benachrichtigungen sind erlaubt', denied: 'Benachrichtigungen sind blockiert', default: 'Benachrichtigungen erlauben' }[Notification.permission];
}
$('#btnNotify').onclick = async () => { await Notification.requestPermission(); updateNotifyButton(); };

async function notify(title, body, tag) {
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
  if (reg) reg.showNotification(title, { body, tag, icon: 'icon-192.png' });
  else new Notification(title, { body, tag });
}
function checkReminders() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const sent = store.get('sent', {});
  const now = new Date();
  for (const ev of events) {
    if (settings.onlyMine && settings.me && ev.person !== settings.me) continue;
    const start = eventStart(ev);
    if (start < now) continue;
    const t = typeById(ev.type);
    const what = `${t.name}: ${eventTitle(ev)}`;
    const stamp = `${ev.date}T${ev.start}`;
    if (settings.remindDay) {
      const [h, m] = settings.remindDayTime.split(':').map(Number);
      const at = addDays(parseDate(ev.date), -1); at.setHours(h, m, 0, 0);
      const key = `${ev.id}|day|${stamp}`;
      if (now >= at && !sent[key]) { notify('Morgen: ' + what, `${ev.start} Uhr · ${ev.person}`, key); sent[key] = 1; }
    }
    if (settings.remindBefore) {
      const at = new Date(start.getTime() - settings.remindMinutes * 60000);
      const key = `${ev.id}|before|${stamp}`;
      if (now >= at && !sent[key]) { notify(`In ${Math.round((start - now) / 60000)} Min.: ${what}`, `${ev.start} Uhr · ${ev.person}${eventPlace(ev) ? ' · ' + eventPlace(ev) : ''}`, key); sent[key] = 1; }
    }
  }
  store.set('sent', sent);
}

/* ---------- Ereignisse ---------- */
document.querySelectorAll('.seg button').forEach(b => b.onclick = () => { view = b.dataset.view; render(); });
$('#btnPrev').onclick = () => move(-1);
$('#btnNext').onclick = () => move(1);
$('#btnToday').onclick = () => { cursor = new Date(); cursor.setHours(0, 0, 0, 0); render(); };
$('#filterPerson').onchange = render;
$('#filterType').onchange = render;
$('#btnAdd').onclick = () => openForm(null);
$('#btnSettings').onclick = openSettings;
$('#view').addEventListener('click', e => {
  const ev = e.target.closest('.event');
  if (ev) return openDetail(ev.dataset.id);
  const cell = e.target.closest('.cell');
  if (cell) { cursor = parseDate(cell.dataset.date); view = 'day'; render(); }
});

/* ---------- Start ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => reg.update()).catch(() => {});
  // Neue Version aktiv geworden: Seite einmal neu laden
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}
refreshSelects();
render();
checkReminders();
setInterval(checkReminders, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkReminders(); render(); } });
if (!store.get('settings', null)) openSettings(); // beim ersten Start Personen eintragen
