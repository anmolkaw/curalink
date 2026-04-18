type LogLevel = 'INFO' | 'WARN' | 'ERROR';

const formatLog = (level: LogLevel, message: string, context?: unknown): string => {
  const base = `[${new Date().toISOString()}] [${level}] ${message}`;
  if (context === undefined) {
    return base;
  }

  return `${base} ${JSON.stringify(context)}`;
};

export const logger = {
  info(message: string, context?: unknown): void {
    console.log(formatLog('INFO', message, context));
  },
  warn(message: string, context?: unknown): void {
    console.warn(formatLog('WARN', message, context));
  },
  error(message: string, context?: unknown): void {
    console.error(formatLog('ERROR', message, context));
  },
};
