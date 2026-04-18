export function buildCorsOptions() {
  const originsStr = process.env.ALLOWED_ORIGINS ?? 'http://localhost:5000';
  const allowedOrigins = originsStr.split(',').map(o => o.trim()).filter(Boolean);

  // P-FE-2: Vite dev server (:5173) needs access to the backend (:5000) in development.
  // Add ONLY when NODE_ENV !== 'production' so production deployments stay locked down.
  if (process.env.NODE_ENV !== 'production') {
    const devOrigin = 'http://localhost:5173';
    if (!allowedOrigins.includes(devOrigin)) {
      allowedOrigins.push(devOrigin);
    }
  }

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
