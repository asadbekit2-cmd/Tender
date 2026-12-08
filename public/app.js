const I18N = {
  uz: {
    authSubbrand: 'Online reestr platformasi',
    authTitle: 'Platformaga kirish',
    authDesc: 'Saqlangan lotlaringizni istalgan qurilmadan ko‘rish va boshqarish uchun tizimga kiring.',
    loginLabel: 'Login',
    passwordLabel: 'Parol',
    btnLogin: 'Kirish',
    btnLogout: 'Chiqish',
    showPassword: 'Parolni ko‘rsatish',
    hidePassword: 'Parolni yashirish',
    errLoginRequired: 'Login va parolni kiriting.',
    sessionExpired: 'Sessiya muddati tugadi. Qayta kiring.',
    moduleBadge: 'Reestr moduli',
    navRegistry: 'Lotlar reestri',
    navAnalytics: 'Analitika',
    soon: 'Tez kunda',
    btnImport: 'Exceldan yuklash',
    btnExport: 'Excelga eksport',
    btnAdd: 'Yangi lot',
    pageTitle: 'Tender va auksion lotlari reestri',
    pageSubtitle: 'Barcha lotlar, treyderlar, muddatlar, summalar va natijalarni yagona jadvalda yuriting.',
    kpiTotal: 'Jami lotlar',
    kpiWon: 'Yutuqlar (Выигрыш)',
    kpiStartSum: 'Boshlang‘ich summa',
    kpiProposedSum: 'Taklif qilingan summa',
    kpiFilteredScope: 'Joriy filtr bo‘yicha',
    searchLabel: 'Qidirish',
    searchPlaceholder: 'Mahsulot, treyder, lot raqami yoki izoh bo‘yicha qidirish...',
    allTypes: 'Barcha turlar',
    allStatuses: 'Barcha holatlar',
    allResults: 'Barcha natijalar',
    emptyValue: '(Bo‘sh)',
    btnReset: 'Tozalash',
    colProduct: 'Kompaniya / Mahsulot',
    colTrader: 'Treyder / Ism - Tel',
    colType: 'Tender / Tanlov',
    colLink: 'Lot havolasi',
    colDate: 'Savdo tugash sanasi',
    colStartSum: 'Boshlang‘ich summa',
    colProposedSum: 'Taklif qilingan summa',
    colStatus: 'Lot holati',
    colResult: 'Natija',
    colActions: 'Amallar',
    emptyTitle: 'Lotlar topilmadi',
    emptyDesc: 'Filtrlarni tozalang yoki yangi lot qo‘shing.',
    addTitle: 'Yangi lot qo‘shish',
    editTitle: 'Lotni tahrirlash',
    duplicateTitle: 'Lotdan nusxa olish',
    fStartAmount: 'Boshlang‘ich summa (UZS)',
    fProposedAmount: 'Taklif qilingan summa (UZS)',
    fSourceNote: 'Kontakt / Manba / Izoh (Excel J-M)',
    fSourceUrl: 'Manba sayti (ixtiyoriy)',
    btnCancel: 'Bekor qilish',
    btnSave: 'Saqlash',
    importTitle: 'Exceldan nusxalab yuklash',
    importHint: 'Excel jadvalidan A–I ustunlarini belgilab nusxa oling (Ctrl+C) va quyidagi maydonga tashlang (Ctrl+V). Yoki CSV fayl tanlang.',
    importFileLabel: 'CSV fayl tanlash (ixtiyoriy)',
    importPasteLabel: 'Excel qatorlari (Tab yoki vergul bilan ajratilgan)',
    btnImportConfirm: 'Reestrga qo‘shish',
    deleteTitle: 'Lotni o‘chirish',
    btnDeleteConfirm: 'O‘chirish',
    submittedMeta: (n) => `${n} ta topshirilgan`,
    pendingMeta: (n) => `${n} ta protokol kutilmoqda`,
    diffMeta: (pct) => `Farq: ${pct}`,
    expired: 'Muddati o‘tgan',
    urgent: 'Tez orada tugaydi',
    active: 'Faol',
    selectEmpty: '—',
    openLot: 'Lotni ochish',
    copyLink: 'Havolani nusxalash',
    copiedToast: 'Lot havolasi nusxalandi',
    savedToast: 'Saqlandi',
    deletedToast: 'Lot o‘chirildi',
    importedToast: (n) => `${n} ta lot yuklandi`,
    previewCount: (n) => `Yuklashga tayyor: ${n} ta qator aniqlandi`,
    deleteAsk: (name) => `"${name}" lotini reestrdan o‘chirmoqchimisiz?`,
    errRequiredCompany: 'Kompaniya yoki mahsulot nomini kiriting.',
    errInvalidUrl: 'Havola http:// yoki https:// bilan boshlanishi kerak.',
    errNoImportRows: 'Kamida bitta to‘g‘ri qator kiriting.',
    editTip: 'Tahrirlash',
    duplicateTip: 'Nusxa',
    deleteTip: 'O‘chirish'
  },
  ru: {
    authSubbrand: 'Онлайн-платформа реестра',
    authTitle: 'Вход в платформу',
    authDesc: 'Войдите, чтобы продолжить работу с сохранёнными лотами с любого устройства.',
    loginLabel: 'Логин',
    passwordLabel: 'Пароль',
    btnLogin: 'Войти',
    btnLogout: 'Выйти',
    showPassword: 'Показать пароль',
    hidePassword: 'Скрыть пароль',
    errLoginRequired: 'Введите логин и пароль.',
    sessionExpired: 'Сессия истекла. Войдите снова.',
    moduleBadge: 'Модуль реестра',
    navRegistry: 'Реестр лотов',
    navAnalytics: 'Аналитика',
    soon: 'Скоро',
    btnImport: 'Загрузить из Excel',
    btnExport: 'Экспорт в Excel',
    btnAdd: 'Новый лот',
    pageTitle: 'Реестр тендеров и аукционов',
    pageSubtitle: 'Управляйте лотами, трейдерами, сроками, суммами и результатами в единой таблице.',
    kpiTotal: 'Всего лотов',
    kpiWon: 'Выигрыши',
    kpiStartSum: 'Стартовая сумма',
    kpiProposedSum: 'Предложенная сумма',
    kpiFilteredScope: 'По текущему фильтру',
    searchLabel: 'Поиск',
    searchPlaceholder: 'Поиск по продукту, трейдеру, номеру лота или примечанию...',
    allTypes: 'Все типы',
    allStatuses: 'Все статусы',
    allResults: 'Все результаты',
    emptyValue: '(Пусто)',
    btnReset: 'Сбросить',
    colProduct: 'Название кома / Продукт',
    colTrader: 'Трейдер / имя - тел',
    colType: 'Тендер / Отбор',
    colLink: 'Ссылка на лот',
    colDate: 'Дата окончания торга',
    colStartSum: 'Стартовая сумма лота',
    colProposedSum: 'Предложенная сумма лота',
    colStatus: 'Статус лота',
    colResult: 'Результат',
    colActions: 'Действия',
    emptyTitle: 'Лоты не найдены',
    emptyDesc: 'Сбросьте фильтры или добавьте новый лот.',
    addTitle: 'Добавить новый лот',
    editTitle: 'Редактировать лот',
    duplicateTitle: 'Дублировать лот',
    fStartAmount: 'Стартовая сумма лота (UZS)',
    fProposedAmount: 'Предложенная сумма лота (UZS)',
    fSourceNote: 'Контакт / Источник / Примечание (Excel J-M)',
    fSourceUrl: 'Сайт источника (необязательно)',
    btnCancel: 'Отмена',
    btnSave: 'Сохранить',
    importTitle: 'Импорт из Excel',
    importHint: 'Скопируйте строки (колонки A–I) прямо из Excel (Ctrl+C) и вставьте ниже (Ctrl+V), либо выберите CSV-файл.',
    importFileLabel: 'Выбрать CSV файл (необязательно)',
    importPasteLabel: 'Строки из Excel (через Tab или запятую)',
    btnImportConfirm: 'Добавить в реестр',
    deleteTitle: 'Удалить лот',
    btnDeleteConfirm: 'Удалить',
    submittedMeta: (n) => `Подали: ${n}`,
    pendingMeta: (n) => `Ожидаем протокол: ${n}`,
    diffMeta: (pct) => `Снижение: ${pct}`,
    expired: 'Торг завершён',
    urgent: 'Скоро окончание',
    active: 'Активный',
    selectEmpty: '—',
    openLot: 'Открыть лот',
    copyLink: 'Копировать ссылку',
    copiedToast: 'Ссылка скопирована',
    savedToast: 'Сохранено',
    deletedToast: 'Лот удалён',
    importedToast: (n) => `Импортировано лотов: ${n}`,
    previewCount: (n) => `Готово к импорту строк: ${n}`,
    deleteAsk: (name) => `Удалить лот "${name}" из реестра?`,
    errRequiredCompany: 'Укажите название компании или продукта.',
    errInvalidUrl: 'Ссылка должна начинаться с http:// или https://.',
    errNoImportRows: 'Добавьте хотя бы одну корректную строку.',
    editTip: 'Изменить',
    duplicateTip: 'Копия',
    deleteTip: 'Удалить'
  }
};

