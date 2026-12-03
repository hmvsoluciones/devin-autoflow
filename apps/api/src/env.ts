// Carga apps/api/.env en desarrollo; en contenedores las variables ya vienen del entorno.
try {
  (process as unknown as { loadEnvFile(path?: string): void }).loadEnvFile();
} catch {
  // sin .env
}
