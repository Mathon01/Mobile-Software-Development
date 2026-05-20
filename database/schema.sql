CREATE TABLE IF NOT EXISTS owners (
  id bigserial PRIMARY KEY,
  account varchar(50) NOT NULL UNIQUE,
  password_hash varchar(255) NOT NULL,
  phone varchar(20) NOT NULL,
  address varchar(255) NOT NULL,
  avatar_url varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff (
  id bigserial PRIMARY KEY,
  username varchar(50) NOT NULL UNIQUE,
  password_hash varchar(255) NOT NULL,
  phone varchar(20) NOT NULL,
  duty_type varchar(50) NOT NULL,
  avatar_url varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS repair_orders (
  id bigserial PRIMARY KEY,
  owner_id bigint NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  staff_id bigint REFERENCES staff(id) ON DELETE SET NULL,
  order_type varchar(20) NOT NULL CHECK (order_type IN ('报修', '报失')),
  category varchar(50) NOT NULL,
  description text NOT NULL,
  address varchar(255) NOT NULL,
  image_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status varchar(20) NOT NULL DEFAULT '待受理' CHECK (status IN ('待受理', '处理中', '已完成', '已取消')),
  handling_note text,
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS feedbacks (
  id bigserial PRIMARY KEY,
  owner_id bigint NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  staff_id bigint REFERENCES staff(id) ON DELETE SET NULL,
  category varchar(50) NOT NULL,
  content text NOT NULL,
  image_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  status varchar(20) NOT NULL DEFAULT '待处理' CHECK (status IN ('待处理', '处理中', '已处理', '已关闭')),
  handling_note text,
  version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS evaluations (
  id bigserial PRIMARY KEY,
  owner_id bigint NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
  staff_id bigint REFERENCES staff(id) ON DELETE SET NULL,
  target_type varchar(20) NOT NULL CHECK (target_type IN ('repair', 'feedback')),
  target_id bigint NOT NULL,
  score smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
  content text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (target_type, target_id, owner_id)
);

CREATE TABLE IF NOT EXISTS lost_found (
  id bigserial PRIMARY KEY,
  title varchar(100) NOT NULL,
  description text NOT NULL,
  image_url varchar(500),
  found_place varchar(255) NOT NULL,
  contact_phone varchar(20) NOT NULL,
  status varchar(20) NOT NULL DEFAULT '待认领' CHECK (status IN ('待认领', '已认领', '已下架')),
  created_by bigint REFERENCES staff(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notices (
  id bigserial PRIMARY KEY,
  title varchar(150) NOT NULL,
  type varchar(50) NOT NULL,
  content text NOT NULL,
  status varchar(20) NOT NULL DEFAULT '已发布' CHECK (status IN ('已发布', '已撤回')),
  created_by bigint REFERENCES staff(id) ON DELETE SET NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  actor_type varchar(20) NOT NULL CHECK (actor_type IN ('owner', 'staff', 'system')),
  actor_id bigint,
  action varchar(100) NOT NULL,
  target_type varchar(50) NOT NULL,
  target_id bigint,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address inet,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_repair_owner_created ON repair_orders(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repair_status_created ON repair_orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_owner_created ON feedbacks(owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_status_created ON feedbacks(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notice_status_published ON notices(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_lost_found_status_created ON lost_found(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor_created ON audit_logs(actor_type, actor_id, created_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS owners_set_updated_at ON owners;
CREATE TRIGGER owners_set_updated_at
BEFORE UPDATE ON owners
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS staff_set_updated_at ON staff;
CREATE TRIGGER staff_set_updated_at
BEFORE UPDATE ON staff
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS repair_orders_set_updated_at ON repair_orders;
CREATE TRIGGER repair_orders_set_updated_at
BEFORE UPDATE ON repair_orders
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS feedbacks_set_updated_at ON feedbacks;
CREATE TRIGGER feedbacks_set_updated_at
BEFORE UPDATE ON feedbacks
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS lost_found_set_updated_at ON lost_found;
CREATE TRIGGER lost_found_set_updated_at
BEFORE UPDATE ON lost_found
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS notices_set_updated_at ON notices;
CREATE TRIGGER notices_set_updated_at
BEFORE UPDATE ON notices
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

