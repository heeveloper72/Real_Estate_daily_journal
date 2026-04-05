-- PriceSnap DB Schema
-- Supabase SQL Editor에서 실행하세요

-- ============================================================
-- 1. PROFILES (Supabase Auth 연동)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  full_name       TEXT,
  alert_threshold NUMERIC(5,2) NOT NULL DEFAULT 10.0,
  alert_enabled   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 신규 사용자 가입 시 자동으로 profiles 생성
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (new.id, new.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- 2. PROPERTIES (단지 기본 정보)
-- ============================================================
CREATE TABLE IF NOT EXISTS properties (
  id           BIGSERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  address      TEXT NOT NULL,
  dong_code    TEXT NOT NULL,              -- 5자리 법정동코드 (시군구)
  type         TEXT NOT NULL DEFAULT 'apartment',
  built_year   INTEGER,
  total_units  INTEGER,
  lat          DOUBLE PRECISION,
  lng          DOUBLE PRECISION,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (name, dong_code)
);

CREATE INDEX IF NOT EXISTS idx_properties_dong ON properties(dong_code);
CREATE INDEX IF NOT EXISTS idx_properties_latlng ON properties(lat, lng);

-- ============================================================
-- 3. PRICE_HISTORY (국토부 실거래가 이력)
-- ============================================================
CREATE TABLE IF NOT EXISTS price_history (
  id           BIGSERIAL PRIMARY KEY,
  property_id  BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  deal_date    DATE NOT NULL,
  area         REAL NOT NULL,              -- 전용면적 (㎡)
  price        INTEGER NOT NULL,           -- 거래금액 (만원)
  floor        INTEGER,
  trade_type   TEXT NOT NULL DEFAULT 'sale',  -- sale, jeonse, monthly
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (property_id, deal_date, area, floor, price)
);

CREATE INDEX IF NOT EXISTS idx_price_history_property
  ON price_history(property_id, deal_date DESC);

-- ============================================================
-- 4. SNAPSHOTS (열람 시점 가격 스냅샷)
-- ============================================================
CREATE TABLE IF NOT EXISTS snapshots (
  id             BIGSERIAL PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  property_id    BIGINT NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  viewed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  price_at_view  INTEGER NOT NULL,         -- 열람 시점 시세 (만원)
  area           REAL,
  data_source    TEXT NOT NULL DEFAULT 'molit_api',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 같은 날 같은 부동산 중복 방지
CREATE UNIQUE INDEX IF NOT EXISTS uq_snapshot_daily
  ON snapshots (user_id, property_id, (viewed_at::date));

CREATE INDEX IF NOT EXISTS idx_snapshots_user
  ON snapshots(user_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_snapshots_property
  ON snapshots(property_id);

-- ============================================================
-- 5. MEMOS (개인 판단 메모)
-- ============================================================
CREATE TABLE IF NOT EXISTS memos (
  id           BIGSERIAL PRIMARY KEY,
  snapshot_id  BIGINT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
  verdict      TEXT CHECK (verdict IN ('cheap', 'fair', 'expensive')),
  reason       TEXT,
  tags         TEXT[],
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 6. ALERT_HISTORY (이메일 알림 이력)
-- ============================================================
CREATE TABLE IF NOT EXISTS alert_history (
  id             BIGSERIAL PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  snapshot_id    BIGINT NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
  threshold      NUMERIC(5,2) NOT NULL,
  base_price     INTEGER NOT NULL,
  current_price  INTEGER NOT NULL,
  change_rate    REAL NOT NULL,
  sent_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_alert_history_user
  ON alert_history(user_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_history_snapshot
  ON alert_history(snapshot_id);

-- ============================================================
-- RLS (Row Level Security) 정책
-- ============================================================

-- profiles: 본인만 읽기/수정
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles: own read" ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles: own update" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- properties: 전체 읽기 허용 (공개 데이터)
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
CREATE POLICY "properties: all read" ON properties
  FOR SELECT USING (true);

-- price_history: 전체 읽기 허용 (공개 데이터)
ALTER TABLE price_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "price_history: all read" ON price_history
  FOR SELECT USING (true);

-- snapshots: 본인만 접근
ALTER TABLE snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "snapshots: own all" ON snapshots
  FOR ALL USING (auth.uid() = user_id);

-- memos: 본인 스냅샷에 연결된 것만 접근
ALTER TABLE memos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "memos: own all" ON memos
  FOR ALL USING (
    snapshot_id IN (SELECT id FROM snapshots WHERE user_id = auth.uid())
  );

-- alert_history: 본인만 읽기
ALTER TABLE alert_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alert_history: own read" ON alert_history
  FOR SELECT USING (auth.uid() = user_id);
