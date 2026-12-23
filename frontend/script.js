// FastAPI backend URL. Keep this as-is when backend runs on your computer.
const API_URL = "https://student-management-system-jyxu.onrender.com";
const PAGE_LIMIT = 8;

let currentPage = 1;
let currentStudents = [];
let allStudents = [];
let editingId = null;
let toastTimer;

const $ = (id) => document.getElementById(id);

document.addEventListener("DOMContentLoaded", () => {
  $("todayLabel").textContent = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
  $("headerAddBtn").addEventListener("click", () => openAddForm());
  $("viewAllBtn").addEventListener("click", () => showView("students"));
  $("cancelFormBtn").addEventListener("click", () => showView("students"));
  $("studentForm").addEventListener("submit", saveStudent);
  $("searchBtn").addEventListener("click", searchStudent);
  $("searchInput").addEventListener("keydown", e => { if (e.key === "Enter") searchStudent(); });
  $("courseFilter").addEventListener("change", filterStudents);
  $("applySortBtn").addEventListener("click", sortStudents);
  $("prevBtn").addEventListener("click", () => { if (currentPage > 1) { currentPage--; loadStudents(); } });
  $("nextBtn").addEventListener("click", () => { currentPage++; loadStudents(); });
  checkApi();
});

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const text = await response.text();
  let result = {};
  try { result = text ? JSON.parse(text) : {}; } catch { result = { detail: text }; }
  if (!response.ok) {
    const detail = Array.isArray(result.detail)
      ? result.detail.map(item => `${item.loc?.join(".")}: ${item.msg}`).join("; ")
      : (result.detail || `Request failed (${response.status})`);
    throw new Error(detail);
  }
  return result;
}

async function checkApi() {
  try {
    await apiRequest("/");
    $("apiStatus").textContent = "API connected";
    $("statusDot").classList.add("online");
    await refreshDashboard();
    await loadStudents();
  } catch (error) {
    $("apiStatus").textContent = "API not connected";
    showToast(`Cannot connect to FastAPI: ${error.message}. Check server and CORS settings.`);
  }
}

function showView(view) {
  ["dashboard", "students", "add"].forEach(name => $(`${name}View`).classList.toggle("hidden", name !== view));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === view));
  const titles = { dashboard: ["Dashboard", "Here’s what’s happening with your students.", "OVERVIEW"], students: ["All students", "Search, filter, sort and manage student records.", "STUDENT DIRECTORY"], add: [editingId ? "Update student" : "Add student", "Enter the student information below.", "STUDENT DETAILS"] };
  $("pageTitle").textContent = titles[view][0];
  $("pageSubtitle").textContent = titles[view][1];
  $("pageCrumb").textContent = titles[view][0];
  document.querySelector(".eyebrow").textContent = titles[view][2];
  $("headerAddBtn").classList.toggle("hidden", view === "add");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showToast(message, isError = false) {
  const toast = $("toast");
  toast.textContent = message;
  toast.style.background = isError ? "#9f3442" : "#20263a";
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3600);
}

function normalizeStudents(data) {
  if (Array.isArray(data)) return data;
  return Object.entries(data || {}).map(([id, student]) => ({ id, ...student }));
}

function gradeFor(marks) {
  if (marks >= 90) return "A+";
  if (marks >= 80) return "A";
  if (marks >= 70) return "B";
  if (marks >= 60) return "C";
  return "F";
}

async function refreshDashboard() {
  const data = await apiRequest("/");
  allStudents = normalizeStudents(data);
  const count = allStudents.length;
  const average = count ? allStudents.reduce((sum, s) => sum + Number(s.marks || 0), 0) / count : 0;
  const top = count ? Math.max(...allStudents.map(s => Number(s.marks || 0))) : 0;
  const courses = new Set(allStudents.map(s => (s.course || "").toLowerCase()).filter(Boolean));
  $("totalStudents").textContent = count;
  $("averageMarks").textContent = count ? average.toFixed(1) : "0";
  $("topScore").textContent = count ? top : "0";
  $("courseCount").textContent = courses.size;
  renderRows($("recentTable"), allStudents.slice(0, 5), false);
  populateCourseFilter();
}

function populateCourseFilter() {
  const select = $("courseFilter");
  const selected = select.value;
  const courses = [...new Set(allStudents.map(s => s.course).filter(Boolean))].sort();
  select.innerHTML = '<option value="">All courses</option>' + courses.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  select.value = courses.includes(selected) ? selected : "";
}

async function loadStudents() {
  try {
    const result = await apiRequest(`/paginate?page=${currentPage}&limit=${PAGE_LIMIT}`);
    currentStudents = result.students || [];
    renderRows($("studentTable"), currentStudents, true);
    const total = Number(result.total_students || 0);
    const start = total ? (currentPage - 1) * PAGE_LIMIT + 1 : 0;
    const end = Math.min(currentPage * PAGE_LIMIT, total);
    $("pageInfo").textContent = `Showing ${start}–${end} of ${total} students`;
    $("prevBtn").disabled = currentPage <= 1;
    $("nextBtn").disabled = end >= total;
    $("prevBtn").style.opacity = currentPage <= 1 ? ".45" : "1";
    $("nextBtn").style.opacity = end >= total ? ".45" : "1";
  } catch (error) {
    showToast(error.message, true);
  }
}

