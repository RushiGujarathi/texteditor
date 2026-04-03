import { useEffect, useRef, useState, useCallback } from 'react'
import { io } from 'socket.io-client'
import Quill from 'quill'
import 'quill/dist/quill.snow.css'
import UserPresence from './UserPresence'
import Toolbar from './Toolbar'

const SERVER = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001'

export default function Editor({ docId, userName }) {
  const editorRef = useRef(null)
  const quillRef = useRef(null)
  const socketRef = useRef(null)
  const [users, setUsers] = useState([])
  const [title, setTitle] = useState('Untitled Document')
  const [status, setStatus] = useState('Connecting…')
  const [revisions, setRevisions] = useState([])
  const [showRevisions, setShowRevisions] = useState(false)
  const isReceiving = useRef(false)
  const titleTimer = useRef(null)

  // ── Init Quill ──────────────────────────────────────────
  useEffect(() => {
    if (quillRef.current) return
    const q = new Quill(editorRef.current, {
      theme: 'snow',
      modules: { toolbar: false, history: { delay: 500, maxStack: 100 } }
    })
    quillRef.current = q
  }, [])

  // ── Init Socket ─────────────────────────────────────────
  useEffect(() => {
    const socket = io(SERVER, { transports: ['websocket'] })
    socketRef.current = socket

    socket.on('connect', () => {
      setStatus('Connected')
      socket.emit('join-doc', { docId, userName })
    })
    socket.on('disconnect', () => setStatus('Reconnecting…'))

    socket.on('load-doc', ({ content, title }) => {
      if (title) setTitle(title)
      const q = quillRef.current
      if (!q) return
      isReceiving.current = true
      q.setContents(q.clipboard.convert(content || ''))
      isReceiving.current = false
    })

    socket.on('text-change', ({ delta, content, senderId }) => {
      if (senderId === socket.id) return
      const q = quillRef.current
      if (!q) return
      isReceiving.current = true
      if (delta) {
        try { q.updateContents(delta, 'api') }
        catch { q.setContents(q.clipboard.convert(content || '')) }
      } else {
        q.setContents(q.clipboard.convert(content || ''))
      }
      isReceiving.current = false
    })

    socket.on('title-change', ({ title }) => setTitle(title))
    socket.on('users-update', setUsers)
    socket.on('user-left', ({ id }) => {
      // Remove cursor for departed user
      document.querySelectorAll(`[data-cursor="${id}"]`).forEach(el => el.remove())
    })

    socket.on('cursor-move', ({ id, name, color, range }) => {
      renderRemoteCursor(id, name, color, range)
    })

    return () => socket.disconnect()
  }, [docId, userName])

  // ── Quill change handler ────────────────────────────────
  useEffect(() => {
    const q = quillRef.current
    if (!q) return
    const handler = (delta, _, source) => {
      if (source !== 'user' || isReceiving.current) return
      const content = q.root.innerHTML
      socketRef.current?.emit('text-change', { docId, delta, content, userName })
    }
    q.on('text-change', handler)

    const selHandler = (range) => {
      socketRef.current?.emit('cursor-move', { docId, range })
    }
    q.on('selection-change', selHandler)
    return () => { q.off('text-change', handler); q.off('selection-change', selHandler) }
  }, [docId, userName])

  // ── Remote cursors ──────────────────────────────────────
  function renderRemoteCursor(id, name, color, range) {
    const q = quillRef.current
    const container = editorRef.current
    if (!q || !container) return

    let el = document.querySelector(`[data-cursor="${id}"]`)
    if (!range) { el?.remove(); return }
    if (!el) {
      el = document.createElement('div')
      el.dataset.cursor = id
      el.className = 'remote-cursor'
      container.style.position = 'relative'
      container.appendChild(el)
    }
    try {
      const bounds = q.getBounds(range.index)
      el.style.cssText = `
        position:absolute; top:${bounds.top}px; left:${bounds.left}px;
        pointer-events:none; z-index:100;
      `
      el.innerHTML = `
        <span class="remote-cursor-label" style="background:${color}">${name}</span>
        <span class="remote-cursor-caret" style="background:${color}"></span>
      `
    } catch {}
  }

  // ── Formatting ──────────────────────────────────────────
  const format = (type, value) => {
    const q = quillRef.current
    if (!q) return
    const current = q.getFormat()
    q.format(type, !current[type])
    q.focus()
  }

  // ── Title ───────────────────────────────────────────────
  const onTitleChange = (e) => {
    const t = e.target.value
    setTitle(t)
    clearTimeout(titleTimer.current)
    titleTimer.current = setTimeout(() => {
      socketRef.current?.emit('title-change', { docId, title: t })
    }, 600)
  }

  const fetchRevisions = async () => {
    const res = await fetch(`${SERVER}/doc/${docId}/revisions`)
    const data = await res.json()
    setRevisions(data)
    setShowRevisions(true)
  }

  const restoreRevision = (content) => {
    const q = quillRef.current
    if (!q) return
    isReceiving.current = true
    q.setContents(q.clipboard.convert(content))
    isReceiving.current = false
    socketRef.current?.emit('text-change', { docId, content, userName })
    setShowRevisions(false)
  }

  return (
    <div style={{ minHeight:'100vh', background:'var(--paper)', display:'flex', flexDirection:'column' }}>
      {/* Header */}
      <header style={{
        background:'var(--toolbar-bg)', color:'white', padding:'0 24px',
        display:'flex', alignItems:'center', gap:16, height:56,
        boxShadow:'0 2px 12px rgba(0,0,0,0.2)', position:'sticky', top:0, zIndex:200
      }}>
        <span style={{
          fontFamily:"'DM Serif Display',serif", fontSize:20,
          color:'white', letterSpacing:'0.02em', marginRight:8
        }}>CollabDocs</span>

        <input value={title} onChange={onTitleChange} style={{
          background:'rgba(255,255,255,0.08)', border:'1px solid rgba(255,255,255,0.15)',
          color:'white', padding:'5px 12px', borderRadius:6, fontSize:14,
          fontFamily:"'DM Sans',sans-serif", width:260, outline:'none'
        }} />

        <span style={{
          fontSize:11, color: status === 'Connected' ? '#2ecc71' : '#f39c12',
          background:'rgba(255,255,255,0.08)', padding:'3px 10px', borderRadius:20,
          fontFamily:"'DM Mono',monospace"
        }}>● {status}</span>

        <span style={{
          fontSize:11, color:'rgba(255,255,255,0.5)',
          fontFamily:"'DM Mono',monospace", marginLeft:4
        }}>ID: {docId}</span>

        <div style={{ marginLeft:'auto', display:'flex', alignItems:'center', gap:12 }}>
          <button onClick={fetchRevisions} style={{
            background:'rgba(255,255,255,0.10)', border:'1px solid rgba(255,255,255,0.15)',
            color:'white', padding:'5px 14px', borderRadius:6, cursor:'pointer',
            fontSize:12, fontFamily:"'DM Sans',sans-serif"
          }}>History</button>
          <UserPresence users={users} />
        </div>
      </header>

      {/* Formatting Toolbar */}
      <Toolbar quill={quillRef} />

      {/* Main Editor */}
      <main style={{
        flex:1, display:'flex', justifyContent:'center', padding:'32px 16px'
      }}>
        <div style={{
          width:'100%', maxWidth:820,
          background:'var(--surface)', borderRadius:12,
          boxShadow:'var(--shadow)', border:'1px solid var(--border)',
          overflow:'hidden', position:'relative'
        }}>
          <div ref={editorRef} />
        </div>
      </main>

      {/* Revision History Drawer */}
      {showRevisions && (
        <div style={{
          position:'fixed', right:0, top:56, bottom:0, width:320,
          background:'var(--surface)', borderLeft:'1px solid var(--border)',
          boxShadow:'-4px 0 24px rgba(0,0,0,0.08)', zIndex:300,
          display:'flex', flexDirection:'column'
        }}>
          <div style={{
            padding:'16px 20px', borderBottom:'1px solid var(--border)',
            display:'flex', justifyContent:'space-between', alignItems:'center'
          }}>
            <span style={{ fontWeight:600, fontSize:14 }}>Revision History</span>
            <button onClick={() => setShowRevisions(false)} style={{
              background:'none', border:'none', cursor:'pointer', fontSize:18,
              color:'var(--muted)'
            }}>✕</button>
          </div>
          <div style={{ overflow:'auto', flex:1, padding:12 }}>
            {revisions.length === 0 && (
              <p style={{ color:'var(--muted)', fontSize:13, textAlign:'center', marginTop:24 }}>
                No revisions yet
              </p>
            )}
            {revisions.map((r, i) => (
              <div key={i} style={{
                padding:'12px 14px', borderRadius:8, border:'1px solid var(--border)',
                marginBottom:8, cursor:'pointer', transition:'background 0.15s'
              }}
                onMouseEnter={e => e.currentTarget.style.background='var(--paper)'}
                onMouseLeave={e => e.currentTarget.style.background='transparent'}
                onClick={() => restoreRevision(r.content)}
              >
                <div style={{ fontSize:12, fontWeight:600, color:'var(--ink)' }}>
                  {r.authorName}
                </div>
                <div style={{ fontSize:11, color:'var(--muted)', fontFamily:"'DM Mono',monospace", marginTop:2 }}>
                  {new Date(r.savedAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}