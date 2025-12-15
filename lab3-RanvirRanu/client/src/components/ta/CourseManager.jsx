import React, { useEffect, useState } from 'react';
import { api } from '../../api';

export default function CourseManager() {
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({ termCode: '', name: '', section: '' });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  async function load() {
    setErr('');
    try {
      const data = await api.listCourses();
      setCourses(data);
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to load courses');
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.createCourse(form);
      setForm({ termCode: '', name: '', section: '' });
      setMsg('Course created.');
      load();
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to create course');
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this course? This cannot be undone.')) return;
    setErr('');
    setMsg('');
    try {
      await api.deleteCourse(id);
      setMsg('Course deleted.');
      load();
    } catch (err) {
      setErr(err.response?.data?.error || 'Failed to delete course');
    }
  }

  return (
    <div>
      <h3>Courses</h3>
      <form onSubmit={create}>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            placeholder="Term code (e.g. 2025W)"
            value={form.termCode}
            onChange={e => setForm({ ...form, termCode: e.target.value })}
            required
          />
          <input
            placeholder="Course name"
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            placeholder="Section"
            value={form.section}
            onChange={e => setForm({ ...form, section: e.target.value })}
            required
          />
          <button type="submit">Add course</button>
        </div>
      </form>
      {msg && <div>{msg}</div>}
      {err && <div className="error">{err}</div>}

      <table className="table" style={{ marginTop: '0.5rem' }}>
        <thead>
          <tr>
            <th>Term</th>
            <th>Section</th>
            <th>Name</th>
            <th>Members</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {courses.map(c => (
            <tr key={c.id}>
              <td>{c.termCode}</td>
              <td>{c.section}</td>
              <td>{c.name}</td>
              <td>{(c.members || []).length}</td>
              <td>
                <button className="danger" onClick={() => remove(c.id)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {courses.length === 0 && (
            <tr>
              <td colSpan={5}>No courses yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
