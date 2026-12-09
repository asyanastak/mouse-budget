// ============================================================
// Инициализация Supabase (нужно на всех страницах)
// ============================================================

function initSupabaseClient() {
  const url = typeof VITE_SUPABASE_URL !== 'undefined' ? VITE_SUPABASE_URL : '';
  const anonKey = typeof VITE_SUPABASE_ANON_KEY !== 'undefined' ? VITE_SUPABASE_ANON_KEY : '';

  if (!url || !anonKey || url.includes('your-project-id')) {
    console.warn('Supabase не настроен.');
    return null;
  }

  return window.supabase.createClient(url, anonKey);
}

window.supabaseClient = initSupabaseClient();

// ============================================================
// Авторизация — только на странице index.html
// ============================================================

const form = document.getElementById('login-form');

if (form) {
  const input = document.getElementById('telegram-id');
  const denied = document.getElementById('access-denied');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    denied.classList.add('hidden');

    const raw = input.value.trim();

    if (!raw || !/^\d+$/.test(raw)) {
      denied.textContent = 'Введите только цифры.';
      denied.classList.remove('hidden');
      return;
    }

    const ALLOWED_IDS = typeof VITE_ALLOWED_TELEGRAM_IDS !== 'undefined' ? VITE_ALLOWED_TELEGRAM_IDS : [];

    if (!ALLOWED_IDS.includes(raw)) {
      denied.textContent = 'Доступ закрыт. Этот ID не разрешён.';
      denied.classList.remove('hidden');
      return;
    }

    localStorage.setItem('budget_user_id', raw);
    localStorage.setItem('budget_auth', 'true');
    localStorage.setItem('budget_user_name', 'Пользователь');
    location.href = 'app.html';
  });
}

// Если уже авторизован на странице входа — перейти в приложение
if (localStorage.getItem('budget_auth') === 'true' && window.location.pathname.includes('index.html')) {
  location.href = 'app.html';
}
