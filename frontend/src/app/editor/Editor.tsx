import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { TextField } from '../../components/Field'
import { ChevronIcon } from '../../components/Marks'
import { ContentForm, shownContentErrors } from '../../generator/ContentForm'
import { DesignPanel } from '../../generator/DesignPanel'
import { Downloads } from '../../generator/Downloads'
import { LatticePanel } from '../../generator/LatticePanel'
import { ScanStatus } from '../../generator/ScanStatus'
import { useI18n } from '../../i18n/i18n'
import { api, ApiError } from '../../lib/api'
import { ME_KEY, useAuth } from '../../lib/auth'
import { isHostedType, keys, useCode } from '../../lib/codes'
import type { Code, CodeType } from '../../lib/codes'
import { codePayload, toApiContent } from '../../lib/content'
import { errorMessage, valMessage } from '../../lib/errors'
import { prepareStyle } from '../../lib/style'
import { useToast } from '../../lib/toast'
import { useHostedBlock } from '../../lib/useHostedBlock'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard'
import NotFound from '../../pages/NotFound'
import { encode } from '../../qr/encode'
import { QR_TYPES } from '../../qr/types'
import type { QrType } from '../../qr/types'
import { BuilderForm } from '../builder/BuilderForm'
import { cleanData, fieldPaths } from '../builder/clean'
import { SCHEMAS } from '../builder/schema'
import { draftFromCode, newDraft, sameDraft } from './draft'
import type { Draft } from './draft'
import { LivePanel } from './LivePanel'
import { PagePreview } from './PagePreview'
import { SavedStyles } from './SavedStyles'
import { ThemeFields } from './ThemeFields'

const isStaticType = (type: string): type is QrType => (QR_TYPES as readonly string[]).includes(type)

export default function Editor() {
  const { id, type } = useParams()
  if (id) return <ExistingCode key={id} id={id} />
  if (type && (isStaticType(type) || isHostedType(type))) return <EditorForm key={type} type={type} />
  return <NotFound />
}

function ExistingCode({ id }: { id: string }) {
  const { t } = useI18n()
  const query = useCode(id)

  if (query.error instanceof ApiError && query.error.code === 'NOT_FOUND') return <NotFound />
  // The form copies the code once, so it waits for a fresh answer instead of copying a cached one.
  if (query.isPending || (!query.isFetchedAfterMount && query.isFetching)) {
    return <p className="wrap page-pad muted">{t('common.loading')}</p>
  }
  if (!query.data) {
    return (
      <div className="wrap page-pad app-empty">
        <p role="alert">{t('errors.generic')}</p>
        <button type="button" className="btn" onClick={() => query.refetch()}>
          {t('common.retry')}
        </button>
      </div>
    )
  }
  return <EditorForm type={query.data.type} code={query.data} />
}

interface Errors {
  name?: string
  fields: Record<string, string>
}

const NO_ERRORS: Errors = { fields: {} }

