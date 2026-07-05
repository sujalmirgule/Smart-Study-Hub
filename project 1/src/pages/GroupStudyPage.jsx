/**
 * GroupStudyPage.jsx
 *
 * Full collaborative study hub with:
 *  - Real-time socket.io room presence (join-room, leave-room, member-joined,
 *    member-left, new-message, focus-started, focus-ended, room-closed)
 *  - Backend-connected rooms (create, join via code, list, leave, delete)
 *  - Backend-connected groups (create, list, delete)
 *  - Backend-connected shared goals (create, progress update, delete)
 *  - Live chat per room (socket.io)
 *  - Friends online list (friendsAPI)
 *  - Custom subject support in rooms AND goals
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { io as socketIO }    from 'socket.io-client'
import { useAppContext }     from '../context/AppContext'
import { friendsAPI, roomsAPI, groupsAPI, sharedGoalsAPI } from '../services/api'
import { getAccessToken }    from '../services/api'
import DeleteConfirmModal    from '../components/DeleteConfirmModal'
import './Pages.css'

/* ──────────────────────────── constants ──────────────────────────────────── */
const SOCKET_URL = 'http://localhost:5000'

const PRESET_SUBJECTS = [
  'Mathematics','Physics','Chemistry','English','Biology',
  'Computer Science','History','Geography','Mock Test','Revision',
]
const SUB_ICONS = {
  Mathematics: '📘', Physics: '⚛️', Chemistry: '🧪', English: '📝',
  Biology: '🧬', 'Computer Science': '💻', History: '🏛️',
  Geography: '🌍', 'Mock Test': '📋', Revision: '🔁', General: '📚',
}
const subIcon = (s) => SUB_ICONS[s] || '📚'

