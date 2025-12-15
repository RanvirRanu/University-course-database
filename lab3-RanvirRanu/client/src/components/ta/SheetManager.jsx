import React, { useEffect, useState } from 'react';
import { api } from '../../api';

export default function SheetManager() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [assignment, setAssignment] = useState('');
  const [sheets, setSheets] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [slotForm, setSlotForm] = useState({
    startTime: '',
    endTime: '',
    maxMembers: 1
  });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  async function loadCourses() {
    try {
      const data = await api.listCourses();
      setCourses(data);
      if (!selectedCourse && data.length > 0) setSelectedCourse(data[0].id);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to load courses');
    }
  }

  async function loadSheetsForCourse(courseId) {
    try {
      const data = await api.getCourseSheetsPublic(courseId);
      setSheets(data.sheets || []);
      if (data.sheets && data.sheets.length > 0) {
        setSelectedSheet(data.sheets[0].id);
      } else {
        setSelectedSheet('');
      }
    } catch (err) {
      setSheets([]);
      setSelectedSheet('');
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  useEffect(() => {
    if (selectedCourse) {
      loadSheetsForCourse(selectedCourse);
    }
  }, [selectedCourse]);

  async function createSheet(e) {
    e.preventDefault();
    if (!selectedCourse) {
      setErr('Select a course first.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await api.createSheet(selectedCourse, assignment);
      setAssignment('');
      setMsg('Sign-up sheet created.');
      loadSheetsForCourse(selectedCourse);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to create sign-up sheet');
    }
  }

  async function deleteSheet(sheetId) {
    if (!window.confirm('Delete this sign-up sheet? This cannot be undone.')) return;
    setErr('');
    setMsg('');
    try {
      await api.deleteSheet(sheetId);
      setMsg('Sign-up sheet deleted.');
      loadSheetsForCourse(selectedCourse);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to delete sign-up sheet');
    }
  }

  async function addSlot(e) {
    e.preventDefault();
    if (!selectedSheet) {
      setErr('Select a sign-up sheet first.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      const payload = {
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
        maxMembers: Number(slotForm.maxMembers)
      };
      await api.addSlot(selectedSheet, payload);
      setMsg('Slot added.');
      setSlotForm({ startTime: '', endTime: '', maxMembers: 1 });
      loadSheetsForCourse(selectedCourse);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to add slot');
    }
  }

  async function deleteSlot(sheetId, index) {
    if (!window.confirm('Delete this slot? This cannot be undone.')) return;
    setErr('');
    setMsg('');
    try {
      await api.deleteSlot(sheetId, index);
      setMsg('Slot deleted.');
      loadSheetsForCourse(selectedCourse);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to delete slot');
    }
  }

  return (
    <div>
      <h3>Sign-Up Sheets & Slots</h3>
      <label>
        Course
        <select
          value={selectedCourse}
          onChange={e => setSelectedCourse(e.target.value)}
        >
          <option value="">Select course...</option>
          {courses.map(c => (
            <option key={c.id} value={c.id}>
              {c.termCode} {c.section} — {c.name}
            </option>
          ))}
        </select>
      </label>

      <form onSubmit={createSheet}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            placeholder="Assignment name"
            value={assignment}
            onChange={e => setAssignment(e.target.value)}
            required
          />
          <button type="submit">Add sheet</button>
        </div>
      </form>

      <div style={{ marginTop: '0.75rem' }}>
        <h4>Existing sheets</h4>
        {sheets.map(s => (
          <div key={s.id} style={{ marginBottom: '0.5rem' }}>
            <div>
              <strong>{s.assignment}</strong>{' '}
              <button onClick={() => setSelectedSheet(s.id)}>Manage slots</button>
              <button className="danger" onClick={() => deleteSheet(s.id)}>
                Delete sheet
              </button>
            </div>
          </div>
        ))}
        {sheets.length === 0 && <div>No sheets for this course yet.</div>}
      </div>

      {selectedSheet && (
        <div style={{ marginTop: '1rem' }}>
          <h4>Add slot</h4>
          <form onSubmit={addSlot}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <label style={{ flex: '1 1 180px' }}>
                Start time
                <input
                  type="datetime-local"
                  value={slotForm.startTime}
                  onChange={e => setSlotForm({ ...slotForm, startTime: e.target.value })}
                  required
                />
              </label>
              <label style={{ flex: '1 1 180px' }}>
                End time
                <input
                  type="datetime-local"
                  value={slotForm.endTime}
                  onChange={e => setSlotForm({ ...slotForm, endTime: e.target.value })}
                  required
                />
              </label>
              <label style={{ flex: '0 0 120px' }}>
                Max members
                <input
                  type="number"
                  min="1"
                  value={slotForm.maxMembers}
                  onChange={e => setSlotForm({ ...slotForm, maxMembers: e.target.value })}
                  required
                />
              </label>
              <button type="submit">Add slot</button>
            </div>
          </form>

          <h4 style={{ marginTop: '0.75rem' }}>Slots (public view)</h4>
          {sheets
            .filter(s => s.id === selectedSheet)
            .flatMap(s =>
              s.slots.map(slot => (
                <div key={slot.index} style={{ marginBottom: '0.25rem' }}>
                  #{slot.index} {new Date(slot.startTime).toLocaleString()} →{' '}
                  {new Date(slot.endTime).toLocaleString()} — cap {slot.maxMembers}, signed up{' '}
                  {slot.numSignups}{' '}
                  <button
                    className="danger"
                    onClick={() => deleteSlot(selectedSheet, slot.index)}
                  >
                    Delete slot
                  </button>
                </div>
              ))
            )}
        </div>
      )}

      {msg && <div>{msg}</div>}
      {err && <div className="error">{err}</div>}
    </div>
  );
}
