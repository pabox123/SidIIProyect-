# B-04 — Explicación oral: integración entre las dos bases e índices (3 minutos)

Expone: Juan Diego Balanta. Ritmo de referencia: ~130 palabras por minuto. Los tiempos son
acumulados. Lo que va entre corchetes es lo que se muestra en pantalla.

---

## 0:00 – 0:20 · Idea central

"CineConecta usa dos motores y cada uno guarda lo que mejor sabe guardar. PostgreSQL es la
fuente de verdad de cuentas, perfiles, planes, suscripciones y pagos. MongoDB guarda el
catálogo, Mi lista, las sesiones de reproducción y los administradores. Entre las dos bases
solo viajan identificadores: `accountId`, `profileId`, `planId` y `subscriptionId`. No hay
datos duplicados que se puedan desincronizar."

## 0:20 – 1:20 · Cómo se integran en una reproducción

[Mostrar `sql/03_consulta_verificacion_reproduccion.sql` y `playback.service.ts`]

"Cuando un perfil le da *Reproducir*, el backend hace tres pasos en orden:

1. **PostgreSQL**: con el `accountId` que sale del token, nunca de la petición, verifica que el
   perfil sea de esa cuenta, esté activo y que haya una suscripción vigente en este instante,
   con el intervalo semiabierto `startsAt <= ahora < endsAt`. De ahí obtiene la clasificación
   máxima del perfil y el plan vigente.
2. **MongoDB**: verifica que el contenido esté publicado, que su clasificación no supere la del
   perfil y, si es serie, que el episodio exista.
3. Solo si los dos pasos pasan, crea la sesión en `watch_activity` copiando el `planId` y el
   `subscriptionId` de ese momento.

Ese orden importa: se escribe en Mongo al final, así que si PostgreSQL rechaza, no queda nada
a medias. Copiar el plan en la sesión es el patrón de referencia extendida: el informe de
consumo agrupa por el plan que tenía el usuario cuando vio el contenido, aunque después cambie
de plan, y sin consultar PostgreSQL sesión por sesión. El `_id` de la sesión lo genera la
aplicación, de modo que un reintento no duplica la sesión."

## 1:20 – 1:40 · Qué pasa si una base falla

"No hay transacciones distribuidas. Si MongoDB no responde, la API devuelve un 503 controlado
que dice qué base falló; la contratación y el informe de ingresos siguen funcionando porque
solo usan PostgreSQL. El informe de consumo es el único que combina las dos: agrega en MongoDB
y trae de PostgreSQL el nombre de cada plan."

## 1:40 – 2:45 · Índices: por qué existen y qué mostraron las mediciones

[Mostrar `evidencia_indices/resultados.md` y `docs/K-06_optimizacion_mongodb.md`]

"Cada índice nace de una consulta real de la aplicación, y lo medimos con volumen.

En **PostgreSQL**, con 150 mil cuentas y 1,9 millones de suscripciones y de pagos:
- `ix_subs_account_start (accountId, startsAt DESC)` atiende la verificación de reproducción,
  la consulta que más se ejecuta. Pasó de 0,62 a 0,10 ms de mediana, unas 6 veces más rápido,
  frente a usar solo el índice GiST de la restricción de no superposición.
- `ix_payments_paidat` sirve al informe de ingresos. En un mes mejora cerca de 15 %; en un año
  casi nada, porque el costo está en el join y el ordenamiento. Lo decimos tal cual: un índice
  no arregla una consulta analítica que lee el 20 % de la tabla.

En **MongoDB**, con 60 mil sesiones y 250 mil elementos de listas:
- *Continuar viendo* usa `ix_watch_profile_recent`: pasó de examinar 60 mil documentos a 2.
- *Mi lista* pasó de 683 ms a menos de 1 ms.
- El informe de consumo usa `ix_watch_report (startedAt, planId, contentType)`: el rango de
  fechas acota las sesiones y el plan y el tipo son las claves por las que se agrupa. Pasó de
  160 a 25 ms.
- La búsqueda por título usa `titleTokens`, un arreglo de palabras normalizadas sin tildes ni
  mayúsculas, con el índice `ix_catalog_title_tokens`. Así 'ult est' encuentra *La última
  estación* usando el índice, cosa que la búsqueda `$text` no permitía porque solo encuentra
  palabras completas."

## 2:45 – 3:00 · Cierre

"Resumen: las reglas que exigen atomicidad y consistencia viven en PostgreSQL, lo flexible y de
alto volumen vive en MongoDB, la aplicación las une con identificadores verificados en el
servidor, y cada índice está justificado por una consulta y respaldado por una medición."

---

## Si preguntan

- **¿Por qué no un `JOIN` entre bases?** No existe entre motores distintos; por eso la
  verificación se hace en la aplicación, en un orden que no deja estados parciales.
- **¿Qué pasa si se borra una cuenta en PostgreSQL?** Las cuentas no se borran; los perfiles se
  desactivan y conservan su actividad en MongoDB.
- **¿Cómo se mantiene la referencia a un contenido retirado en Mi lista?** El contenido nunca se
  borra, solo cambia a `withdrawn`; la lista lo muestra como "No disponible".
- **¿Un índice siempre ayuda?** No: cuesta espacio y escrituras. Por eso medimos antes y después,
  y reportamos el caso del informe anual donde casi no mejora.
