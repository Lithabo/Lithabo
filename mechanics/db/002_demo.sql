-- A workshop owner books a short call to be shown the site before joining.
CREATE TABLE demo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), -- the visitor's private link
  at timestamptz NOT NULL, name text NOT NULL, phone text NOT NULL, shop text NOT NULL, town text NOT NULL, note text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'booked' CHECK (state IN ('booked','done','cancelled')), created_at timestamptz NOT NULL DEFAULT now()
);
-- Two people can never hold the same time.
CREATE UNIQUE INDEX one_demo_at_a_time ON demo (at) WHERE state <> 'cancelled';
ALTER TABLE demo ENABLE ROW LEVEL SECURITY;
CREATE POLICY everyone ON demo USING (coalesce(current_setting('app.scope', true) = 'all', false));
GRANT SELECT, INSERT, UPDATE, DELETE ON demo TO mechanic_app;
