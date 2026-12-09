// ============================================================
// Авторизация — Supabase Auth + проверка Telegram ID
// ============================================================

// ⚠️ ВНИМАНИЕ: замените на реальные Telegram ID себя и мужа
// Узнать ID можно у ботов: @userinfobot или @getmyid_bot
const ALLOWED_TELEGRAM_IDS = [
  '123456789',   // ваш Telegram ID (строка)
  '987654321'    // Telegram ID мужа (строка)
];

const form = document.getElementById('login-form');
const input = document.getElementById('telegram-id');
const denied = document.getElementById('access-denied');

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

  // Если Supabase настроен — проверяем сессию
  const supabase = window.supabaseClient || initSupabaseClient();
  if (supabase) {
    window.supabaseClient = supabase;

    const { data: { session }, error } = await supabase.auth.getSession();

    if (!session) {
      denied.textContent = 'Сначала войдите в аккаунт Supabase (регистрация/вход по email).';
      denied.classList.remove('hidden');
      return;
    }

    // Проверяем, что профиль пользователя связан с этим Telegram ID
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (profileError || !profile || profile.telegram_id !== raw) {
      denied.textContent = 'Этот аккаунт не привязан к указанному Telegram ID.';
      denied.classList.remove('hidden');
      return;
    }

    localStorage.setItem('budget_user_id', profile.telegram_id);
    localStorage.setItem('budget_auth', 'true');
    localStorage.setItem('budget_user_name', profile.name);
    location.href = 'app.html';
  } else {
    // Режим без Supabase (только для проверки интерфейса)
    localStorage.setItem('budget_user_id', raw);
    localStorage.setItem('budget_auth', 'true');
    location.href = 'app.html';
  }
});

// Если уже авторизован — сразу перейти в приложение
if (localStorage.getItem('budget_auth') === 'true') {
  location.href = 'app.html';
}

// Инициализируем клиент при загрузке страницы
window.supabaseClient = initSupabaseClient();
