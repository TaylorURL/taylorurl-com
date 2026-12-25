import { pageSource } from '../../../vite/services/plugins/PageScriptPluginService.js'

export const PAGE = pageSource()

export const scripts = [...PAGE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1])
