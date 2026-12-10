// ============================================================
// Авторизация — проверка Telegram ID по белому списку
// ============================================================

// Telegram ID двух пользователей (вы и муж)
const ALLOWED_TELEGRAM_IDS = [
  '567232531',   // вы (Asya)
  '1430603330'   // муж (Artur)
];

const form = document.getElementById('login-form');
const input = document.getElementById('telegram-id');
const denied = document.getElementById('access-denied');

// Инициализация Supabase клиента
function initSupabaseClient() {
  const url = typeof VITE_SUPABASE_URL !== 'undefined' ? VITE_SUPABASE_URL : '';
  const anonKey = typeof VITE_SUPABASE_ANON_KEY !== 'undefined' ? VITE_SUPABASE_ANON_KEY : '';

  if (!url || !anonKey || url.includes('your-project-id')) {
    console.warn('Supabase не настроен. Добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в js/config.js');
    return null;
  }

  return window.supabase.createClient(url, anonKey);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  denied.classList.add('hidden');

  const raw = input.value.trim();

  if (!raw || !/^\d+$/.test(raw)) {
    denied.textContent = 'Введите корректный numeric Telegram ID (только цифры).';
    denied.classList.remove('hidden');
    return;
  }

  // Проверка белого списка
  if (!ALLOWED_TELEGRAM_IDS.includes(raw)) {
    denied.textContent = 'Доступ закрыт. Этот Telegram ID не в списке допущенных пользователей мышиного бюджета.';
    denied.classList.remove('hidden');
    return;
  }

  // Инициализируем Supabase клиент
  const supabase = initSupabaseClient();
  if (supabase) {
    window.supabaseClient = supabase;
    // Проверяем подключение простым запросом
    try {
      const { error } = await supabase.from('transactions').select('id').limit(1);
      if (error) throw error;
    } catch (err) {
      console.warn('Supabase недоступен, продолжаем без проверки:', err);
    }
  }

  // Сохраняем сессию
  localStorage.setItem('budget_user_id', raw);
  localStorage.setItem('budget_auth', 'true');
  localStorage.setItem('budget_user_name', raw === '567232531' ? 'Asya' : 'Artur');
  location.href = 'app.html';
});

// Если уже авторизован — сразу перейти в приложение
if (localStorage.getItem('budget_auth') === 'true') {
  location.href = 'app.html';
}

// Инициализируем клиент при загрузке
window.supabaseClient = initSupabaseClient();