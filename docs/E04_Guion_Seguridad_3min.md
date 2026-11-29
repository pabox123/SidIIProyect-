# E-04 — Guion Oral de Seguridad (3 Minutos) — Sustentación CineConecta

**Responsable:** Edwar  
**Duración objetivo:** 3 minutos exactos (419 palabras habladas a ritmo natural de ~140 palabras/min)  
**Alineación con el equipo (`docs/B-06_guion_sustentacion.md`):** Este bloque cubre exclusivamente la seguridad transversal (hashes, separación de dominios, guards en servidor y privilegios mínimos en BD), sin solapar la concurrencia de Miguel (`M-06`), el diseño polimórfico/índices de Krystal (`K-01`/`K-06`) ni el recorrido funcional/informes de Balanta (`B-01`–`B-05`).

---

## 1. Guion Hablado Cronometrado (3:00 min)

### 0:00 – 0:45 | Protección de contraseñas y secretos
> En CineConecta diseñamos la seguridad bajo el principio de defensa en profundidad, empezando por las contraseñas y los secretos. Nunca almacenamos claves en texto plano: usamos `bcryptjs` con *salt* aleatorio único por usuario y un factor de costo configurable desde `.env` mediante `BCRYPT_ROUNDS`, con valor por defecto de diez rondas. Además, impusimos una barrera física en ambos motores: un `CHECK` de longitud mínima de sesenta caracteres en PostgreSQL y la misma regla en el `$jsonSchema` de MongoDB. Ningún endpoint retorna jamás `passwordHash`, y ante fallos de acceso devolvemos un `401` genérico para evitar enumeración de correos. Finalmente, el repositorio no contiene credenciales y `AuthCommonModule` exige `JWT_SECRET` sin respaldo inseguro.

### 0:45 – 1:30 | Separación de dominios y por qué los administradores se cargan por script y no por la UI
> El segundo pilar es separar estrictamente clientes y administradores. Las cuentas de clientes viven en PostgreSQL porque se relacionan con planes, pagos y perfiles; en cambio, los administradores residen en `admin_users` en MongoDB, sin suscripciones ni perfiles de visualización. Por diseño, el registro público de la interfaz y `POST /api/auth/register` únicamente crean clientes: no existe registro de administradores por la UI. Esto elimina riesgos de escalación de privilegios o *mass assignment* y reduce la superficie de ataque. El alta administrativa se realiza fuera de banda mediante script o DBA con roles granulares: `catalog_admin` para gestionar contenidos y `report_viewer` solo para consultar informes. Incluso el usuario de la aplicación en MongoDB carece de permiso de inserción sobre `admin_users`.

### 1:30 – 2:25 | Autorización siempre en el servidor (nunca confiar en el frontend)
> Tercero: nunca confiamos en el frontend. Aunque React oculta botones según el rol, toda autorización se valida en NestJS. Emitimos JWT tipados con `kind: 'client'` o `kind: 'admin'`. `ClientAuthGuard` restringe rutas de cliente y `AdminAuthGuard` bloquea tokens de cliente con `403`, pero además revalida en vivo contra MongoDB en cada petición que el administrador siga activo y conserve el rol requerido, permitiendo revocación inmediata. Contra ataques IDOR, el `accountId` siempre proviene del token verificado, nunca del cuerpo ni de la URL; y `ProfileOwnershipGuard` junto con `ProfileAccessService` confirman en PostgreSQL que el `profileId` pertenezca a esa cuenta antes de tocar MongoDB. Complementamos con `Helmet`, `CORS` restringido, `ValidationPipe` estricto y SQL parametrizado.

### 2:25 – 3:00 | Privilegios mínimos en bases de datos
> Por último, el backend jamás se conecta como superusuario ni propietario del esquema. En PostgreSQL separamos `cineconecta_owner`, sin inicio de sesión y exclusivo para DDL, del usuario de ejecución `cineconecta_user`, que hereda `cineconecta_app`: no tiene `DELETE` ni `TRUNCATE` en ninguna tabla para proteger el historial financiero y de perfiles, y solo posee `EXECUTE` sobre funciones `SECURITY DEFINER` acotadas con `search_path` fijo. En MongoDB, `cineconecta_app_role` asigna permisos mínimos colección por colección, habilitando borrado únicamente en `user_lists`. Así garantizamos trazabilidad y contención ante cualquier fallo.

---

## 2. Demo Rápida Sugerida (30 segundos, si la profesora pide verlo en vivo)

### Opción A — En el navegador (15 s: rol administrativo insuficiente)
1. Abrir `http://localhost:5173/login`, elegir la pestaña **Administradores** e ingresar con `reportes@cineconecta.example` / `Demo2026!` (rol exclusivo `report_viewer`).
2. Mostrar que solo aparece **Informes** en la barra superior y que carga `/admin/reports`.
3. Escribir manualmente `http://localhost:5173/admin/catalog` (o invocar `GET /api/admin/catalog` en consola): el servidor bloquea la operación con **`403 Forbidden`** (*"Necesita uno de estos roles: catalog_admin"*).

