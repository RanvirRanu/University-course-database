import React from 'react';
import CourseSearch from './CourseSearch';

export default function StartPage() {
  return (
    <div className="start">
      <h1>Sign-Up Sheets Application</h1>
      <p>
        This site lets TAs manage sign-up sheets, slots and grading for assignments while
        students can view, sign up for or leave available slots and see their grades.
      </p>
      <CourseSearch />
    </div>
  );
}
