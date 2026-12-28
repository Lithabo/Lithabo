-- Mfana's Mechanic: a marketplace for car repairs. Each workshop sees only its own rows; the database itself enforces it.
CREATE TABLE workshop (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name text NOT NULL, about text NOT NULL DEFAULT '',
  house boolean NOT NULL DEFAULT false,   -- the owner's own workshop
  example boolean NOT NULL DEFAULT false, -- made up, to show how the site works. Removed from the control page.
  state text NOT NULL DEFAULT 'new' CHECK (state IN ('new','open','paused')),
  town text NOT NULL, province text NOT NULL, address text NOT NULL DEFAULT '', phone text NOT NULL, email text NOT NULL,
  legal_name text NOT NULL, colour text NOT NULL DEFAULT 'blue' CHECK (colour IN ('blue','yellow','red','green','white','black')),
  week text NOT NULL DEFAULT '08:00-17:00', sat text NOT NULL DEFAULT '', sun text NOT NULL DEFAULT '', holiday text NOT NULL DEFAULT '', -- empty means closed
  picture_id uuid, next_job int NOT NULL DEFAULT 101,
  agreed_version text NOT NULL, agreed_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_house ON workshop (house) WHERE house;
CREATE TABLE person (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id uuid REFERENCES workshop ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('platform','owner')),
  name text NOT NULL, email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL, must_change boolean NOT NULL DEFAULT false,
  mfa_secret text, mfa_on boolean NOT NULL DEFAULT false, mfa_step bigint NOT NULL DEFAULT 0, backup text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(), CHECK (role = 'platform' OR workshop_id IS NOT NULL)
);
CREATE TABLE session (
  id text PRIMARY KEY, person_id uuid NOT NULL REFERENCES person ON DELETE CASCADE,
  checked boolean NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE picture (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workshop_id uuid NOT NULL REFERENCES workshop ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('image/webp','image/jpeg','image/png')), bytes bytea NOT NULL CHECK (octet_length(bytes) <= 1000000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE service (
  workshop_id uuid NOT NULL REFERENCES workshop ON DELETE CASCADE, kind text NOT NULL,
  from_cents int CHECK (from_cents BETWEEN 100 AND 10000000), -- empty means "ask for a price"
  PRIMARY KEY (workshop_id, kind)
);
CREATE TABLE job (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), -- the customer's private link
  workshop_id uuid NOT NULL REFERENCES workshop ON DELETE CASCADE, number int NOT NULL,
  name text NOT NULL, phone text NOT NULL, car text NOT NULL, plate text NOT NULL DEFAULT '', kind text NOT NULL, problem text NOT NULL,
  want date, day date, hour text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'requested' CHECK (state IN ('requested','booked','in','quoted','approved','declined','ready','collected','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(), changed_at timestamptz NOT NULL DEFAULT now(), UNIQUE (workshop_id, number),
  CHECK (state IN ('requested','cancelled') OR day IS NOT NULL)
);
CREATE INDEX ON job (workshop_id, state, changed_at DESC);
-- A price never changes after it is sent. A new price is a new row, and the old one stays as a record.
CREATE TABLE quote (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workshop_id uuid NOT NULL REFERENCES workshop ON DELETE CASCADE,
  job_id uuid NOT NULL REFERENCES job ON DELETE CASCADE, lines jsonb NOT NULL, total_cents int NOT NULL CHECK (total_cents > 0), note text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'sent' CHECK (state IN ('sent','yes','no','replaced')),
  created_at timestamptz NOT NULL DEFAULT now(), answered_at timestamptz, CHECK ((state IN ('yes','no')) = (answered_at IS NOT NULL))
);
CREATE UNIQUE INDEX one_open_quote ON quote (job_id) WHERE state = 'sent';
-- Only somebody whose car was collected can write one, once.
CREATE TABLE review (
  job_id uuid PRIMARY KEY REFERENCES job ON DELETE CASCADE, workshop_id uuid NOT NULL REFERENCES workshop ON DELETE CASCADE,
  stars int NOT NULL CHECK (stars BETWEEN 1 AND 5), words text NOT NULL DEFAULT '', name text NOT NULL, kind text NOT NULL,
  hidden boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON review (workshop_id);
CREATE TABLE setting (key text PRIMARY KEY, value text NOT NULL);
CREATE TABLE hit (key text PRIMARY KEY, n int NOT NULL, until timestamptz NOT NULL);
CREATE TABLE log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, workshop_id uuid REFERENCES workshop ON DELETE CASCADE,
  who text NOT NULL, what text NOT NULL, at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION sees(w uuid) RETURNS boolean LANGUAGE sql STABLE AS
  $$ SELECT coalesce(current_setting('app.scope', true) = 'all' OR w::text = current_setting('app.workshop', true), false) $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['person','picture','service','job','quote','review','log'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own_workshop ON %I USING (sees(workshop_id)) WITH CHECK (sees(workshop_id))', t);
  END LOOP;
END $$;
ALTER TABLE workshop ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_workshop ON workshop USING (sees(id)) WITH CHECK (sees(id));
-- Secrets and sign-ins are never readable from inside a workshop's own desk.
ALTER TABLE setting ENABLE ROW LEVEL SECURITY; CREATE POLICY everyone ON setting USING (coalesce(current_setting('app.scope', true) = 'all', false));
ALTER TABLE session ENABLE ROW LEVEL SECURITY; CREATE POLICY everyone ON session USING (coalesce(current_setting('app.scope', true) = 'all', false));

GRANT USAGE ON SCHEMA public TO mechanic_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO mechanic_app;
REVOKE UPDATE, DELETE ON log FROM mechanic_app; -- the activity log can be added to, never changed
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO mechanic_app;

-- The first workshop, as it was on the earlier site. It gives prices after looking at the car.
INSERT INTO workshop (slug, name, about, house, state, town, province, address, phone, email, legal_name, colour, week, sat, holiday, agreed_version)
VALUES ('mfanas-umgababa', 'Mfana''s Workshop', 'A car repair workshop in Umgababa. You see the full price first, and work starts only after you say yes.', true, 'open', 'Umgababa', 'KwaZulu-Natal', 'Area 6, near 100', '+27 81 788 9932', 'info@libotech.ai', 'Lithabo Holdings', 'blue', '08:00-16:00', '08:00-13:00', '08:00-13:00', '2026-12-28');
INSERT INTO service (workshop_id, kind) SELECT id, k FROM workshop, unnest(ARRAY['Service and oil change','Brakes','Engine and warning lights']) k WHERE house;
