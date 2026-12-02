#!/usr/bin/env node
import { writeFileSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'

import { renderLocalizationSnippet } from './init.js'

const [command] = process.argv.slice(2)

function printHelp(): void {
  console.log(`MPCMS CLI

Usage:
  mpcms init [--out path]

Commands:
  init   Write a Payload localization snippet (uk/en/de/pl) for MPCMS
`)
}

async function main(): Promise<void> {
  if (!command || command === '-h' || command === '--help') {
    printHelp()
    return
  }

  if (command === 'init') {
    const outIdx = process.argv.indexOf('--out')
    const out =
      outIdx >= 0 && process.argv[outIdx + 1]
        ? process.argv[outIdx + 1]
        : path.join(process.cwd(), 'mpcms.localization.ts')

    const dir = path.dirname(out)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

    writeFileSync(out, renderLocalizationSnippet(), 'utf8')
    console.log(`Wrote localization snippet to ${out}`)
    console.log('Import `mpcmsLocalization` into your payload.config.ts localization field.')
    return
  }

  console.error(`Unknown command: ${command}`)
  printHelp()
  process.exitCode = 1
}

main()
