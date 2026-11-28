SELECT accountId, fullName, email, createdAt
FROM accounts
ORDER BY createdAt DESC
LIMIT 10;

WITH cuenta AS (
  SELECT accountId, fullName, email
  FROM accounts
  WHERE LOWER(email) = LOWER('demo_con_sub@example.com')
),
sub_vigente AS (
  SELECT s.subscriptionId, s.planId, pl.name AS planName, pl.maxProfiles,
         s.startsAt, s.endsAt
  FROM subscriptions s
  JOIN plans pl ON pl.planId = s.planId
  JOIN cuenta c ON c.accountId = s.accountId
  WHERE s.startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < s.endsAt
),
perfiles AS (
  SELECT profileId, name, maxAgeRating, isActive
  FROM profiles
  JOIN cuenta c ON c.accountId = profiles.accountId
  ORDER BY profileId
)
SELECT c.fullName, c.email,
       sv.planName, sv.maxProfiles, sv.startsAt, sv.endsAt,
       json_agg(json_build_object(
         'profileId', p.profileId, 'name', p.name,
         'maxAgeRating', p.maxAgeRating, 'isActive', p.isActive = 'Y'
       )) AS perfiles
FROM cuenta c
LEFT JOIN sub_vigente sv ON true
LEFT JOIN perfiles p ON true
GROUP BY c.fullName, c.email, sv.planName, sv.maxProfiles, sv.startsAt, sv.endsAt;

SELECT pay.paymentId, pay.subscriptionId, pay.paidAt, pay.amount, pay.reference,
       s.accountId, s.planId, pl.name AS planName, s.startsAt, s.endsAt
FROM payments pay
JOIN subscriptions s ON s.subscriptionId = pay.subscriptionId
JOIN plans pl ON pl.planId = s.planId
ORDER BY pay.paidAt DESC;

SELECT pl.planId, pl.name AS planName, pl.maxProfiles, COUNT(s.subscriptionId) AS vigentes
FROM subscriptions s
JOIN plans pl ON pl.planId = s.planId
WHERE s.startsAt <= CURRENT_TIMESTAMP AND CURRENT_TIMESTAMP < s.endsAt
GROUP BY pl.planId, pl.name, pl.maxProfiles
ORDER BY pl.price;

SELECT s1.accountId, s1.subscriptionId AS sub1, s2.subscriptionId AS sub2,
       s1.startsAt AS start1, s1.endsAt AS end1,
       s2.startsAt AS start2, s2.endsAt AS end2
FROM subscriptions s1
JOIN subscriptions s2
  ON s2.accountId = s1.accountId
 AND s2.subscriptionId > s1.subscriptionId
 AND tsrange(s1.startsAt, s1.endsAt, '[)') && tsrange(s2.startsAt, s2.endsAt, '[)');

SELECT s.subscriptionId, s.accountId, s.planId, s.startsAt, s.endsAt
FROM subscriptions s
LEFT JOIN payments p ON p.subscriptionId = s.subscriptionId
WHERE p.paymentId IS NULL;

SELECT p.paymentId, p.subscriptionId, p.paidAt, p.amount, p.reference
FROM payments p
LEFT JOIN subscriptions s ON s.subscriptionId = p.subscriptionId
WHERE s.subscriptionId IS NULL;

SELECT
  (SELECT COUNT(*) FROM subscriptions) AS total_subscriptions,
  (SELECT COUNT(*) FROM payments) AS total_payments,
  CASE WHEN (SELECT COUNT(*) FROM subscriptions) = (SELECT COUNT(*) FROM payments)
       THEN 'OK: IGUALES' ELSE 'ERROR: DIFERENCIA' END AS comparacion;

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