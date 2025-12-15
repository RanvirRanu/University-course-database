import React, { useState } from 'react';
import { api } from '../../api';

export default function GradingModal({ sheetId, slotIndex, username, existing, onClose }) {
  const [mark, setMark] = useState(existing?.mark ?? '');
  const [bonus, setBonus] = useState(existing?.bonus ?? '');
  const [penalty, setPenalty] = useState(existing?.penalty ?? '');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    if (!comment.trim()) {
      setErr('A comment is required when entering or changing a mark.');
      return;
    }
    setLoading(true);
    try {
      await api.gradeStudent(sheetId, slotIndex, {
        username,
        mark,
        bonus,
        penalty,
        comment
      });
      onClose();
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to save grade');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h3>Grade student {username}</h3>
        {existing && (
          <p style={{ fontSize: '0.85rem' }}>
            Current mark: {existing.mark ?? '-'}, bonus: {existing.bonus ?? '-'}, penalty:{' '}
            {existing.penalty ?? '-'}
            <br />
            Previous comments:
            <br />
            <code style={{ whiteSpace: 'pre-wrap' }}>{existing.comment || '(none)'}</code>
          </p>
        )}
        <form onSubmit={submit}>
          <label>
            Mark
            <input value={mark} onChange={e => setMark(e.target.value)} />
          </label>
          <label>
            Bonus
            <input value={bonus} onChange={e => setBonus(e.target.value)} />
          </label>
          <label>
            Penalty
            <input value={penalty} onChange={e => setPenalty(e.target.value)} />
          </label>
          <label>
            New comment (required)
            <textarea
              rows={3}
              value={comment}
              onChange={e => setComment(e.target.value)}
            />
          </label>
          {err && <div className="error">{err}</div>}
          <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
            <button type="submit" disabled={loading}>
              {loading ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