### Opción B — En terminal PowerShell (15 s: cliente intentando ruta admin e IDOR sobre perfil ajeno)
```powershell
# 1. Obtener JWT de cliente (Ana, cuenta 1)
$tok = (Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"email":"ana.garcia@example.com","password":"Demo2026!"}').accessToken

# 2. Cliente intentando listar catálogo administrativo -> 403 Forbidden
curl.exe -i -H "Authorization: Bearer $tok" http://localhost:3000/api/admin/catalog

# 3. Cliente (cuenta 1) intentando desactivar perfil 2 (pertenece a cuenta 2) -> 403 Forbidden (IDOR bloqueado)
curl.exe -i -X PATCH -H "Authorization: Bearer $tok" http://localhost:3000/api/account/profiles/2/deactivate
```

---

## 3. Banco de 6 Preguntas Difíciles y Respuestas Precisas

1. **¿Qué pasa si desactivan a un administrador (`isActive: false`) o le quitan el rol `catalog_admin` mientras su JWT de 8 horas sigue vigente?**  
   **Respuesta:** El bloqueo es inmediato. En cada solicitud protegida, `AdminAuthGuard` (`backend/src/common/auth/auth.guards.ts`) consulta `admin_users` en MongoDB por `_id` y valida en vivo `isActive === true` y los `liveRoles` actuales de la base, ignorando roles obsoletos del token (`401` si fue desactivado, `403` si perdió el rol).

2. **¿Por qué no usaron el mismo usuario `neondb_owner` o `postgres` si igual el código lo controla el equipo?**  
   **Respuesta:** Por principio de menor privilegio y contención de impacto. Si existiera un bug o inyección en la aplicación, `cineconecta_user` tiene `DELETE = false` y `TRUNCATE = false` en las 5 tablas (`42501 permission denied`), impidiendo borrar pagos, suscripciones o perfiles históricos, y solo eleva permisos de forma acotada mediante funciones `SECURITY DEFINER` con `SET search_path = public, pg_temp`.

3. **¿Qué impide que un cliente manipule el `profileId` en la URL o en el JSON para leer "Mi lista", reproducir o desactivar un perfil de otra cuenta (ataque IDOR)?**  
   **Respuesta:** El `accountId` nunca se acepta del cuerpo ni de la URL: siempre sale de `request.client` del JWT verificado. Luego, `ProfileOwnershipGuard` y `ProfileAccessService` consultan `profiles` en PostgreSQL comprobando `profileId` contra ese `accountId` antes de tocar MongoDB; si el perfil pertenece a otro titular, el servidor rechaza con `403`/`404`.

4. **¿Por qué usaron `bcryptjs` y no un hash rápido como SHA-256?**  
   **Respuesta:** SHA-256 está diseñado para ser rápido y permite miles de millones de intentos por segundo en GPU, además de no incluir *salt* por defecto (vulnerable a *rainbow tables*). `bcryptjs` es adaptativo (lento intencionalmente según `BCRYPT_ROUNDS=10`) e incorpora un *salt* criptográfico aleatorio único por contraseña dentro del hash de 60 caracteres.

5. **¿Qué impide que un atacante cree un usuario administrador usando Postman o explotando la conexión de la aplicación a MongoDB?**  
   **Respuesta:** Dos barreras independientes. A nivel de API no existe ningún endpoint de registro administrativo (`POST /api/auth/register` solo inserta en `accounts` de PostgreSQL con `kind: 'client'`). Y a nivel de base de datos, el rol `cineconecta_app_role` (`mongodb/06_usuario_aplicacion.js`) solo otorga `['find', 'update']` sobre `admin_users` (para autenticar y actualizar `lastLoginAt`), sin permiso de `insert` ni `remove`.

6. **¿Por qué guardan el JWT en `sessionStorage` enviándolo en `Authorization: Bearer` y cómo mitigan riesgos en el cliente?**  
   **Respuesta:** Al usar `sessionStorage` la sesión se borra al cerrar la pestaña (más seguro en equipos compartidos), y al enviar el token por cabecera `Bearer` en lugar de cookies automáticas evitamos ataques CSRF. Para reducir el riesgo de XSS endurecimos las cabeceras HTTP con `Helmet`, aplicamos `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`), sanitizamos fórmulas en CSV y aprovechamos el escapado nativo de React.

---

## 4. Referencia Rápida de Archivos (por si piden abrir código)
- Hash `bcryptjs`, `BCRYPT_ROUNDS` y error genérico `401`: `backend/src/modules/auth/auth.service.ts`
- `JWT_SECRET` obligatorio sin fallback: `backend/src/common/auth/auth-common.module.ts`
- Guards `ClientAuthGuard` y `AdminAuthGuard` (revalidación en vivo): `backend/src/common/auth/auth.guards.ts`
- Prevención IDOR (`AccountOwnershipGuard`, `ProfileOwnershipGuard`, `ProfileAccessService`): `backend/src/common/auth/ownership.guards.ts` y `backend/src/common/access/profile-access.service.ts`
- Hardening HTTP (`Helmet`, `CORS`, `ValidationPipe`): `backend/src/main.ts`
- Roles y `GRANT` mínimos PostgreSQL: `sql/01_postgresql_ddl.sql` (líneas 262–324)
- `$jsonSchema` de `admin_users`, carga por script y rol mínimo MongoDB: `mongodb/04_create_collections_and_indexes.js`, `mongodb/05_datos_sinteticos.js` y `mongodb/06_usuario_aplicacion.js`
