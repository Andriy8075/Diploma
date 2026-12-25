const GREEN = '\x1b[32m'
const RESET = '\x1b[0m'

const OWN_PACKAGE_MARKERS = [
  '@mpcms/lexical',
  '@mpcms+lexical',
  'mpcms-lexical',
  '@mpcms/locale-hierarchy',
  '@mpcms+locale-hierarchy',
  'mpcms-locale-hierarchy',
  '@mpcms/plugin-translation-io',
  '@mpcms+plugin-translation-io',
  'mpcms-plugin-translation-io',
]

const normalizePathText = (value: string): string => value.replaceAll('\\', '/')

export const isOwnPackageFrame = (line: string): boolean => {
  const normalized = normalizePathText(line)
  return OWN_PACKAGE_MARKERS.some((marker) => normalized.includes(marker))
}

/**
 * Color a stack line when it is outside node_modules, or when a node_modules
 * path still belongs to one of this repo's packages.
 */
export const shouldColorStackLine = (line: string): boolean => {
  const normalized = normalizePathText(line)
  if (!normalized.includes('node_modules')) return true
  return isOwnPackageFrame(normalized)
}

export const colorOwnStackFrames = (stack: string): string =>
  stack
    .split('\n')
    .map((line) => (shouldColorStackLine(line) ? `${GREEN}${line}${RESET}` : line))
    .join('\n')

type ErrorLike = {
  stack?: unknown
  cause?: unknown
}

const colorErrorLike = (value: unknown): void => {
  if (!value || typeof value !== 'object') return

  const error = value as ErrorLike
  if (typeof error.stack === 'string') {
    error.stack = colorOwnStackFrames(error.stack)
  }
  if (error.cause) {
    colorErrorLike(error.cause)
  }
}

export const colorLogErrorStacks = (log: Record<string, unknown>): Record<string, unknown> => {
  colorErrorLike(log.err)
  colorErrorLike(log.error)
  if (typeof log.stack === 'string') {
    log.stack = colorOwnStackFrames(log.stack)
  }
  return log
}
