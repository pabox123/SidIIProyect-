db = db.getSiblingDB("cineconecta_test");

const TARGET_DOCS = 100000;
const BATCH_SIZE = 5000;
const PLAN_IDS = [1, 2, 3, 4, 5];
const CONTENT_TYPES = ["movie", "series", "documentary"];
const STATUSES = ["open", "paused", "closed"];
const COMPLETION_REASONS = ["manual", "threshold_90"];

const NOW = new Date();
const ONE_YEAR_AGO = new Date(NOW.getTime() - 365 * 24 * 60 * 60 * 1000);

const CONTENT_IDS = {
  movie: Array.from({ length: 500 }, (_, i) => `mov_${String(100000 + i).padStart(6, '0')}`),
  series: Array.from({ length: 300 }, (_, i) => `ser_${String(100000 + i).padStart(6, '0')}`),
  documentary: Array.from({ length: 200 }, (_, i) => `doc_${String(100000 + i).padStart(6, '0')}`)
};

const EPISODE_IDS = Array.from({ length: 5000 }, (_, i) => `epi_${String(100000 + i).padStart(6, '0')}`);

function randomDateInLastYear() {
  const randomMs = Math.random() * (NOW.getTime() - ONE_YEAR_AGO.getTime());
  return new Date(ONE_YEAR_AGO.getTime() + randomMs);
}

function generatePlaySegments(durationSeconds, watchedSeconds) {
  const segments = [];
  let remaining = watchedSeconds;
  let position = 0;

  const numSegments = Math.floor(Math.random() * 4) + 1;

  for (let i = 0; i < numSegments && remaining > 0; i++) {
    const segmentLength = Math.min(
      Math.floor(Math.random() * 1800) + 60,
      remaining
    );

    if (segmentLength <= 0) break;

    segments.push({
      from: position,
      to: position + segmentLength
    });

    position += segmentLength + Math.floor(Math.random() * 300);
    remaining -= segmentLength;
  }

  return segments.length > 0 ? segments : [{ from: 0, to: Math.min(60, watchedSeconds) }];
}

