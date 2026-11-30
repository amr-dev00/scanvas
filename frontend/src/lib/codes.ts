import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { QrType } from '../qr/types'

export const HOSTED_TYPES = ['payment', 'vcard', 'portfolio', 'pdf', 'app_store', 'website_dynamic'] as const
export type HostedType = (typeof HOSTED_TYPES)[number]
export type CodeType = QrType | HostedType
export const isHostedType = (t: string): t is HostedType => (HOSTED_TYPES as readonly string[]).includes(t)

export interface Theme {
  accent: string
  mode: 'light' | 'dark'
}
export const DEFAULT_THEME: Theme = { accent: '#2563eb', mode: 'light' }

export interface Code {
  id: string
  kind: 'static' | 'hosted'
  type: CodeType
  name: string
  slug: string | null
  url: string | null
  content: Record<string, unknown>
  style: Record<string, unknown>
  isActive: boolean
  hideFooter: boolean
  page: { data: Record<string, unknown>; theme: Theme } | null
  scanCount: number
  createdAt: string
  updatedAt: string
}

export interface SavedStyle {
  id: string
  name: string
  style: Record<string, unknown>
  createdAt: string
}

export interface UploadView {
  id: string
  kind: 'pdf' | 'image' | 'logo'
  mime: string
  sizeBytes: number
  url: string
  createdAt: string
}

export interface ScanStats {
  total: number
  days: { date: string; count: number }[]
}

export interface AppConfig {
  upgradeContact: string | null
  trialHostedQuota: number
}

export const keys = {
  codes: ['codes'] as const,
  code: (id: string) => ['codes', id] as const,
  stats: (id: string) => ['stats', id] as const,
  styles: ['styles'] as const,
  uploads: ['uploads'] as const,
  config: ['config'] as const,
}

export const useCodes = (enabled = true) =>
  useQuery({ queryKey: keys.codes, queryFn: async () => (await api<{ codes: Code[] }>('/codes')).codes, enabled })

export const useCode = (id?: string) =>
  useQuery({
    queryKey: keys.code(id ?? ''),
    queryFn: async () => (await api<{ code: Code }>(`/codes/${id}`)).code,
    enabled: Boolean(id),
  })

export const useStyles = () =>
  useQuery({ queryKey: keys.styles, queryFn: async () => (await api<{ styles: SavedStyle[] }>('/styles')).styles })

export const useAppConfig = () =>
  useQuery({ queryKey: keys.config, queryFn: () => api<AppConfig>('/config'), staleTime: Infinity })
