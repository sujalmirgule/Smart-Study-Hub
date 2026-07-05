import { useEffect } from 'react'

/**
 * DeleteConfirmModal
 * A small, compact, theme-matching confirmation dialog.
 *
 * Props:
 *   open      – boolean
 *   itemType  – string: 'task' | 'exam' | 'assignment' | 'revision item' | 'room' | 'group' | 'goal' | 'session' | 'note' | etc.
 *   onConfirm – () => void  called when Delete is clicked
 *   onCancel  – () => void  called when Cancel / overlay / Esc is clicked
 */
export default function DeleteConfirmModal({ open, itemType = 'item', onConfirm, onCancel }) {
  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onCancel])

  if (!open) return null

  const title = `Delete ${itemType}?`

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed', inset: 0, zIndex: 10000,
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--card)',
          border: '1px solid rgba(255,91,91,0.25)',
          borderRadius: 14,
          padding: '24px 28px',
          maxWidth: 360,
          width: '100%',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
        }}
      >
        {/* Icon + Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'rgba(255,91,91,0.12)',
            border: '1px solid rgba(255,91,91,0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 16, flexShrink: 0,
          }}>🗑️</div>
          <div style={{
            fontFamily: 'Outfit, sans-serif',
            fontWeight: 700,
            fontSize: 15,
            color: 'var(--text)',
          }}>{title}</div>
        </div>

        {/* Message */}
        <p style={{
          fontSize: 13,
          color: 'var(--text3)',
          lineHeight: 1.6,
          marginBottom: 20,
        }}>
          This item will be removed permanently.
        </p>

        {/* Buttons */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className="btn-ghost"
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="btn-primary"
            style={{
              flex: 1,
              justifyContent: 'center',
              background: 'rgba(255,91,91,0.15)',
              color: 'var(--red)',
              border: '1px solid rgba(255,91,91,0.35)',
              boxShadow: 'none',
            }}
            onClick={onConfirm}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  )
}
