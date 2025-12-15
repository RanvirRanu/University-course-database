import axios from 'axios';

const BASE = import.meta.env.VITE_API_BASE || '/api';

function getToken() {
  return localStorage.getItem('token');
}

function authHeaders() {
  const t = getToken();
  return t ? { Authorization: 'Bearer ' + t } : {};
}

export const api = {
  login(username, password) {
    return axios.post(`${BASE}/open/login`, { username, password }).then(r => r.data);
  },
  searchCourses(q) {
    return axios.get(`${BASE}/open/search`, { params: { q } }).then(r => r.data);
  },
  getCourseSheetsPublic(courseId) {
    return axios.get(`${BASE}/open/courses/${courseId}/sheets`).then(r => r.data);
  },
  changePassword(currentPassword, newPassword) {
    return axios
      .post(
        `${BASE}/secure/change-password`,
        { currentPassword, newPassword },
        { headers: authHeaders() }
      )
      .then(r => r.data);
  },
  studentMySignups() {
    return axios
      .get(`${BASE}/secure/student/my-signups`, { headers: authHeaders() })
      .then(r => r.data);
  },
  studentAvailable() {
    return axios
      .get(`${BASE}/secure/student/available`, { headers: authHeaders() })
      .then(r => r.data);
  },
  studentSignup(sheetId, slotIndex) {
    return axios
      .post(
        `${BASE}/secure/student/signup`,
        { sheetId, slotIndex },
        { headers: authHeaders() }
      )
      .then(r => r.data);
  },
  studentLeave(sheetId, slotIndex) {
    return axios
      .post(
        `${BASE}/secure/student/leave`,
        { sheetId, slotIndex },
        { headers: authHeaders() }
      )
      .then(r => r.data);
  },
  listCourses() {
    return axios.get(`${BASE}/admin/courses`, { headers: authHeaders() }).then(r => r.data);
  },
  createCourse(course) {
    return axios
      .post(`${BASE}/admin/courses`, course, { headers: authHeaders() })
      .then(r => r.data);
  },
  deleteCourse(id) {
    return axios
      .delete(`${BASE}/admin/courses/${id}`, { headers: authHeaders() })
      .then(r => r.data);
  },
  addMember(courseId, payload) {
    return axios
      .post(`${BASE}/admin/courses/${courseId}/members`, payload, { headers: authHeaders() })
      .then(r => r.data);
  },
  uploadMembersCSV(courseId, file) {
    const form = new FormData();
    form.append('csv', file);
    return axios
      .post(`${BASE}/admin/courses/${courseId}/members/csv`, form, {
        headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' }
      })
      .then(r => r.data);
  },
  createSheet(courseId, assignment) {
    return axios
      .post(
        `${BASE}/admin/courses/${courseId}/sheets`,
        { assignment },
        { headers: authHeaders() }
      )
      .then(r => r.data);
  },
  deleteSheet(sheetId) {
    return axios
      .delete(`${BASE}/admin/sheets/${sheetId}`, { headers: authHeaders() })
      .then(r => r.data);
  },
  addSlot(sheetId, slot) {
    return axios
      .post(`${BASE}/admin/sheets/${sheetId}/slots`, slot, { headers: authHeaders() })
      .then(r => r.data);
  },
  updateSlot(sheetId, idx, slot) {
    return axios
      .put(`${BASE}/admin/sheets/${sheetId}/slots/${idx}`, slot, { headers: authHeaders() })
      .then(r => r.data);
  },
  deleteSlot(sheetId, idx) {
    return axios
      .delete(`${BASE}/admin/sheets/${sheetId}/slots/${idx}`, { headers: authHeaders() })
      .then(r => r.data);
  },
  gradingCurrent() {
    return axios
      .get(`${BASE}/admin/grading/current`, { headers: authHeaders() })
      .then(r => r.data);
  },
  gradeStudent(sheetId, slotIndex, payload) {
    return axios
      .post(
        `${BASE}/admin/grading/${sheetId}/${slotIndex}/grade`,
        payload,
        { headers: authHeaders() }
      )
      .then(r => r.data);
  },
  gradeAudit(sheetId, slotIndex, username) {
    return axios
      .get(
        `${BASE}/admin/grading/${sheetId}/${slotIndex}/audit/${username}`,
        { headers: authHeaders() }
      )
      .then(r => r.data);
  }
};