const LOT_STATUS_OPTIONS = ['', 'Подали', 'Подготовка', 'Не подано', 'Отменен'];
const RESULT_OPTIONS = ['', 'Выигрыш', 'Ожидаем протокол', 'Торг не состоялся', 'Перевыставили', 'Проигрыш'];

let currentLang = localStorage.getItem('tender_lang') === 'ru' ? 'ru' : 'uz';
let lots = [];
let pendingDeleteId = null;
let sortState = { colIndex: null, direction: 'ascending' };

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const numFmt = new Intl.NumberFormat('en-US');

const authScreen = document.getElementById('auth-screen');
const appShell = document.getElementById('app-shell');
const loginForm = document.getElementById('login-form');
const loginUsername = document.getElementById('login-username');
const loginPassword = document.getElementById('login-password');
const togglePasswordBtn = document.getElementById('toggle-password');
const loginError = document.getElementById('login-error');

const table = document.getElementById('lots-table');
const tbody = document.getElementById('lots-tbody');
const tableStatus = document.getElementById('table-status');
const emptyState = document.getElementById('empty-state');
const toastEl = document.getElementById('toast');

const searchInput = document.getElementById('search-input');
const filterType = document.getElementById('filter-type');
const filterStatus = document.getElementById('filter-status');
const filterResult = document.getElementById('filter-result');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

