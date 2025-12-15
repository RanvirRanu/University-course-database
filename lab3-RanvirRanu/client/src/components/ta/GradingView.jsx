import React, { useEffect, useState } from 'react';
import { api } from '../../api';
import GradingModal from './GradingModal';

export default function GradingView() {
  const [current, setCurrent] = useState(null);
  const [err, setErr] = useState('');
  const [selected, setSelected] = useState(null);

  async function loadCurrent() {
    setErr('');
    try {
      const data = await api.gradingCurrent();
      setCurrent(data && data.slot ? data : null);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to load grading slot');
    }
  }

  useEffect(() => {
    loadCurrent();
  }, []);

  if (!current) {
    return (
      <div>
        <h3>Grading mode</h3>
        <p>No current or upcoming slot found.</p>
        {err && <div className="error">{err}</div>}
      </div>
    );
  }

  const { sheet, slotIndex, slot } = current;

  return (
    <div>
      <h3>Grading mode</h3>
      <p>
        Course ID: {sheet.courseId} • Assignment: <strong>{sheet.assignment}</strong>
      </p>
      <p>
        Slot #{slotIndex} — {new Date(slot.startTime).toLocaleString()} →{' '}
        {new Date(slot.endTime).toLocaleString()}
      </p>

      <table className="table">
        <thead>
          <tr>
            <th>Student</th>
            <th>Mark</th>
            <th>Bonus</th>
            <th>Penalty</th>
            <th>Graded by</th>
            <th>Graded at</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {(slot.signups || []).map(su => {
            const mark = slot.marks && slot.marks[su.username];
            return (
              <tr key={su.username}>
                <td>
                  {su.lastName} {su.firstName} ({su.username})
                </td>
                <td>{mark?.mark ?? '-'}</td>
                <td>{mark?.bonus ?? '-'}</td>
                <td>{mark?.penalty ?? '-'}</td>
                <td>{mark?.gradedBy ?? '-'}</td>
                <td>{mark?.gradedAt ? new Date(mark.gradedAt).toLocaleString() : '-'}</td>
                <td>
                  <button
                    onClick={() =>
                      setSelected({
                        username: su.username,
                        sheetId: sheet.id,
                        slotIndex
                      })
                    }
                  >
                    Grade / edit
                  </button>
                </td>
              </tr>
            );
          })}
          {(slot.signups || []).length === 0 && (
            <tr>
              <td colSpan={7}>No sign-ups for this slot.</td>
            </tr>
          )}
        </tbody>
      </table>

      {selected && (
        <GradingModal
          sheetId={selected.sheetId}
          slotIndex={selected.slotIndex}
          username={selected.username}
          existing={slot.marks && slot.marks[selected.username]}
          onClose={() => {
            setSelected(null);
            loadCurrent();
          }}
        />
      )}

      {err && <div className="error">{err}</div>}
    </div>
  );
}