function renderRows(tbody, students, showEmail) {
  if (!students.length) {
    tbody.innerHTML = `<tr><td colspan="${showEmail ? 7 : 6}" class="empty-state">No students found.</td></tr>`;
    return;
  }
  tbody.innerHTML = students.map(student => {
    const id = student.id || student.student_id || "";
    const name = student.name || "Unnamed";
    const marks = Number(student.marks || 0);
    const actions = `<div class="action-group"><button class="icon-btn" data-action="edit" data-id="${escapeHtml(id)}" title="Edit">Edit</button><button class="icon-btn delete" data-action="delete" data-id="${escapeHtml(id)}" title="Delete">Delete</button></div>`;
    return `<tr>
      <td><div class="student-cell"><div class="student-avatar">${escapeHtml(initials(name))}</div><div><div class="student-name">${escapeHtml(name)}</div><div class="student-id">${escapeHtml(id)}</div></div></div></td>
      <td>${escapeHtml(student.course || "—")}</td><td>${escapeHtml(student.age ?? "—")}</td>
      <td><strong>${marks}</strong></td><td><span class="grade">${escapeHtml(student.grade || gradeFor(marks))}</span></td>
      ${showEmail ? `<td>${escapeHtml(student.email || "—")}</td>` : ""}
      <td>${actions}</td></tr>`;
  }).join("");
  tbody.querySelectorAll("[data-action='edit']").forEach(btn => btn.addEventListener("click", () => editStudent(btn.dataset.id)));
  tbody.querySelectorAll("[data-action='delete']").forEach(btn => btn.addEventListener("click", () => deleteStudent(btn.dataset.id)));
}

function initials(name) {
  return String(name).trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

async function searchStudent() {
  const id = $("searchInput").value.trim();
  if (!id) { currentPage = 1; await loadStudents(); return; }
  try {
    const student = await apiRequest(`/get_student/${encodeURIComponent(id)}`);
    const row = { id: id.toUpperCase(), ...student };
    showView("students");
    renderRows($("studentTable"), [row], true);
    $("pageInfo").textContent = "Search result";
    $("prevBtn").disabled = true;
    $("nextBtn").disabled = true;
  } catch (error) {
    renderRows($("studentTable"), [], true);
    $("pageInfo").textContent = "No matching student";
    showToast(error.message, true);
  }
}

async function filterStudents() {
  const course = $("courseFilter").value;
  currentPage = 1;
  try {
    if (!course) { await loadStudents(); return; }
    const result = await apiRequest(`/filter?course=${encodeURIComponent(course)}`);
    const students = normalizeStudents(result);
    renderRows($("studentTable"), students, true);
    $("pageInfo").textContent = `${students.length} students in ${course}`;
    $("prevBtn").disabled = true;
    $("nextBtn").disabled = true;
  } catch (error) { showToast(error.message, true); }
}

async function sortStudents() {
  const sortBy = $("sortBy").value;
  if (!sortBy) { showToast("Please select a field to sort."); return; }
  try {
    const order = $("sortOrder").value;
    const result = await apiRequest(`/sort?sort_by=${encodeURIComponent(sortBy)}&order=${encodeURIComponent(order)}`);
    renderRows($("studentTable"), result, true);
    $("pageInfo").textContent = `Sorted by ${sortBy} (${order})`;
    $("prevBtn").disabled = true;
    $("nextBtn").disabled = true;
  } catch (error) { showToast(error.message, true); }
}

function openAddForm() {
  editingId = null;
  $("studentForm").reset();
  $("studentId").disabled = false;
  $("studentId").required = true;
  $("formTitle").textContent = "Add new student";
  $("saveStudentBtn").textContent = "Save student";
  showView("add");
}

async function editStudent(id) {
  try {
    const student = await apiRequest(`/get_student/${encodeURIComponent(id)}`);
    editingId = id;
    $("studentForm").reset();
    $("studentId").value = id;
    $("studentId").disabled = true;
    $("studentId").required = false;
    $("studentName").value = student.name || "";
    $("studentAge").value = student.age ?? "";
    $("studentCourse").value = student.course || "";
    $("studentMarks").value = student.marks ?? "";
    $("studentEmail").value = student.email || "";
    $("formTitle").textContent = `Update student · ${id}`;
    $("saveStudentBtn").textContent = "Save changes";
    showView("add");
  } catch (error) { showToast(error.message, true); }
}

async function saveStudent(event) {
  event.preventDefault();
  const payload = {
    name: $("studentName").value.trim(),
    age: Number($("studentAge").value),
    course: $("studentCourse").value.trim(),
    marks: Number($("studentMarks").value),
    email: $("studentEmail").value.trim()
  };
  try {
    if (editingId) {
      // Send only changed fields for partial update.
      const original = await apiRequest(`/get_student/${encodeURIComponent(editingId)}`);
      const changed = {};
      Object.entries(payload).forEach(([key, value]) => {
        if (String(original[key] ?? "") !== String(value)) changed[key] = value;
      });
      if (Object.keys(changed).length) {
        await apiRequest(`/update_student/${encodeURIComponent(editingId)}`, { method: "PUT", body: JSON.stringify(changed) });
      }
      showToast("Student updated successfully.");
    } else {
      const createPayload = { id: $("studentId").value.trim().toUpperCase(), ...payload };
      await apiRequest("/create", { method: "POST", body: JSON.stringify(createPayload) });
      showToast("Student added successfully.");
    }
    await refreshDashboard();
    currentPage = 1;
    await loadStudents();
    showView("students");
  } catch (error) { showToast(error.message, true); }
}

async function deleteStudent(id) {
  if (!confirm(`Are you sure you want to delete student ${id}? This cannot be undone.`)) return;
  try {
    await apiRequest(`/delete/${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast("Student deleted successfully.");
    await refreshDashboard();
    currentPage = 1;
    await loadStudents();
  } catch (error) { showToast(error.message, true); }
}
