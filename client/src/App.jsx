import { useState, useEffect } from 'react'
import { nanoid } from 'nanoid'
import Editor from './Editor'

export default function App() {
  const [docId, setDocId] = useState(null)
  const [userName, setUserName] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [docInput, setDocInput] = useState('')
  const [started, setStarted] = useState(false)

  const join = () => {
    if (!nameInput.trim()) return
    const id = docInput.trim() || nanoid(8)
    setUserName(nameInput.trim())
    setDocId(id)
    setStarted(true)
  }

  if (!started) return (
    <div style={{
      minHeight:'100vh', display:'flex', alignItems:'center',
      justifyContent:'center', background:'var(--paper)'
    }}>
      <div style={{
        background:'var(--surface)', borderRadius:16, padding:48,
        boxShadow:'var(--shadow)', width:420, border:'1px solid var(--border)'
      }}>
        <h1 style={{
          fontFamily:"'DM Serif Display',serif", fontSize:32,
          marginBottom:8, color:'var(--ink)'
        }}>CollabDocs</h1>
        <p style={{color:'var(--muted)', marginBottom:32, fontSize:14}}>
          Real-time collaborative editing
        </p>

        <label style={labelStyle}>Your Name</label>
        <input style={inputStyle} placeholder="Ada Lovelace"
          value={nameInput} onChange={e => setNameInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && join()} />

        <label style={{...labelStyle, marginTop:16}}>Document ID (optional)</label>
        <input style={inputStyle} placeholder="Leave blank to create new"
          value={docInput} onChange={e => setDocInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && join()} />

        <button onClick={join} style={btnStyle}>
          Start Editing →
        </button>

        <p style={{color:'var(--muted)', fontSize:12, marginTop:16, textAlign:'center'}}>
          Share the document ID with others to collaborate
        </p>
      </div>
    </div>
  )

  return <Editor docId={docId} userName={userName} />
}

const labelStyle = { display:'block', fontSize:12, fontWeight:600,
  color:'var(--muted)', marginBottom:6, letterSpacing:'0.05em', textTransform:'uppercase' }
const inputStyle = {
  width:'100%', padding:'10px 14px', border:'1.5px solid var(--border)',
  borderRadius:8, fontSize:15, fontFamily:"'DM Sans',sans-serif",
  outline:'none', marginBottom:4, background:'var(--paper)'
}
const btnStyle = {
  width:'100%', marginTop:24, padding:'13px',
  background:'var(--ink)', color:'white', border:'none',
  borderRadius:8, fontSize:15, fontWeight:600, cursor:'pointer',
  fontFamily:"'DM Sans',sans-serif", letterSpacing:'0.02em'
}