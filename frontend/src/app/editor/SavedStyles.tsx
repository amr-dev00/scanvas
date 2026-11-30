import { useId, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useI18n } from '../../i18n/i18n'
import { api, ApiError } from '../../lib/api'
import { keys, useStyles } from '../../lib/codes'
import { errorMessage } from '../../lib/errors'
import { parseDesign, prepareStyle } from '../../lib/style'
import { useToast } from '../../lib/toast'
import type { DesignState } from '../../qr/design'

interface Props {
  design: DesignState
  onApply: (design: DesignState) => void
  /** The design as stored, with an uploaded logo's address, so the logo is not uploaded twice. */
  onSaved: (design: DesignState) => void
}

export function SavedStyles({ design, onApply, onSaved }: Props) {
  const { t, has } = useI18n()
  const toast = useToast()
  const qc = useQueryClient()
  const styles = useStyles()
  const [name, setName] = useState('')
  const pickId = useId()
  const nameId = useId()

  const save = useMutation({
    mutationFn: async (input: { name: string; design: DesignState }) => {
      const prepared = await prepareStyle(input.design)
      await api('/styles', { method: 'POST', body: { name: input.name, style: prepared } })
      return { prepared, original: input.design }
    },
    onSuccess: ({ prepared, original }) => {
      if (prepared.logo !== original.logo) onSaved(prepared)
      setName('')
      toast.show(t('styles.saved'))
      return qc.invalidateQueries({ queryKey: keys.styles })
    },
    onError: (err) => toast.show(errorMessage(err instanceof ApiError ? err : null, t, has), 'error'),
  })

  const submit = () => {
    if (name.trim() && !save.isPending) save.mutate({ name: name.trim(), design })
  }

  return (
    <div className="design-group saved-styles">
      <p className="design-legend">{t('styles.title')}</p>
      {styles.data?.length ? (
        <div className="field">
          <label className="field-label" htmlFor={pickId}>
            {t('styles.apply')}
          </label>
          <select
            id={pickId}
            className="input"
            value=""
            onChange={(e) => {
              const picked = styles.data?.find((s) => s.id === e.target.value)
              if (picked) onApply(parseDesign(picked.style))
            }}
          >
            <option value="">{t('styles.choose')}</option>
            {styles.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="style-save">
        <div className="field">
          <label className="field-label" htmlFor={nameId}>
            {t('styles.name')}
          </label>
          <input
            id={nameId}
            className="input"
            dir="auto"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submit()
              }
            }}
          />
        </div>
        <button type="button" className="btn" disabled={!name.trim() || save.isPending} onClick={submit}>
          {save.isPending ? t('auth.working') : t('styles.save')}
        </button>
      </div>
    </div>
  )
}
