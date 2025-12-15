import React, { useEffect, useState } from 'react';
import { api } from '../../api';

export default function AvailableSlots() {
  const [slots, setSlots] = useState([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    setErr('');
    setMsg('');
    try {
      const data = await api.studentAvailable();
      setSlots(data);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to load available slots');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function signup(sheetId, slotIndex) {
    if (!window.confirm('Sign up for this slot?')) return;
    setErr('');
    setMsg('');
    try {
      await api.studentSignup(sheetId, slotIndex);
      setMsg('Signed up successfully.');
      load();
    } catch (err) {
      setErr(err.response?.data?.error || 'Sign-up failed');
    }
  }

  async function leave(sheetId, slotIndex) {
    if (!window.confirm('Leave this slot?')) return;
    setErr('');
    setMsg('');
    try {
      await api.studentLeave(sheetId, slotIndex);
      setMsg('Left slot successfully.');
      load();
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to leave slot');
    }
  }

  return (
    <div>
      <h3>Available slots to sign up</h3>
      {msg && <div>{msg}</div>}
      {err && <div className="error">{err}</div>}
      <table className="table">
        <thead>
          <tr>
            <th>Course ID</th>
            <th>Assignment</th>
            <th>Start</th>
            <th>End</th>
            <th>Capacity</th>
            <th>Signed up</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {slots.map((s, i) => (
            <tr key={i}>
              <td>{s.courseId}</td>
              <td>{s.assignment}</td>
              <td>{new Date(s.slot.startTime).toLocaleString()}</td>
              <td>{new Date(s.slot.endTime).toLocaleString()}</td>
              <td>{s.slot.maxMembers}</td>
              <td>{(s.slot.signups || []).length}</td>
              <td>
                <button onClick={() => signup(s.sheetId, s.slotIndex)}>Sign up</button>{' '}
                <button className="secondary" onClick={() => leave(s.sheetId, s.slotIndex)}>
                  Leave
                </button>
              </td>
            </tr>
          ))}
          {slots.length === 0 && (
            <tr>
              <td colSpan={7}>No slots currently available.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
