// ============================================================
// Инициализация window.budgetApp ДО ВСЕГО ОСТАЛЬНОГО
// ============================================================
window.budgetApp = { deleteTx: null };

// ============================================================
// Основное приложение Мышиного бюджета (с Supabase)
// ============================================================

(function () {
  const userId = localStorage.getItem('budget_user_id');
  const isAuth = localStorage.getItem('budget_auth') === 'true';

  if (!isAuth || !userId) {
    location.href = 'index.html';
    return;
  }

  // Элементы DOM
  const userChip = document.getElementById('user-chip');
  const logoutBtn = document.getElementById('logout-btn');
  const balanceTotal = document.getElementById('balance-total');
  const balanceIncome = document.getElementById('balance-income');
  const balanceExpense = document.getElementById('balance-expense');

  // Навигация вкладок
  const navHome = document.getElementById('nav-home');
  const navHistory = document.getElementById('nav-history');
  const tabHome = document.getElementById('tab-home');
  const tabHistory = document.getElementById('tab-history');

  // Главная вкладка
  const pieChartCanvas = document.getElementById('pie-chart');
  const pieLegend = document.getElementById('pie-legend');
  const limitsList = document.getElementById('limits-list');
  const goalsList = document.getElementById('goals-list');
  const recurringList = document.getElementById('recurring-list');
  const addLimitBtn = document.getElementById('add-limit-btn');
  const addGoalBtn = document.getElementById('add-goal-btn');
  const addRecurringBtn = document.getElementById('add-recurring-btn');

  // История вкладка
  const historyList = document.getElementById('history-list');
  const historyEmpty = document.getElementById('history-empty');
  const historyFilterBar = document.getElementById('history-filter-bar');
  const historyDateFilter = document.getElementById('history-date-filter');

  // Модалка операции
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

  // Состояние
  let transactions = [];
  let categories = [];
  let currentType = 'income';
  let currentFilter = 'all';
  let currentHistoryFilter = 'all';
  let currentDateFilter = 'month'; // 'week' | 'month' | 'all'
  let currentTab = 'home';

  // Инициализация
  async function init() {
    userChip.textContent = `ID ${userId}`;

    logoutBtn.addEventListener('click', async () => {
      localStorage.removeItem('budget_auth');
      localStorage.removeItem('budget_user_id');
      localStorage.removeItem('budget_user_name');
      location.href = 'index.html';
    });

    // Навигация вкладок
    navHome.addEventListener('click', (e) => { e.preventDefault(); switchTab('home'); });
    navHistory.addEventListener('click', (e) => { e.preventDefault(); switchTab('history'); });

    // Модалка операции
    modalClose.addEventListener('click', closeModal);
    modalCancel.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    typeIncomeBtn.addEventListener('click', () => setType('income'));
    typeExpenseBtn.addEventListener('click', () => setType('expense'));

    quickIncomeBtn.addEventListener('click', (e) => { e.preventDefault(); setType('income'); openModal(); });
    quickExpenseBtn.addEventListener('click', (e) => { e.preventDefault(); setType('expense'); openModal(); });

    addForm.addEventListener('submit', (e) => { e.preventDefault(); saveTransaction(); });

    // Кнопки добавления лимитов/целей/повторяющихся
    if (addLimitBtn) addLimitBtn.addEventListener('click', addLimitPrompt);
    if (addGoalBtn) addGoalBtn.addEventListener('click', addGoalPrompt);
    if (addRecurringBtn) addRecurringBtn.addEventListener('click', addRecurringPrompt);

    // Фильтр по дате для истории
    if (historyDateFilter) {
      historyDateFilter.addEventListener('change', (e) => {
        currentDateFilter = e.target.value;
        renderHistory();
      });
    }

    await load();
    render();
  }

  function switchTab(tab) {
    currentTab = tab;
    navHome.classList.toggle('active', tab === 'home');
    navHistory.classList.toggle('active', tab === 'history');
    tabHome.classList.toggle('hidden', tab !== 'home');
    tabHistory.classList.toggle('hidden', tab !== 'history');
    if (tab === 'history') renderHistory();
  }

  async function load() {
    transactions = await window.budgetStorage.getTransactions();
    categories = await window.budgetStorage.getCategories();
    buildFilters();
    populateCategorySelect();
  }

  function setType(type) {
    currentType = type;
    typeIncomeBtn.classList.toggle('active', type === 'income');
    typeExpenseBtn.classList.toggle('active', type === 'expense');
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

  async function deleteTx(id) {
    if (!confirm('Удалить операцию?')) return;
    await window.budgetStorage.deleteTransaction(id);
    await load();
    render();
  }

  function formatMoney(value) {
    return value.toLocaleString('ru-RU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + ' ₽';
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function formatDateTime(iso) {
    const d = new Date(iso);
    return d.toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getCategoryColor(categoryName) {
    const cat = categories.find(c => c.name === categoryName);
    return cat ? cat.color : '#CF2E0E';
  }

  function buildFilters() {
    // Фильтры для главной (по категориям)
    const categoriesSet = [...new Set(transactions.map(t => t.category))].sort();
    const filterBar = document.getElementById('filter-bar');
    if (filterBar) {
      filterBar.innerHTML = `
        <div class="filter-chip ${currentFilter === 'all' ? 'active' : ''}" data-filter="all">Все</div>
        ${categoriesSet.map(cat => `
          <div class="filter-chip ${currentFilter === cat ? 'active' : ''}" data-filter="${cat}">${cat}</div>
        `).join('')}
      `;
      filterBar.querySelectorAll('.filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          currentFilter = chip.dataset.filter;
          render();
        });
      });
    }

    // Фильтры для истории (по категориям)
    const historyFilterBar = document.getElementById('history-filter-bar');
    if (historyFilterBar) {
      historyFilterBar.innerHTML = `
        <div class="filter-chip ${currentHistoryFilter === 'all' ? 'active' : ''}" data-filter="all">Все</div>
        ${categoriesSet.map(cat => `
          <div class="filter-chip ${currentHistoryFilter === cat ? 'active' : ''}" data-filter="${cat}">${cat}</div>
        `).join('')}
      `;
      historyFilterBar.querySelectorAll('.filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          currentHistoryFilter = chip.dataset.filter;
          renderHistory();
        });
      });
    }
  }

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

    const statTotalIncome = document.getElementById('stat-total-income');
    const statTotalExpense = document.getElementById('stat-total-expense');
    if (statTotalIncome) statTotalIncome.textContent = formatMoney(allIncome);
    if (statTotalExpense) statTotalExpense.textContent = formatMoney(allExpense);

    // Диаграммы
    updateDonutChart(totalIncome, totalExpense, totalBalance);
    drawPieChart(monthTx.filter(t => t.type === 'expense'));

    // Секции главной
    renderLimits(monthTx);
    renderGoals();
    renderRecurring();

    // Список транзакций на главной (упрощённый)
    renderHomeTransactions(filtered);

    checkLimitsAlert(monthTx);
  }

  function renderHomeTransactions(filtered) {
    const transactionList = document.getElementById('transaction-list');
    const emptyState = document.getElementById('empty-state');
    if (!transactionList) return;

    transactionList.innerHTML = '';
    if (filtered.length === 0) {
      emptyState?.classList.remove('hidden');
      transactionList.classList.add('hidden');
    } else {
      emptyState?.classList.add('hidden');
      transactionList.classList.remove('hidden');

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
        transactionList.appendChild(dateHeader);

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
              <div class="transaction-icon ${iconClass}" style="background:${catColor}; color:#fff;">${icon}</div>
              <div class="transaction-details">
                <div class="title">${escapeHtml(t.description)}</div>
                <div class="subtitle">${t.category} · ${formatDate(t.transaction_date || t.date)}</div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:var(--space-2);">
              <div class="transaction-amount ${iconClass}" style="color:${catColor};">${sign}${formatMoney(t.amount)}</div>
              <button class="btn btn-ghost btn-sm" onclick="window.budgetApp.deleteTx('${t.id}')">Удалить</button>
            </div>
          `;
          transactionList.appendChild(item);
        });
      });
    }
  }

  function renderHistory() {
    if (!historyList) return;

    // Фильтрация по дате
    const now = new Date();
    let filtered = transactions;
    if (currentDateFilter === 'week') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 7);
      filtered = transactions.filter(t => new Date(t.transaction_date || t.date) >= weekAgo);
    } else if (currentDateFilter === 'month') {
      filtered = transactions.filter(t => {
        const d = new Date(t.transaction_date || t.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
    }
    // 'all' — без фильтра

    // Фильтрация по категории
    if (currentHistoryFilter !== 'all') {
      filtered = filtered.filter(t => t.category === currentHistoryFilter);
    }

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
              <div class="transaction-icon ${iconClass}" style="background:${catColor}; color:#fff;">${icon}</div>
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

  function updateDonutChart(income, expense, balance) {
    const circumference = 283;
    const total = income + expense || 1;
    const incPct = income / total;
    const expPct = expense / total;

    const donutIncome = document.getElementById('donut-income');
    const donutExpense = document.getElementById('donut-expense');
    const donutTotal = document.getElementById('donut-total');
    const donutSub = document.getElementById('donut-sub');

    if (donutIncome) donutIncome.style.strokeDashoffset = circumference * (1 - incPct);
    if (donutExpense) donutExpense.style.strokeDashoffset = circumference * (1 - expPct);
    if (donutTotal) donutTotal.textContent = formatMoney(balance);
    if (donutSub) donutSub.textContent = ''; // Убираем надпись "плюс/минус к бюджету"
  }

  function drawPieChart(expenseTransactions) {
    const canvas = pieChartCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = 200;
    canvas.width = size;
    canvas.height = size;
    const center = size / 2;
    const radius = size / 2 - 20;

    const byCategory = {};
    expenseTransactions.forEach(t => {
      byCategory[t.category] = (byCategory[t.category] || 0) + Number(t.amount);
    });

    const items = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const total = items.reduce((sum, [, amount]) => sum + amount, 0);

    if (total === 0 || items.length === 0) {
      ctx.clearRect(0, 0, size, size);
      ctx.font = '14px var(--font-sans)';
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

      ctx.beginPath();
      ctx.moveTo(center, center);
      ctx.arc(center, center, radius, currentAngle, currentAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      const pct = (amount / total * 100).toFixed(0);
      legendHtml += `
        <div class="legend-item" style="margin-bottom:var(--space-1);">
          <div class="legend-dot" style="background:${color}"></div>
          <span>${category}: ${formatMoney(amount)} (${pct}%)</span>
        </div>
      `;

      currentAngle += sliceAngle;
    });

    if (pieLegend) pieLegend.innerHTML = legendHtml;
  }

  function renderLimits(monthTx) {
    if (!limitsList) return;
    limitsList.innerHTML = '';

    window.budgetStorage.getBudgetLimits(userId).then(limits => {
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

        const item = document.createElement('div');
        item.className = 'limit-item';
        item.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:var(--space-2);">
            <span style="font-weight:500;">${limit.category_name}</span>
            <span style="font-size:var(--text-xs); color:${over80 ? '#C2290B' : 'var(--color-text-muted)'};">${pct.toFixed(0)}%</span>
          </div>
          <div class="limit-bar">
            <div class="limit-bar-fill" style="width:${Math.min(pct, 100)}%; background:${over80 ? '#C2290B' : '#CF2E0E'};"></div>
          </div>
          <div style="font-size:var(--text-xs); display:flex; justify-content:space-between; margin-top:var(--space-1);">
            <span>${formatMoney(spent)}</span>
            <span>${formatMoney(limit.limit_amount)}</span>
          </div>
          ${over80 ? '<div style="font-size:var(--text-xs); color:#C2290B; margin-top:var(--space-1);">⚠️ Лимит почти исчерпан!</div>' : ''}
          <div style="display:flex; gap:var(--space-2); margin-top:var(--space-3);">
            <button class="btn btn-sm btn-outline" onclick="window.budgetApp.editLimit('${limit.id}', '${limit.category_name}', ${limit.limit_amount})">✏️ Изменить</button>
            <button class="btn btn-sm btn-ghost" onclick="window.budgetApp.deleteLimit('${limit.id}')">🗑 Удалить</button>
          </div>
        `;
        limitsList.appendChild(item);
      });
    });
  }

  function checkLimitsAlert(monthTx) {
    window.budgetStorage.getBudgetLimits(userId).then(limits => {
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

  async function renderGoals() {
    if (!goalsList) return;
    goalsList.innerHTML = '';

    const goals = await window.budgetStorage.getSavingsGoals(userId);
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
      item.className = 'goal-item';
      item.innerHTML = `
        <div style="display:flex; justify-content:space-between; margin-bottom:var(--space-2);">
          <span style="font-weight:500;">${escapeHtml(goal.name)}</span>
          <span style="font-size:var(--text-xs); color:var(--color-text-muted);">${pct.toFixed(0)}%</span>
        </div>
        <div class="goal-bar">
          <div class="goal-bar-fill" style="width:${pct}%; background:#CF2E0E;"></div>
        </div>
        <div style="font-size:var(--text-xs); display:flex; justify-content:space-between; margin-top:var(--space-1);">
          <span>${formatMoney(current)} / ${formatMoney(target)}</span>
          <span style="color:${remaining > 0 ? '#C2290B' : '#10B981'};">${remaining > 0 ? 'осталось ' + formatMoney(remaining) : 'цель достигнута ✅'}</span>
        </div>
        <div style="display:flex; gap:var(--space-2); margin-top:var(--space-3);">
          <button class="btn btn-sm btn-primary" onclick="window.budgetApp.addToGoal('${goal.id}', ${current}, ${target})">💰 Отложить</button>
          <button class="btn btn-sm btn-outline" onclick="window.budgetApp.editGoal('${goal.id}', '${escapeHtml(goal.name)}', ${target}, '${goal.target_date || ''}')">✏️ Изменить</button>
          <button class="btn btn-sm btn-ghost" onclick="window.budgetApp.deleteGoal('${goal.id}')">🗑 Удалить</button>
        </div>
      `;
      goalsList.appendChild(item);
    });
  }

  async function renderRecurring() {
    if (!recurringList) return;
    recurringList.innerHTML = '';

    const recurring = await window.budgetStorage.getRecurringTransactions(userId);
    if (recurring.length === 0) {
      recurringList.innerHTML = '<p style="text-align:center; color:var(--color-text-muted); padding:var(--space-4);">Повторяющихся транзакций нет</p>';
      return;
    }

    recurring.forEach(r => {
      const item = document.createElement('div');
      item.className = 'recurring-item';
      item.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div>
            <div style="font-weight:500;">${escapeHtml(r.category)}</div>
            <div style="font-size:var(--text-xs); color:var(--color-text-muted);">${r.type === 'income' ? 'Доход' : 'Расход'} · ${r.frequency}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:bold; color:${r.type === 'income' ? '#2B6CB0' : '#C2290B'}">${formatMoney(r.amount)}</div>
            <div style="font-size:var(--text-xs); color:var(--color-text-muted);">${r.start_date}${r.end_date ? ' → ' + r.end_date : ''}</div>
          </div>
        </div>
        <div style="display:flex; gap:var(--space-2); margin-top:var(--space-3);">
          <button class="btn btn-sm btn-outline" onclick="window.budgetApp.editRecurring('${r.id}', '${r.category}', ${r.amount}, '${r.type}', '${r.frequency}', '${r.start_date}', '${r.end_date || ''}')">✏️ Изменить</button>
          <button class="btn btn-sm btn-ghost" onclick="window.budgetApp.deleteRecurring('${r.id}')">🗑 Удалить</button>
        </div>
      `;
      recurringList.appendChild(item);
    });
  }

  // ===== ПРОМПТ-МОДАЛКИ ДЛЯ ДОБАВЛЕНИЯ =====

  async function addLimitPrompt() {
    const catName = prompt('Категория (точно как в списке):', 'Продукты');
    if (!catName) return;
    const amount = parseFloat(prompt('Лимит на месяц (₽):', '20000'));
    if (!amount || amount <= 0) return;
    
    await window.budgetStorage.addBudgetLimit(catName, amount, new Date().getMonth() + 1, userId);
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
    
    await window.budgetStorage.addSavingsGoal(name, target, targetDate, userId);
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
    
    await window.budgetStorage.addRecurringTransaction(catName, amount, type, freq, start, end, userId);
    showToast('Повторяющаяся транзакция добавлена');
    render();
  }

  // ===== ОБРАБОТЧИКИ РЕДАКТИРОВАНИЯ / УДАЛЕНИЯ =====

  window.budgetApp.editLimit = async (id, catName, currentAmount) => {
    const newAmount = parseFloat(prompt(`Новый лимит для "${catName}" (₽):`, currentAmount));
    if (!newAmount || newAmount <= 0) return;
    await window.budgetStorage.updateBudgetLimit(id, newAmount, userId);
    showToast('Лимит обновлён');
    render();
  };

  window.budgetApp.deleteLimit = async (id) => {
    if (!confirm('Удалить этот лимит?')) return;
    await window.budgetStorage.deleteBudgetLimit(id, userId);
    showToast('Лимит удалён');
    render();
  };

  window.budgetApp.addToGoal = async (id, current, target) => {
    const add = parseFloat(prompt(`Сколько отложить? (осталось ${formatMoney(target - current)}):`, ''));
    if (!add || add <= 0) return;
    const newCurrent = current + add;
    await window.budgetStorage.updateSavingsGoal(id, newCurrent, userId);
    showToast(`Отложено ${formatMoney(add)}`);
    render();
  };

  window.budgetApp.editGoal = async (id, name, target, targetDate) => {
    const newName = prompt('Название цели:', name);
    if (!newName) return;
    const newTarget = parseFloat(prompt('Целевая сумма (₽):', target));
    if (!newTarget || newTarget <= 0) return;
    const newDate = prompt('Целевая дата (ГГГГ-ММ-ДД) или пусто:', targetDate) || null;
    await window.budgetStorage.deleteSavingsGoal(id, userId);
    await window.budgetStorage.addSavingsGoal(newName, newTarget, newDate, userId);
    showToast('Цель обновлена');
    render();
  };

  window.budgetApp.deleteGoal = async (id) => {
    if (!confirm('Удалить эту цель?')) return;
    await window.budgetStorage.deleteSavingsGoal(id, userId);
    showToast('Цель удалена');
    render();
  };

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
    }, userId);
    showToast('Автоплатёж обновлён');
    render();
  };

  window.budgetApp.deleteRecurring = async (id) => {
    if (!confirm('Удалить этот автоплатёж?')) return;
    await window.budgetStorage.deleteRecurringTransaction(id, userId);
    showToast('Автоплатёж удалён');
    render();
  };

  window.budgetApp.deleteTx = async (id) => {
    if (!confirm('Удалить операцию?')) return;
    await window.budgetStorage.deleteTransaction(id);
    await load();
    render();
  };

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

  init();
})();
