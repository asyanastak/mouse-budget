// ============================================================
// Хранение данных — Supabase (общая база для вас и мужа)
// Все операции синхронизируются через облачную базу PostgreSQL.
// ============================================================

function getSupabase() {
  return window.supabaseClient || null;
}

async function getTransactions() {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('transactions')
    .select('*')
    .order('transaction_date', { ascending: false });
  if (error) {
    console.error('Ошибка загрузки операций:', error);
    return [];
  }
  return data || [];
}

async function addTransaction(transaction) {
  const sb = getSupabase();
  if (!sb) return [];
  const { data, error } = await sb
    .from('transactions')
    .insert([
      {
        user_id: transaction.userId,
        type: transaction.type,
        amount: transaction.amount,
        category: transaction.category,
        description: transaction.description,
        transaction_date: transaction.date
      }
    ])
    .select();
  if (error) {
    console.error('Ошибка добавления операции:', error);
    return [];
  }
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

// Идентификаторы категорий с иконками
const CATEGORY_ICONS = {
  'Продукты': '🛒',
  'Транспорт': '🚗',
  'Развлечения': '🎬',
  'Здоровье': '💊',
  'Коммунальные': '💡',
  'Одежда': '👕',
  'Зарплата': '💼',
  'Фриланс': '💻',
  'Подарки': '🎁',
  'Прочее': '📦'
};

// Экспортируем в глобальную область для app.js
window.budgetStorage = {
  getTransactions,
  addTransaction,
  deleteTransaction,
  clearTransactions,
  CATEGORY_ICONS
};
