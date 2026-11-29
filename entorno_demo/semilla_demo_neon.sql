CREATE EXTENSION IF NOT EXISTS pgcrypto;

\set pwd_sin_sub    'DemoSinSub2026!'
\set hash_sin_sub   '$2a$10$K8vX9mN2pQ3rT5wY7uI9OeL1pM3nB5vC7xZ9qW2rT4yU6iO8pA0s'

\set pwd_con_sub    'DemoConSub2026!'
\set hash_con_sub   '$2a$10$L9wY0nO3qR4sU6xZ8vJ0PfM2qN4oC6wD8yA0sE3tV5zX7jP9qB1t'

\set pwd_edades     'DemoEdades2026!'
\set hash_edades    '$2a$10$M0xZ1oP4rS5tV7wA9kL1QgN3rO5pD7zE9yB1tF4uW6xY8kQ0rC2u'

\set pwd_vencida    'DemoVencida2026!'
\set hash_vencida   '$2a$10$N1yA2pQ5sT6uW8xB0lM2RhO4sP6qE8aF0zC2uG5vX7yZ9lR1sD3v'

\set pwd_admin_cat  'AdminCatalog2026!'
\set hash_admin_cat '$2a$10$O2zB3qR6tU7vW9yC1mN3SpO5tQ7rF9bG1aD3vH6wX8zA0mS2tE4w'

\set pwd_admin_rep  'AdminReportes2026!'
\set hash_admin_rep '$2a$10$P3aC4rS7uV8wX0zD2nO4TqO6uR8sG0cH2bE4wI7xY9aB1nT3uF5x'

\set pwd_admin_sup  'AdminSuper2026!'
\set hash_admin_sup '$2a$10$Q4bD5sT8vW9xY1aE3oP5UrP7vS9tH1dI3cF5xJ8yZ0bC2oU4vG6y'

CREATE OR REPLACE FUNCTION upsert_demo_account(
  p_email TEXT, p_fullname TEXT, p_hash TEXT
) RETURNS INTEGER LANGUAGE plpgsql AS $$
DECLARE
  v_account_id INTEGER;
BEGIN
  INSERT INTO accounts (fullName, email, passwordHash, createdAt)
  VALUES (p_fullname, p_email, p_hash, CURRENT_TIMESTAMP)
  ON CONFLICT (LOWER(email)) DO NOTHING
  RETURNING accountId INTO v_account_id;

  IF v_account_id IS NULL THEN
    SELECT accountId INTO v_account_id FROM accounts WHERE LOWER(email) = LOWER(p_email);
  END IF;

  RETURN v_account_id;
END $$;

DO $$
DECLARE
  v_acc_id INTEGER;
  v_sub_id INTEGER;
BEGIN
  v_acc_id := upsert_demo_account('demo_sin_sub@example.com', 'Demo Sin Suscripcion', :'hash_sin_sub');

  INSERT INTO profiles (accountId, name, maxAgeRating, isActive)
  VALUES (v_acc_id, 'Perfil Principal', 18, 'N')
  ON CONFLICT DO NOTHING;
END $$;

DO $$
DECLARE
  v_acc_id INTEGER;
  v_sub_id INTEGER;
