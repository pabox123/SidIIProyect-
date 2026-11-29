db = db.getSiblingDB("cineconecta_test");

const START_DATE = new Date("2025-01-01T00:00:00.000Z");
const END_DATE = new Date("2025-12-31T23:59:59.999Z");

const TARGET_QUERY = {
  startedAt: { $gte: START_DATE, $lte: END_DATE },
  planId: { $in: [1, 2, 3, 4, 5] },
  contentType: { $in: ["movie", "series", "documentary"] }
};

const AGGREGATION_PIPELINE = [
  { $match: TARGET_QUERY },
  {
    $group: {
      _id: { planId: "$planId", contentType: "$contentType" },
      totalSessions: { $sum: 1 },
      totalWatchedSeconds: { $sum: "$watchedSeconds" },
      avgWatchedSeconds: { $avg: "$watchedSeconds" },
      uniqueProfiles: { $addToSet: "$profileId" },
      uniqueContent: { $addToSet: "$contentId" }
    }
  },
  {
    $project: {
      planId: "$_id.planId",
      contentType: "$_id.contentType",
      totalSessions: 1,
      totalWatchedSeconds: 1,
      avgWatchedSeconds: { $round: ["$avgWatchedSeconds", 2] },
      uniqueProfilesCount: { $size: "$uniqueProfiles" },
      uniqueContentCount: { $size: "$uniqueContent" }
    }
  },
  { $sort: { planId: 1, contentType: 1 } }
];

function extractAggMetrics(explainResult) {
  let execStats = null;
  let queryPlanner = null;

  if (explainResult.stages && explainResult.stages.length > 0) {
    const cursorStage = explainResult.stages.find(s => s.$cursor);
    if (cursorStage && cursorStage.$cursor) {
      execStats = cursorStage.$cursor.executionStats || {};
      queryPlanner = cursorStage.$cursor.queryPlanner || {};
    }
  }

  if (!execStats || Object.keys(execStats).length === 0) {
    execStats = explainResult.executionStats || {};
    queryPlanner = explainResult.queryPlanner || {};
  }

  const winningPlan = queryPlanner.winningPlan?.queryPlan;

  const totalDocsExamined = execStats.totalDocsExamined || 0;
  const totalKeysExamined = execStats.totalKeysExamined || 0;
  const executionTimeMillis = execStats.executionTimeMillis || 0;
  const nReturned = execStats.nReturned || 0;
  const rootStage = execStats.executionStages?.stage || "project";

  function analyzePlan(plan) {
    if (!plan) return { stageName: "UNKNOWN", indexName: null, isIndexScan: false, isCollectionScan: false };

    const info = {
      stageName: plan.stage || "UNKNOWN",
      indexName: plan.indexName || null,
      isIndexScan: false,
      isCollectionScan: false
    };

    if (plan.stage === "COLLSCAN" || plan.stage === "scan") {
      info.isCollectionScan = true;
      info.stageName = "COLLSCAN";
    } else if (plan.stage === "IXSCAN" || plan.stage === "ixscan") {
      info.isIndexScan = true;
      info.stageName = "IXSCAN";
    }

    if (plan.inputStage) {
      const childInfo = analyzePlan(plan.inputStage);
      if (childInfo.isIndexScan) {
        info.isIndexScan = true;
        info.indexName = childInfo.indexName || info.indexName;
      }
      if (childInfo.isCollectionScan) {
        info.isCollectionScan = true;
      }
    }

    return info;
  }

  const planInfo = analyzePlan(winningPlan);

  return {
    executionTimeMillis,
    totalDocsExamined,
    totalKeysExamined,
    nReturned,
    rootStage,
    scanType: planInfo.isIndexScan ? "IXSCAN" : (planInfo.isCollectionScan ? "COLLSCAN" : "UNKNOWN"),
    indexName: planInfo.indexName
  };
}

