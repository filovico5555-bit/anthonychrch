-- sql/schema.sql
-- سكيمة قواعد البيانات لتطبيق Deepseek (توافق مع الشيفرة في المشروع)
-- الصق هذا في Supabase -> SQL editor ثم نفّذه

-- 1) امتدادات
create extension if not exists "pgcrypto";

-- 2) services
create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_active boolean default true,
  order_index int default 0,
  created_at timestamptz default now()
);

-- 3) users (ملف التعريف الرئيسي؛ يطابق auth.users.id)
create table if not exists users (
  id uuid primary key,
  email text unique,
  name text,
  phone text,
  role text default 'user',
  status text default 'pending',
  is_church_member boolean default false,
  created_at timestamptz default now(),
  last_login timestamptz
);

-- 3.5) service_access (جدول ربط المستخدمين بالخدمات مع كلمات السر)
create table if not exists service_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  service_id uuid references services(id) on delete cascade,
  service_password text,
  is_verified boolean default false,
  created_at timestamptz default now(),
  unique(user_id, service_id)
);

-- 4) sermons (الوعظات مع ربط بالخدمات)
create table if not exists sermons (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text,
  date date,
  service_id uuid references services(id) on delete cascade,
  created_at timestamptz default now()
);

-- 5) certificates (الشهادات مع صورة وتصميم مخصص)
create table if not exists certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  exam_id uuid references exams(id) on delete cascade,
  exam_title text,
  score numeric,
  certificate_image_url text,
  issued_at timestamptz default now()
);

-- 6) exams (الامتحانات مع ربط بالخدمات والوعظات)
create table if not exists exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  service_id uuid references services(id) on delete cascade,
  sermon_id uuid references sermons(id) on delete set null,
  created_by uuid references users(id) on delete set null,
  duration_minutes int default 0,
  published boolean default false,
  total_questions int default 0,
  created_at timestamptz default now()
);

-- 7) questions
create table if not exists questions (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references exams(id) on delete cascade,
  question_text text not null,
  choices jsonb not null,
  correct_index int not null,
  points int default 1,
  created_at timestamptz default now()
);

-- 8) exam_answers (محاولة/إجابة الطالب)
create table if not exists exam_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  exam_id uuid references exams(id) on delete cascade,
  answers jsonb not null,
  score numeric,
  started_at timestamptz,
  finished_at timestamptz,
  completed boolean default false,
  created_at timestamptz default now()
);

-- 9) notifications
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  title text,
  message text,
  type text,
  action_url text,
  read boolean default false,
  created_at timestamptz default now()
);

-- فهارس
create index if not exists idx_users_status on users(status);
create index if not exists idx_users_church_member on users(is_church_member);
create index if not exists idx_services_active on services(is_active);
create index if not exists idx_service_access_user on service_access(user_id);
create index if not exists idx_sermons_date on sermons(date);
create index if not exists idx_sermons_service on sermons(service_id);
create index if not exists idx_exams_service on exams(service_id);
create index if not exists idx_exams_created_by on exams(created_by);
create index if not exists idx_questions_exam on questions(exam_id);
create index if not exists idx_exam_answers_user_exam on exam_answers(user_id, exam_id);
create index if not exists idx_certificates_user on certificates(user_id);

-- نصيحة أمان: فعّل RLS وأضف سياسات مناسبة بعد التحقق من الجداول.
-- أمثلة سريعة (نفّذها في SQL editor بعد اختبار التطبيق):
-- ALTER TABLE users ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "users_can_manage_own_profile" ON users
--   FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
--
-- ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "public_can_read_published_exams" ON exams
--   FOR SELECT USING (published = true);

-- ملاحظة مهمة:
-- بعض الدوال الإدارية مثل `supabase.auth.admin.deleteUser` تتطلّب مفتاح خدمة (service_role) ويجب تنفيذها فقط من الخادم الآمن، وليست مخصصة للاستخدام في الواجهة الأمامية عبر المفتاح العام (anon key).

-- انتهى
