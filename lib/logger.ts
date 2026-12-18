import * as Sentry from '@sentry/nextjs';

let sentryInitialized = false;

function ensureSentry() {
  if (sentryInitialized) return;
  const dsn = process.env.SENTRY_DSN;
  if (dsn) {
    Sentry.init({
      dsn,
      tracesSampleRate: 0.1,
      environment: process.env.NODE_ENV || 'development',
    });
  }
  sentryInitialized = true;
}

export type LogContext = Record<string, unknown>;

export function logInfo(event: string, context: LogContext = {}) {
  console.log(
    JSON.stringify({
      level: 'info',
      timestamp: new Date().toISOString(),
      event,
      ...context,
    })
  );
}

export function logWarn(event: string, context: LogContext = {}) {
  console.warn(
    JSON.stringify({
      level: 'warn',
      timestamp: new Date().toISOString(),
      event,
      ...context,
    })
  );
}

export function logError(event: string, error: unknown, context: LogContext = {}) {
  ensureSentry();
  const errObj =
    error instanceof Error
      ? { name: error.name, message: error.message, stack: process.env.NODE_ENV === 'production' ? undefined : error.stack }
      : { message: String(error) };

  console.error(
    JSON.stringify({
      level: 'error',
      timestamp: new Date().toISOString(),
      event,
      error: errObj,
      ...context,
    })
  );

  if (process.env.SENTRY_DSN && error instanceof Error) {
    Sentry.captureException(error, { extra: context });
  }
}
