import type { ReactNode } from 'react'

/** A single, narrow, ruled column. The account screens have one job each and no ornament. */
export function AuthLayout({ title, lede, children, footer }: { title: string; lede?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <section className="auth wrap">
      <div className="auth-col">
        <h1 className="h2">{title}</h1>
        {lede ? <p className="lede auth-lede">{lede}</p> : null}
        <div className="auth-body">{children}</div>
        {footer ? <div className="auth-foot">{footer}</div> : null}
      </div>
    </section>
  )
}
