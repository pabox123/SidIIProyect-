# Bitácora de IA — E-04: Guion Oral de Seguridad (3 Minutos) para Sustentación

**Fecha:** 2026-11-29  
**Tarea:** E-04 — Preparar la explicación oral de seguridad (3 minutos) respaldada en la implementación real del repositorio, demo en vivo de 30 segundos y banco de preguntas difíciles para la sustentación de CineConecta.  
**Rama:** `integracion`

---

## (a) Archivos reales inspeccionados como fuente de verdad
- `backend/src/modules/auth/auth.service.ts` y `auth.controller.ts` (`bcryptjs`, `BCRYPT_ROUNDS` configurable 4–14 con defecto 10, error genérico `401`, exclusión de `passwordHash`, ausencia de endpoint público de registro admin).
- `backend/src/common/auth/auth-common.module.ts` (`JWT_SECRET` obligatorio sin fallback).
- `backend/src/common/auth/auth.guards.ts` (`ClientAuthGuard`, `AdminAuthGuard` con revalidación en vivo de `isActive` y `liveRoles` en MongoDB).
- `backend/src/common/auth/ownership.guards.ts` y `backend/src/common/access/profile-access.service.ts` (`AccountOwnershipGuard`, `ProfileOwnershipGuard` y verificación en PostgreSQL de pertenencia de `profileId` contra `accountId` del JWT).
- `backend/src/main.ts` (`Helmet`, `CORS`, `ValidationPipe` con `whitelist` y `forbidNonWhitelisted`).
- `sql/01_postgresql_ddl.sql` (`ck_accounts_hash`, roles `cineconecta_owner`, `cineconecta_app`, `cineconecta_user`, sin `DELETE`/`TRUNCATE`, funciones `SECURITY DEFINER` con `SET search_path = public, pg_temp`).
- `mongodb/04_create_collections_and_indexes.js`, `mongodb/05_datos_sinteticos.js` y `mongodb/06_usuario_aplicacion.js` (`$jsonSchema` `minLength: 60` en `admin_users`, carga por script y rol `cineconecta_app_role` con `['find', 'update']` sobre `admin_users`, sin `insert`/`remove`).
- `docs/B-06_guion_sustentacion.md` (alineación de tono y no repetición con Miguel, Krystal y Balanta).

---

## (b) Entregable generado (`docs/E04_Guion_Seguridad_3min.md`)
1. **Guion hablado cronometrado (`419` palabras verificadas con script, ~3:00 min a 140 ppm):**
   - `0:00–0:45` Protección de contraseñas y secretos (`109` palabras).
   - `0:45–1:30` Separación de dominios y aprovisionamiento de administradores por script (`117` palabras).
   - `1:30–2:25` Autorización siempre en el servidor y prevención IDOR (`110` palabras).
   - `2:25–3:00` Privilegios mínimos en PostgreSQL y MongoDB (`83` palabras).
2. **Demo rápida de 30 s:** 2 opciones listas (UI con `reportes@cineconecta.example` → `403` en `/admin/catalog`, y comandos PowerShell/`curl.exe` con JWT de cliente → `403` en `/api/admin/catalog` y en `PATCH /api/account/profiles/2/deactivate`).
3. **Banco de 6 preguntas difíciles con respuestas cortas y técnicas** más índice de archivos clave para abrir durante la defensa.
