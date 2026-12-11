# pi-autocompact

A small [Pi](https://pi.dev) extension that adds an `/autocompact` slash command, so you can set where auto-compaction starts without editing `settings.json`.

```
/autocompact 50k     compact when the context reaches about 50k tokens
/autocompact 200k    same, for a bigger window
/autocompact         show the current threshold for the active model
/autocompact reset   remove the override for the active model
```

## How it works

Pi compacts when `contextTokens > contextWindow - reserveTokens`. The command takes the size you want, subtracts it from the active model's context window, and writes the result to `compaction.modelOverrides["provider/modelId"].reserveTokens` in `~/.pi/agent/settings.json`. The override applies only to the model you are using. Other models keep their own settings.

It refuses a size at or above the model's window, and anything under 4k. If a running session does not pick up the change, run `/reload`.

## Install

```bash
pi install git:github.com/NoahCardoza/pi-autocompact
```

Extensions run with your full permissions. The whole extension is one short file, `extensions/autocompact.ts`, so read it first.

## License

MIT