/** `code` is the saved code, absent while a new one has not been saved. */
function EditorForm({ type, code }: { type: CodeType; code?: Code }) {
  const { t, has } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { hash } = useLocation()
  const root = useRef<HTMLElement>(null)
  const saving = useRef(false)
  const designId = useId()
  const footerHintId = useId()

  const [initial] = useState<Draft>(() => (code ? draftFromCode(code) : newDraft(type, t(`type.${type}`))))
  const [baseline, setBaseline] = useState(initial)
  const [draft, setDraft] = useState(initial)
  // The server's codes. Page fields are kept apart: a page has its own "name" field.
  const [errors, setErrors] = useState<Errors>(NO_ERRORS)
  const [uploads, setUploads] = useState(0)
  const [pending, setPending] = useState(false)
  const [styling, setStyling] = useState(false)
  const [focusError, setFocusError] = useState(0)

  const dirty = !sameDraft(draft, baseline)
  useUnsavedGuard(dirty, t('edit.leave'))

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const hosted = isHostedType(type) ? type : null
  const kind = hosted ? 'website' : (type as QrType)

  const { user } = useAuth()
  const block = useHostedBlock(Boolean(hosted) && !code)
  const locked = Boolean(hosted) && user?.plan === 'expired'
  const onBusy = useCallback((delta: number) => setUploads((n) => n + delta), [])

  const saved = code ? codePayload(code) : ''
  // A new page has no address until it is saved, so the designer shows a sample that opens this site.
  const sample = Boolean(hosted) && !code
  const preview = !hosted ? encode(kind, draft.content) : (code?.url ?? `${window.location.origin}/`)

  useEffect(() => {
    if (hash === '#download') document.getElementById('download')?.scrollIntoView?.()
  }, [hash])

  useEffect(() => {
    if (focusError) root.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid="true"]')?.focus()
  }, [focusError])

  /** Shows what the server rejected next to its field; what has no field on screen is said in a toast. */
  function showError(err: unknown, sent: Draft) {
    const known = err instanceof ApiError ? err : null
    // The plan changed while this screen was open: asking again brings up the banner and the lock.
    if (known?.code === 'PLAN_LOCKED') void qc.invalidateQueries({ queryKey: ME_KEY })
    if (known?.code !== 'VALIDATION_FAILED' || !known.fields) {
      toast.show(errorMessage(known, t, has), 'error')
      return
    }
    const onScreen = new Set(hosted ? fieldPaths(SCHEMAS[hosted], sent.data) : shownContentErrors(kind, sent.content))
    const next: Errors = { fields: {} }
    let leftOver = false
    for (const [path, fieldCode] of Object.entries(known.fields)) {
      const prefix = hosted ? 'page.data.' : 'content.'
      const field = path.startsWith(prefix) ? path.slice(prefix.length) : null
      if (path === 'name') next.name = fieldCode
      else if (field !== null && onScreen.has(field)) next.fields[field] = fieldCode
      else leftOver = true
    }
    setErrors(next)
    setFocusError((n) => n + 1)
    if (leftOver) toast.show(errorMessage(known, t, has), 'error')
  }

  async function save() {
    if (saving.current || uploads > 0 || locked) return
    saving.current = true
    setPending(true)
    setErrors(NO_ERRORS)
    // Blank rows are dropped on screen too, so the server's row numbers match what is shown.
    const before: Draft = hosted ? { ...draft, data: cleanData(SCHEMAS[hosted], draft.data) } : draft
    setDraft(before)
    let sent = before
    try {
      const design = await prepareStyle(before.design)
      sent = { ...before, design }
      // The uploaded logo's address replaces the picked file, so a retry does not upload it again.
      if (design !== before.design) {
        setDraft((d) => (d.design.logo === before.design.logo ? { ...d, design: { ...d.design, logo: design.logo } } : d))
      }
      const body = {
        name: sent.name,
        ...(hosted ? { page: { data: sent.data, theme: sent.theme } } : { content: toApiContent(kind, sent.content) }),
        style: sent.design,
        hideFooter: sent.hideFooter,
      }
      const answer = code
        ? await api<{ code: Code }>(`/codes/${code.id}`, { method: 'PATCH', body })
        : await api<{ code: Code }>('/codes', { method: 'POST', body: { type, ...body } })
      const stored = draftFromCode(answer.code)
      qc.setQueryData(keys.code(answer.code.id), answer.code)
      void qc.invalidateQueries({ queryKey: keys.codes, exact: true })
      setBaseline(stored)
      // Anything typed while the request was on its way is kept, and shows as unsaved.
      setDraft((current) => (sameDraft(current, sent) ? stored : current))
      toast.show(t('edit.savedOk'))
      if (!code) navigate(`/app/codes/${answer.code.id}`, { replace: true })
    } catch (err) {
      showError(err, sent)
    } finally {
      saving.current = false
      setPending(false)
    }
  }

  function downloaded(format: 'png' | 'svg' | 'pdf') {
    if (!code) return
    // Only the activity log: a failure here must not disturb a finished download.
    api(`/codes/${code.id}/downloaded`, { method: 'POST', body: { format } }).catch(() => undefined)
  }

  return (
    <section ref={root} className="wrap page-pad editor">
      <div className="editor-head">
        <Link to="/app" className="back-link">
          {t('app.back')}
        </Link>
        <h1 className="h2">
          <bdi>{code ? baseline.name : t('edit.newTitle', { type: t(`type.${type}`) })}</bdi>
        </h1>
      </div>

      <div className="editor-main">
      {hosted && code ? <LivePanel code={code} /> : null}
      <form
        className="editor-form form-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        {locked ? (
          <p className="status" data-tone="warn">
            <span>{t('edit.locked')}</span>
          </p>
        ) : sample && block ? (
          <p className="status" data-tone="warn">
            <span>{t(block)}</span>
          </p>
        ) : null}
        {/* Creating moves to the new code's own screen, which would drop anything typed during the request. */}
        <fieldset className="form-stack" disabled={locked || (pending && !code)}>
        <TextField
          label={t('edit.name')}
          hint={t('edit.nameHint')}
          dir="auto"
          maxLength={120}
          value={draft.name}
          error={errors.name ? valMessage(errors.name, t, has) : undefined}
          onChange={(e) => set({ name: e.target.value })}
        />
        {hosted ? (
          <>
            <BuilderForm
              fields={SCHEMAS[hosted]}
              data={draft.data}
              errors={errors.fields}
              onChange={(data) => set({ data })}
              onBusy={onBusy}
              onRowsChange={() => setErrors((e) => ({ ...e, fields: {} }))}
            />
            {/* A redirect has no page, so no colours and no footer. */}
            {hosted === 'website_dynamic' ? null : <ThemeFields theme={draft.theme} onChange={(theme) => set({ theme })} />}
            {hosted !== 'website_dynamic' && code ? (
              <div className="field">
                <label className="check-row">
                  <input
                    type="checkbox"
                    className="check"
                    checked={draft.hideFooter}
                    disabled={user?.plan !== 'paid'}
                    aria-describedby={user?.plan === 'paid' ? undefined : footerHintId}
                    onChange={(e) => set({ hideFooter: e.target.checked })}
                  />
                  <span>{t('edit.hideFooter')}</span>
                </label>
                {user?.plan === 'paid' ? null : (
                  <p id={footerHintId} className="field-hint">
                    {t('edit.footerPaid')}
                  </p>
                )}
              </div>
            ) : null}
          </>
        ) : (
          <ContentForm
            type={kind}
            value={draft.content}
            errors={Object.fromEntries(Object.entries(errors.fields).map(([k, v]) => [k, valMessage(v, t, has)]))}
            onChange={(content) => set({ content })}
          />
        )}

        <div className="gen-design">
          <button
            type="button"
            className="btn design-toggle"
            aria-expanded={styling}
            aria-controls={designId}
            onClick={() => setStyling((s) => !s)}
          >
            {styling ? t('design.close') : t('design.open')}
            <ChevronIcon open={styling} />
          </button>
          <div id={designId} hidden={!styling}>
            {styling ? (
              <>
                <SavedStyles
                  design={draft.design}
                  onApply={(design) => set({ design })}
                  onSaved={(design) => setDraft((d) => ({ ...d, design: { ...d.design, logo: design.logo } }))}
                />
                <DesignPanel design={draft.design} onChange={(design) => set({ design })} />
              </>
            ) : null}
          </div>
        </div>

        <div className="editor-save">
          <button type="submit" className="btn btn-primary btn-lg" aria-disabled={pending || uploads > 0}>
            {pending ? t('auth.working') : t('edit.save')}
          </button>
          {uploads > 0 ? <p className="muted">{t('upload.working')}</p> : dirty ? <p className="muted">{t('edit.unsaved')}</p> : null}
        </div>
        </fieldset>
      </form>
      </div>

      {/* An editable page keeps its preview beside the form; its code goes under the form, where it is reachable. */}
      {hosted ? (
        <div className="editor-side">
          <PagePreview type={hosted} data={draft.data} theme={draft.theme} hideFooter={draft.hideFooter} />
        </div>
      ) : null}
      <div className={hosted ? 'editor-qr' : 'editor-side'}>
        <LatticePanel data={preview} design={draft.design} />
        <ScanStatus data={preview} design={draft.design} />
        {sample ? <p className="field-hint">{t('edit.qrSample')}</p> : null}
        <div id="download">
          <Downloads
            data={saved}
            design={draft.design}
            name={`scanvas-${type}`}
            disabledReason={!code || dirty ? t('edit.saveFirst') : undefined}
            onDownloaded={downloaded}
          />
        </div>
      </div>
    </section>
  )
}
