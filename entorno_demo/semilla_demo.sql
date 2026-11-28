CREATE EXTENSION IF NOT EXISTS pgcrypto;

\o :out_file
SELECT '=== CREDENCIALES DEMO (generadas ' || now() || ') ===' AS credenciales;
\o

DELETE FROM profiles WHERE accountId IN (
  SELECT accountId FROM accounts WHERE email LIKE 'demo_%@example.com' OR email LIKE 'admin_%@example.com'
);
DELETE FROM payments WHERE subscriptionId IN (
  SELECT subscriptionId FROM subscriptions WHERE accountId IN (
    SELECT accountId FROM accounts WHERE email LIKE 'demo_%@example.com' OR email LIKE 'admin_%@example.com'
  )
);
DELETE FROM subscriptions WHERE accountId IN (
  SELECT accountId FROM accounts WHERE email LIKE 'demo_%@example.com' OR email LIKE 'admin_%@example.com'
);
DELETE FROM accounts WHERE email LIKE 'demo_%@example.com' OR email LIKE 'admin_%@example.com';

CREATE TEMP TABLE tmp_demo_creds (
  etiqueta   TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  fullname   TEXT NOT NULL,
  plain_pwd  TEXT NOT NULL,
  hash_pwd   TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO tmp_demo_creds (etiqueta, email, fullname, plain_pwd, hash_pwd)
SELECT 'demo_sin_sub',
       'demo_sin_sub@example.com',
       'Demo Sin Suscripcion',
       encode(gen_random_bytes(9), 'base64')
         |> replace('+', '') |> replace('/', '') |> replace('=', '')
         |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       )
UNION ALL SELECT 'demo_con_sub',
       'demo_con_sub@example.com',
       'Demo Con Suscripcion',
       encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       )
UNION ALL SELECT 'demo_perfiles_edades',
       'demo_perfiles_edades@example.com',
       'Demo Perfiles Edades',
       encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       )
UNION ALL SELECT 'demo_sub_vencida',
       'demo_sub_vencida@example.com',
       'Demo Suscripcion Vencida',
       encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       )
UNION ALL SELECT 'admin_catalog',
       'admin_catalog@example.com',
       'Admin Catalogo Demo',
       encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       )
UNION ALL SELECT 'admin_reportes',
       'admin_reportes@example.com',
       'Admin Reportes Demo',
       encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       )
UNION ALL SELECT 'admin_super',
       'admin_super@example.com',
       'Admin Super Demo',
       encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12),
       crypt(
         (encode(gen_random_bytes(9), 'base64') |> replace('+', '') |> replace('/', '') |> replace('=', '') |> substr(1, 12)),
         gen_salt('bf', 10)
       );

\o :out_file
SELECT email || '  |  ' || plain_pwd AS credenciales FROM tmp_demo_creds ORDER BY etiqueta;
SELECT '' AS credenciales;
SELECT 'NOTA: Estas contrasenas son aleatorias y solo existen en este archivo.' AS credenciales;
SELECT 'NO committear entorno_demo/local/credenciales_demo.txt' AS credenciales;
\o

DO $$
DECLARE
  v_rec RECORD;
  v_account_id INTEGER;
  v_sub_id INTEGER;
BEGIN
  FOR v_rec IN SELECT * FROM tmp_demo_creds ORDER BY etiqueta LOOP
    INSERT INTO accounts (fullName, email, passwordHash, createdAt)
    VALUES (v_rec.fullname, v_rec.email, v_rec.hash_pwd, CURRENT_TIMESTAMP)
    RETURNING accountId INTO v_account_id;

    RAISE NOTICE 'Cuenta %: accountId=%, email=%', v_rec.etiqueta, v_account_id, v_rec.email;

    CASE v_rec.etiqueta
      WHEN 'demo_sin_sub' THEN
        INSERT INTO profiles (accountId, name, maxAgeRating, isActive)
        VALUES (v_account_id, 'Perfil Principal', 18, 'N');

      WHEN 'demo_con_sub' THEN
        INSERT INTO subscriptions (accountId, planId, startsAt, endsAt)
        VALUES (v_account_id, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days')
        RETURNING subscriptionId INTO v_sub_id;
        INSERT INTO payments (subscriptionId, paidAt, amount, reference)
        VALUES (v_sub_id, CURRENT_TIMESTAMP, 25000.00, 'PAY-DEMO-CON-SUB');
        INSERT INTO profiles (accountId, name, maxAgeRating, isActive) VALUES
          (v_account_id, 'Adulto', 18, 'Y'),
          (v_account_id, 'Niño', 12, 'Y');

      WHEN 'demo_perfiles_edades' THEN
        INSERT INTO subscriptions (accountId, planId, startsAt, endsAt)
        VALUES (v_account_id, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '30 days')
        RETURNING subscriptionId INTO v_sub_id;
        INSERT INTO payments (subscriptionId, paidAt, amount, reference)
        VALUES (v_sub_id, CURRENT_TIMESTAMP, 45000.00, 'PAY-DEMO-EDADES');
        INSERT INTO profiles (accountId, name, maxAgeRating, isActive) VALUES
          (v_account_id, 'Adulto 18+', 18, 'Y'),
          (v_account_id, 'Adolescente 13+', 13, 'Y'),
          (v_account_id, 'Niño 7+', 7, 'Y'),
          (v_account_id, 'Bebe 0+', 0, 'Y');

      WHEN 'demo_sub_vencida' THEN
        INSERT INTO subscriptions (accountId, planId, startsAt, endsAt)
        VALUES (v_account_id, 1, CURRENT_TIMESTAMP - INTERVAL '40 days', CURRENT_TIMESTAMP - INTERVAL '10 days')
        RETURNING subscriptionId INTO v_sub_id;
        INSERT INTO payments (subscriptionId, paidAt, amount, reference)
        VALUES (v_sub_id, CURRENT_TIMESTAMP - INTERVAL '40 days', 10000.00, 'PAY-DEMO-VENCIDA');
        INSERT INTO profiles (accountId, name, maxAgeRating, isActive) VALUES
          (v_account_id, 'Perfil Historico', 18, 'N');

      WHEN 'admin_catalog' THEN
        NULL;

      WHEN 'admin_reportes' THEN
        NULL;

      WHEN 'admin_super' THEN
        NULL;
    END CASE;
  END LOOP;
END $$;

SELECT a.accountId, a.email, a.fullName,
       CASE WHEN s.subscriptionId IS NOT NULL THEN 'VIGENTE' ELSE 'SIN SUB' END AS estado_sub,
       COUNT(p.profileId) FILTER (WHERE p.isActive = 'Y') AS perfiles_activos
FROM accounts a
LEFT JOIN subscriptions s ON s.accountId = a.accountId
  AND s.startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < s.endsAt
LEFT JOIN profiles p ON p.accountId = a.accountId
WHERE a.email LIKE 'demo_%@example.com' OR a.email LIKE 'admin_%@example.com'
GROUP BY a.accountId, a.email, a.fullName, s.subscriptionId
ORDER BY a.accountId;