import React, { useEffect, useState } from 'react';
import { api } from '../../api';

export default function MemberManager() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [form, setForm] = useState({ firstName: '', lastName: '', username: '', password: '' });
  const [csvFile, setCsvFile] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  async function loadCourses() {
    setErr('');
    try {
      const data = await api.listCourses();
      setCourses(data);
      if (!selectedCourse && data.length > 0) setSelectedCourse(data[0].id);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to load courses');
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  async function addMember(e) {
    e.preventDefault();
    if (!selectedCourse) {
      setErr('Select a course first.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      await api.addMember(selectedCourse, form);
      setMsg('Member added (or linked) to course.');
      setForm({ firstName: '', lastName: '', username: '', password: '' });
      loadCourses();
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to add member');
    }
  }

  async function uploadCSV() {
    if (!selectedCourse) {
      setErr('Select a course first.');
      return;
    }
    if (!csvFile) {
      setErr('Choose a CSV file first.');
      return;
    }
    setErr('');
    setMsg('');
    try {
      const res = await api.uploadMembersCSV(selectedCourse, csvFile);
      setMsg(`Bulk upload complete. Added: ${(res.added || []).join(', ') || 'none'}.`);
      setCsvFile(null);
      const input = document.getElementById('csv-input');
      if (input) input.value = '';
      loadCourses();
    } catch (err) {
      setErr(err.response?.data?.error || 'CSV upload failed');
    }
  }

  return (
    <div>
      <h3>Course Members</h3>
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

      <form onSubmit={addMember}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            placeholder="First name"
            value={form.firstName}
            onChange={e => setForm({ ...form, firstName: e.target.value })}
          />
          <input
            placeholder="Last name"
            value={form.lastName}
            onChange={e => setForm({ ...form, lastName: e.target.value })}
          />
          <input
            placeholder="Username"
            value={form.username}
            onChange={e => setForm({ ...form, username: e.target.value })}
            required
          />
          <input
            placeholder="Initial password"
            type="password"
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            required
          />
          <button type="submit">Add member</button>
        </div>
      </form>

      <div style={{ marginTop: '0.75rem' }}>
        <h4>Bulk upload via CSV</h4>
        <input
          id="csv-input"
          type="file"
          accept=".csv"
          onChange={e => setCsvFile(e.target.files?.[0] || null)}
        />
        <button type="button" onClick={uploadCSV}>
          Upload CSV
        </button>
      </div>

      {msg && <div>{msg}</div>}
      {err && <div className="error">{err}</div>}
    </div>
  );
}
