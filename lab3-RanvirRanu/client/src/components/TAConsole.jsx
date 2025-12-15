import React, { useState } from 'react';
import CourseManager from './ta/CourseManager';
import MemberManager from './ta/MemberManager';
import SheetManager from './ta/SheetManager';
import GradingView from './ta/GradingView';

export default function TAConsole() {
  const [tab, setTab] = useState('courses');

  return (
    <div className="panel">
      <h2>TA / Admin Console</h2>
      <div className="tabs">
        <div
          className={tab === 'courses' ? 'tab active' : 'tab'}
          onClick={() => setTab('courses')}
        >
          Courses
        </div>
        <div
          className={tab === 'members' ? 'tab active' : 'tab'}
          onClick={() => setTab('members')}
        >
          Members
        </div>
        <div
          className={tab === 'sheets' ? 'tab active' : 'tab'}
          onClick={() => setTab('sheets')}
        >
          Sheets & Slots
        </div>
        <div
          className={tab === 'grading' ? 'tab active' : 'tab'}
          onClick={() => setTab('grading')}
        >
          Grading
        </div>
      </div>

      {tab === 'courses' && <CourseManager />}
      {tab === 'members' && <MemberManager />}
      {tab === 'sheets' && <SheetManager />}
      {tab === 'grading' && <GradingView />}
    </div>
  );
}
