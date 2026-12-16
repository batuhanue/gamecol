CREATE TABLE IF NOT EXISTS ludex.push_devices (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id text NOT NULL,
 endpoint text NOT NULL UNIQUE,
 p256dh text NOT NULL,
 auth text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_devices_owner ON ludex.push_devices(owner_id);
CREATE TABLE IF NOT EXISTS ludex.push_jobs (
 notice uuid REFERENCES ludex.notifications(id) ON DELETE CASCADE,
 device uuid REFERENCES ludex.push_devices(id) ON DELETE CASCADE,
 available_at timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0,
 PRIMARY KEY(notice,device)
);
CREATE INDEX IF NOT EXISTS push_due ON ludex.push_jobs(available_at);
REVOKE ALL ON ludex.push_devices,ludex.push_jobs FROM PUBLIC;
ALTER TABLE ludex.push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE ludex.push_jobs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION ludex.queue_push() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT NEW.read THEN
  INSERT INTO ludex.push_jobs(notice,device)
  SELECT NEW.id,id FROM ludex.push_devices WHERE owner_id=NEW.recipient ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER enqueue_push AFTER INSERT ON ludex.notifications
 FOR EACH ROW EXECUTE FUNCTION ludex.queue_push();
