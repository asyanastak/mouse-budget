-- ============================================================
-- База данных для Мышиного бюджета (Supabase)
-- Выполните этот скрипт в разделе SQL Editor вашего Supabase проекта
-- ============================================================

-- Включаем расширение для UUID
create extension if not exists "uuid-ossp";

-- Таблица профилей: связывает Supabase Auth пользователя с Telegram ID
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  telegram_id text unique not null,
  name text not null default 'Пользователь',
  created_at timestamptz default now()
);

-- Таблица операций: общая для обоих пользователей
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

-- Включаем Row Level Security (безопасность на уровне строк)
alter table profiles enable row level security;
alter table transactions enable row level security;

-- Политики для профилей
create policy "Profiles are viewable by everyone" on profiles
  for select using (true);

create policy "Users can insert their own profile" on profiles
  for insert with check (auth.uid() = id);

create policy "Users can update their own profile" on profiles
  for update using (auth.uid() = id);

-- Политики для операций
create policy "Anyone can view all transactions" on transactions
  for select using (true);

create policy "Users can insert their own transactions" on transactions
  for insert with check (auth.uid() = user_id);

create policy "Users can delete their own transactions" on transactions
  for delete using (auth.uid() = user_id);

create policy "Users can update their own transactions" on transactions
  for update using (auth.uid() = user_id);

-- Индексы для быстрой выборки
create index idx_transactions_user_date on transactions(user_id, transaction_date desc);
create index idx_transactions_date on transactions(transaction_date desc);

-- ============================================================
-- После выполнения скрипта:
-- 1. Зарегистрируйтесь в Supabase Auth под своим email
-- 2. Зарегистрируйте мужа под своим email
-- 3. В таблице profiles добавьте записи:
--    id = (id из auth.users), telegram_id = (ваш Telegram ID), name = 'Ваше имя'
--    id = (id мужа из auth.users), telegram_id = (его Telegram ID), name = 'Имя мужа'
-- ============================================================
