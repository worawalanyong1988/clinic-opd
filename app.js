const STORAGE_KEY = "clinic-opd-demo-v1";
const statusLabels = { waiting: "รอตรวจ", "in-service": "กำลังตรวจ", done: "ตรวจเสร็จ" };
const thaiDate = new Intl.DateTimeFormat("th-TH", { dateStyle: "long" });
const thaiTime = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit" });
const $ = (selector) => document.querySelector(selector);
const dialog = $("#registration-dialog");
let toastTimer;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function demoData() {
  const date = localDateString();
  const patients = [
    { id: "OPD-0001", name: "กานดา สุขใจ", sex: "หญิง", phone: "08X-XXX-1001", registeredAt: date },
    { id: "OPD-0002", name: "ธนกร ใจดี", sex: "ชาย", phone: "08X-XXX-1002", registeredAt: date },
    { id: "OPD-0003", name: "มาลี มีสุข", sex: "หญิง", phone: "08X-XXX-1003", registeredAt: date },
    { id: "OPD-0004", name: "ปรีชา แสงทอง", sex: "ชาย", phone: "08X-XXX-1004", registeredAt: date },
    { id: "OPD-0005", name: "นภา ร่มเย็น", sex: "หญิง", phone: "08X-XXX-1005", registeredAt: date }
  ];
  const times = ["08:30", "08:45", "09:00", "09:15", "09:30"];
  return {
    patients,
    visits: [
      { id: "V-0001", patientId: "OPD-0001", complaint: "ปวดศีรษะและอ่อนเพลีย", status: "waiting", time: times[0], date },
      { id: "V-0002", patientId: "OPD-0002", complaint: "ไอและเจ็บคอ", status: "in-service", time: times[1], date },
      { id: "V-0003", patientId: "OPD-0003", complaint: "นัดติดตามอาการ", status: "done", time: times[2], date },
      { id: "V-0004", patientId: "OPD-0004", complaint: "ปวดเมื่อยกล้ามเนื้อ", status: "waiting", time: times[3], date },
      { id: "V-0005", patientId: "OPD-0005", complaint: "เวียนศีรษะ", status: "done", time: times[4], date }
    ]
  };
}

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return demoData();
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed.patients) || !Array.isArray(parsed.visits)) {
    throw new Error("ข้อมูลในเบราว์เซอร์ไม่ถูกต้อง");
  }
  parsed.visits = parsed.visits.map((visit) => ({
    ...visit,
    date: visit.date || localDateString()
  }));
  return parsed;
}