const lotDialog = document.getElementById('lot-dialog');
const lotForm = document.getElementById('lot-form');
const lotDialogTitle = document.getElementById('lot-dialog-title');
const lotModalDeleteBtn = document.getElementById('lot-modal-delete-btn');
const importDialog = document.getElementById('import-dialog');
const importForm = document.getElementById('import-form');
const deleteDialog = document.getElementById('delete-dialog');

function t(key, ...args) {
  const dict = I18N[currentLang] || I18N.uz;
  const val = dict[key];
  return typeof val === 'function' ? val(...args) : val ?? key;
}

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function showAuthScreen(errorMsg = '') {
  appShell.hidden = true;
  authScreen.hidden = false;
  if (errorMsg) {
    loginError.textContent = errorMsg;
    loginError.hidden = false;
  } else {
    loginError.hidden = true;
    loginError.textContent = '';
  }
  loginUsername.focus();
}

function showAppShell() {
  authScreen.hidden = true;
  appShell.hidden = false;
}

function applyLanguage() {
  document.documentElement.lang = currentLang;
  for (const btn of document.querySelectorAll('.lang-btn')) {
    const active = btn.dataset.lang === currentLang;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.dataset.i18n;
    if (I18N[currentLang][key]) {
      el.textContent = t(key);
    }
  }
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
    const key = el.dataset.i18nPlaceholder;
    if (I18N[currentLang][key]) {
      el.placeholder = t(key);
    }
  }
  const showingPass = loginPassword.type === 'text';
  togglePasswordBtn.setAttribute('aria-label', showingPass ? t('hidePassword') : t('showPassword'));
  if (!appShell.hidden) renderTable();
}

function formatMoney(amount) {
  if (amount === null || amount === undefined || amount === '') return '—';
  return `${numFmt.format(Number(amount))} UZS`;
}

function formatDateDisplay(iso) {
  if (!iso) return '—';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  return `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}`;
}

function getDeadlineState(iso) {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  const diffMs = ts - Date.now();
  if (diffMs < 0) return { cls: 'is-expired', label: t('expired'), ts };
  if (diffMs <= 48 * 3600 * 1000) return { cls: 'is-urgent', label: t('urgent'), ts };
  return { cls: 'is-active', label: t('active'), ts };
}

