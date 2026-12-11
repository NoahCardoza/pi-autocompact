// /autocompact <size>  : start auto-compaction when the context reaches <size> tokens (e.g. 50k, 200k, 1m)
// /autocompact         : show the current setting for the active model
// /autocompact reset   : remove this model's override (back to the default reserve)
//
// Pi decides by: contextTokens > contextWindow - reserveTokens. This writes
// compaction.modelOverrides["provider/modelId"].reserveTokens = contextWindow - size
// into ~/.pi/agent/settings.json, so the number you type is the window you want.
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const SETTINGS = join(homedir(), '.pi', 'agent', 'settings.json')

function parseSize(text: string): number | null {
  const m = /^(\d+(?:\.\d+)?)\s*([km]?)$/i.exec(text.trim())
  if (!m) return null
  const mult = m[2].toLowerCase() === 'm' ? 1_000_000 : m[2].toLowerCase() === 'k' ? 1000 : 1
  return Math.round(Number(m[1]) * mult)
}

function load(): any {
  try {
    return JSON.parse(readFileSync(SETTINGS, 'utf8'))
  } catch {
    return {}
  }
}

function save(data: any): void {
  const tmp = `${SETTINGS}.tmp-${process.pid}`
  writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 })
  renameSync(tmp, SETTINGS)
}

export default function (pi: any) {
  pi.registerCommand('autocompact', {
    description: 'Set where auto-compaction starts for this model, e.g. /autocompact 50k',
    handler: async (args: string, ctx: any) => {
      const model = ctx.model
      if (!model) return ctx.ui.notify('No active model.', 'error')
      const windowSize: number | undefined = model.contextWindow
      const key = `${model.provider}/${model.id}`
      const settings = load()
      const overrides = settings.compaction?.modelOverrides ?? {}
      const arg = (args ?? '').trim()

      if (arg === '') {
        const reserve = overrides[key]?.reserveTokens ?? settings.compaction?.reserveTokens ?? 16384
        const at = windowSize ? windowSize - reserve : null
        return ctx.ui.notify(
          `${key}: window ${windowSize ?? 'unknown'}, reserve ${reserve}` +
            (at !== null ? `, compacts at ~${at} tokens` : '') +
            (overrides[key] ? ' (override)' : ' (default)'),
          'info'
        )
      }

      if (arg === 'reset') {
        if (overrides[key]) {
          delete overrides[key].reserveTokens
          if (Object.keys(overrides[key]).length === 0) delete overrides[key]
          if (Object.keys(overrides).length === 0) delete settings.compaction.modelOverrides
          save(settings)
        }
        return ctx.ui.notify(`Reset compaction override for ${key}. Run /reload if it does not apply.`, 'info')
      }

      const size = parseSize(arg)
      if (size === null) return ctx.ui.notify('Use a size like 50k, 200k or 1m.', 'error')
      if (!windowSize) return ctx.ui.notify(`Unknown context window for ${key}.`, 'error')
      if (size >= windowSize) {
        return ctx.ui.notify(`${size} is not below this model's window (${windowSize}).`, 'error')
      }
      if (size < 4000) return ctx.ui.notify('That is too small to be useful (minimum 4k).', 'error')

      const reserve = windowSize - size
      settings.compaction = settings.compaction ?? {}
      settings.compaction.modelOverrides = settings.compaction.modelOverrides ?? {}
      settings.compaction.modelOverrides[key] = { ...(settings.compaction.modelOverrides[key] ?? {}), reserveTokens: reserve }
      save(settings)
      ctx.ui.notify(`${key}: compaction now starts at ~${size} tokens (reserve ${reserve}). Run /reload if it does not apply.`, 'info')
    }
  })
}
