export function buildCorsOptions() {
  const originsStr = process.env.ALLOWED_ORIGINS ?? 'http://localhost:5000';
  const allowedOrigins = originsStr.split(',').map(o => o.trim()).filter(Boolean);

  return {
    origin: (origin, callback) => {
      // Allow same-origin requests (null/undefined origin) — D-13
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin ${origin} not allowed`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type'],
  };
}
