import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { TextField } from '../components/Field'
import { LangSwitch } from '../components/LangSwitch'
import { useI18n } from '../i18n/i18n'
import type { MessageKey } from '../i18n/i18n'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import type { PublicUser } from '../lib/auth'
import { keys, useStyles } from '../lib/codes'
import type { SavedStyle, UploadView } from '../lib/codes'
import { errorMessage } from '../lib/errors'
import { parseDesign } from '../lib/style'
import { useToast } from '../lib/toast'

/** The server's list is cut at this many files, so a longer list has no reliable total. */
const LIST_LIMIT = 200
const STORAGE_MB = 200
const MB = 1024 * 1024

const size = (bytes: number) => (bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

export default function Settings() {
  const { t } = useI18n()
  return (
    <section className="wrap page-pad app-page narrow-page">
      <Link to="/app" className="back-link">
        {t('app.back')}
      </Link>
      <h1 className="h2">{t('nav.settings')}</h1>
      <Profile />
      <div className="new-group">
        <h2 className="h3">{t('settings.language')}</h2>
        <div>
          <LangSwitch />
        </div>
      </div>
      <Styles />
      <Files />
    </section>
  )
}

function Profile() {
  const { t, has } = useI18n()
  const toast = useToast()
  const { user, setUser } = useAuth()
  const [name, setName] = useState(user?.name ?? '')

  const save = useMutation({
    mutationFn: async (next: string) => (await api<{ user: PublicUser }>('/me', { method: 'PATCH', body: { name: next } })).user,
    onSuccess: (updated) => {
      setUser(updated)
      setName(updated.name)
      toast.show(t('edit.savedOk'))
    },
    onError: (err) => toast.show(errorMessage(err instanceof ApiError ? err : null, t, has), 'error'),
  })

  const empty = name.trim() === ''

  return (
    <form
      className="new-group form-stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!empty && !save.isPending) save.mutate(name.trim())
      }}
    >
      <h2 className="h3">{t('settings.profile')}</h2>
      <TextField
        label={t('auth.name')}
        dir="auto"
        autoComplete="name"
        maxLength={120}
        value={name}
        error={empty ? t('fieldErr.name') : undefined}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField label={t('auth.email')} dir="ltr" readOnly value={user?.email ?? ''} />
      <button type="submit" className="btn start" aria-disabled={empty || save.isPending}>
        {save.isPending ? t('auth.working') : t('settings.saveName')}
      </button>
    </form>
  )
}

/** A confirmed delete whose failure is shown on the row it concerns. */
function useRemove(path: string, queryKey: readonly string[], confirmKey: MessageKey, name?: string) {
  const { t, has } = useI18n()
  const qc = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => api(path, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey }),
  })
  return {
    pending: mutation.isPending,
    problem: mutation.error ? errorMessage(mutation.error instanceof ApiError ? mutation.error : null, t, has) : null,
    remove() {
      if (mutation.isPending) return
      if (window.confirm(t(confirmKey, { name: name ?? '' }))) mutation.mutate()
    },
  }
}

function Styles() {
  const { t } = useI18n()
  const styles = useStyles()
  return (
    <div className="new-group">
      <h2 className="h3">{t('styles.title')}</h2>
      {styles.isPending ? (
        <p className="muted">{t('common.loading')}</p>
      ) : !styles.data ? (
        <LoadFailed retry={() => styles.refetch()} />
      ) : styles.data.length === 0 ? (
        <p className="muted">{t('settings.noStyles')}</p>
      ) : (
        <ul className="plain-list">
          {styles.data.map((s) => (
            <StyleRow key={s.id} style={s} />
          ))}
        </ul>
      )}
    </div>
  )
}

function StyleRow({ style }: { style: SavedStyle }) {
  const { t } = useI18n()
  const { pending, problem, remove } = useRemove(`/styles/${style.id}`, keys.styles, 'settings.confirmStyle', style.name)
  const design = parseDesign(style.style)
  return (
    <li className="plain-row">
      <span className="style-dot" style={{ background: design.fg, borderColor: design.bg }} aria-hidden="true" />
      <span className="plain-name">
        <bdi>{style.name}</bdi>
      </span>
      <button type="button" className="btn btn-sm btn-quiet" aria-label={t('settings.deleteStyle', { name: style.name })} disabled={pending} onClick={remove}>
        {t('dash.delete')}
      </button>
      {problem ? (
        <p className="field-error row-problem" role="alert">
          {problem}
        </p>
      ) : null}
    </li>
  )
}

function Files() {
  const { t } = useI18n()
  const files = useQuery({ queryKey: keys.uploads, queryFn: async () => (await api<{ uploads: UploadView[] }>('/uploads')).uploads })
  const used = files.data?.reduce((sum, f) => sum + f.sizeBytes, 0) ?? 0

  return (
    <div className="new-group">
      <h2 className="h3">{t('files.title')}</h2>
      {files.isPending ? (
        <p className="muted">{t('common.loading')}</p>
      ) : !files.data ? (
        <LoadFailed retry={() => files.refetch()} />
      ) : files.data.length === 0 ? (
        <p className="muted">{t('files.none')}</p>
      ) : (
        <>
          <p className="muted num">
            {files.data.length >= LIST_LIMIT
              ? t('files.partial')
              : t('files.total', { used: (used / MB).toFixed(1), max: STORAGE_MB })}
          </p>
          <ul className="plain-list">
            {files.data.map((f, i) => (
              <FileRow key={f.id} file={f} n={i + 1} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function FileRow({ file, n }: { file: UploadView; n: number }) {
  const { t, locale } = useI18n()
  const { pending, problem, remove } = useRemove(`/uploads/${file.id}`, keys.uploads, 'settings.confirmFile')
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium' }).format(new Date(file.createdAt))
  return (
    <li className="plain-row">
      {file.mime.startsWith('image/') ? <img src={file.url} alt="" className="logo-thumb" /> : <span className="file-kind">PDF</span>}
      <a className="plain-name num" href={file.url} target="_blank" rel="noopener noreferrer">
        <bdi dir="ltr">{size(file.sizeBytes)}</bdi> · {date}
      </a>
      <button type="button" className="btn btn-sm btn-quiet" aria-label={t('settings.deleteFile', { n })} disabled={pending} onClick={remove}>
        {t('dash.delete')}
      </button>
      {problem ? (
        <p className="field-error row-problem" role="alert">
          {problem}
        </p>
      ) : null}
    </li>
  )
}

function LoadFailed({ retry }: { retry: () => void }) {
  const { t } = useI18n()
  return (
    <div className="app-head-actions">
      <p role="alert">{t('errors.generic')}</p>
      <button type="button" className="btn btn-sm" onClick={retry}>
        {t('common.retry')}
      </button>
    </div>
  )
}
