// ============================================================
// Хранение данных — Supabase (общая база для вас и мужа)
// Все операции синхронизируются через облачную базу PostgreSQL.
// ============================================================

function getSupabase() {
  return window.supabaseClient || null;
}

// ───────────────────────────────────────────────────────────
// Транзакции
// ───────────────────────────────────────────────────────────
async function getTransactions() {
  const sb = getSupabase();
  if (!sb) {
    console.error('Supabase client is null!');
    return [];
  }
  const { data, error } = await sb
    .from('transactions')
    .select('*')
    .order('transaction_date', { ascending: false });
  if (error) {
    console.error('❌ Ошибка загрузки операций:', error);
    return [];
  }
  console.log('📥 Loaded transactions:', data?.length || 0, data);
  return data || [];
}

async function addTransaction(transaction) {
  const sb = getSupabase();
  if (!sb) {
    console.error('Supabase client is null!');
    return [];
  }
  console.log('📤 Sending transaction to Supabase:', transaction);
  const { data, error } = await sb
    .from('transactions')
    .insert([{
      user_id: transaction.userId,
      type: transaction.type,
      amount: transaction.amount,
      category: transaction.category,
      description: transaction.description,
      transaction_date: transaction.date
    }])
    .select();
  if (error) {
    console.error('❌ Ошибка добавления операции:', error);
    return [];
  }
  console.log('✅ Supabase response:', data);
  return getTransactions();
}

async function deleteTransaction(id) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('transactions')
    .delete()
    .match({ id });
  if (error) {
    console.error('Ошибка удаления операции:', error);
    return [];
  }
  return getTransactions();
}

async function clearTransactions() {
  const sb = getSupabase();
  if (!sb) return;
  const userId = localStorage.getItem('budget_user_id');
  const { error } = await sb
    .from('transactions')
    .delete()
    .eq('user_id', userId);
  if (error) {
    console.error('Ошибка очистки операций:', error);
  }
}

// ───────────────────────────────────────────────────────────
// Категории
// ───────────────────────────────────────────────────────────
async function getCategories() {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('categories')
    .select('*')
    .order('name');
  if (error) {
    console.error('Ошибка загрузки категорий:', error);
    return [];
  }
  return data || [];
}

async function addCategory(name, color) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('categories')
    .insert([{ name, color }]);
  if (error) {
    console.error('Ошибка добавления категории:', error);
    return [];
  }
  return getCategories();
}

// ───────────────────────────────────────────────────────────
// Лимиты (без user_id)
// ───────────────────────────────────────────────────────────
async function getBudgetLimits() {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('budget_limits')
    .select('*');
  if (error) {
    console.error('❌ Ошибка загрузки лимитов:', error);
    return [];
  }
  return data || [];
}

async function addBudgetLimit(categoryName, limitAmount, periodMonth) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('budget_limits')
    .insert([{ category_name: categoryName, limit_amount: limitAmount, period_month: periodMonth }]);
  if (error) {
    console.error('❌ Ошибка добавления лимита:', error);
    return [];
  }
  return getBudgetLimits();
}

async function updateBudgetLimit(id, limitAmount) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('budget_limits')
    .update({ limit_amount: limitAmount })
    .match({ id });
  if (error) {
    console.error('❌ Ошибка обновления лимита:', error);
    return [];
  }
  return getBudgetLimits();
}

async function deleteBudgetLimit(id) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb.from('budget_limits').delete().match({ id });
  if (error) {
    console.error('❌ Ошибка удаления лимита:', error);
    return [];
  }
  return getBudgetLimits();
}

// ───────────────────────────────────────────────────────────
// Цели накоплений (без user_id)
// ───────────────────────────────────────────────────────────
async function getSavingsGoals() {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('savings_goals')
    .select('*');
  if (error) {
    console.error('❌ Ошибка загрузки целей:', error);
    return [];
  }
  return data || [];
}

async function addSavingsGoal(name, targetAmount, targetDate) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('savings_goals')
    .insert([{ name, target_amount: targetAmount, current_amount: 0, target_date: targetDate }]);
  if (error) {
    console.error('❌ Ошибка добавления цели:', error);
    return [];
  }
  return getSavingsGoals();
}

async function updateSavingsGoal(id, currentAmount) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('savings_goals')
    .update({ current_amount: currentAmount })
    .match({ id });
  if (error) {
    console.error('❌ Ошибка обновления цели:', error);
    return [];
  }
  return getSavingsGoals();
}

async function deleteSavingsGoal(id) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb.from('savings_goals').delete().match({ id });
  if (error) {
    console.error('❌ Ошибка удаления цели:', error);
    return [];
  }
  return getSavingsGoals();
}

// ───────────────────────────────────────────────────────────
// Повторяющиеся транзакции (без user_id)
// ───────────────────────────────────────────────────────────
async function getRecurringTransactions() {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('recurring_transactions')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) {
    console.error('❌ Ошибка загрузки повторяющихся:', error);
    return [];
  }
  return data || [];
}

async function addRecurringTransaction(category, amount, type, frequency, startDate, endDate) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('recurring_transactions')
    .insert([{ category, amount, type, frequency, start_date: startDate, end_date: endDate }]);
  if (error) {
    console.error('❌ Ошибка добавления повторяющейся:', error);
    return [];
  }
  return getRecurringTransactions();
}

async function updateRecurringTransaction(id, updates) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb
    .from('recurring_transactions')
    .update(updates)
    .match({ id });
  if (error) {
    console.error('❌ Ошибка обновления повторяющейся:', error);
    return [];
  }
  return getRecurringTransactions();
}

async function deleteRecurringTransaction(id) {
  const sb = getSupabase();
  if (!sb) return [];
  const { error } = await sb.from('recurring_transactions').delete().match({ id });
  if (error) {
    console.error('❌ Ошибка удаления повторяющейся:', error);
    return [];
  }
  return getRecurringTransactions();
}

// ───────────────────────────────────────────────────────────
// Иконки категорий
// ───────────────────────────────────────────────────────────
const CATEGORY_ICONS = {
  'Продукты': '🛒',
  'Транспорт': '🚗',
  'Развлечения': '🎬',
  'Здоровье': '💊',
  'Коммунальные': '💡',
  'Одежда': '👕',
  'Интернет': '🌐',
  'Бытовая химия': '🧴',
  'Еда вне дома': '🍔',
  'Рассрочка': '💳',
  'Зарплата': '💼',
  'Фриланс': '💻',
  'Подарки': '🎁',
  'Прочее': '📦'
};

// ───────────────────────────────────────────────────────────
// Экспорт
// ───────────────────────────────────────────────────────────
window.budgetStorage = {
  getTransactions,
  addTransaction,
  deleteTransaction,
  clearTransactions,
  getCategories,
  addCategory,
  getBudgetLimits,
  addBudgetLimit,
  updateBudgetLimit,
  deleteBudgetLimit,
  getSavingsGoals,
  addSavingsGoal,
  updateSavingsGoal,
  deleteSavingsGoal,
  getRecurringTransactions,
  addRecurringTransaction,
  updateRecurringTransaction,
  deleteRecurringTransaction,
  CATEGORY_ICONS
};
