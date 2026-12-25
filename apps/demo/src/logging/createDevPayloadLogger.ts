import { Transform } from 'node:stream'
import { build } from 'pino-pretty'
import type { Config } from 'payload'

import { colorLogErrorStacks } from './colorOwnStackFrames'

const colorPinoLogLine = (line: string): string => {
  if (!line.trim()) return line

  try {
    const parsed = JSON.parse(line) as Record<string, unknown>
    return JSON.stringify(colorLogErrorStacks(parsed))
  } catch {
    return line
  }
}

/**
 * Payload pretty logger for development: keeps the usual pino-pretty format,
 * and paints stack frames from this app or its packages in green.
 */
export const createDevPayloadLogger = (): NonNullable<Config['logger']> => {
  const pretty = build({
    colorize: true,
    destination: 1,
    ignore: 'pid,hostname',
    sync: true,
    translateTime: 'SYS:HH:MM:ss',
  })

  let buffer = ''

  const colorizer = new Transform({
    transform(chunk, _encoding, callback) {
      buffer += chunk.toString()
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        this.push(`${colorPinoLogLine(line)}\n`)
      }

      callback()
    },
    flush(callback) {
      if (buffer) {
        this.push(colorPinoLogLine(buffer))
        buffer = ''
      }
      callback()
    },
  })

  colorizer.pipe(pretty)

  return {
    destination: colorizer,
    options: {},
  }
}