const AVATAR_COLORS = ['#14d6b8','#f7c948','#3b82f6','#a855f7','#f97316','#ef4444','#22c55e']
const avatarColor  = (name) => AVATAR_COLORS[(name?.charCodeAt(0) || 0) % AVATAR_COLORS.length]
const initials     = (name) => (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()

const BLANK_ROOM  = { name: '', subject: '', customSubject: '', max: 6 }
const BLANK_GROUP = { name: '', icon: '🏆' }
const BLANK_GOAL  = { title: '', subject: '', customSubject: '', due: '' }

const resolveSubject = (sub, custom) => (custom || '').trim() || sub || ''

/* ──────────────────────────── socket singleton ───────────────────────────── */
let _socket = null
function getSocket(token) {
  if (_socket?.connected) return _socket
  if (_socket) { _socket.disconnect(); _socket = null }
  if (!token) return null
  _socket = socketIO(SOCKET_URL, {
    auth:              { token },
    reconnectionDelay: 1000,
    reconnectionAttempts: 5,
    transports:        ['websocket', 'polling'],
  })
  return _socket
}

/* ──────────────────────────── component ──────────────────────────────────── */
export default function GroupStudyPage() {
  const {
    state,
    addStudyRoom, joinStudyRoom, leaveStudyRoom, deleteStudyRoom,
    addGroup,     deleteGroup,
    addSharedGoal, updateGoalProgress, deleteSharedGoal,
  } = useAppContext()

  const rooms       = state.studyRooms  || []
  const groups      = state.groups      || []
  const sharedGoals = state.sharedGoals || []
  const myName      = state.user?.name  || 'You'

  /* ── socket ref ── */
  const socketRef   = useRef(null)
  const [connected, setConnected] = useState(false)

  /* ── active room (for chat + live presence) ── */
  const [activeRoomId, setActiveRoomId] = useState(null)
  const [roomPresence, setRoomPresence] = useState({}) // roomId → { count, members[] }
  const [chatLog, setChatLog]           = useState([]) // messages for activeRoom
  const [chatMsg, setChatMsg]           = useState('')
  const chatEndRef = useRef(null)

  /* ── friends ── */
  const [friends, setFriends]   = useState([])
  const [friendsLoading, setFL] = useState(false)
  const [friendRequests, setFriendRequests] = useState([])
  const [showAddFriend, setShowAddFriend] = useState(false)
  const [addFriendEmail, setAddFriendEmail] = useState('')
  const [addFriendMsg, setAddFriendMsg] = useState('')

  /* ── UI toggles ── */
  const [tab, setTab]                   = useState('rooms')  // rooms | groups | goals
  const [showRoomForm, setShowRoomForm] = useState(false)
  const [showGroupForm, setShowGroupForm] = useState(false)
  const [showGoalForm, setShowGoalForm] = useState(false)
  const [showJoinModal, setShowJoinModal] = useState(false)
  const [joinCode, setJoinCode]         = useState('')
  const [joinError, setJoinError]       = useState('')
  const [joinLoading, setJoinLoading]   = useState(false)
  const [roomForm, setRoomForm]         = useState(BLANK_ROOM)
  const [groupForm, setGroupForm]       = useState(BLANK_GROUP)
  const [goalForm, setGoalForm]         = useState(BLANK_GOAL)
  const [roomFormErr, setRoomFormErr]   = useState('')
  const [goalFormErr, setGoalFormErr]   = useState('')
  const [groupFormErr, setGroupFormErr] = useState('')

  /* ── delete confirmations ── */
  const [deleteRoom,  setDeleteRoom]  = useState(null)
  const [deleteGrp,   setDeleteGrp]   = useState(null)
  const [deleteGoal,  setDeleteGoal]  = useState(null)

  /* ── group focus ── */
  const [groupFocusOn, setGroupFocusOn] = useState(false)
  const [focusGroup,   setFocusGroup]   = useState('')

  /* ──────── Socket.io setup ──────── */
  useEffect(() => {
    const token = getAccessToken()
    if (!token) return
    const sock = getSocket(token)
    socketRef.current = sock

    sock.on('connect',    () => setConnected(true))
    sock.on('disconnect', () => setConnected(false))

    sock.on('member-joined', ({ roomId, userId }) => {
      setRoomPresence(prev => {
        const curr = prev[roomId] || { count: 0 }
        return { ...prev, [roomId]: { ...curr, count: curr.count + 1 } }
      })
      if (roomId === activeRoomId) {
        setChatLog(l => [...l, { sys: true, text: `${userId.slice(0,6)} joined`, ts: now() }])
      }
    })

    sock.on('member-left', ({ roomId, userId }) => {
      setRoomPresence(prev => {
        const curr = prev[roomId] || { count: 1 }
        return { ...prev, [roomId]: { ...curr, count: Math.max(0, curr.count - 1) } }
      })
      if (roomId === activeRoomId) {
        setChatLog(l => [...l, { sys: true, text: `${userId.slice(0,6)} left`, ts: now() }])
      }
    })

    sock.on('room-updated', ({ roomId, memberCount }) => {
      setRoomPresence(prev => ({ ...prev, [roomId]: { ...prev[roomId], count: memberCount } }))
    })

    sock.on('room-closed', ({ roomId }) => {
      if (roomId === activeRoomId) setActiveRoomId(null)
      setChatLog([])
    })

    sock.on('new-message', ({ roomId, userId, text, timestamp }) => {
      if (roomId !== activeRoomId) return
      setChatLog(l => [...l, {
        from:  userId === sock.data?.userId ? 'You' : userId.slice(0, 8),
        mine:  userId === sock.data?.userId,
        text,
        ts:    fmtTime(timestamp),
        color: avatarColor(userId),
        init:  userId.slice(0, 2).toUpperCase(),
      }])
    })

    sock.on('focus-started', ({ userId, subject }) => {
      if (userId !== sock.data?.userId)
        setChatLog(l => [...l, { sys: true, text: `${userId.slice(0,6)} started focusing on ${subject}`, ts: now() }])
    })

    return () => {
      // Don't fully disconnect — keep for navigation between pages
    }
  }, [activeRoomId])

  /* scroll chat to bottom */
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatLog])

  /* load friends */
  useEffect(() => {
    setFL(true)
    Promise.all([
      friendsAPI.list().then(res => setFriends(res?.data || [])).catch(() => setFriends([])),
      friendsAPI.listRequests().then(res => setFriendRequests(res?.data || [])).catch(() => setFriendRequests([]))
    ]).finally(() => setFL(false))
  }, [])

  /* ──────── friend actions ──────── */
  const handleSendFriendRequest = async () => {
    if (!addFriendEmail.trim()) return
    try {
      await friendsAPI.sendRequest({ email: addFriendEmail.trim() })
      setAddFriendMsg({ type: 'success', text: 'Friend request sent!' })
      setAddFriendEmail('')
      setTimeout(() => setAddFriendMsg(''), 3000)
    } catch (err) {
      setAddFriendMsg({ type: 'error', text: err.message || 'Failed to send request' })
      setTimeout(() => setAddFriendMsg(''), 3000)
    }
  }

  const handleAcceptRequest = async (id) => {
    try {
      await friendsAPI.accept(id)
      setFriendRequests(prev => prev.filter(r => r.id !== id))
      friendsAPI.list().then(res => setFriends(res?.data || []))
    } catch (err) {
      console.error('Accept error', err)
    }
  }

  const handleRejectRequest = async (id) => {
    try {
      await friendsAPI.reject(id)
      setFriendRequests(prev => prev.filter(r => r.id !== id))
    } catch (err) {
      console.error('Reject error', err)
    }
  }

  const [inviteGroup, setInviteGroup] = useState(null)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteMsg, setInviteMsg] = useState('')

  const handleInviteToGroup = async (groupId) => {
    if (!inviteEmail.trim()) return
    try {
      await groupsAPI.invite(groupId, { email: inviteEmail.trim() })
      setInviteMsg({ type: 'success', text: 'Invitation sent!' })
      setInviteEmail('')
      setTimeout(() => setInviteMsg(''), 3000)
    } catch (err) {
      setInviteMsg({ type: 'error', text: err.message || 'Failed to invite' })
      setTimeout(() => setInviteMsg(''), 3000)
    }
  }

  /* ──────── helpers ──────── */
  const now     = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const fmtTime = (ts) => ts ? new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : now()

  /* ──────── join a room (socket + API) ──────── */
  const enterRoom = useCallback((roomId) => {
    if (activeRoomId === roomId) return
    if (activeRoomId && socketRef.current) {
      socketRef.current.emit('leave-room', { roomId: activeRoomId })
    }
    setActiveRoomId(roomId)
    setChatLog([])
    if (socketRef.current) {
      socketRef.current.emit('join-room', { roomId })
    }
  }, [activeRoomId])

  const leaveActiveRoom = useCallback(() => {
    if (!activeRoomId) return
    if (socketRef.current) socketRef.current.emit('leave-room', { roomId: activeRoomId })
    setActiveRoomId(null)
    setChatLog([])
  }, [activeRoomId])

  /* ──────── send chat ──────── */
  const sendChat = () => {
    if (!chatMsg.trim() || !activeRoomId || !socketRef.current) return
    socketRef.current.emit('chat-message', { roomId: activeRoomId, text: chatMsg.trim() })
    // Optimistic: add locally (socket will echo back via new-message)
    setChatLog(l => [...l, { from: 'You', mine: true, text: chatMsg.trim(), ts: now(), color: '#14d6b8', init: initials(myName) }])
    setChatMsg('')
  }

  /* ──────── create room ──────── */
  const handleCreateRoom = () => {
    const finalSub = resolveSubject(roomForm.subject, roomForm.customSubject)
    if (!roomForm.name.trim()) { setRoomFormErr('Room name is required.'); return }
    if (!finalSub) { setRoomFormErr('Please select or type a subject.'); return }
    setRoomFormErr('')
    addStudyRoom({ name: roomForm.name.trim(), subject: finalSub, max: parseInt(roomForm.max) || 6 })
    setRoomForm(BLANK_ROOM)
    setShowRoomForm(false)
  }

  /* ──────── join room by code ──────── */
  const handleJoinByCode = async () => {
    if (!joinCode.trim()) { setJoinError('Enter a room code.'); return }
    setJoinLoading(true)
    setJoinError('')
    try {
      await joinStudyRoom(joinCode.trim().toUpperCase())
      setShowJoinModal(false)
      setJoinCode('')
    } catch (err) {
      setJoinError(err.message || 'Room not found. Check the code and try again.')
    } finally {
      setJoinLoading(false)
    }
  }

  /* ──────── leave room (DB) ──────── */
  const handleLeaveRoom = async (roomId) => {
    if (activeRoomId === roomId) leaveActiveRoom()
    await leaveStudyRoom(roomId)
  }

  /* ──────── create group ──────── */
  const handleCreateGroup = () => {
    if (!groupForm.name.trim()) { setGroupFormErr('Group name is required.'); return }
    setGroupFormErr('')
    addGroup({ name: groupForm.name.trim(), icon: groupForm.icon || '🏆' })
    setGroupForm(BLANK_GROUP)
    setShowGroupForm(false)
  }

  /* ──────── add shared goal ──────── */
  const handleAddGoal = () => {
    const finalSub = resolveSubject(goalForm.subject, goalForm.customSubject)
    if (!goalForm.title.trim()) { setGoalFormErr('Title is required.'); return }
    if (!goalForm.due)          { setGoalFormErr('Please pick a due date.'); return }
    if (!finalSub)              { setGoalFormErr('Please select or type a subject.'); return }
    setGoalFormErr('')
    const groupId = groups[0]?.id
    addSharedGoal({
      title:   goalForm.title.trim(),
      subject: finalSub,
      icon:    subIcon(finalSub),
      color:   '#14d6b8',
      due:     goalForm.due,
      groupId,
    })
    setGoalForm(BLANK_GOAL)
    setShowGoalForm(false)
  }

  /* ──────── group focus toggle ──────── */
  const handleToggleGroupFocus = () => {
    const room = rooms.find(r => r.id === activeRoomId)
    if (!groupFocusOn && socketRef.current && activeRoomId) {
      socketRef.current.emit('start-focus', {
        roomId:  activeRoomId,
        subject: room?.subject || 'General',
        mode:    'Pomodoro',
      })
    }
    setGroupFocusOn(v => !v)
  }

  /* ──────── derived ──────── */
  const liveCount    = rooms.filter(r => r.status === 'live').length
  const activeRoom   = rooms.find(r => r.id === activeRoomId)
  const onlineCount  = friends.filter(f => f.isOnline).length

  /* ══════════════════════════════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════════════════════════════ */
  return (
    <div className="pg-wrap">
      {/* ── Delete modals ── */}
      <DeleteConfirmModal open={!!deleteRoom} itemType="room"
        onConfirm={() => { deleteStudyRoom(deleteRoom); if (activeRoomId === deleteRoom) setActiveRoomId(null); setDeleteRoom(null) }}
        onCancel={() => setDeleteRoom(null)} />
      <DeleteConfirmModal open={!!deleteGrp} itemType="group"
        onConfirm={() => { deleteGroup(deleteGrp); setDeleteGrp(null) }}
        onCancel={() => setDeleteGrp(null)} />
      <DeleteConfirmModal open={!!deleteGoal} itemType="goal"
        onConfirm={() => { deleteSharedGoal(deleteGoal); setDeleteGoal(null) }}
        onCancel={() => setDeleteGoal(null)} />

      {/* ── Header ── */}
      <div className="pg-header">
        <div>
          <h1 className="pg-title">👥 Group <span className="gradient-text">Study</span></h1>
          <p className="pg-sub">
            Collaborate in real-time · Shared goals · Live sessions
            {connected
              ? <span style={{ marginLeft: 10, fontSize: 11, color: 'var(--teal)', background: 'rgba(20,214,184,.1)', padding: '2px 10px', borderRadius: 20 }}>🟢 Live</span>
              : <span style={{ marginLeft: 10, fontSize: 11, color: 'var(--text3)', background: 'rgba(255,255,255,.05)', padding: '2px 10px', borderRadius: 20 }}>⚫ Offline</span>
            }
          </p>
        </div>
        <div className="pg-actions">
          <button className="btn-ghost" onClick={() => { setShowJoinModal(true); setJoinCode(''); setJoinError('') }}>
            🔑 Join Room
          </button>
          <button className="btn-primary" onClick={() => { setShowRoomForm(s => !s); setRoomFormErr('') }}>
            {showRoomForm ? '✕ Cancel' : '+ Create Room'}
          </button>
        </div>
      </div>

      {/* ── Stats row ── */}
      <div className="pg-grid-4">
        {[
          { l: 'Active Rooms',  v: rooms.length,       icon: '🏠', color: 'var(--teal)' },
          { l: 'Study Groups',  v: groups.length,      icon: '⚡', color: '#f7c948'     },
          { l: 'Shared Goals',  v: sharedGoals.length, icon: '🎯', color: '#a855f7'     },
          { l: 'Friends Online',v: onlineCount,        icon: '🟢', color: '#22c55e'     },
        ].map(s => (
          <div key={s.l} className="mini-stat">
            <div className="mini-stat-val" style={{ color: s.color }}>{s.icon} {s.v}</div>
            <div className="mini-stat-lbl">{s.l}</div>
          </div>
        ))}
      </div>

      {/* ── Join Modal ── */}
      {showJoinModal && (
        <div className="gs-modal-overlay" onClick={() => setShowJoinModal(false)}>
          <div className="gs-modal" onClick={e => e.stopPropagation()}>
            <div className="pg-card-header">
              <span className="pg-card-title">🔑 Join a Study Room</span>
              <button className="btn-icon" onClick={() => setShowJoinModal(false)}>×</button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text3)', margin: '0 0 14px' }}>
              Enter the room code shared by your friend. Codes look like <b style={{ color: 'var(--teal)' }}>PHY-4821</b>.
            </p>
            <input className="settings-input"
              placeholder="Paste room code here..."
              value={joinCode}
              onChange={e => { setJoinCode(e.target.value.toUpperCase()); setJoinError('') }}
              onKeyDown={e => e.key === 'Enter' && handleJoinByCode()} />
            {joinError && <div style={{ fontSize: 12, color: 'var(--red)', marginTop: 6 }}>⚠ {joinError}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}
                onClick={handleJoinByCode} disabled={joinLoading}>
                {joinLoading ? 'Joining…' : 'Join Room'}
              </button>
              <button className="btn-ghost" onClick={() => setShowJoinModal(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create Room Form ── */}
      {showRoomForm && (
        <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="pg-card-header">
            <span className="pg-card-title">🏠 Create Study Room</span>
            <span style={{ fontSize: 11, color: 'var(--teal)', background: 'rgba(20,214,184,.1)', padding: '3px 10px', borderRadius: 20 }}>
              A room code will be auto-generated
            </span>
          </div>
          {roomFormErr && <div style={{ fontSize: 12, color: 'var(--red)' }}>⚠ {roomFormErr}</div>}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ flex: 2, minWidth: 160 }}>
              <label className="settings-label">Room Name *</label>
              <input className="settings-input" placeholder="e.g. JEE Physics Grind"
                value={roomForm.name}
                onChange={e => setRoomForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div style={{ flex: 1, minWidth: 100 }}>
              <label className="settings-label">Max Members</label>
              <input className="settings-input" type="number" min={2} max={50}
                value={roomForm.max}
                onChange={e => setRoomForm(f => ({ ...f, max: e.target.value }))} />
            </div>
          </div>
          {/* Subject — dropdown + custom */}
          <div>
            <label className="settings-label">Subject *</label>
            <select className="settings-input" value={roomForm.subject}
              onChange={e => setRoomForm(f => ({ ...f, subject: e.target.value, customSubject: '' }))}>
              <option value="">— pick a subject —</option>
              {PRESET_SUBJECTS.map(s => <option key={s}>{s}</option>)}
            </select>
            <input className="settings-input" style={{ marginTop: 8, fontSize: 13 }}
              placeholder="Or type custom subject (e.g. DBMS, OS Lab, AI...)"
              value={roomForm.customSubject}
              onChange={e => setRoomForm(f => ({ ...f, customSubject: e.target.value }))} />
            {resolveSubject(roomForm.subject, roomForm.customSubject) && (
              <div style={{ fontSize: 11, color: 'var(--teal)', fontStyle: 'italic', marginTop: 4 }}>
                ✓ Subject: <b>{resolveSubject(roomForm.subject, roomForm.customSubject)}</b>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleCreateRoom}>
              Create Room
            </button>
            <button className="btn-ghost" style={{ padding: '8px 16px' }}
              onClick={() => { setShowRoomForm(false); setRoomFormErr('') }}>Cancel</button>
          </div>
        </div>
      )}

      {/* ── Tab navigation ── */}
      <div className="tabs-row" style={{ borderBottom: '1px solid var(--border)', paddingBottom: 6 }}>
        {[['rooms','🏠 Rooms'], ['groups','⚡ Groups'], ['goals','🎯 Goals'], ['friends','👥 Friends']].map(([v, label]) => (
          <button key={v} className={`tab-btn${tab === v ? ' active' : ''}`} onClick={() => setTab(v)}>
            {label}
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════ ROOMS TAB ═════════════════════════════ */}
      {tab === 'rooms' && (
        <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>

          {/* Room list */}
          <div style={{ flex: 2, minWidth: 300, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="pg-card-header" style={{ padding: '4px 0' }}>
              <span className="pg-card-title">🏠 Active Study Rooms</span>
              <span className="chip chip-teal">{liveCount} live now</span>
            </div>

            {rooms.length === 0 ? (
              <div className="pg-card">
                <div className="empty-state">
                  <span className="empty-icon">🏠</span>
                  <span className="empty-text">No rooms yet. Create one or join with a code!</span>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <button className="btn-primary" onClick={() => setShowRoomForm(true)}>+ Create Room</button>
                    <button className="btn-ghost" onClick={() => setShowJoinModal(true)}>🔑 Join Room</button>
                  </div>
                </div>
              </div>
            ) : (
              rooms.map(r => {
                const isActive  = activeRoomId === r.id
                const presence  = roomPresence[r.id]
                const liveCount = presence?.count ?? r.memberCount ?? r.members ?? 1
                return (
                  <div key={r.id} className={`pg-card${isActive ? ' glow-card' : ''}`} style={{
                    border: isActive ? '1.5px solid rgba(20,214,184,.4)' : '1px solid var(--border)',
                    background: isActive ? 'rgba(20,214,184,.03)' : undefined,
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 26 }}>{subIcon(r.subject)}</span>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 }}>{r.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 3 }}>
                            {r.subject} · Code:{' '}
                            <span style={{ color: 'var(--teal)', fontWeight: 700, letterSpacing: 1 }}>{r.code}</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        {r.status === 'live' && <span className="chip chip-red" style={{ fontSize: 10 }}>🔴 Live</span>}
                        {isActive && <span className="chip chip-teal" style={{ fontSize: 10 }}>● Active</span>}
                        <button onClick={() => navigator.clipboard?.writeText(r.code)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--text3)' }}
                          title="Copy code">📋</button>
                        <button onClick={() => setDeleteRoom(r.id)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 14 }}
                          title="Delete">🗑️</button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {Array.from({ length: Math.min(liveCount, 5) }).map((_, i) => (
                          <div key={i} style={{ width: 26, height: 26, borderRadius: '50%', background: AVATAR_COLORS[i % AVATAR_COLORS.length] + '30', border: `1.5px solid ${AVATAR_COLORS[i % AVATAR_COLORS.length]}60`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: AVATAR_COLORS[i % AVATAR_COLORS.length], marginLeft: i === 0 ? 0 : -6 }}>
                            {String.fromCharCode(65 + i)}
                          </div>
                        ))}
                        <span style={{ fontSize: 11, color: 'var(--text3)', marginLeft: 8 }}>
                          {isActive ? liveCount : (r.memberCount || 1)}/{r.max || 10} members
                        </span>
                      </div>
                      {r.host?.name && <span style={{ fontSize: 11, color: 'var(--text3)' }}>host: {r.host.name}</span>}
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      {isActive ? (
                        <button className="btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                          onClick={leaveActiveRoom}>
                          ✕ Leave Room
                        </button>
                      ) : (
                        <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                          onClick={() => enterRoom(r.id)}>
                          ▶ Enter Room
                        </button>
                      )}
                      <button className="btn-ghost" style={{ fontSize: 12, padding: '7px 12px' }}
                        onClick={() => handleLeaveRoom(r.id)}>
                        Leave
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Live chat panel */}
          <div style={{ flex: 1.2, minWidth: 280, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activeRoom ? (
              <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 0, overflow: 'hidden' }}>
                <div className="pg-card-header" style={{ marginBottom: 12 }}>
                  <span className="pg-card-title">💬 {activeRoom.name}</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--teal)', background: 'rgba(20,214,184,.1)', padding: '2px 8px', borderRadius: 20 }}>
                      🟢 {roomPresence[activeRoomId]?.count ?? 1} online
                    </span>
                  </div>
                </div>

                {/* Group focus toggle */}
                <button style={{ marginBottom: 10, width: '100%', fontFamily: 'Outfit,sans-serif', fontWeight: 700, fontSize: 12, padding: '8px', borderRadius: 10, cursor: 'pointer', background: groupFocusOn ? 'rgba(239,68,68,.12)' : 'rgba(20,214,184,.1)', border: groupFocusOn ? '1px solid rgba(239,68,68,.3)' : '1px solid rgba(20,214,184,.25)', color: groupFocusOn ? '#f87171' : 'var(--teal)' }}
                  onClick={handleToggleGroupFocus}>
                  {groupFocusOn ? '⏸ Stop Group Focus' : '▶ Start Group Focus Session'}
                </button>

                {/* Chat log */}
                <div style={{ flex: 1, maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
                  {chatLog.length === 0 && (
                    <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center', padding: '20px 0' }}>
                      No messages yet — say hello! 👋
                    </div>
                  )}
                  {chatLog.map((c, i) =>
                    c.sys ? (
                      <div key={i} style={{ textAlign: 'center', fontSize: 11, color: 'var(--text3)', fontStyle: 'italic', padding: '2px 0' }}>
                        {c.text} · {c.ts}
                      </div>
                    ) : (
                      <div key={i} style={{ display: 'flex', gap: 7, alignItems: 'flex-start', flexDirection: c.mine ? 'row-reverse' : 'row' }}>
                        <div style={{ width: 26, height: 26, borderRadius: '50%', background: c.color + '25', border: `1.5px solid ${c.color}50`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, color: c.color, flexShrink: 0 }}>
                          {c.init}
                        </div>
                        <div style={{ maxWidth: '72%' }}>
                          <div style={{ fontSize: 10, color: 'var(--text3)', marginBottom: 2, textAlign: c.mine ? 'right' : 'left' }}>
                            {c.from} · {c.ts}
                          </div>
                          <div style={{ fontSize: 13, color: 'var(--text)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: c.mine ? '12px 12px 4px 12px' : '12px 12px 12px 4px', padding: '8px 12px', lineHeight: 1.5 }}>
                            {c.text}
                          </div>
                        </div>
                      </div>
                    )
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat input */}
                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <input className="settings-input" style={{ flex: 1, fontSize: 13 }}
                    placeholder="Type a message…"
                    value={chatMsg}
                    onChange={e => setChatMsg(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendChat()} />
                  <button className="btn-primary" style={{ padding: '9px 14px', fontSize: 13 }} onClick={sendChat}>↑</button>
                </div>
              </div>
            ) : (
              <div className="pg-card">
                <div className="empty-state" style={{ padding: '30px 0' }}>
                  <span className="empty-icon">💬</span>
                  <span className="empty-text">Enter a room to start chatting live with your study group.</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════ GROUPS TAB ════════════════════════════ */}
      {tab === 'groups' && (
        <>
          {/* Create group form */}
          <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="pg-card-header">
              <span className="pg-card-title">⚡ My Study Groups</span>
              <button className="btn-primary" style={{ padding: '6px 12px', fontSize: 11 }}
                onClick={() => { setShowGroupForm(s => !s); setGroupFormErr('') }}>
                {showGroupForm ? '✕ Cancel' : '+ New Group'}
              </button>
            </div>
            {showGroupForm && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
                {groupFormErr && <div style={{ fontSize: 12, color: 'var(--red)' }}>⚠ {groupFormErr}</div>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input className="settings-input" style={{ flex: 2, minWidth: 160 }}
                    placeholder="Group name e.g. JEE Toppers 2026"
                    value={groupForm.name}
                    onChange={e => setGroupForm(f => ({ ...f, name: e.target.value }))} />
                  <input className="settings-input" style={{ flex: 0.5, minWidth: 60 }}
                    placeholder="Icon 🏆"
                    value={groupForm.icon}
                    onChange={e => setGroupForm(f => ({ ...f, icon: e.target.value }))} />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleCreateGroup}>Create Group</button>
                  <button className="btn-ghost" style={{ padding: '8px 14px' }} onClick={() => setShowGroupForm(false)}>Cancel</button>
                </div>
              </div>
            )}
          </div>

          {groups.length === 0 ? (
            <div className="pg-card">
              <div className="empty-state">
                <span className="empty-icon">👥</span>
                <span className="empty-text">No groups yet. Create your first study group!</span>
                <button className="btn-primary" onClick={() => setShowGroupForm(true)}>+ Create Group</button>
              </div>
            </div>
          ) : (
            <div className="pg-grid-2" style={{ gap: 14 }}>
              {groups.map(g => (
                <div key={g.id} className="pg-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                    <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(20,214,184,.12)', border: '1px solid rgba(20,214,184,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}>
                      {g.icon || '🏆'}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>{g.name}</div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="chip chip-teal" style={{ fontSize: 10 }}>
                          👥 {g.memberCount ?? g.members?.length ?? 1} members
                        </span>
                        <span className="chip chip-green" style={{ fontSize: 10 }}>
                          🎯 {sharedGoals.filter(sg => sg.groupId === g.id).length} goals
                        </span>
                      </div>
                    </div>
                    <button onClick={() => setDeleteGrp(g.id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 14 }}>🗑️</button>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    <button className="btn-ghost" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                      onClick={() => { setTab('goals'); setGoalForm(f => ({ ...f })) }}>
                      Goals →
                    </button>
                    <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', fontSize: 12, padding: '4px 8px' }}
                      onClick={() => setInviteGroup(inviteGroup === g.id ? null : g.id)}>
                      + Invite
                    </button>
                  </div>
                  {inviteGroup === g.id && (
                    <div style={{ marginTop: 10, padding: 10, background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 11, marginBottom: 6 }}>Invite member by email:</div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input className="settings-input" style={{ flex: 1, fontSize: 12, padding: '6px' }}
                          placeholder="Friend's email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} />
                        <button className="btn-primary" style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => handleInviteToGroup(g.id)}>Send</button>
                      </div>
                      {inviteMsg && <div style={{ fontSize: 11, marginTop: 6, color: inviteMsg.type === 'error' ? 'var(--red)' : 'var(--teal)' }}>{inviteMsg.text}</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ══════════════════════════════ GOALS TAB ═════════════════════════════ */}
      {tab === 'goals' && (
        <>
          <div className="pg-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="pg-card-header">
              <span className="pg-card-title">🎯 Shared Goals</span>
              <button className="btn-ghost" style={{ padding: '5px 12px', fontSize: 11 }}
                onClick={() => { setShowGoalForm(s => !s); setGoalFormErr('') }}>
                {showGoalForm ? '✕ Cancel' : '+ Add Goal'}
              </button>
            </div>

            {showGoalForm && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '12px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
                {goalFormErr && <div style={{ fontSize: 12, color: 'var(--red)' }}>⚠ {goalFormErr}</div>}
                {groups.length === 0 && (
                  <div style={{ fontSize: 12, color: '#f7c948', background: 'rgba(247,201,72,.1)', padding: '8px 12px', borderRadius: 8 }}>
                    ⚡ You need a study group first. <button className="btn-ghost" style={{ fontSize: 11, padding: '2px 8px', marginLeft: 6 }} onClick={() => setTab('groups')}>Create Group →</button>
                  </div>
                )}
                <input className="settings-input" placeholder="Goal title e.g. Finish Thermodynamics"
                  value={goalForm.title}
                  onChange={e => setGoalForm(f => ({ ...f, title: e.target.value }))} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <select className="settings-input" value={goalForm.subject}
                      onChange={e => setGoalForm(f => ({ ...f, subject: e.target.value, customSubject: '' }))}>
                      <option value="">— subject —</option>
                      {PRESET_SUBJECTS.map(s => <option key={s}>{s}</option>)}
                    </select>
                    <input className="settings-input" style={{ marginTop: 6, fontSize: 13 }}
                      placeholder="Or type custom subject..."
                      value={goalForm.customSubject}
                      onChange={e => setGoalForm(f => ({ ...f, customSubject: e.target.value }))} />
                  </div>
                  <input className="settings-input" type="date" style={{ flex: 1 }}
                    value={goalForm.due}
                    onChange={e => setGoalForm(f => ({ ...f, due: e.target.value }))} />
                </div>
                {resolveSubject(goalForm.subject, goalForm.customSubject) && (
                  <div style={{ fontSize: 11, color: 'var(--teal)', fontStyle: 'italic' }}>
                    ✓ Subject: <b>{resolveSubject(goalForm.subject, goalForm.customSubject)}</b>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn-primary" style={{ padding: '8px 20px' }} onClick={handleAddGoal}>Add Goal</button>
                  <button className="btn-ghost" style={{ padding: '8px 14px' }} onClick={() => setShowGoalForm(false)}>Cancel</button>
                </div>
              </div>
            )}
          </div>

          {sharedGoals.length === 0 ? (
            <div className="pg-card">
              <div className="empty-state">
                <span className="empty-icon">🎯</span>
                <span className="empty-text">No shared goals yet. Add one for your study group!</span>
                <button className="btn-primary" onClick={() => setShowGoalForm(true)}>+ Add Goal</button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {sharedGoals.map(g => (
                <div key={g.id} className="pg-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 22 }}>{g.icon || subIcon(g.subject)}</span>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.2 }}>{g.title}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>
                          {g.subject} · Due: <b style={{ color: g.pct >= 100 ? 'var(--teal)' : 'var(--text2)' }}>{g.due || '—'}</b>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span style={{ fontFamily: 'Outfit,sans-serif', fontWeight: 800, fontSize: 20, color: g.pct >= 100 ? 'var(--teal)' : '#f7c948' }}>{g.pct || 0}%</span>
                      <button onClick={() => updateGoalProgress(g.id, (g.pct || 0) + 10)}
                        style={{ background: 'rgba(20,214,184,.12)', border: '1px solid rgba(20,214,184,.25)', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: 'var(--teal)', fontFamily: 'Outfit,sans-serif' }}
                        title="+10% progress">
                        +10%
                      </button>
                      <button onClick={() => setDeleteGoal(g.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 14 }}>🗑️</button>
                    </div>
                  </div>
                  <div className="prog-track">
                    <div className="prog-fill" style={{ width: `${g.pct || 0}%`, background: g.pct >= 100 ? 'var(--teal)' : (g.color || '#a855f7'), transition: 'width .5s ease' }} />
                  </div>
                  {g.pct >= 100 && (
                    <div style={{ fontSize: 12, color: 'var(--teal)', marginTop: 6, fontWeight: 700 }}>🎉 Goal completed!</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ═══════════════════════════ FRIENDS TAB ══════════════════════════════ */}
      {tab === 'friends' && (
        <>
          {friendRequests.length > 0 && (
            <div className="pg-card" style={{ marginBottom: 16 }}>
              <div className="pg-card-header" style={{ marginBottom: 14 }}>
                <span className="pg-card-title">📨 Pending Friend Requests</span>
                <span className="chip chip-red">{friendRequests.length} new</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {friendRequests.map(r => (
                  <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 10, background: 'var(--surface)', borderRadius: 8, border: '1px solid var(--border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(20,214,184,.15)', color: 'var(--teal)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
                        {initials(r.sender?.name || 'User')}
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600 }}>{r.sender?.name || 'User'}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>{r.sender?.email}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn-primary" style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => handleAcceptRequest(r.id)}>Accept</button>
                      <button className="btn-ghost" style={{ fontSize: 11, padding: '4px 10px' }} onClick={() => handleRejectRequest(r.id)}>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pg-card">
            <div className="pg-card-header" style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="pg-card-title">🟢 Friends Online</span>
                <span style={{ fontSize: 12, color: 'var(--text3)' }}>{onlineCount} of {friends.length} online</span>
              </div>
              <button className="btn-primary" style={{ padding: '4px 12px', fontSize: 11 }} onClick={() => setShowAddFriend(s => !s)}>
                {showAddFriend ? '✕ Cancel' : '+ Add Friend'}
              </button>
            </div>

            {showAddFriend && (
              <div style={{ marginBottom: 16, padding: '12px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, marginBottom: 8, color: 'var(--text2)' }}>Send a friend request by email:</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className="settings-input" style={{ flex: 1 }} placeholder="friend@example.com" value={addFriendEmail} onChange={e => setAddFriendEmail(e.target.value)} />
                  <button className="btn-primary" onClick={handleSendFriendRequest}>Send Request</button>
                </div>
                {addFriendMsg && <div style={{ fontSize: 12, marginTop: 8, color: addFriendMsg.type === 'error' ? 'var(--red)' : 'var(--teal)' }}>{addFriendMsg.text}</div>}
              </div>
            )}

            {friendsLoading ? (
              <div style={{ fontSize: 13, color: 'var(--text3)', textAlign: 'center', padding: '20px 0' }}>Loading friends…</div>
            ) : friends.length === 0 ? (
              <div className="empty-state">
                <span className="empty-icon">👥</span>
                <span className="empty-text">No friends yet. Add friends to see who's studying online!</span>
              </div>
            ) : (
              <div className="list-items">
                {friends.map(f => {
                  const name  = f.friend?.name || f.name || 'Friend'
                  const color = avatarColor(name)
                  return (
                    <div key={f.id} className="list-item">
                      <div style={{ width: 40, height: 40, borderRadius: '50%', background: color + '25', border: `2px solid ${color}50`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800, color, flexShrink: 0, position: 'relative' }}>
                        {initials(name)}
                        <div style={{ position: 'absolute', bottom: -2, right: -2, width: 10, height: 10, borderRadius: '50%', background: f.isOnline ? '#22c55e' : '#6b7280', border: '2px solid var(--card)' }} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>{name}</div>
                        <div style={{ fontSize: 11, color: f.isOnline ? '#22c55e' : 'var(--text3)' }}>
                          {f.isOnline ? '● Online'
                            : f.lastSeen ? `Last seen ${new Date(f.lastSeen).toLocaleDateString()}`
                            : 'Offline'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {activeRoomId && rooms.find(r => r.id === activeRoomId) && (
                          <button className="btn-ghost" style={{ fontSize: 11, padding: '5px 10px' }}
                            onClick={() => navigator.clipboard?.writeText(rooms.find(r => r.id === activeRoomId)?.code || '')}>
                            📋 Share Code
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Friends online empty hints */}
          <div className="pg-card" style={{ background: 'rgba(20,214,184,.03)', border: '1px solid rgba(20,214,184,.15)' }}>
            <div className="pg-card-header">
              <span className="pg-card-title">💡 Invite Friends</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                { e: '🔑', t: 'Share your room code with a friend to let them join instantly' },
                { e: '👥', t: 'Create a study group to track shared goals together' },
                { e: '📲', t: 'Friends can join via the "Join Room" button with your code' },
                { e: '🟢', t: 'Online status updates live when friends are in the same room' },
              ].map((tip, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span style={{ fontSize: 18 }}>{tip.e}</span>
                  <span style={{ fontSize: 12, color: 'var(--text2)' }}>{tip.t}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
