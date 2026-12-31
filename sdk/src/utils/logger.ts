/**
 * 分级日志：SDK 默认只向宿主控制台输出 warn/error，调试信息需显式开启。
 * 不引入第三方日志库，避免给浏览器端包增加体积与依赖。
 * @module logger
 */

/** 日志等级，从静默到最详细 */
export type LogLevel = 'silent' | 'error' | 'warn' | 'info' | 'debug';

const LEVEL_ORDER: Record<LogLevel, number> = {
  silent: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
};

export interface Logger {
  level: LogLevel;
  error(message: string, ...args: unknown[]): void;
  warn(message: string, ...args: unknown[]): void;
  info(message: string, ...args: unknown[]): void;
  debug(message: string, ...args: unknown[]): void;
}

/** 创建实例级 logger */
export function createLogger(level: LogLevel = 'warn'): Logger {
  const enabled = (target: LogLevel) => LEVEL_ORDER[level] >= LEVEL_ORDER[target];
  return {
    level,
    error: (message, ...args) => {
      if (enabled('error')) console.error(message, ...args);
    },
    warn: (message, ...args) => {
      if (enabled('warn')) console.warn(message, ...args);
    },
    info: (message, ...args) => {
      if (enabled('info')) console.info(message, ...args);
    },
    debug: (message, ...args) => {
      if (enabled('debug')) console.log(message, ...args);
    },
  };
}

let defaultLevel: LogLevel = 'warn';

/**
 * 无上下文场景（内置管道执行器、注册器兜底）使用的默认 logger。
 * 等级通过 configureSDK({ logLevel }) 调整。
 */
export const defaultLogger: Logger = {
  get level() {
    return defaultLevel;
  },
  error: (message, ...args) => {
    if (LEVEL_ORDER[defaultLevel] >= LEVEL_ORDER.error) console.error(message, ...args);
  },
  warn: (message, ...args) => {
    if (LEVEL_ORDER[defaultLevel] >= LEVEL_ORDER.warn) console.warn(message, ...args);
  },
  info: (message, ...args) => {
    if (LEVEL_ORDER[defaultLevel] >= LEVEL_ORDER.info) console.info(message, ...args);
  },
  debug: (message, ...args) => {
    if (LEVEL_ORDER[defaultLevel] >= LEVEL_ORDER.debug) console.log(message, ...args);
  },
};

/** 设置默认 logger 等级（供 configureSDK 调用） */
export function setDefaultLogLevel(level: LogLevel): void {
  defaultLevel = level;
}