function extractLotCode(url) {
  if (!url) return '';
  const m = url.match(/\/(\d+)(?:[/?#]|$)/);
  return m ? `#${m[1]}` : url.replace(/^https?:\/\//, '').slice(0, 24);
}

function getFilteredLots() {
  const q = searchInput.value.trim().toLowerCase();
  const typeVal = filterType.value;
  const statusVal = filterStatus.value;
  const resultVal = filterResult.value;

  const hasFilters = Boolean(q || typeVal || statusVal || resultVal);
  resetFiltersBtn.hidden = !hasFilters;

  return lots.filter((lot) => {
    if (typeVal && lot.lot_type !== typeVal) return false;
    if (statusVal === '__empty__' && lot.lot_status !== '') return false;
    if (statusVal && statusVal !== '__empty__' && lot.lot_status !== statusVal) return false;
    if (resultVal === '__empty__' && lot.result !== '') return false;
    if (resultVal && resultVal !== '__empty__' && lot.result !== resultVal) return false;

    if (q) {
      const hay = [
        lot.company_product,
        lot.trader,
        lot.lot_type,
        lot.lot_url,
        lot.lot_status,
        lot.result,
        lot.source_note
      ].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateKpis(visibleLots) {
  const total = visibleLots.length;
  const submitted = visibleLots.filter((l) => l.lot_status === 'Подали').length;
  const won = visibleLots.filter((l) => l.result === 'Выигрыш').length;
  const pending = visibleLots.filter((l) => l.result === 'Ожидаем протокол').length;

  let startSum = 0;
  let proposedSum = 0;
  let pairedStart = 0;
  let pairedProposed = 0;

  for (const l of visibleLots) {
    if (typeof l.starting_amount === 'number') startSum += l.starting_amount;
    if (typeof l.proposed_amount === 'number') proposedSum += l.proposed_amount;
    if (typeof l.starting_amount === 'number' && typeof l.proposed_amount === 'number' && l.starting_amount > 0) {
      pairedStart += l.starting_amount;
      pairedProposed += l.proposed_amount;
    }
  }

  document.getElementById('kpi-total').textContent = numFmt.format(total);
  document.getElementById('kpi-submitted-meta').textContent = t('submittedMeta', submitted);
  document.getElementById('kpi-won').textContent = numFmt.format(won);
  document.getElementById('kpi-pending-meta').textContent = t('pendingMeta', pending);
  document.getElementById('kpi-start-sum').textContent = `${numFmt.format(startSum)} UZS`;
  document.getElementById('kpi-proposed-sum').textContent = `${numFmt.format(proposedSum)} UZS`;

  let pctText = '0%';
  if (pairedStart > 0) {
    const pct = ((pairedProposed - pairedStart) / pairedStart) * 100;
    pctText = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
  }
  document.getElementById('kpi-diff-meta').textContent = t('diffMeta', pctText);
}

function makeInlineSelect(options, currentVal, clsName, ariaLabel, onChange) {
  const select = document.createElement('select');
  select.className = `inline-select ${clsName}`;
  select.dataset.val = currentVal || '';
  select.setAttribute('aria-label', ariaLabel);

  const list = options.includes(currentVal) || !currentVal ? options : [...options, currentVal];
  for (const optVal of list) {
    const opt = document.createElement('option');
    opt.value = optVal;
    opt.textContent = optVal || t('selectEmpty');
    if (optVal === currentVal) opt.selected = true;
    select.append(opt);
  }

  select.addEventListener('change', async () => {
    const nextVal = select.value;
    select.dataset.val = nextVal;
    await onChange(nextVal, select);
  });
  return select;
}

function makeActionButton({ title, ariaLabel, svgHtml, isDanger = false, onClick }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `action-chip-btn${isDanger ? ' is-danger' : ''}`;
  btn.title = title;
  btn.setAttribute('aria-label', ariaLabel);

  const iconWrap = document.createElement('span');
  iconWrap.innerHTML = svgHtml;
  const labelSpan = document.createElement('span');
  labelSpan.className = 'action-chip-label';
  labelSpan.textContent = title;

  btn.append(iconWrap.firstElementChild, labelSpan);
  btn.addEventListener('click', onClick);
  return btn;
}

function buildRow(lot, displayNum) {
  const tr = document.createElement('tr');
  tr.dataset.lotId = String(lot.id);

  // 0: #
  const tdNum = document.createElement('td');
  tdNum.className = 'col-num';
  tdNum.dataset.value = String(displayNum);
  tdNum.dataset.label = '#';
  tdNum.textContent = String(displayNum);
  tr.append(tdNum);

  // 1: Company / Product
  const thProduct = document.createElement('th');
  thProduct.scope = 'row';
  thProduct.className = 'cell-product';
  thProduct.dataset.value = lot.company_product;
  const prodWrap = document.createElement('div');
  prodWrap.className = 'product-cell-wrap';

  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.className = 'product-title-btn';
  titleBtn.textContent = lot.company_product;
  titleBtn.addEventListener('click', () => openEditModal(lot));
  prodWrap.append(titleBtn);

  if (lot.source_note || lot.source_url) {
    const note = document.createElement('div');
    note.className = 'product-note';
    if (lot.source_note) {
      const span = document.createElement('span');
      span.textContent = lot.source_note;
      note.append(span);
    }
    if (lot.source_url) {
      const a = document.createElement('a');
      a.href = lot.source_url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = lot.source_url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      note.append(a);
    }
    prodWrap.append(note);
  }
  thProduct.append(prodWrap);
  tr.append(thProduct);

  // 2: Trader
  const tdTrader = document.createElement('td');
  tdTrader.dataset.label = t('colTrader');
  tdTrader.dataset.value = lot.trader;
  tdTrader.textContent = lot.trader || '—';
  tr.append(tdTrader);

  // 3: Type
  const tdType = document.createElement('td');
  tdType.dataset.label = t('colType');
  tdType.dataset.value = lot.lot_type;
  const badge = document.createElement('span');
  badge.className = 'type-badge';
  badge.dataset.kind = lot.lot_type;
  badge.textContent = lot.lot_type || '—';
  tdType.append(badge);
  tr.append(tdType);

  // 4: Lot link
  const tdLink = document.createElement('td');
  tdLink.dataset.label = t('colLink');
  if (lot.lot_url) {
    const grp = document.createElement('div');
    grp.className = 'lot-link-group';

    const link = document.createElement('a');
    link.className = 'lot-link-pill';
    link.href = lot.lot_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = extractLotCode(lot.lot_url);
    link.title = lot.lot_url;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'icon-btn';
    copyBtn.setAttribute('aria-label', t('copyLink'));
    copyBtn.title = t('copyLink');
    copyBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(lot.lot_url);
        showToast(t('copiedToast'));
      } catch {
        showToast(lot.lot_url);
      }
    });

    grp.append(link, copyBtn);
    tdLink.append(grp);
  } else {
    tdLink.textContent = '—';
  }
  tr.append(tdLink);

  // 5: End date
  const tdDate = document.createElement('td');
  tdDate.dataset.label = t('colDate');
  const dl = getDeadlineState(lot.end_date);
  tdDate.dataset.value = dl ? String(dl.ts) : '0';
  if (lot.end_date) {
    const wrap = document.createElement('div');
    wrap.className = 'deadline-wrap';
    const time = document.createElement('time');
    time.className = 'deadline-date';
    time.dateTime = lot.end_date;
    time.textContent = formatDateDisplay(lot.end_date);
    wrap.append(time);
    if (dl) {
      const tag = document.createElement('span');
      tag.className = `deadline-tag ${dl.cls}`;
      tag.textContent = dl.label;
      wrap.append(tag);
    }
    tdDate.append(wrap);
  } else {
    tdDate.textContent = '—';
  }
  tr.append(tdDate);

  // 6: Starting amount
  const tdStart = document.createElement('td');
  tdStart.className = 'cell-amount';
  tdStart.dataset.label = t('colStartSum');
  tdStart.dataset.value = String(lot.starting_amount ?? -1);
  const startSpan = document.createElement('span');
  startSpan.className = 'amount-main';
  startSpan.textContent = formatMoney(lot.starting_amount);
  tdStart.append(startSpan);
  tr.append(tdStart);

  // 7: Proposed amount
  const tdProp = document.createElement('td');
  tdProp.className = 'cell-amount';
  tdProp.dataset.label = t('colProposedSum');
  tdProp.dataset.value = String(lot.proposed_amount ?? -1);
  const propSpan = document.createElement('span');
  propSpan.className = 'amount-main';
  propSpan.textContent = formatMoney(lot.proposed_amount);
  tdProp.append(propSpan);

  if (typeof lot.starting_amount === 'number' && typeof lot.proposed_amount === 'number' && lot.starting_amount > 0) {
    const pct = ((lot.proposed_amount - lot.starting_amount) / lot.starting_amount) * 100;
    const diff = document.createElement('span');
    diff.className = `amount-diff ${pct > 0 ? 'is-higher' : ''}`;
    diff.textContent = `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`;
    tdProp.append(diff);
  }
  tr.append(tdProp);

  // 8: Status inline select
  const tdStatus = document.createElement('td');
  tdStatus.dataset.label = t('colStatus');
  tdStatus.dataset.value = lot.lot_status || '';
  const statusSelect = makeInlineSelect(
    LOT_STATUS_OPTIONS,
    lot.lot_status,
    'status-select',
    `${lot.company_product} — ${t('colStatus')}`,
    async (nextVal) => {
      tdStatus.dataset.value = nextVal;
      await patchLot(lot.id, { lot_status: nextVal });
    }
  );
  tdStatus.append(statusSelect);
  tr.append(tdStatus);

  // 9: Result inline select
  const tdResult = document.createElement('td');
  tdResult.dataset.label = t('colResult');
  tdResult.dataset.value = lot.result || '';
  const resultSelect = makeInlineSelect(
    RESULT_OPTIONS,
    lot.result,
    'result-select',
    `${lot.company_product} — ${t('colResult')}`,
    async (nextVal) => {
      tdResult.dataset.value = nextVal;
      await patchLot(lot.id, { result: nextVal });
    }
  );
  tdResult.append(resultSelect);
  tr.append(tdResult);

  // 10: Row actions (Edit, Duplicate, Delete)
  const tdActions = document.createElement('td');
  tdActions.dataset.label = t('colActions');
  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'row-actions';

  const editBtn = makeActionButton({
    title: t('editTip'),
    ariaLabel: `${t('editTip')}: ${lot.company_product}`,
    svgHtml: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
    onClick: () => openEditModal(lot)
  });

  const dupBtn = makeActionButton({
    title: t('duplicateTip'),
    ariaLabel: `${t('duplicateTip')}: ${lot.company_product}`,
    svgHtml: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    onClick: () => openDuplicateModal(lot)
  });

  const delBtn = makeActionButton({
    title: t('deleteTip'),
    ariaLabel: `${t('deleteTip')}: ${lot.company_product}`,
    isDanger: true,
    svgHtml: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`,
    onClick: () => openDeleteConfirm(lot)
  });

  actionsWrap.append(editBtn, dupBtn, delBtn);
  tdActions.append(actionsWrap);
  tr.append(tdActions);

  return tr;
}

function renderTable() {
  const visible = getFilteredLots();
  updateKpis(visible);

  tbody.replaceChildren();
  if (visible.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  const frag = document.createDocumentFragment();
  visible.forEach((lot, idx) => {
    frag.append(buildRow(lot, idx + 1));
  });
  tbody.append(frag);

  if (sortState.colIndex !== null) {
    const th = table.tHead.rows[0].cells[sortState.colIndex];
    if (th) {
      const sorted = sortRows([...tbody.rows], th.cellIndex, th.dataset.type, sortState.direction);
      reorder(tbody, sorted);
    }
  }
}

/* Sortable Table */
function sortRows(rows, index, type, direction) {
  const factor = direction === 'ascending' ? 1 : -1;
  const value = (row) => row.cells[index].dataset.value ?? row.cells[index].textContent.trim();
  return rows.sort((a, b) =>
    factor * (type === 'number' ? Number(value(a)) - Number(value(b)) : collator.compare(value(a), value(b)))
  );
}

function reorder(container, orderedRows) {
  const move = Object.hasOwn(Element.prototype, 'moveBefore')
    ? (node) => container.moveBefore(node, null)
    : (node) => container.append(node);
  for (const row of orderedRows) move(row);
}

function reorderWithTransition(rows) {
  const update = () => reorder(tbody, rows);
  if (rows.length > 200) {
    update();
    return;
  }
  if (table.startViewTransition) {
    table.startViewTransition(update);
  } else if (document.startViewTransition) {
    document.startViewTransition(update);
  } else {
    update();
  }
}

function sortBy(button) {
  const th = button.closest('th');
  const direction = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';

  for (const header of table.tHead.rows[0].cells) header.removeAttribute('aria-sort');
  th.setAttribute('aria-sort', direction);
  sortState = { colIndex: th.cellIndex, direction };

  const rows = sortRows([...tbody.rows], th.cellIndex, th.dataset.type, direction);
  reorderWithTransition(rows);
  tableStatus.textContent = `${button.textContent.trim()}, ${direction}, ${rows.length}`;
}

table.addEventListener('command', (event) => {
  if (event.command === '--sort') sortBy(event.source);
});

if (!('commandForElement' in HTMLButtonElement.prototype)) {
  for (const button of table.tHead.querySelectorAll('button[command="--sort"]')) {
    button.addEventListener('click', () => sortBy(button));
  }
}

/* Authenticated Fetch Wrapper */
async function apiFetch(url, options = {}) {
  const res = await fetch(url, options);
  if (res.status === 401) {
    lots = [];
    if (lotDialog.open) lotDialog.close();
    if (importDialog.open) importDialog.close();
    if (deleteDialog.open) deleteDialog.close();
    showAuthScreen(t('sessionExpired'));
    throw new Error('Unauthorized');
  }
  return res;
}

/* Auth Actions */
async function checkAuthAndBoot() {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  if (data.authenticated) {
    showAppShell();
    await fetchLots();
  } else {
    showAuthScreen();
  }
}

togglePasswordBtn.addEventListener('click', () => {
  const show = loginPassword.type === 'password';
  loginPassword.type = show ? 'text' : 'password';
  togglePasswordBtn.setAttribute('aria-pressed', String(show));
  togglePasswordBtn.setAttribute('aria-label', show ? t('hidePassword') : t('showPassword'));
  togglePasswordBtn.querySelector('.icon-eye').hidden = show;
  togglePasswordBtn.querySelector('.icon-eye-off').hidden = !show;
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.hidden = true;
  const username = loginUsername.value.trim();
  const password = loginPassword.value;
  if (!username || !password) {
    loginError.textContent = t('errLoginRequired');
    loginError.hidden = false;
    return;
  }

  const submitBtn = document.getElementById('login-submit-btn');
  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok) {
      loginError.textContent = data.error || 'Login xatosi';
      loginError.hidden = false;
      return;
    }
    loginPassword.value = '';
    showAppShell();
    await fetchLots();
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  lots = [];
  showAuthScreen();
});

/* Lot API Actions */
async function fetchLots() {
  const res = await apiFetch('/api/lots');
  if (!res.ok) throw new Error('Ma’lumotlarni yuklab bo‘lmadi');
  const data = await res.json();
  lots = data.lots || [];
  renderTable();
}

async function patchLot(id, payload) {
  const res = await apiFetch(`/api/lots/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Xatolik');
    await fetchLots();
    return;
  }
  const idx = lots.findIndex((l) => l.id === id);
  if (idx !== -1) lots[idx] = data.lot;
  updateKpis(getFilteredLots());
  showToast(t('savedToast'));
}

/* Modal Helpers */
function clearFormErrors() {
  document.getElementById('err-company').textContent = '';
  document.getElementById('err-url').textContent = '';
  document.getElementById('f-company').removeAttribute('aria-invalid');
  document.getElementById('f-url').removeAttribute('aria-invalid');
  const banner = document.getElementById('form-error');
  banner.hidden = true;
  banner.textContent = '';
}

function populateLotForm(lot = {}) {
  clearFormErrors();
  document.getElementById('lot-id').value = lot.id ? String(lot.id) : '';
  document.getElementById('f-company').value = lot.company_product || '';
  document.getElementById('f-trader').value = lot.trader || '';
  document.getElementById('f-type').value = lot.lot_type || 'Тендер';
  document.getElementById('f-url').value = lot.lot_url || '';
  document.getElementById('f-date').value = lot.end_date ? lot.end_date.slice(0, 16) : '';
  document.getElementById('f-start-amount').value =
    lot.starting_amount !== null && lot.starting_amount !== undefined ? numFmt.format(lot.starting_amount) : '';
  document.getElementById('f-proposed-amount').value =
    lot.proposed_amount !== null && lot.proposed_amount !== undefined ? numFmt.format(lot.proposed_amount) : '';
  document.getElementById('f-status').value = lot.lot_status || '';
  document.getElementById('f-result').value = lot.result || '';
  document.getElementById('f-source-note').value = lot.source_note || '';
  document.getElementById('f-source-url').value = lot.source_url || '';
  lotModalDeleteBtn.hidden = !lot.id;
}

function openAddModal() {
  lotDialogTitle.textContent = t('addTitle');
  populateLotForm({ lot_type: 'Тендер' });
  lotDialog.showModal();
}

function openEditModal(lot) {
  lotDialogTitle.textContent = t('editTitle');
  populateLotForm(lot);
  lotDialog.showModal();
}

function openDuplicateModal(lot) {
  lotDialogTitle.textContent = t('duplicateTitle');
  populateLotForm({
    ...lot,
    id: '',
    lot_status: '',
    result: ''
  });
  lotDialog.showModal();
}

function openDeleteConfirm(lot) {
  pendingDeleteId = lot.id;
  document.getElementById('delete-msg').textContent = t('deleteAsk', lot.company_product);
  deleteDialog.showModal();
}

lotModalDeleteBtn.addEventListener('click', () => {
  const id = Number(document.getElementById('lot-id').value);
  const lot = lots.find((l) => l.id === id);
  if (!lot) return;
  lotDialog.close();
  openDeleteConfirm(lot);
});

deleteDialog.addEventListener('close', async () => {
  const choice = deleteDialog.returnValue;
  deleteDialog.returnValue = '';
  if (choice === 'confirm' && pendingDeleteId !== null) {
    const id = pendingDeleteId;
    pendingDeleteId = null;
    const res = await apiFetch(`/api/lots/${id}`, { method: 'DELETE' });
    if (res.ok) {
      lots = lots.filter((l) => l.id !== id);
      renderTable();
      showToast(t('deletedToast'));
    }
  } else {
    pendingDeleteId = null;
  }
});

/* Light-dismiss fallback for browsers without closedBy */
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

/* Form Validation & Submission */
function validateCompanyField() {
  const input = document.getElementById('f-company');
  const err = document.getElementById('err-company');
  if (!input.value.trim()) {
    err.textContent = t('errRequiredCompany');
    input.setAttribute('aria-invalid', 'true');
    return false;
  }
  err.textContent = '';
  input.removeAttribute('aria-invalid');
  return true;
}

function validateUrlField() {
  const input = document.getElementById('f-url');
  const err = document.getElementById('err-url');
  const val = input.value.trim();
  if (val && !/^https?:\/\//i.test(val)) {
    err.textContent = t('errInvalidUrl');
    input.setAttribute('aria-invalid', 'true');
    return false;
  }
  err.textContent = '';
  input.removeAttribute('aria-invalid');
  return true;
}

document.getElementById('f-company').addEventListener('blur', validateCompanyField);
document.getElementById('f-company').addEventListener('input', () => {
  document.getElementById('err-company').textContent = '';
  document.getElementById('f-company').removeAttribute('aria-invalid');
});
document.getElementById('f-url').addEventListener('blur', validateUrlField);
document.getElementById('f-url').addEventListener('input', () => {
  document.getElementById('err-url').textContent = '';
  document.getElementById('f-url').removeAttribute('aria-invalid');
});

for (const amountId of ['f-start-amount', 'f-proposed-amount']) {
  const el = document.getElementById(amountId);
  el.addEventListener('blur', () => {
    const digits = el.value.replace(/[^\d]/g, '');
    if (digits) el.value = numFmt.format(Number(digits));
  });
}

lotForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const okCompany = validateCompanyField();
  const okUrl = validateUrlField();
  if (!okCompany) {
    document.getElementById('f-company').focus();
    return;
  }
  if (!okUrl) {
    document.getElementById('f-url').focus();
    return;
  }

  const saveBtn = document.getElementById('lot-save-btn');
  saveBtn.disabled = true;

  const formData = new FormData(lotForm);
  const id = formData.get('id');
  const payload = {
    company_product: formData.get('company_product'),
    trader: formData.get('trader'),
    lot_type: formData.get('lot_type'),
    lot_url: formData.get('lot_url'),
    end_date: formData.get('end_date'),
    starting_amount: formData.get('starting_amount'),
    proposed_amount: formData.get('proposed_amount'),
    lot_status: formData.get('lot_status'),
    result: formData.get('result'),
    source_note: formData.get('source_note'),
    source_url: formData.get('source_url')
  };

  try {
    const res = await apiFetch(id ? `/api/lots/${id}` : '/api/lots', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      const banner = document.getElementById('form-error');
      banner.textContent = data.error || 'Xatolik yuz berdi';
      banner.hidden = false;
      return;
    }

    if (id) {
      const idx = lots.findIndex((l) => l.id === Number(id));
      if (idx !== -1) lots[idx] = data.lot;
    } else {
      lots.unshift(data.lot);
    }
    lotDialog.close();
    renderTable();
    showToast(t('savedToast'));
  } finally {
    saveBtn.disabled = false;
  }
});

/* Excel TSV / CSV Parser for Import */
function parseDelimitedLine(line, delimiter) {
  const cells = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseExcelInput(rawText) {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];
  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const parsed = [];

  for (let i = 0; i < lines.length; i++) {
    const cols = parseDelimitedLine(lines[i], delimiter);
    const first = (cols[0] || '').toLowerCase();
    if (i === 0 && (first.includes('название') || first.includes('продукт') || first.includes('kompaniya'))) {
      continue;
    }
    if (!cols[0]) continue;

    const extraNote = [cols[9], cols[10], cols[12]].filter(Boolean).join(' · ');
    parsed.push({
      company_product: cols[0] || '',
      trader: cols[1] || '',
      lot_type: cols[2] || 'Тендер',
      lot_url: cols[3] || '',
      end_date: cols[4] || '',
      starting_amount: cols[5] || '',
      proposed_amount: cols[6] || '',
      lot_status: cols[7] || '',
      result: cols[8] || '',
      source_note: extraNote,
      source_url: cols[11] || ''
    });
  }
  return parsed;
}

const importText = document.getElementById('import-text');
const importFile = document.getElementById('import-file');
const importPreview = document.getElementById('import-preview');
const importPreviewCount = document.getElementById('import-preview-count');
const importError = document.getElementById('import-error');

function updateImportPreview() {
  importError.hidden = true;
  const rows = parseExcelInput(importText.value);
  if (rows.length > 0) {
    importPreviewCount.textContent = t('previewCount', rows.length);
    importPreview.hidden = false;
  } else {
    importPreview.hidden = true;
  }
}

importText.addEventListener('input', updateImportPreview);
importFile.addEventListener('change', async () => {
  const file = importFile.files?.[0];
  if (!file) return;
  importText.value = await file.text();
  updateImportPreview();
});

importForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const rows = parseExcelInput(importText.value);
  if (rows.length === 0) {
    importError.textContent = t('errNoImportRows');
    importError.hidden = false;
    return;
  }
  const btn = document.getElementById('import-submit-btn');
  btn.disabled = true;
  try {
    const res = await apiFetch('/api/lots/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lots: rows })
    });
    const data = await res.json();
    if (!res.ok) {
      importError.textContent = data.error || 'Import xatosi';
      importError.hidden = false;
      return;
    }
    importText.value = '';
    importFile.value = '';
    importPreview.hidden = true;
    importDialog.close();
    await fetchLots();
    showToast(t('importedToast', data.count));
  } finally {
    btn.disabled = false;
  }
});

/* Wiring UI Events */
document.getElementById('open-add-btn').addEventListener('click', openAddModal);
document.getElementById('lot-dialog-close').addEventListener('click', () => lotDialog.close());
document.getElementById('lot-cancel-btn').addEventListener('click', () => lotDialog.close());

document.getElementById('open-import-btn').addEventListener('click', () => {
  importError.hidden = true;
  importDialog.showModal();
});
document.getElementById('import-dialog-close').addEventListener('click', () => importDialog.close());
document.getElementById('import-cancel-btn').addEventListener('click', () => importDialog.close());

for (const btn of document.querySelectorAll('.lang-btn')) {
  btn.addEventListener('click', () => {
    currentLang = btn.dataset.lang;
    localStorage.setItem('tender_lang', currentLang);
    applyLanguage();
  });
}

document.getElementById('filter-form').addEventListener('submit', (e) => {
  e.preventDefault();
});
searchInput.addEventListener('input', renderTable);
filterType.addEventListener('change', renderTable);
filterStatus.addEventListener('change', renderTable);
filterResult.addEventListener('change', renderTable);
resetFiltersBtn.addEventListener('click', () => {
  searchInput.value = '';
  filterType.value = '';
  filterStatus.value = '';
  filterResult.value = '';
  renderTable();
});

applyLanguage();
checkAuthAndBoot().catch((err) => {
  showToast(err.message);
});