function generateWatchActivityDoc(accountId, profileId) {
  const contentType = CONTENT_TYPES[Math.floor(Math.random() * CONTENT_TYPES.length)];
  const contentId = CONTENT_IDS[contentType][Math.floor(Math.random() * CONTENT_IDS[contentType].length)];
  const planId = PLAN_IDS[Math.floor(Math.random() * PLAN_IDS.length)];
  const subscriptionId = 1000 + Math.floor(Math.random() * 10000);

  const startedAt = randomDateInLastYear();
  const durationSeconds = Math.floor(Math.random() * 7200) + 600;
  const watchedPercentage = Math.random();
  const watchedSeconds = Math.floor(durationSeconds * watchedPercentage);
  const lastPositionSeconds = Math.floor(watchedSeconds * (0.8 + Math.random() * 0.2));

  const status = watchedPercentage >= 0.9 ? "closed" : STATUSES[Math.floor(Math.random() * STATUSES.length)];
  const completed = watchedPercentage >= 0.9;
  const completionReason = completed ? COMPLETION_REASONS[Math.floor(Math.random() * COMPLETION_REASONS.length)] : null;

  const endedAt = completed ? new Date(startedAt.getTime() + durationSeconds * 1000) : null;
  const lastActivityAt = new Date(startedAt.getTime() + Math.random() * durationSeconds * 1000);

  const doc = {
    accountId,
    profileId,
    contentId,
    contentType,
    planId,
    subscriptionId,
    startedAt,
    lastActivityAt,
    durationSeconds,
    watchedSeconds,
    lastPositionSeconds,
    playSegments: generatePlaySegments(durationSeconds, watchedSeconds),
    status,
    completed,
    schemaVersion: 1,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  if (contentType === "series") {
    doc.episodeId = EPISODE_IDS[Math.floor(Math.random() * EPISODE_IDS.length)];
    doc.seasonNumber = Math.floor(Math.random() * 5) + 1;
    doc.episodeNumber = Math.floor(Math.random() * 12) + 1;
  }

  if (completed) {
    doc.endedAt = endedAt;
    doc.completionReason = completionReason;
  }

  return doc;
}

print("============================================================");
print("POBLACION DE DATOS PARA PRUEBAS DE OPTIMIZACION MONGODB");
print("============================================================");
print("Base de datos: " + db.getName());
print("Objetivo: " + TARGET_DOCS.toLocaleString() + " documentos en watch_activity");
print("Tamaño de lote: " + BATCH_SIZE.toLocaleString());
print("");

print("Limpiando coleccion watch_activity existente...");
try {
  db.watch_activity.drop();
  print("Coleccion eliminada.");
} catch (e) {
  print("La coleccion no existia, continuando...");
}

print("\nCreando coleccion watch_activity con validacion...");
try {
  db.createCollection("watch_activity", {
    validationLevel: "strict",
    validationAction: "error",
    validator: {
      $jsonSchema: {
        bsonType: "object",
        required: [
          "accountId", "profileId", "contentId", "contentType", "planId",
          "subscriptionId", "startedAt", "lastActivityAt", "durationSeconds",
          "watchedSeconds", "lastPositionSeconds", "playSegments", "status", "completed"
        ],
        properties: {
          _id: { bsonType: "objectId" },
          accountId: { bsonType: "int", minimum: 1 },
          profileId: { bsonType: "int", minimum: 1 },
          contentId: { bsonType: "string", pattern: "^(mov|ser|doc)_[0-9]{6,}$" },
          contentType: { enum: ["movie", "series", "documentary"] },
          episodeId: { bsonType: "string", pattern: "^epi_[0-9]{6,}$" },
          seasonNumber: { bsonType: "int", minimum: 1 },
          episodeNumber: { bsonType: "int", minimum: 1 },
          planId: { bsonType: "int", minimum: 1 },
          subscriptionId: { bsonType: "int", minimum: 1 },
          startedAt: { bsonType: "date" },
          endedAt: { bsonType: "date" },
          lastActivityAt: { bsonType: "date" },
          durationSeconds: { bsonType: ["int", "long", "double"], minimum: 1 },
          watchedSeconds: { bsonType: ["int", "long", "double"], minimum: 0 },
          lastPositionSeconds: { bsonType: ["int", "long", "double"], minimum: 0 },
          playSegments: {
            bsonType: "array",
            items: {
              bsonType: "object",
              required: ["from", "to"],
              properties: {
                from: { bsonType: ["int", "long", "double"], minimum: 0 },
                to: { bsonType: ["int", "long", "double"], minimum: 0 }
              }
            }
          },
          status: { enum: ["open", "paused", "closed"] },
          completed: { bsonType: "bool" },
          completionReason: { enum: ["manual", "threshold_90"] }
        },
        oneOf: [
          {
            properties: { contentType: { enum: ["movie", "documentary"] } },
            not: { required: ["episodeId", "seasonNumber", "episodeNumber"] }
          },
          {
            properties: { contentType: { enum: ["series"] } },
            required: ["episodeId", "seasonNumber", "episodeNumber"]
          }
        ]
      }
    }
  });
  print("Coleccion watch_activity creada con validacion.");
} catch (e) {
  if (e.codeName !== "NamespaceExists") {
    throw e;
  }
  print("Coleccion watch_activity ya existe.");
}

print("\nIniciando poblacion de datos...");
print("============================================================");

let totalInserted = 0;
const startTime = Date.now();
const numBatches = Math.ceil(TARGET_DOCS / BATCH_SIZE);

for (let batch = 0; batch < numBatches; batch++) {
  const currentBatchSize = Math.min(BATCH_SIZE, TARGET_DOCS - totalInserted);
  const bulkOps = [];

  for (let i = 0; i < currentBatchSize; i++) {
    const accountId = Math.floor(Math.random() * 5000) + 1;
    const profileId = Math.floor(Math.random() * 3) + 1;

    bulkOps.push({
      insertOne: {
        document: generateWatchActivityDoc(accountId, profileId)
      }
    });
  }

  const result = db.watch_activity.bulkWrite(bulkOps, { ordered: false });
  totalInserted += result.insertedCount;

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  const rate = (totalInserted / elapsed).toFixed(0);
  const progress = ((totalInserted / TARGET_DOCS) * 100).toFixed(1);

  const barLength = 40;
  const filled = Math.floor((progress / 100) * barLength);
  const bar = "=".repeat(filled) + "-".repeat(barLength - filled);

  print("[" + bar + "] " + progress + "% | " + totalInserted.toLocaleString() + "/" + TARGET_DOCS.toLocaleString() + " | " + rate + " docs/s | " + elapsed + "s");
}

const finalCount = db.watch_activity.countDocuments();
const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);

print("\n============================================================");
print("POBLACION COMPLETADA");
print("============================================================");
print("Documentos insertados: " + finalCount.toLocaleString());
print("Tiempo total: " + totalTime + "s");
print("Promedio: " + (finalCount / totalTime).toFixed(0) + " docs/s");

print("\n--- Distribucion por contentType ---");
const contentTypeStats = db.watch_activity.aggregate([
  { $group: { _id: "$contentType", count: { $sum: 1 } } },
  { $sort: { count: -1 } }
]).toArray();
contentTypeStats.forEach(s => print("  " + s._id + ": " + s.count.toLocaleString()));

print("\n--- Distribucion por planId ---");
const planStats = db.watch_activity.aggregate([
  { $group: { _id: "$planId", count: { $sum: 1 } } },
  { $sort: { _id: 1 } }
]).toArray();
planStats.forEach(s => print("  Plan " + s._id + ": " + s.count.toLocaleString()));

print("\n--- Rango de fechas (startedAt) ---");
const dateRange = db.watch_activity.aggregate([
  { $group: { _id: null, min: { $min: "$startedAt" }, max: { $max: "$startedAt" } } }
]).toArray();
if (dateRange.length > 0) {
  print("  Desde: " + dateRange[0].min);
  print("  Hasta: " + dateRange[0].max);
}

print("\n--- Distribucion por status ---");
const statusStats = db.watch_activity.aggregate([
  { $group: { _id: "$status", count: { $sum: 1 } } },
  { $sort: { count: -1 } }
]).toArray();
statusStats.forEach(s => print("  " + s._id + ": " + s.count.toLocaleString()));

print("\nPoblacion completada exitosamente!");
print("Ahora puedes ejecutar: mongosh cineconecta_test 05_ejecucion_optimizacion.js");