BEGIN
  v_acc_id := upsert_demo_account('demo_con_sub@example.com', 'Demo Con Suscripcion', :'hash_con_sub');

  DELETE FROM payments WHERE subscriptionId IN (
    SELECT subscriptionId FROM subscriptions WHERE accountId = v_acc_id
      AND startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < endsAt
  );
  DELETE FROM subscriptions WHERE accountId = v_acc_id
    AND startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < endsAt;

  INSERT INTO subscriptions (accountId, planId, startsAt, endsAt)
  VALUES (v_acc_id, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days')
  RETURNING subscriptionId INTO v_sub_id;

  INSERT INTO payments (subscriptionId, paidAt, amount, reference)
  VALUES (v_sub_id, CURRENT_TIMESTAMP, 25000.00, 'PAY-DEMO-CON-SUB')
  ON CONFLICT DO NOTHING;

  INSERT INTO profiles (accountId, name, maxAgeRating, isActive) VALUES
    (v_acc_id, 'Adulto', 18, 'Y'),
    (v_acc_id, 'Niño', 12, 'Y')
  ON CONFLICT DO NOTHING;
END $$;

DO $$
DECLARE
  v_acc_id INTEGER;
  v_sub_id INTEGER;
BEGIN
  v_acc_id := upsert_demo_account('demo_perfiles_edades@example.com', 'Demo Perfiles Edades', :'hash_edades');

  DELETE FROM payments WHERE subscriptionId IN (
    SELECT subscriptionId FROM subscriptions WHERE accountId = v_acc_id
      AND startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < endsAt
  );
  DELETE FROM subscriptions WHERE accountId = v_acc_id
    AND startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < endsAt;

  INSERT INTO subscriptions (accountId, planId, startsAt, endsAt)
  VALUES (v_acc_id, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days')
  RETURNING subscriptionId INTO v_sub_id;

  INSERT INTO payments (subscriptionId, paidAt, amount, reference)
  VALUES (v_sub_id, CURRENT_TIMESTAMP, 45000.00, 'PAY-DEMO-EDADES')
  ON CONFLICT DO NOTHING;

  INSERT INTO profiles (accountId, name, maxAgeRating, isActive) VALUES
    (v_acc_id, 'Adulto 18+', 18, 'Y'),
    (v_acc_id, 'Adolescente 13+', 13, 'Y'),
    (v_acc_id, 'Niño 7+', 7, 'Y'),
    (v_acc_id, 'Bebe 0+', 0, 'Y')
  ON CONFLICT DO NOTHING;
END $$;

DO $$
DECLARE
  v_acc_id INTEGER;
  v_sub_id INTEGER;
BEGIN
  v_acc_id := upsert_demo_account('demo_sub_vencida@example.com', 'Demo Suscripcion Vencida', :'hash_vencida');

  DELETE FROM payments WHERE subscriptionId IN (
    SELECT subscriptionId FROM subscriptions WHERE accountId = v_acc_id
      AND startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < endsAt
  );
  DELETE FROM subscriptions WHERE accountId = v_acc_id
    AND startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < endsAt;

  INSERT INTO subscriptions (accountId, planId, startsAt, endsAt)
  VALUES (v_acc_id, 1, CURRENT_TIMESTAMP - INTERVAL '40 days', CURRENT_TIMESTAMP - INTERVAL '10 days')
  RETURNING subscriptionId INTO v_sub_id;

  INSERT INTO payments (subscriptionId, paidAt, amount, reference)
  VALUES (v_sub_id, CURRENT_TIMESTAMP - INTERVAL '40 days', 10000.00, 'PAY-DEMO-VENCIDA')
  ON CONFLICT DO NOTHING;

  INSERT INTO profiles (accountId, name, maxAgeRating, isActive) VALUES
    (v_acc_id, 'Perfil Historico', 18, 'N')
  ON CONFLICT DO NOTHING;
END $$;

DO $$
BEGIN
  PERFORM upsert_demo_account('admin_catalog@example.com', 'Admin Catalogo Demo', :'hash_admin_cat');
  PERFORM upsert_demo_account('admin_reportes@example.com', 'Admin Reportes Demo', :'hash_admin_rep');
  PERFORM upsert_demo_account('admin_super@example.com', 'Admin Super Demo', :'hash_admin_sup');
END $$;

SELECT a.accountId, a.email, a.fullName,
       CASE WHEN s.subscriptionId IS NOT NULL THEN 'VIGENTE' ELSE 'SIN SUB' END AS estado_sub,
       COUNT(p.profileId) FILTER (WHERE p.isActive = 'Y') AS perfiles_activos
FROM accounts a
LEFT JOIN subscriptions s ON s.accountId = a.accountId
  AND s.startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < s.endsAt
LEFT JOIN profiles p ON p.accountId = a.accountId
WHERE a.email IN (
  'demo_sin_sub@example.com',
  'demo_con_sub@example.com',
  'demo_perfiles_edades@example.com',
  'demo_sub_vencida@example.com',
  'admin_catalog@example.com',
  'admin_reportes@example.com',
  'admin_super@example.com'
)
GROUP BY a.accountId, a.email, a.fullName, s.subscriptionId
ORDER BY a.accountId;