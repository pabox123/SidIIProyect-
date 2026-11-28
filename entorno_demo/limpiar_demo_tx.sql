BEGIN;

DELETE FROM profiles
WHERE accountId IN (
  SELECT accountId FROM accounts WHERE email LIKE 'demo_tx_%@example.com'
);
GET DIAGNOSTICS perfiles_borrados = ROW_COUNT;
RAISE NOTICE 'Perfiles borrados: %', perfiles_borrados;

DELETE FROM payments
WHERE subscriptionId IN (
  SELECT subscriptionId FROM subscriptions WHERE accountId IN (
    SELECT accountId FROM accounts WHERE email LIKE 'demo_tx_%@example.com'
  )
);
GET DIAGNOSTICS pagos_borrados = ROW_COUNT;
RAISE NOTICE 'Pagos borrados: %', pagos_borrados;

DELETE FROM subscriptions
WHERE accountId IN (
  SELECT accountId FROM accounts WHERE email LIKE 'demo_tx_%@example.com'
);
GET DIAGNOSTICS subs_borradas = ROW_COUNT;
RAISE NOTICE 'Suscripciones borradas: %', subs_borradas;

DELETE FROM accounts
WHERE email LIKE 'demo_tx_%@example.com';
GET DIAGNOSTICS cuentas_borradas = ROW_COUNT;
RAISE NOTICE 'Cuentas borradas: %', cuentas_borradas;

COMMIT;

SELECT COUNT(*) AS cuentas_demo_tx_restantes
FROM accounts
WHERE email LIKE 'demo_tx_%@example.com';

SELECT accountId, email, createdAt
FROM accounts
WHERE email LIKE 'demo_tx_%@example.com'
ORDER BY accountId;