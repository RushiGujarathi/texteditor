import { useState, useEffect } from 'react'

const tools = [
  { icon: 'B', format: 'bold', style: { fontWeight: 700 } },
  { icon: 'I', format: 'italic', style: { fontStyle: 'italic' } },
  { icon: 'U', format: 'underline', style: { textDecoration: 'underline' } },
]

const headers = ['Normal', 'H1', 'H2', 'H3']

export default function Toolbar({ quill }) {
  const [active, setActive] = useState({})

  useEffect(() => {
    const q = quill.current
    if (!q) return
    const handler = () => setActive(q.getFormat())
    q.on('selection-change', handler)
    q.on('text-change', handler)
    return () => {
      q.off('selection-change', handler)
      q.off('text-change', handler)
    }
  }, [])

  const format = (type, value) => {
    const q = quill.current
    if (!q) return
    if (type === 'header') {
      q.format('header', value || false)
    } else {
      q.format(type, !active[type])
    }
    q.focus()
    setActive(q.getFormat())
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 4, padding: '8px 24px',
      background: 'var(--surface)', borderBottom: '1px solid var(--border)',
      position: 'sticky', top: 56, zIndex: 150
    }}>
      {tools.map(t => (
        <button key={t.format} onClick={() => format(t.format)}
          title={t.format}
          style={{
            width: 32, height: 32, borderRadius: 6, border: 'none',
            background: active[t.format] ? 'var(--ink)' : 'transparent',
            color: active[t.format] ? 'white' : 'var(--ink)',
            cursor: 'pointer', fontSize: 14, transition: 'all 0.15s',
            ...t.style
          }}>
          {t.icon}
        </button>
      ))}

      <div style={{ width: 1, height: 24, background: 'var(--border)', margin: '0 8px' }} />

      <select
        onChange={e => format('header', Number(e.target.value) || false)}
        value={active.header || 0}
        style={{
          border: '1px solid var(--border)', borderRadius: 6, padding: '4px 8px',
          fontSize: 13, fontFamily: "'DM Sans',sans-serif", background: 'var(--paper)',
          cursor: 'pointer', outline: 'none'
        }}>
        {headers.map((h, i) => (
          <option key={i} value={i}>{h}</option>
        ))}
      </select>

      <div style={{ width: 1, height: 24, background: 'var(--border)', margin: '0 8px' }} />

      {['left', 'center', 'right'].map(align => (
        <button key={align}
          onClick={() => format('align', align === 'left' ? false : align)}
          style={{
            width: 32, height: 32, borderRadius: 6, border: 'none',
            background: (active.align || 'left') === align ? 'var(--ink)' : 'transparent',
            color: (active.align || 'left') === align ? 'white' : 'var(--ink)',
            cursor: 'pointer', fontSize: 13, transition: 'all 0.15s'
          }}>
          {align === 'left' ? '⬅' : align === 'center' ? '↔' : '➡'}
        </button>
      ))}
    </div>
  )
}