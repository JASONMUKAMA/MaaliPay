import client from 'prom-client';

// Collect default metrics (process, event-loop, memory)
client.collectDefaultMetrics();

// Custom counters (example)
export const httpRequestCounter = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'code']
});

export function metricsMiddleware() {
  return async function metricsHandler(req, res) {
    res.set('Content-Type', client.register.contentType);
    res.end(await client.register.metrics());
  };
}

export function observeResponseMetrics(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    try {
      httpRequestCounter.inc({ method: req.method, route: req.path, code: String(res.statusCode) });
    } catch (_) {}
  });
  next();
}


