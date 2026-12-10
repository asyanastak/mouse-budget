// ============================================================
// Основное приложение Мышиного бюджета (с Supabase)
// iOS 17/18 Glass style
// ============================================================

(function () {
  // Проверка авторизации
  const userId = localStorage.getItem('budget_user_id');
  const isAuth = localStorage.getItem('budget_auth') === 'true';

  if (!isAuth || !userId) {
    location.href = 'index.html';
    return;
  }

  // ───────────────────────────────────────────────────────────
  // Инициализация Supabase клиента
  // ───────────────────────────────────────────────────────────
  (function initSupabaseClient() {
    const url = typeof VITE_SUPABASE_URL !== 'undefined' ? VITE_SUPABASE_URL : '';
    const anonKey = typeof VITE_SUPABASE_ANON_KEY !== 'undefined' ? VITE_SUPABASE_ANON_KEY : '';

    if (!url || !anonKey || url.includes('your-project-id')) {
      console.warn('⚠️ Supabase не настроен: проверьте js/config.js');
      return;
    }

    if (window.supabase && window.supabase.createClient) {
      window.supabaseClient = window.supabase.createClient(url, anonKey);
      console.log('✅ Supabase client initialized');
    } else {
      console.error('❌ Supabase SDK не загружен');
    }
  })();

  // ───────────────────────────────────────────────────────────
  // DOM элементы
  // ───────────────────────────────────────────────────────────
  const userChip = document.getElementById('user-chip');
  const logoutBtn = document.getElementById('logout-btn');
  const navTitle = document.getElementById('nav-title');

  // Баланс
  const balanceTotal = document.getElementById('balance-total');
  const balanceIncome = document.getElementById('balance-income');
  const balanceExpense = document.getElementById('balance-expense');

  // Навигация вкладок
  const navHome = document.getElementById('nav-home');
  const navHistory = document.getElementById('nav-history');
  const tabHome = document.getElementById('tab-home');
  const tabHistory = document.getElementById('tab-history');

  // Главная — элементы
  const pieChartCanvas = document.getElementById('pie-chart');
  const pieLegend = document.getElementById('pie-legend');
  const limitsList = document.getElementById('limits-list');
  const goalsList = document.getElementById('goals-list');
  const recurringList = document.getElementById('recurring-list');
  const filterBar = document.getElementById('filter-bar');

  // Кнопки добавления для секций
  const addLimitBtn = document.getElementById('add-limit-btn');
  const addGoalBtn = document.getElementById('add-goal-btn');
  const addRecurringBtn = document.getElementById('add-recurring-btn');

  // История вкладка
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const histIncome = document.getElementById('hist-income');
  const histExpense = document.getElementById('hist-expense');
  const histBalance = document.getElementById('hist-balance');

  // История — фильтры (дропдауны)
  const histFilterCat = document.getElementById('hist-filter-category');
  const histCatLabel = document.getElementById('hist-cat-label');
  const histCatMenu = histFilterCat?.querySelector('.filter-dropdown-menu');
  const histFilterDate = document.getElementById('hist-filter-date');
  const histDateLabel = document.getElementById('hist-date-label');
  const histDateMenu = histFilterDate?.querySelector('.filter-dropdown-menu');
  const histDatePresets = document.querySelectorAll('.hist-date-preset');
  const histDrFrom = document.getElementById('hist-dr-from');
  const histDrTo = document.getElementById('hist-dr-to');
  const histDrClear = document.getElementById('hist-dr-clear');
  const histDrApply = document.getElementById('hist-dr-apply');

  // Модалка добавления операции
  const modal = document.getElementById('add-modal');
  const modalClose = document.getElementById('modal-close');
  const modalCancel = document.getElementById('modal-cancel');
  const addForm = document.getElementById('add-form');
  const typeIncomeBtn = document.getElementById('type-income');
  const typeExpenseBtn = document.getElementById('type-expense');
  const amountInput = document.getElementById('amount');
  const categorySelect = document.getElementById('category');
  const descriptionInput = document.getElementById('description');
  const modalTitle = document.getElementById('modal-title');

  // Быстрые действия
  const quickIncomeBtn = document.getElementById('quick-income');
  const quickExpenseBtn = document.getElementById('quick-expense');

  // ───────────────────────────────────────────────────────────
  // Состояние
  // ───────────────────────────────────────────────────────────
  let transactions = [];
  let categories = [];
  let currentType = 'income';
  let currentFilter = 'all';
  let currentHistoryFilter = 'all';
  let historyDateMode = 'month'; // 'today' | 'week' | 'month' | 'all' | 'custom'
  let historyCustomFrom = '';
  let historyCustomTo = '';
  let currentTab = 'home';

  // Экспортируем для onclick
  window.budgetApp = { deleteTx: null };

  // ───────────────────────────────────────────────────────────
  // Инициализация
  // ───────────────────────────────────────────────────────────
  async function init() {
    userChip.textContent = `ID ${userId}`;
    navTitle.textContent = 'Мышиный бюджет';

    // Выход
    logoutBtn?.addEventListener('click', async () => {
      localStorage.removeItem('budget_auth');
      localStorage.removeItem('budget_user_id');
      localStorage.removeItem('budget_user_name');
      location.href = 'index.html';
    });

    // Навигация вкладок
    navHome?.addEventListener('click', (e) => { e.preventDefault(); switchTab('home'); });
    navHistory?.addEventListener('click', (e) => { e.preventDefault(); switchTab('history'); });

    // Модалка операции
    modalClose?.addEventListener('click', closeModal);
    modalCancel?.addEventListener('click', closeModal);
    modal?.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    // Тип операции
    typeIncomeBtn?.addEventListener('click', () => setType('income'));
    typeExpenseBtn?.addEventListener('click', () => setType('expense'));

    // Быстрые действия
    quickIncomeBtn?.addEventListener('click', (e) => { e.preventDefault(); setType('income'); openModal(); });
    quickExpenseBtn?.addEventListener('click', (e) => { e.preventDefault(); setType('expense'); openModal(); });

    // Форма
    addForm?.addEventListener('submit', (e) => { e.preventDefault(); saveTransaction(); });

    // Кнопки добавления секций
    addLimitBtn?.addEventListener('click', addLimitPrompt);
    addGoalBtn?.addEventListener('click', addGoalPrompt);
    addRecurringBtn?.addEventListener('click', addRecurringPrompt);

    // История: дропдаун категории
    setupCategoryDropdown();

    // История: дропдаун даты
    setupDateDropdown();

    await load();
    render();
  }

  // ───────────────────────────────────────────────────────────
  // Переключение вкладок
  // ───────────────────────────────────────────────────────────
  function switchTab(tab) {
    currentTab = tab;
    navHome.classList.toggle('active', tab === 'home');
    navHistory.classList.toggle('active', tab === 'history');
    navHome.setAttribute('aria-selected', tab === 'home');
    navHistory.setAttribute('aria-selected', tab === 'history');
    tabHome.classList.toggle('hidden', tab !== 'home');
    tabHistory.classList.toggle('hidden', tab !== 'history');
    if (tab === 'history') renderHistory();
  }

  // ───────────────────────────────────────────────────────────
  // Загрузка данных
  // ───────────────────────────────────────────────────────────
  async function load() {
    transactions = await window.budgetStorage.getTransactions();
    categories = await window.budgetStorage.getCategories();
    buildFilters();
  }

  // ───────────────────────────────────────────────────────────
  // Тип операции в модалке
  // ───────────────────────────────────────────────────────────
  function setType(type) {
    currentType = type;
    typeIncomeBtn.classList.toggle('active', type === 'income');
    typeExpenseBtn.classList.toggle('active', type === 'expense');
    typeIncomeBtn.setAttribute('aria-checked', type === 'income');
    typeExpenseBtn.setAttribute('aria-checked', type === 'expense');
    populateCategorySelect();
    modalTitle.textContent = type === 'income' ? 'Новый доход' : 'Новый расход';
    amountInput.focus();
  }

  function openModal() {
    amountInput.value = '';
    descriptionInput.value = '';
    modal.classList.add('open');
    amountInput.focus();
  }

  function closeModal() {
    modal.classList.remove('open');
  }

  // ───────────────────────────────────────────────────────────
  // Категории в селекте
  // ───────────────────────────────────────────────────────────
  function populateCategorySelect() {
    const incomeCats = ['Зарплата', 'Фриланс', 'Подарки', 'Прочее'];
    const expenseCats = ['Продукты', 'Транспорт', 'Развлечения', 'Здоровье', 'Коммунальные', 'Одежда', 'Интернет', 'Бытовая химия', 'Еда вне дома', 'Рассрочка', 'Прочее'];

    const cats = (categories && categories.length > 0)
      ? categories.map(c => c.name)
      : (currentType === 'income' ? incomeCats : expenseCats);

    categorySelect.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');

    if (currentType === 'income') categorySelect.value = cats.includes('Зарплата') ? 'Зарплата' : cats[0];
    else categorySelect.value = cats.includes('Продукты') ? 'Продукты' : cats[0];
  }

  // ───────────────────────────────────────────────────────────
  // Фильтры (чипы) на главной
  // ───────────────────────────────────────────────────────────
  function buildFilters() {
    const categoriesSet = [...new Set(transactions.map(t => t.category))].sort();

    // Фильтр на главной
    if (filterBar) {
      filterBar.innerHTML = `
        <div class="filter-chip ${currentFilter === 'all' ? 'active' : ''}" data-filter="all" role="tab" aria-selected="${currentFilter === 'all'}">Все</div>
        ${categoriesSet.map(cat => `
          <div class="filter-chip ${currentFilter === cat ? 'active' : ''}" data-filter="${cat}" role="tab" aria-selected="${currentFilter === cat}">${cat}</div>
        `).join('')}
      `;
      filterBar.querySelectorAll('.filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          currentFilter = chip.dataset.filter;
          render();
        });
      });
    }

    // Заполняем меню категории в истории
    if (histCatMenu) {
      const itemsHtml = categoriesSet.map(cat => `
        <button type="button" class="filter-dropdown-item" data-cat="${cat}" role="option" aria-selected="false">
          <span class="icon">${window.budgetStorage.CATEGORY_ICONS[cat] || '📦'}</span> ${cat}
        </button>
      `).join('');
      histCatMenu.innerHTML = `
        <button type="button" class="filter-dropdown-item active" data-cat="all" role="option" aria-selected="true">
          <span class="icon">✦</span> Все категории
        </button>
        ${itemsHtml}
      `;
      // Перепривязываем клики
      histCatMenu.querySelectorAll('.filter-dropdown-item').forEach(item => {
        item.addEventListener('click', () => selectHistoryCategory(item.dataset.cat));
      });
    }
  }

  // ───────────────────────────────────────────────────────────
  // История: дропдаун категории
  // ───────────────────────────────────────────────────────────
  function setupCategoryDropdown() {
    if (!histFilterCat || !histCatMenu) return;

    const btn = histFilterCat.querySelector('.filter-dropdown-btn');
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllDropdowns();
      histFilterCat.classList.toggle('open');
      btn.setAttribute('aria-expanded', histFilterCat.classList.contains('open'));
    });

    // Клик вне — закрыть
    document.addEventListener('click', (e) => {
      if (!histFilterCat.contains(e.target)) histFilterCat.classList.remove('open');
    });
  }

  function selectHistoryCategory(cat) {
    currentHistoryFilter = cat;
    // Обновляем активный вид
    histCatMenu.querySelectorAll('.filter-dropdown-item').forEach(item => {
      const isActive = item.dataset.cat === cat;
      item.classList.toggle('active', isActive);
      item.setAttribute('aria-selected', isActive);
    });
    // Обновляем лейбл
    const selectedItem = histCatMenu.querySelector(`[data-cat="${cat}"]`);
    histCatLabel.textContent = selectedItem ? selectedItem.textContent.trim() : 'Все категории';
    // Закрываем
    histFilterCat.classList.remove('open');
    histFilterCat.querySelector('.filter-dropdown-btn').setAttribute('aria-expanded', 'false');
    // Рендер
    renderHistory();
  }

  // ───────────────────────────────────────────────────────────
  // История: дропдаун даты
  // ───────────────────────────────────────────────────────────
  function setupDateDropdown() {
    if (!histFilterDate || !histDateMenu) return;

    const btn = histFilterDate.querySelector('.filter-dropdown-btn');
    btn?.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAllDropdowns();
      histFilterDate.classList.toggle('open');
      btn.setAttribute('aria-expanded', histFilterDate.classList.contains('open'));
      // Подставляем текущие значения
      if (histDrFrom) histDrFrom.value = historyCustomFrom || '';
      if (histDrTo) histDrTo.value = historyCustomTo || '';
    });

    // Пресеты дат
    histDatePresets.forEach(presetBtn => {
      presetBtn.addEventListener('click', () => {
        histDatePresets.forEach(b => b.classList.remove('active'));
        presetBtn.classList.add('active');
        historyDateMode = presetBtn.dataset.preset;
        if (historyDateMode !== 'custom') {
          historyCustomFrom = '';
          historyCustomTo = '';
          if (histDrFrom) histDrFrom.value = '';
          if (histDrTo) histDrTo.value = '';
        }
        histDateLabel.textContent = presetBtn.textContent;
        renderHistory();
      });
    });

    // Очистить
    histDrClear?.addEventListener('click', () => {
      if (histDrFrom) histDrFrom.value = '';
      if (histDrTo) histDrTo.value = '';
    });

    // Применить
    histDrApply?.addEventListener('click', () => {
      historyCustomFrom = histDrFrom?.value || '';
      historyCustomTo = histDrTo?.value || '';
      if (historyCustomFrom || historyCustomTo) {
        historyDateMode = 'custom';
        histDatePresets.forEach(b => b.classList.remove('active'));
        histDateLabel.textContent = 'Выбран период';
      }
      histFilterDate.classList.remove('open');
      btn?.setAttribute('aria-expanded', 'false');
      renderHistory();
    });

    // Клик вне — закрыть (но не внутри меню)
    document.addEventListener('click', (e) => {
      if (!histFilterDate.contains(e.target)) histFilterDate.classList.remove('open');
    });
  }

  function closeAllDropdowns() {
    histFilterCat?.classList.remove('open');
    histFilterDate?.classList.remove('open');
    histFilterCat?.querySelector('.filter-dropdown-btn')?.setAttribute('aria-expanded', 'false');
    histFilterDate?.querySelector('.filter-dropdown-btn')?.setAttribute('aria-expanded', 'false');
  }

  // ───────────────────────────────────────────────────────────
  // Форматирование
  // ───────────────────────────────────────────────────────────
  function formatMoney(value) {
    return Math.round(value).toLocaleString('ru-RU') + ' ₽';
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatDateTime(iso) {
    const d = new Date(iso);
    return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function getCategoryColor(categoryName) {
    const cat = categories.find(c => c.name === categoryName);
    return cat ? cat.color : '#CC4520';
  }

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  // ───────────────────────────────────────────────────────────
  // Рендер главной вкладки
  // ───────────────────────────────────────────────────────────
  function render() {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let filtered = transactions;
    if (currentFilter !== 'all') {
      filtered = transactions.filter(t => t.category === currentFilter);
    }

    const monthTx = transactions.filter(t => {
      const d = new Date(t.transaction_date || t.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const totalIncome = monthTx.filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0);
    const totalExpense = monthTx.filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0);
    const totalBalance = totalIncome - totalExpense;

    const allIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0);
    const allExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0);
    const allBalance = allIncome - allExpense;

    balanceTotal.textContent = formatMoney(allBalance);
    balanceIncome.textContent = formatMoney(totalIncome);
    balanceExpense.textContent = formatMoney(totalExpense);

    drawPieChart(monthTx.filter(t => t.type === 'expense'));

    renderLimits(monthTx);
    renderGoals();
    renderRecurring();
    checkLimitsAlert(monthTx);
  }

  // ───────────────────────────────────────────────────────────
  // Рендер истории (вторая вкладка) — с дропдаунами и сводкой
  // ───────────────────────────────────────────────────────────
  function renderHistory() {
    if (!historyList) return;

    const now = new Date();
    let filtered = transactions;

    // Фильтр по дате
    if (historyDateMode === 'today') {
      const todayStr = now.toISOString().split('T')[0];
      filtered = transactions.filter(t => (t.transaction_date || t.date).startsWith(todayStr));
    } else if (historyDateMode === 'week') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      filtered = transactions.filter(t => new Date(t.transaction_date || t.date) >= weekAgo);
    } else if (historyDateMode === 'month') {
      filtered = transactions.filter(t => {
        const d = new Date(t.transaction_date || t.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
    } else if (historyDateMode === 'custom') {
      const from = historyCustomFrom ? new Date(historyCustomFrom) : null;
      const to = historyCustomTo ? new Date(historyCustomTo) : null;
      if (to) to.setHours(23, 59, 59, 999);
      filtered = transactions.filter(t => {
        const d = new Date(t.transaction_date || t.date);
        if (from && d < from) return false;
        if (to && d > to) return false;
        return true;
      });
    }

    // Фильтр по категории
    if (currentHistoryFilter !== 'all') {
      filtered = filtered.filter(t => t.category === currentHistoryFilter);
    }

    // Сводка
    const totalIncome = filtered.filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0);
    const totalExpense = filtered.filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0);
    const totalBalance = totalIncome - totalExpense;

    if (histIncome) histIncome.textContent = formatMoney(totalIncome);
    if (histExpense) histExpense.textContent = formatMoney(totalExpense);
    if (histBalance) {
      histBalance.textContent = formatMoney(totalBalance);
      histBalance.style.color = totalBalance >= 0 ? 'var(--color-success)' : 'var(--color-danger)';
    }

    // Список
    historyList.innerHTML = '';
    if (filtered.length === 0) {
      historyEmpty?.classList.remove('hidden');
      historyList.classList.add('hidden');
    } else {
      historyEmpty?.classList.add('hidden');
      historyList.classList.remove('hidden');

      const byDate = {};
      filtered.forEach(t => {
        const d = new Date(t.transaction_date || t.date);
        const key = d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
        if (!byDate[key]) byDate[key] = [];
        byDate[key].push(t);
      });

      Object.keys(byDate).forEach(dateKey => {
        const dateHeader = document.createElement('div');
        dateHeader.className = 'date-header';
        dateHeader.innerHTML = `<span>${dateKey}</span>`;
        historyList.appendChild(dateHeader);

        byDate[dateKey].forEach(t => {
          const item = document.createElement('li');
          item.className = 'transaction-item';
          const isIncome = t.type === 'income';
          const iconClass = isIncome ? 'income' : 'expense';
          const sign = isIncome ? '+' : '–';
          const icon = window.budgetStorage.CATEGORY_ICONS[t.category] || '📦';
          const catColor = getCategoryColor(t.category);

          item.innerHTML = `
            <div class="transaction-info">
              <div class="transaction-icon ${iconClass}" style="background:${catColor}20; color:${catColor};">${icon}</div>
              <div class="transaction-details">
                <div class="title">${escapeHtml(t.description)}</div>
                <div class="subtitle">${t.category} · ${formatDateTime(t.transaction_date || t.date)}</div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:var(--space-2);">
              <div class="transaction-amount ${iconClass}" style="color:${catColor};">${sign}${formatMoney(t.amount)}</div>
              <button class="btn btn-ghost btn-sm" onclick="window.budgetApp.deleteTx('${t.id}')">Удалить</button>
            </div>
          `;
          historyList.appendChild(item);
        });
      });
    }
  }

  // ───────────────────────────────────────────────────────────
  // Donut-диаграмма расходов по категориям (как кольцо баланса было)
  // ───────────────────────────────────────────────────────────
  function drawPieChart(expenseTransactions) {
    const canvas = pieChartCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = 280;
    canvas.width = size;
    canvas.height = size;
    const center = size / 2;
    const radius = size / 2 - 20;
    const innerRadius = radius * 0.55; // donut hole

    const byCategory = {};
    expenseTransactions.forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount);
    });

    const items = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const total = items.reduce((sum, [, amount]) => sum + amount, 0);

    if (total === 0 || items.length === 0) {
      ctx.clearRect(0, 0, size, size);
      ctx.font = '16px var(--font-sans)';
      ctx.fillStyle = '#6B5E57';
      ctx.textAlign = 'center';
      ctx.fillText('Нет расходов', center, center);
      if (pieLegend) pieLegend.innerHTML = '';
      return;
    }

    let currentAngle = -Math.PI / 2;
    ctx.clearRect(0, 0, size, size);

    let legendHtml = '';
    items.forEach(([category, amount]) => {
      const color = getCategoryColor(category);
      const sliceAngle = (amount / total) * 2 * Math.PI;

      // Рисуем сектор donut
      ctx.beginPath();
      ctx.arc(center, center, radius, currentAngle, currentAngle + sliceAngle, false);
      ctx.arc(center, center, innerRadius, currentAngle + sliceAngle, currentAngle, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      const pct = (amount / total * 100).toFixed(0);
      legendHtml += `
        <div class="legend-item">
          <div class="legend-dot" style="background:${color}"></div>
          <span>${category}: ${formatMoney(amount)} (${pct}%)</span>
        </div>
      `;

      currentAngle += sliceAngle;
    });

    if (pieLegend) pieLegend.innerHTML = legendHtml;
  }

  // ───────────────────────────────────────────────────────────
  // Лимиты (без user_id — общие для семьи)
  // ───────────────────────────────────────────────────────────
  function renderLimits(monthTx) {
    if (!limitsList) return;
    limitsList.innerHTML = '';

    window.budgetStorage.getBudgetLimits().then(limits => {
      if (limits.length === 0) {
        limitsList.innerHTML = '<p style="text-align:center; color:var(--color-text-muted); padding:var(--space-4);">Лимиты не настроены</p>';
        return;
      }

      limits.forEach(limit => {
        const spent = monthTx
          .filter(t => t.type === 'expense' && t.category === limit.category_name)
          .reduce((sum, t) => sum + Number(t.amount), 0);
        const pct = (spent / Number(limit.limit_amount) * 100) || 0;
        const over80 = pct >= 80;
        const over100 = pct >= 100;

        const item = document.createElement('div');
        item.className = 'limit-item glass';
        item.innerHTML = `
          <div class="limit-header">
            <span class="limit-name">${limit.category_name}</span>
            <span class="limit-pct ${over80 ? 'over80' : ''}">${pct.toFixed(0)}%</span>
          </div>
          <div class="limit-bar">
            <div class="limit-bar-fill ${over100 ? 'over100' : over80 ? 'over80' : 'normal'}" style="width:${Math.min(pct, 100)}%;"></div>
          </div>
          <div class="limit-values">
            <span>${formatMoney(spent)}</span>
            <span>${formatMoney(limit.limit_amount)}</span>
          </div>
          ${over80 ? '<div class="limit-alert">⚠️ Лимит почти исчерпан!</div>' : ''}
          <div class="limit-actions">
            <button class="btn btn-sm btn-outline" onclick="window.budgetApp.editLimit('${limit.id}', '${limit.category_name}', ${limit.limit_amount})">✏️ Изменить</button>
            <button class="btn btn-sm btn-ghost" onclick="window.budgetApp.deleteLimit('${limit.id}')">🗑 Удалить</button>
          </div>
        `;
        limitsList.appendChild(item);
      });
    });
  }

  function checkLimitsAlert(monthTx) {
    window.budgetStorage.getBudgetLimits().then(limits => {
      limits.forEach(limit => {
        const spent = monthTx
          .filter(t => t.type === 'expense' && t.category === limit.category_name)
          .reduce((sum, t) => sum + Number(t.amount), 0);
        const pct = (spent / Number(limit.limit_amount) * 100) || 0;
        if (pct >= 80 && pct < 100) {
          showToast(`⚠️ Лимит на "${limit.category_name}" исчерпан на ${pct.toFixed(0)}%`);
        }
      });
    });
  }

  // ───────────────────────────────────────────────────────────
  // Цели накоплений (без user_id — общие для семьи)
  // ───────────────────────────────────────────────────────────
  async function renderGoals() {
    if (!goalsList) return;
    goalsList.innerHTML = '';

    const goals = await window.budgetStorage.getSavingsGoals();
    if (goals.length === 0) {
      goalsList.innerHTML = '<p style="text-align:center; color:var(--color-text-muted); padding:var(--space-4);">Цели накоплений не настроены</p>';
      return;
    }

    goals.forEach(goal => {
      const current = Number(goal.current_amount) || 0;
      const target = Number(goal.target_amount);
      const pct = Math.min((current / target) * 100, 100) || 0;
      const remaining = target - current;

      const item = document.createElement('div');
      item.className = 'goal-item glass';
      item.innerHTML = `
        <div class="goal-header">
          <span class="goal-name">${escapeHtml(goal.name)}</span>
          <span class="goal-pct">${pct.toFixed(0)}%</span>
        </div>
        <div class="goal-bar">
          <div class="goal-bar-fill" style="width:${pct}%;"></div>
        </div>
        <div class="goal-values">
          <span class="goal-current">${formatMoney(current)} / ${formatMoney(target)}</span>
          <span class="goal-remaining ${remaining <= 0 ? 'achieved' : ''}">${remaining > 0 ? 'осталось ' + formatMoney(remaining) : 'цель достигнута ✅'}</span>
        </div>
        <div class="goal-actions">
          <button class="btn btn-sm btn-primary" onclick="window.budgetApp.addToGoal('${goal.id}', ${current}, ${target})">💰 Отложить</button>
          <button class="btn btn-sm btn-outline" onclick="window.budgetApp.editGoal('${goal.id}', '${escapeHtml(goal.name)}', ${target}, '${goal.target_date || ''}')">✏️ Изменить</button>
          <button class="btn btn-sm btn-ghost" onclick="window.budgetApp.deleteGoal('${goal.id}')">🗑 Удалить</button>
        </div>
      `;
      goalsList.appendChild(item);
    });
  }

  // ───────────────────────────────────────────────────────────
  // Повторяющиеся транзакции (без user_id — общие для семьи)
  // ───────────────────────────────────────────────────────────
  async function renderRecurring() {
    if (!recurringList) return;
    recurringList.innerHTML = '';

    const recurring = await window.budgetStorage.getRecurringTransactions();
    if (recurring.length === 0) {
      recurringList.innerHTML = '<p style="text-align:center; color:var(--color-text-muted); padding:var(--space-4);">Повторяющихся транзакций нет</p>';
      return;
    }

    recurring.forEach(r => {
      const item = document.createElement('div');
      item.className = 'recurring-item glass';
      item.innerHTML = `
        <div class="recurring-header">
          <div class="recurring-info">
            <div class="name">${escapeHtml(r.category)}</div>
            <div class="meta">${r.type === 'income' ? 'Доход' : 'Расход'} · ${r.frequency}</div>
          </div>
          <div class="recurring-amount">
            <div class="value ${r.type}">${formatMoney(r.amount)}</div>
            <div class="dates">${r.start_date}${r.end_date ? ' → ' + r.end_date : ''}</div>
          </div>
        </div>
        <div class="recurring-actions">
          <button class="btn btn-sm btn-outline" onclick="window.budgetApp.editRecurring('${r.id}', '${r.category}', ${r.amount}, '${r.type}', '${r.frequency}', '${r.start_date}', '${r.end_date || ''}')">✏️ Изменить</button>
          <button class="btn btn-sm btn-ghost" onclick="window.budgetApp.deleteRecurring('${r.id}')">🗑 Удалить</button>
        </div>
      `;
      recurringList.appendChild(item);
    });
  }

  // ───────────────────────────────────────────────────────────
  // Промпт-модалки для добавления (без user_id)
  // ───────────────────────────────────────────────────────────
  async function addLimitPrompt() {
    const catName = prompt('Категория (точно как в списке):', 'Продукты');
    if (!catName) return;
    const amount = parseFloat(prompt('Лимит на месяц (₽):', '20000'));
    if (!amount || amount <= 0) return;

    await window.budgetStorage.addBudgetLimit(catName, amount, new Date().getMonth() + 1);
    showToast('Лимит добавлен');
    render();
  }

  async function addGoalPrompt() {
    const name = prompt('Название цели:', 'Отпуск');
    if (!name) return;
    const target = parseFloat(prompt('Целевая сумма (₽):', '50000'));
    if (!target || target <= 0) return;
    const dateStr = prompt('Целевая дата (ГГГГ-ММ-ДД) или пусто:', '');
    const targetDate = dateStr ? dateStr : null;

    await window.budgetStorage.addSavingsGoal(name, target, targetDate);
    showToast('Цель добавлена');
    render();
  }

  async function addRecurringPrompt() {
    const catName = prompt('Категория:', 'Зарплата');
    if (!catName) return;
    const amount = parseFloat(prompt('Сумма (₽):', '50000'));
    if (!amount || amount <= 0) return;
    const type = prompt('Тип: income (доход) или expense (расход):', 'income');
    if (!['income', 'expense'].includes(type)) return;
    const freq = prompt('Частота: weekly / monthly / yearly:', 'monthly');
    if (!['weekly', 'monthly', 'yearly'].includes(freq)) return;
    const start = prompt('Дата начала (ГГГГ-ММ-ДД):', new Date().toISOString().split('T')[0]);
    if (!start) return;
    const end = prompt('Дата окончания (ГГГГ-ММ-ДД) или пусто:', '') || null;

    await window.budgetStorage.addRecurringTransaction(catName, amount, type, freq, start, end);
    showToast('Повторяющаяся транзакция добавлена');
    render();
  }

  // ───────────────────────────────────────────────────────────
  // Обработчики редактирования / удаления
  // ───────────────────────────────────────────────────────────

  // Лимиты
  window.budgetApp.editLimit = async (id, catName, currentAmount) => {
    const newAmount = parseFloat(prompt(`Новый лимит для "${catName}" (₽):`, currentAmount));
    if (!newAmount || newAmount <= 0) return;
    await window.budgetStorage.updateBudgetLimit(id, newAmount);
    showToast('Лимит обновлён');
    render();
  };

  window.budgetApp.deleteLimit = async (id) => {
    if (!confirm('Удалить этот лимит?')) return;
    await window.budgetStorage.deleteBudgetLimit(id);
    showToast('Лимит удалён');
    render();
  };

  // Цели
  window.budgetApp.addToGoal = async (id, current, target) => {
    const add = parseFloat(prompt(`Сколько отложить? (осталось ${formatMoney(target - current)}):`, ''));
    if (!add || add <= 0) return;
    const newCurrent = current + add;
    await window.budgetStorage.updateSavingsGoal(id, newCurrent);
    showToast(`Отложено ${formatMoney(add)}`);
    render();
  };

  window.budgetApp.editGoal = async (id, name, target, targetDate) => {
    const newName = prompt('Название цели:', name);
    if (!newName) return;
    const newTarget = parseFloat(prompt('Целевая сумма (₽):', target));
    if (!newTarget || newTarget <= 0) return;
    const newDate = prompt('Целевая дата (ГГГГ-ММ-ДД) или пусто:', targetDate) || null;
    await window.budgetStorage.deleteSavingsGoal(id);
    await window.budgetStorage.addSavingsGoal(newName, newTarget, newDate);
    showToast('Цель обновлена');
    render();
  };

  window.budgetApp.deleteGoal = async (id) => {
    if (!confirm('Удалить эту цель?')) return;
    await window.budgetStorage.deleteSavingsGoal(id);
    showToast('Цель удалена');
    render();
  };

  // Повторяющиеся
  window.budgetApp.editRecurring = async (id, cat, amount, type, freq, start, end) => {
    const newCat = prompt('Категория:', cat);
    if (!newCat) return;
    const newAmount = parseFloat(prompt('Сумма (₽):', amount));
    if (!newAmount || newAmount <= 0) return;
    const newType = prompt('Тип (income/expense):', type);
    if (!['income', 'expense'].includes(newType)) return;
    const newFreq = prompt('Частота (weekly/monthly/yearly):', freq);
    if (!['weekly', 'monthly', 'yearly'].includes(newFreq)) return;
    const newStart = prompt('Дата начала (ГГГГ-ММ-ДД):', start);
    if (!newStart) return;
    const newEnd = prompt('Дата окончания (ГГГГ-ММ-ДД) или пусто:', end) || null;

    await window.budgetStorage.updateRecurringTransaction(id, {
      category: newCat,
      amount: newAmount,
      type: newType,
      frequency: newFreq,
      start_date: newStart,
      end_date: newEnd
    });
    showToast('Автоплатёж обновлён');
    render();
  };

  window.budgetApp.deleteRecurring = async (id) => {
    if (!confirm('Удалить этот автоплатёж?')) return;
    await window.budgetStorage.deleteRecurringTransaction(id);
    showToast('Автоплатёж удалён');
    render();
  };

  // Удаление транзакции
  window.budgetApp.deleteTx = async (id) => {
    if (!confirm('Удалить операцию?')) return;
    await window.budgetStorage.deleteTransaction(id);
    await load();
    render();
  };

  // ───────────────────────────────────────────────────────────
  // Сохранение новой транзакции
  // ───────────────────────────────────────────────────────────
  async function saveTransaction() {
    const amount = parseFloat(amountInput.value);
    const category = categorySelect.value;
    const description = descriptionInput.value.trim();

    if (!amount || amount <= 0) {
      showToast('Введите корректную сумму');
      return;
    }

    const tx = {
      id: Date.now().toString(),
      type: currentType,
      amount,
      category,
      description: description || category,
      date: new Date().toISOString(),
      userId
    };

    await window.budgetStorage.addTransaction(tx);
    showToast(currentType === 'income' ? 'Доход добавлен' : 'Расход добавлен');
    closeModal();
    await load();
    render();
  }

  // Запуск
  init();
})();
