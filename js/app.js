// ============================================================
// Основное приложение Мышиного бюджета (с Supabase)
// ============================================================

(function () {
  // Проверка авторизации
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
  const transactionList = document.getElementById('transaction-list');
  const emptyState = document.getElementById('empty-state');
  const filterBar = document.getElementById('filter-bar');

  // Модалка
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
  let currentType = 'income';
  let currentFilter = 'all';
  let isLoading = false;

  // Инициализация
  async function init() {
    userChip.textContent = `ID ${userId}`;

    logoutBtn.addEventListener('click', async () => {
      localStorage.removeItem('budget_auth');
      localStorage.removeItem('budget_user_id');
      localStorage.removeItem('budget_user_name');
      location.href = 'index.html';
    });

    // Модалка
    modalClose.addEventListener('click', closeModal);
    modalCancel.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    // Переключение типа
    typeIncomeBtn.addEventListener('click', () => setType('income'));
    typeExpenseBtn.addEventListener('click', () => setType('expense'));

    // Быстрые действия
    quickIncomeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      setType('income');
      openModal();
    });
    quickExpenseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      setType('expense');
      openModal();
    });

    // Сабмит формы
    addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      saveTransaction();
    });

    // Загрузка и рендер
    await load();
    render();
  }

  function setType(type) {
    currentType = type;
    typeIncomeBtn.classList.toggle('active', type === 'income');
    typeExpenseBtn.classList.toggle('active', type === 'expense');
    categorySelect.value = type === 'income' ? 'Зарплата' : 'Продукты';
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

  async function load() {
    transactions = await window.budgetStorage.getTransactions();
    buildFilters();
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

  function buildFilters() {
    const categories = [...new Set(transactions.map(t => t.category))].sort();
    filterBar.innerHTML = `
      <div class="filter-chip ${currentFilter === 'all' ? 'active' : ''}" data-filter="all">Все</div>
      ${categories.map(cat => `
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

  function render() {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Фильтрация
    let filtered = transactions;
    if (currentFilter !== 'all') {
      filtered = transactions.filter(t => t.category === currentFilter);
    }

    // Расчеты за месяц
    const monthTx = transactions.filter(t => {
      const d = new Date(t.transaction_date || t.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });

    const totalIncome = monthTx.filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0);
    const totalExpense = monthTx.filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0);
    const totalBalance = totalIncome - totalExpense;

    // Общий баланс (все время)
    const allIncome = transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + Number(t.amount), 0);
    const allExpense = transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + Number(t.amount), 0);
    const allBalance = allIncome - allExpense;

    balanceTotal.textContent = formatMoney(allBalance);
    balanceIncome.textContent = formatMoney(totalIncome);
    balanceExpense.textContent = formatMoney(totalExpense);

    // График
    updateChart(totalIncome, totalExpense, allBalance);

    // Список
    transactionList.innerHTML = '';
    if (filtered.length === 0) {
      emptyState.classList.remove('hidden');
      transactionList.classList.add('hidden');
    } else {
      emptyState.classList.add('hidden');
      transactionList.classList.remove('hidden');

      // Группировка по датам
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
        dateHeader.innerHTML = `
          <span>${dateKey}</span>
          <div class="date-summary"></div>
        `;
        transactionList.appendChild(dateHeader);

        byDate[dateKey].forEach(t => {
          const item = document.createElement('li');
          item.className = 'transaction-item';
          const isIncome = t.type === 'income';
          const iconClass = isIncome ? 'income' : 'expense';
          const sign = isIncome ? '+' : '–';
          const icon = window.budgetStorage.CATEGORY_ICONS[t.category] || '📦';

          item.innerHTML = `
            <div class="transaction-info">
              <div class="transaction-icon ${iconClass}">${icon}</div>
              <div class="transaction-details">
                <div class="title">${escapeHtml(t.description)}</div>
                <div class="subtitle">${t.category} · ${formatDate(t.transaction_date || t.date)}</div>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:var(--space-2);">
              <div class="transaction-amount ${iconClass}">${sign}${formatMoney(t.amount)}</div>
              <button class="btn btn-ghost btn-sm" aria-label="Удалить" onclick="window.budgetApp.deleteTx('${t.id}')">Удалить</button>
            </div>
          `;
          transactionList.appendChild(item);
        });
      });
    }
  }

  function updateChart(income, expense, balance) {
    const total = income + expense || 1;
    const incPct = income / total;
    const expPct = expense / total;

    const circumference = 283;

    const donutIncome = document.getElementById('donut-income');
    const donutExpense = document.getElementById('donut-expense');
    const donutTotal = document.getElementById('donut-total');

    if (donutIncome) donutIncome.style.strokeDashoffset = circumference * (1 - incPct);
    if (donutExpense) donutExpense.style.strokeDashoffset = circumference * (1 - expPct);
    if (donutTotal) donutTotal.textContent = formatMoney(balance);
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
    setTimeout(() => toast.classList.remove('show'), 2000);
  }

  // Экспортируем для использования в onclick
  window.budgetApp = { deleteTx };

  init();
})();