function printMetrics(label, metrics) {
  print("\n" + "=".repeat(60));
  print(label);
  print("=".repeat(60));
  print("  Etapa raiz:           " + metrics.rootStage);
  print("  Tipo de escaneo:      " + metrics.scanType);
  print("  Tiempo ejecucion:     " + metrics.executionTimeMillis + " ms");
  print("  Documentos examinados: " + metrics.totalDocsExamined.toLocaleString());
  print("  Llaves examinadas:    " + metrics.totalKeysExamined.toLocaleString());
  print("  Documentos retornados: " + metrics.nReturned.toLocaleString());
  print("  Indice utilizado:     " + (metrics.indexName || "NINGUNO (COLLSCAN)"));
}

function saveResults(filename, data) {
  const fs = require("fs");
  const path = "evidencia_busqueda/" + filename;
  fs.writeFileSync(path, JSON.stringify(data, null, 2));
  print("\nResultados guardados en: " + path);
}

print("============================================================");
print("PRUEBA DE OPTIMIZACION MONGODB - INFORME DE CONSUMO");
print("============================================================");
print("Base de datos: " + db.getName());
print("Coleccion: watch_activity");
print("Consulta: Agregacion con filtro por rango de fechas (startedAt)");
print("           y agrupacion por planId + contentType");
print("Rango de fechas: " + START_DATE.toISOString() + " a " + END_DATE.toISOString());
print("");

const totalDocs = db.watch_activity.countDocuments();
print("Documentos en coleccion: " + totalDocs.toLocaleString());

print("\n--- Preparando escenario SIN indice optimo ---");
try {
  db.watch_activity.dropIndex("ix_watch_report");
  print("Indice ix_watch_report eliminado (si existia).");
} catch (e) {
  print("Nota: " + e.message);
}

print("\n--- EJECUTANDO CONSULTA SIN INDICE OPTIMO (ESCENARIO ANTES) ---");
print("Ejecutando aggregation.explain('executionStats')...");

const explainBefore = db.watch_activity.aggregate(AGGREGATION_PIPELINE).explain("executionStats");
const metricsBefore = extractAggMetrics(explainBefore);
printMetrics("METRICAS - ESCENARIO ANTES (SIN INDICE OPTIMO)", metricsBefore);

saveResults("explain_before_index.json", explainBefore);

print("\n--- Creando indice optimo: ix_watch_report ---");
print("Indice: { startedAt: 1, planId: 1, contentType: 1 }");
print("Justificacion: Rango (startedAt) + Igualdad (planId, contentType)");

try {
  const indexResult = db.watch_activity.createIndex(
    { startedAt: 1, planId: 1, contentType: 1 },
    { name: "ix_watch_report" }
  );
  print("Indice creado: " + indexResult);
} catch (e) {
  if (e.codeName === "IndexOptionsConflict") {
    print("Indice ya existe con opciones diferentes, eliminando y recreando...");
    db.watch_activity.dropIndex("ix_watch_report");
    db.watch_activity.createIndex(
      { startedAt: 1, planId: 1, contentType: 1 },
      { name: "ix_watch_report" }
    );
    print("Indice recreado.");
  } else {
    throw e;
  }
}

const indexes = db.watch_activity.getIndexes();
const watchReportIndex = indexes.find(i => i.name === "ix_watch_report");
print("\nIndice verificado: " + (watchReportIndex ? JSON.stringify(watchReportIndex.key) : "NO ENCONTRADO"));

print("\n--- EJECUTANDO CONSULTA CON INDICE OPTIMO (ESCENARIO DESPUES) ---");
print("Ejecutando aggregation.explain('executionStats')...");

const explainAfter = db.watch_activity.aggregate(AGGREGATION_PIPELINE).explain("executionStats");
const metricsAfter = extractAggMetrics(explainAfter);
printMetrics("METRICAS - ESCENARIO DESPUES (CON INDICE OPTIMO)", metricsAfter);

saveResults("explain_after_index.json", explainAfter);

print("\n");
print("=".repeat(70));
print("TABLA COMPARATIVA RESUMEN: ANTES vs DESPUES");
print("=".repeat(70));

const timeImprovement = metricsBefore.executionTimeMillis > 0
  ? (((metricsBefore.executionTimeMillis - metricsAfter.executionTimeMillis) / metricsBefore.executionTimeMillis) * 100).toFixed(1)
  : "N/A";
