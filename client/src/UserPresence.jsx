export default function UserPresence({ users }) {
  return (
    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
      {users.slice(0, 6).map((u, i) => (
        <div key={u.id} title={u.name} style={{
          width:30, height:30, borderRadius:'50%',
          background: u.color, color:'white',
          display:'flex', alignItems:'center', justifyContent:'center',
          fontSize:12, fontWeight:700, border:'2px solid rgba(255,255,255,0.3)',
          marginLeft: i > 0 ? -8 : 0,
          boxShadow:'0 2px 6px rgba(0,0,0,0.3)',
          fontFamily:"'DM Mono',monospace",
          cursor:'default', zIndex: 10 - i,
          position:'relative'
        }}>
          {u.name[0]?.toUpperCase()}
        </div>
      ))}
      {users.length > 6 && (
        <div style={{
          fontSize:11, color:'rgba(255,255,255,0.6)',
          fontFamily:"'DM Mono',monospace"
        }}>+{users.length - 6}</div>
      )}
      <span style={{
        fontSize:11, color:'rgba(255,255,255,0.5)',
        fontFamily:"'DM Mono',monospace", marginLeft:4
      }}>
        {users.length} online
      </span>
    </div>
  )
}