// All hosted-page CSS lives here so a design pass can restyle every page in one place.
// The accent colour is appended per page by layout() as --accent / --on-accent.
export const STYLES = `
:root{--accent:#2563eb;--on-accent:#ffffff;--bg:#f5f6f8;--card:#ffffff;--text:#111827;--muted:#6b7280;--border:#e5e7eb;--radius:16px}
[data-mode=dark]{--bg:#0f1115;--card:#181b21;--text:#f3f4f6;--muted:#9ca3af;--border:#2a2f38}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Arabic",Tahoma,sans-serif}
main{max-width:480px;margin:0 auto;padding:24px 16px 8px}
h1{font-size:1.5rem;line-height:1.25;margin:12px 0 4px}
h2{font-size:1rem;margin:0 0 12px}
h3{font-size:.95rem;margin:0 0 8px}
img{max-width:100%}
.hero{text-align:center;margin-bottom:20px}
.avatar{width:104px;height:104px;border-radius:50%;object-fit:cover;border:3px solid var(--card)}
.logo{width:88px;height:88px;border-radius:20px;object-fit:contain;background:var(--card);border:1px solid var(--border)}
.cover{display:block;width:100%;max-height:240px;object-fit:cover;border-radius:var(--radius);margin-bottom:12px}
.sub{color:var(--muted);margin:0;white-space:pre-line}
.note{margin:0;white-space:pre-line}
.card{background:var(--card);border:1px solid var(--border);border-radius:var(--radius);padding:16px;margin:12px 0}
.stack{display:grid;gap:8px;margin:12px 0}
.btn{display:block;width:100%;padding:13px 16px;border:0;border-radius:12px;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;text-align:center;text-decoration:none;cursor:pointer}
.btn.ghost{background:transparent;color:var(--accent);border:1.5px solid var(--accent)}
.row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.row+.row{border-top:1px solid var(--border);margin-top:12px;padding-top:12px}
.row .value{font-weight:600;overflow-wrap:anywhere}
.label{color:var(--muted);font-size:.8rem}
.actions{display:flex;flex-wrap:wrap;gap:8px;flex-shrink:0}
.chip{display:inline-block;padding:7px 14px;border:1px solid var(--border);border-radius:999px;background:var(--bg);color:var(--text);font:inherit;font-size:.875rem;text-decoration:none;cursor:pointer}
.chip:disabled{opacity:.7}
.method+.method,.branch+.branch{border-top:1px solid var(--border);margin-top:16px;padding-top:16px}
.map{display:block;width:100%;height:200px;border:0;border-radius:12px;margin:0 0 10px}
.social{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
.gallery{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.gallery img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}
.footnote{text-align:center;color:var(--muted);font-size:.9rem;white-space:pre-line}
.status{text-align:center;padding-top:18vh}
fieldset{border:0;margin:16px 0 0;padding:0}
legend,form label[for]{display:block;font-weight:600;margin:16px 0 6px}
.choice{display:flex;align-items:center;gap:8px;padding:6px 0}
textarea{width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--bg);color:var(--text);font:inherit;margin-bottom:16px}
.error{color:#b91c1c;font-weight:600}
footer{text-align:center;color:var(--muted);font-size:.8rem;padding:16px 16px 28px}
footer a{color:inherit}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
`;