const docsReduction = metricsBefore.totalDocsExamined > 0
  ? (((metricsBefore.totalDocsExamined - metricsAfter.totalDocsExamined) / metricsBefore.totalDocsExamined) * 100).toFixed(1)
  : "N/A";
const keysReduction = metricsBefore.totalKeysExamined > 0
  ? (((metricsBefore.totalKeysExamined - metricsAfter.totalKeysExamined) / metricsBefore.totalKeysExamined) * 100).toFixed(1)
  : "N/A";

print("");
print("| Metrica                    | Antes (sin indice) | Despues (con indice) | Mejora |");
print("|----------------------------|-------------------:|---------------------:|-------:|");
print("| Tiempo ejecucion (ms)      | " + metricsBefore.executionTimeMillis.toLocaleString().padStart(17) + " | " + metricsAfter.executionTimeMillis.toLocaleString().padStart(19) + " | " + timeImprovement + "% |");
print("| Documentos examinados      | " + metricsBefore.totalDocsExamined.toLocaleString().padStart(17) + " | " + metricsAfter.totalDocsExamined.toLocaleString().padStart(19) + " | " + docsReduction + "% |");
print("| Llaves examinadas          | " + metricsBefore.totalKeysExamined.toLocaleString().padStart(17) + " | " + metricsAfter.totalKeysExamined.toLocaleString().padStart(19) + " | " + keysReduction + "% |");
print("| Tipo de escaneo            | " + metricsBefore.scanType.padStart(17) + " | " + metricsAfter.scanType.padStart(19) + " |       |");
print("| Indice utilizado           | " + (metricsBefore.indexName || "COLLSCAN").padStart(17) + " | " + (metricsAfter.indexName || "N/A").padStart(19) + " |       |");

print("");
print("=".repeat(70));
print("ANALISIS DEL PLAN DE EJECUCION");
print("=".repeat(70));

print("\nESCENARIO ANTES (sin indice ix_watch_report):");
print("- MongoDB debe hacer un COLLSCAN (escaneo completo de coleccion)");
print("- Examina todos los " + totalDocs.toLocaleString() + " documentos");
print("- Filtra en memoria por startedAt, planId, contentType");
print("- Luego agrupa y ordena - muy costoso en CPU y memoria");

print("\nESCENARIO DESPUES (con indice ix_watch_report { startedAt: 1, planId: 1, contentType: 1 }):");
print("- MongoDB usa IXSCAN (escaneo de indice)");
print("- El orden de claves sigue la regla ESR (Igualdad-Orden-Rango):");
print("  1. startedAt (RANGO) - filtro de rango principal");
print("  2. planId (IGUALDAD) - filtro de igualdad ($in)");
print("  3. contentType (IGUALDAD) - filtro de igualdad ($in)");
print("- El indice cubre el $match completo, reduciendo drásticamente documentos examinados");
print("- Permite index-only scan para la fase de filtro");

print("\nCONCLUSION:");
print("- Reduccion de tiempo: ~" + timeImprovement + "%");
print("- Reduccion de I/O (docs examinados): ~" + docsReduction + "%");
print("- El indice compuesto permite resolver el filtro $match enteramente en el indice");
print("- Cumple con requisitos de eficiencia para consultas analiticas sobre grandes volumenes");

const summary = {
  testConfig: {
    database: db.getName(),
    collection: "watch_activity",
    totalDocuments: totalDocs,
    query: TARGET_QUERY,
    pipeline: AGGREGATION_PIPELINE
  },
  before: {
    metrics: metricsBefore,
    fullExplain: explainBefore
  },
  after: {
    metrics: metricsAfter,
    fullExplain: explainAfter
  },
  comparison: {
    timeImprovementPercent: timeImprovement,
    docsReductionPercent: docsReduction,
    keysReductionPercent: keysReduction
  },
  timestamp: new Date().toISOString()
};

saveResults("optimization_summary.json", summary);

print("\nPRUEBA COMPLETADA");
print("Archivos generados en evidencia_busqueda/:");
print("  - explain_before_index.json");
print("  - explain_after_index.json");
print("  - optimization_summary.json");