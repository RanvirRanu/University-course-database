import React, { useState } from 'react';
import MySlots from './student/MySlots';
import AvailableSlots from './student/AvailableSlots';

export default function StudentConsole() {
  const [tab, setTab] = useState('my');

  return (
    <div className="panel">
      <h2>Student view</h2>
      <div className="tabs">
        <div className={tab === 'my' ? 'tab active' : 'tab'} onClick={() => setTab('my')}>
          My slots
        </div>
        <div className={tab === 'available' ? 'tab active' : 'tab'} onClick={() => setTab('available')}>
          Available slots
        </div>
      </div>
      {tab === 'my' ? <MySlots /> : <AvailableSlots />}
    </div>
  );
}
