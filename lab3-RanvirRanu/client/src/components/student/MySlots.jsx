import React, { useEffect, useState } from 'react';
import { api } from '../../api';

export default function MySlots() {
  const [slots, setSlots] = useState([]);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try {
      const data = await api.studentMySignups();
      setSlots(data);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to load your slots');
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div>
      <h3>Slots you've signed up for</h3>
      {err && <div className="error">{err}</div>}
      <table className="table">
        <thead>
          <tr>
            <th>Course ID</th>
            <th>Assignment</th>
            <th>Start</th>
            <th>End</th>
          </tr>
        </thead>
        <tbody>
          {slots.map((s, i) => (
            <tr key={i}>
              <td>{s.courseId}</td>
              <td>{s.assignment}</td>
              <td>{new Date(s.slot.startTime).toLocaleString()}</td>
              <td>{new Date(s.slot.endTime).toLocaleString()}</td>
            </tr>
          ))}
          {slots.length === 0 && (
            <tr>
              <td colSpan={4}>You are not signed up for any slots.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
