-- ============================================================
-- База данных для Мышиного бюджета (Supabase)
-- Выполните этот скрипт в разделе SQL Editor вашего Supabase проекта
-- ============================================================

-- Включаем расширение для UUID
create extension if not exists "uuid-ossp";

-- ============================================================
-- 1. ТАБЛИЦА ПРОФИЛЕЙ (связывает пользователей с Telegram ID)
-- ============================================================
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  telegram_id text unique not null,
  name text not null default 'Пользователь',
  created_at timestamptz default now()
);

-- ============================================================
-- 2. ТАБЛИЦА КАТЕГОРИЙ (с цветами)
-- ============================================================
create table categories (
  id uuid default gen_random_uuid() primary key,
  name text unique not null,
  color text not null default '#CC4520',
  created_at timestamptz default now()
);

-- Вставляем базовые категории
insert into categories (name, color) values
  ('Продукты', '#CC4520'),
  ('Транспорт', '#F97316'),
  ('Развлечения', '#EC4899'),
  ('Здоровье', '#10B981'),
  ('Коммунальные', '#6366F1'),
  ('Одежда', '#8B5CF6'),
  ('Интернет', '#6366F1'),
  ('Бытовая химия', '#14B8A6'),
  ('Еда вне дома', '#F97316'),
  ('Рассрочка', '#EC4899'),
  ('Зарплата', '#2B6CB0'),
  ('Фриланс', '#2B6CB0'),
  ('Подарки', '#F59E0B'),
  ('Прочее', '#6B7280')
on conflict (name) do nothing;

-- ============================================================
-- 3. ТАБЛИЦА ОПЕРАЦИЙ (общая для обоих пользователей)
-- ============================================================
create table transactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric not null check (amount >= 0),
  category text not null,
  description text,
  transaction_date timestamptz default now(),
  created_at timestamptz default now()
);

-- ============================================================
-- 4. ТАБЛИЦА ЛИМИТОВ ПО КАТЕГОРИЯМ
-- ============================================================
create table budget_limits (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  category_name text not null,
  limit_amount numeric not null check (limit_amount >= 0),
  period_month integer not null check (period_month between 1 and 12),
  created_at timestamptz default now(),
  unique (user_id, category_name, period_month)
);

-- ============================================================
-- 5. ТАБЛИЦА ЦЕЛЕЙ НАКОПЛЕНИЙ
-- ============================================================
create table savings_goals (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  name text not null,
  target_amount numeric not null check (target_amount > 0),
  current_amount numeric not null default 0 check (current_amount >= 0),
  target_date timestamptz,
  created_at timestamptz default now()
);

-- ============================================================
-- 6. ТАБЛИЦА ПОВТОРЯЮЩИХСЯ ТРАНЗАКЦИЙ (автоплатежи)
-- ============================================================
create table recurring_transactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) not null,
  category text not null,
  amount numeric not null check (amount >= 0),
  type text not null check (type in ('income', 'expense')),
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null,
  end_date date,
  created_at timestamptz default now()
);

-- ============================================================
-- ИНДЕКСЫ для быстрой выборки
-- ============================================================
create index idx_transactions_user_date on transactions(user_id, transaction_date desc);
create index idx_transactions_date on transactions(transaction_date desc);
create index idx_budget_limits_user on budget_limits(user_id);
create index idx_savings_goals_user on savings_goals(user_id);
create index idx_recurring_transactions_user on recurring_transactions(user_id);

-- ============================================================
-- RLS (Row Level Security) — ОТКЛЮЧЕНО для простоты
-- (пользователей всего двое, общая база, проверка ID на клиенте)
-- ============================================================
alter table profiles disable row level security;
alter table transactions disable row level security;
alter table categories disable row level security;
alter table budget_limits disable row level security;
alter table savings_goals disable row level security;
alter table recurring_transactions disable row level security;

-- Даем полные права анонимному ключу (anon) и авторизованным
grant all on profiles to anon, authenticated;
grant all on transactions to anon, authenticated;
grant all on categories to anon, authenticated;
grant all on budget_limits to anon, authenticated;
grant all on savings_goals to anon, authenticated;
grant all on recurring_transactions to anon, authenticated;

-- ============================================================
-- ПОСЛЕ ВЫПОЛНЕНИЯ СКРИПТА:
-- 1. Зарегистрируйтесь в Supabase Auth под своим email
-- 2. Зарегистрируйте мужа под своим email
-- 3. В таблице profiles добавьте записи:
--    id = (id из auth.users), telegram_id = '567232531', name = 'Asya'
--    id = (id мужа из auth.users), telegram_id = '1430603330', name = 'Artur'
-- ============================================================