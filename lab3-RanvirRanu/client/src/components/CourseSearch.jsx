import React, { useState } from 'react';
import { api } from '../api';

export default function CourseSearch() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [expandedData, setExpandedData] = useState(null);
  const [err, setErr] = useState('');

  async function doSearch(e) {
    e && e.preventDefault();
    setErr('');
    try {
      const data = await api.searchCourses(q);
      setResults(data);
      setExpanded(null);
      setExpandedData(null);
    } catch (err) {
      setErr(err.response?.data?.error || 'Search failed');
    }
  }

  async function toggleExpand(courseId) {
    if (expanded === courseId) {
      setExpanded(null);
      setExpandedData(null);
      return;
    }
    setExpanded(courseId);
    try {
      const data = await api.getCourseSheetsPublic(courseId);
      setExpandedData(data);
    } catch (err) {
      setExpandedData(null);
      setErr(err.response?.data?.error || 'Failed to load course details');
    }
  }

  return (
    <div className="panel">
      <h2>Browse Courses & Sign-Up Sheets</h2>
      <form onSubmit={doSearch}>
        <input
          placeholder="Search by course code, name or section"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
        <button type="submit">Search</button>
      </form>
      {err && <div className="error">{err}</div>}
      <div style={{ marginTop: '0.5rem' }}>
        {results.map(c => (
          <div key={c.id} style={{ marginBottom: '0.75rem' }}>
            <div>
              <strong>
                {c.termCode} {c.section} — {c.name}
              </strong>
              <button
                type="button"
                style={{ marginLeft: '0.5rem' }}
                onClick={() => toggleExpand(c.id)}
              >
                {expanded === c.id ? 'Hide' : 'View Details'}
              </button>
            </div>
            <div style={{ fontSize: '0.8rem', marginLeft: '0.5rem' }}>
              {(c.sheets || []).map(s => (
                <div key={s.id}>
                  Assignment <strong>{s.assignment}</strong> •{' '}
                  <span className="badge">
                    {s.totalSlots} slots, capacity {s.totalCapacity}, {s.totalSignups} signed up
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {expanded && expandedData && (
        <div style={{ marginTop: '1rem' }}>
          <h3>
            Slots for {expandedData.course.termCode} {expandedData.course.section} —{' '}
            {expandedData.course.name}
          </h3>
          {(expandedData.sheets || []).map(sheet => (
            <div key={sheet.id} style={{ marginBottom: '0.5rem' }}>
              <strong>{sheet.assignment}</strong>
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Capacity</th>
                    <th>Signed up</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.slots.map(s => (
                    <tr key={s.index}>
                      <td>{s.index}</td>
                      <td>{new Date(s.startTime).toLocaleString()}</td>
                      <td>{new Date(s.endTime).toLocaleString()}</td>
                      <td>{s.maxMembers}</td>
                      <td>{s.numSignups}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