let data;
try {
  data = loadData();
} catch (error) {
  document.body.innerHTML = `<main class="fatal-error"><h1>เปิดข้อมูลไม่ได้</h1><p>${error.message}</p><p>กรุณาล้างข้อมูลเว็บไซต์นี้ในเบราว์เซอร์ แล้วเปิดใหม่</p></main>`;
  throw error;
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    showToast("บันทึกไม่สำเร็จ กรุณาตรวจสอบพื้นที่จัดเก็บของเบราว์เซอร์");
    throw error;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function render() {
  const visits = data.visits.filter((visit) => visit.date === localDateString());
  $("#stat-total").textContent = visits.length;
  $("#stat-waiting").textContent = visits.filter((visit) => visit.status === "waiting").length;
  $("#stat-in-service").textContent = visits.filter((visit) => visit.status === "in-service").length;
  $("#stat-done").textContent = visits.filter((visit) => visit.status === "done").length;
  $("#queue-count").textContent = visits.length;
  $("#patients-count").textContent = data.patients.length;

  const query = $("#queue-search").value.trim().toLocaleLowerCase("th");
  const visibleVisits = visits.filter((visit) => {
    const patient = data.patients.find((item) => item.id === visit.patientId);
    return patient && `${patient.name} ${patient.id} ${visit.complaint}`.toLocaleLowerCase("th").includes(query);
  });
  $("#queue-body").innerHTML = visibleVisits.map((visit) => {
    const patient = data.patients.find((item) => item.id === visit.patientId);
    const statusClass = visit.status === "in-service" ? "in-service" : visit.status;
    const nextAction = visit.status === "waiting"
      ? `<button class="row-action" data-action="start" data-id="${escapeHtml(visit.id)}">เริ่มตรวจ →</button>`
      : visit.status === "in-service"
        ? `<button class="row-action" data-action="complete" data-id="${escapeHtml(visit.id)}">เสร็จสิ้น ✓</button>`
        : `<button class="row-action" disabled>เสร็จสิ้นแล้ว</button>`;
    return `<tr>
      <td><div class="patient-cell"><span class="patient-avatar">${escapeHtml(patient.name.slice(0, 1))}</span><span class="patient-info"><strong>${escapeHtml(patient.name)}</strong><small>${escapeHtml(patient.id)}</small></span></div></td>
      <td class="complaint" title="${escapeHtml(visit.complaint)}">${escapeHtml(visit.complaint)}</td>
      <td>${escapeHtml(visit.time)} น.</td><td><span class="status status-${statusClass}">${statusLabels[visit.status]}</span></td><td class="actions-heading">${nextAction}</td></tr>`;
  }).join("");
  $("#queue-empty").classList.toggle("hidden", visibleVisits.length > 0);
  $("#queue-body").parentElement.classList.toggle("hidden", visibleVisits.length === 0);
  $("#queue-summary").textContent = `แสดง ${visibleVisits.length} จาก ${visits.length} รายการ`;

  const patientQuery = $("#patient-search").value.trim().toLocaleLowerCase("th");
  const visiblePatients = data.patients.filter((patient) =>
    `${patient.name} ${patient.id} ${patient.phone}`.toLocaleLowerCase("th").includes(patientQuery)
  );
  $("#patients-body").innerHTML = visiblePatients.map((patient) => `<tr>
    <td><span class="patient-info"><strong>${escapeHtml(patient.id)}</strong></span></td>
    <td><div class="patient-cell"><span class="patient-avatar">${escapeHtml(patient.name.slice(0, 1))}</span><span class="patient-info"><strong>${escapeHtml(patient.name)}</strong></span></div></td>
    <td>${escapeHtml(patient.sex || "ไม่ระบุ")}</td><td>${escapeHtml(patient.phone || "—")}</td><td>${escapeHtml(patient.registeredAt)}</td></tr>`
  ).join("");
  $("#patients-empty").classList.toggle("hidden", visiblePatients.length > 0);
  $("#patients-body").parentElement.classList.toggle("hidden", visiblePatients.length === 0);
  $("#patients-summary").textContent = `แสดง ${visiblePatients.length} จาก ${data.patients.length} รายชื่อ`;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function openRegistration() {
  $("#registration-form").reset();
  dialog.showModal();
  dialog.querySelector("[name=name]").focus();
}

function setView(view) {
  const dashboard = view === "dashboard";
  $("#dashboard-view").classList.toggle("hidden", !dashboard);
  $("#patients-view").classList.toggle("hidden", dashboard);
  $("#breadcrumb-current").textContent = dashboard ? "ภาพรวมวันนี้" : "ทะเบียนผู้ป่วย";
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
}

$("#today-date").textContent = thaiDate.format(new Date());
document.querySelectorAll(".nav-item").forEach((item) => item.addEventListener("click", () => setView(item.dataset.view)));
$("#show-patients").addEventListener("click", () => setView("patients"));
$("#open-registration").addEventListener("click", openRegistration);
$("#open-registration-patients").addEventListener("click", openRegistration);
$("#empty-register").addEventListener("click", openRegistration);
$("#close-dialog").addEventListener("click", () => dialog.close());
$("#cancel-dialog").addEventListener("click", () => dialog.close());
$("#dismiss-banner").addEventListener("click", () => $(".safety-banner").remove());
$("#queue-search").addEventListener("input", render);
$("#patient-search").addEventListener("input", render);

$("#registration-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const name = String(form.get("name")).trim();
  const complaint = String(form.get("complaint")).trim();
  if (!name || !complaint) return;
  const patientId = `OPD-${String(data.patients.length + 1).padStart(4, "0")}`;
  const now = new Date();
  data.patients.unshift({
    id: patientId,
    name,
    sex: String(form.get("sex")),
    phone: String(form.get("phone")).trim(),
    registeredAt: now.toISOString().slice(0, 10)
  });
  data.visits.unshift({
    id: `V-${String(Date.now()).slice(-6)}`,
    patientId,
    complaint,
    status: "waiting",
    time: thaiTime.format(now),
    date: localDateString(now)
  });
  saveData();
  render();
  dialog.close();
  setView("dashboard");
  showToast(`ลงทะเบียน ${name} และเพิ่มเข้าคิวแล้ว`);
});

$("#queue-body").addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const visit = data.visits.find((item) => item.id === button.dataset.id);
  if (!visit) return;
  visit.status = button.dataset.action === "start" ? "in-service" : "done";
  saveData();
  render();
  showToast(`อัปเดตสถานะ: ${statusLabels[visit.status]}`);
});

$("#reset-demo").addEventListener("click", () => {
  if (!window.confirm("คืนค่ารายชื่อและคิวเป็นข้อมูลตัวอย่างหรือไม่? ข้อมูลที่เพิ่มไว้จะถูกแทนที่")) return;
  data = demoData();
  saveData();
  render();
  showToast("คืนค่าข้อมูลตัวอย่างแล้ว");
});

render();
