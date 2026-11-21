const predictionService = require("../services/prediction.service");

// GET /health -> Comprueba que el servicio está en funcionamiento
function getHealth(req, res) {
  res.status(200).json({
    status: "ok",
    service: "prediction-service"
  });
}

// GET /ready -> Comprueba si el modelo ONNX está cargado en memoria
function getReady(req, res) {
  if (predictionService.isModelReady()) {
    return res.status(200).json({
      ready: true,
      modelVersion: "v1.0"
    });
  }

  return res.status(503).json({
    ready: false,
    modelVersion: "v1.0",
    message: "Model is not ready"
  });
}

// GET /features -> Devuelve los campos de entrada
function getFeatures(req, res) {
  res.status(200).json({
    features: predictionService.getFeatures()
  });
}

// POST /predictions -> Valida, normaliza, predice, guarda en MongoDB y devuelve 201
async function predict(req, res) {
  try {
    const { features, meta = {} } = req.body || {};

    // Medir latencia de inferencia
    const startTime = performance.now();
    const prediccion = await predictionService.predict(features);
    const latencyMs = Number((performance.now() - startTime).toFixed(3));

    // Guardar en MongoDB con sus metadatos
    const dataToSave = {
      dataId: meta.dataId || null,
      features,
      prediction: prediccion,
      featureCount: meta.featureCount || features.length,
      source: meta.source || "unknown",
      latencyMs
    };

    const savedRecord = await predictionService.savePrediction(dataToSave);

    // Respuesta 201 Created según contrato
    res.status(201).json({
      predictionId: savedRecord._id,
      prediction: savedRecord.prediction,
      timestamp: savedRecord.createdAt,
      latencyMs: savedRecord.latencyMs
    });
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).json({
      error:
        error.status === 400
          ? error.message
          : error.status === 503
          ? "Model is not ready"
          : "Error al ejecutar la predicción"
    });
  }
}

module.exports = {
  getHealth,
  getReady,
  getFeatures,
  predict
};