// ============================================================
// Авторизация и инициализация Supabase
// ============================================================

// Доступные Telegram ID берутся из config.js
const ALLOWED_TELEGRAM_IDS = VITE_ALLOWED_TELEGRAM_IDS;

// Инициализация Supabase (общий клиент для всего приложения)
function initSupabaseClient() {
  const url = typeof VITE_SUPABASE_URL !== 'undefined' ? VITE_SUPABASE_URL : '';
  const anonKey = typeof VITE_SUPABASE_ANON_KEY !== 'undefined' ? VITE_SUPABASE_ANON_KEY : '';

  if (!url || !anonKey || url.includes('your-project-id')) {
    console.warn('Supabase не настроен. Добавьте .env с VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY');
    return null;
  }

  return window.supabase.createClient(url, anonKey);
}

// Инициализируем клиент при загрузке страницы (нужен на обеих страницах)
window.supabaseClient = initSupabaseClient();

// Если мы на странице входа (index.html) — настраиваем форму
const form = document.getElementById('login-form');
if (form) {
  const input = document.getElementById('telegram-id');
  const denied = document.getElementById('access-denied');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    denied.classList.add('hidden');

    const raw = input.value.trim();

    if (!raw || !/^\d+$/.test(raw)) {
      denied.textContent = 'Введите корректный numeric Telegram ID (только цифры).';
      denied.classList.remove('hidden');
      return;
    }

    if (!ALLOWED_TELEGRAM_IDS.includes(raw)) {
      denied.textContent = 'Доступ закрыт. Этот Telegram ID не в списке допущенных пользователей мышиного бюджета.';
      denied.classList.remove('hidden');
      return;
    }

    // Режим без Supabase Auth — просто проверяем ID и переходим
    localStorage.setItem('budget_user_id', raw);
    localStorage.setItem('budget_auth', 'true');
    localStorage.setItem('budget_user_name', 'Пользователь');
    location.href = 'app.html';
  });
}

// Если уже авторизован — сразу перейти в приложение
if (localStorage.getItem('budget_auth') === 'true' && window.location.pathname.includes('index.html')) {
  location.href = 'app.html';
}
