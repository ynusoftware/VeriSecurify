let authToken = sessionStorage.getItem("verisecurify_admin_token");
let refreshTimer;
const $ = id => document.getElementById(id);
const escapeText = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
const formatDate = value => value ? new Date(value).toLocaleString() : "—";

function showLogin(message = "") {
  $("loginScreen").classList.remove("hidden");
  $("dashboardScreen").classList.add("hidden");
  $("loginError").textContent = message;
}
function showDashboard() {
  $("loginScreen").classList.add("hidden");
  $("dashboardScreen").classList.remove("hidden");
  loadDashboard();
  clearInterval(refreshTimer);
  refreshTimer = setInterval(loadDashboard, 15000);
}
async function api(path) {
  const response = await fetch(path, { headers: { Authorization: `Bearer ${authToken}` } });
  const data = await response.json();
  if (response.status === 401) {
    sessionStorage.removeItem("verisecurify_admin_token"); authToken = null; clearInterval(refreshTimer);
    showLogin("Your session expired. Please sign in again."); throw new Error("Session expired");
  }
  if (!response.ok || !data.ok) throw new Error(data.error || "Request failed");
  return data;
}
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault(); $("loginError").textContent = "";
  try {
    const response = await fetch("/admin/login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({password:$("password").value}) });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Sign in failed");
    authToken = data.token; sessionStorage.setItem("verisecurify_admin_token", authToken); $("password").value = ""; showDashboard();
  } catch (error) { showLogin(error.message); }
});
async function loadDashboard() {
  try {
    const { stats } = await api("/admin/dashboard");
    $("statTotalUsers").textContent = stats.totalUsers;
    $("statVerifiedUsers").textContent = stats.verifiedUsers;
    $("statRequests").textContent = stats.totalRequests;
    $("statSecurity").textContent = stats.securityEvents;
    $("verifiedHint").textContent = `${stats.pendingUsers} pending verification`;
    $("userCount").textContent = `${stats.users.length} accounts`;
    $("lastUpdated").textContent = `Updated ${new Date().toLocaleTimeString()}`;
    renderEvents(stats.recentEvents || []); renderUsers(stats.users || []);
  } catch (error) { if (error.message !== "Session expired") $("lastUpdated").textContent = "Could not refresh data"; }
}
function renderEvents(events) {
  const body = $("eventsBody");
  if (!events.length) { body.innerHTML = '<tr><td colspan="4" class="empty">No security events yet. Try the demo environment.</td></tr>'; return; }
  body.innerHTML = events.map(event => `<tr><td><strong>${escapeText(event.message)}</strong><small class="event-type">${escapeText(event.type)}</small></td><td><span class="severity ${escapeText(event.severity)}">${escapeText(event.severity)}</span></td><td>${escapeText(event.source)}</td><td>${escapeText(formatDate(event.timestamp))}</td></tr>`).join("");
}
function renderUsers(users) {
  const body = $("usersBody");
  if (!users.length) { body.innerHTML = '<tr><td colspan="4" class="empty">No users registered yet.</td></tr>'; return; }
  body.innerHTML = users.map(user => `<tr><td><strong>${escapeText(user.name || "Unnamed user")}</strong><small class="event-type">${escapeText(user.email)}</small></td><td><span class="user-status ${user.verified ? "verified" : "pending"}">${user.verified ? "Verified" : "Pending"}</span></td><td>${escapeText(user.source || "—")}</td><td>${escapeText(formatDate(user.createdAt))}</td></tr>`).join("");
}
async function logout() {
  try { await fetch("/admin/logout", {method:"POST",headers:{Authorization:`Bearer ${authToken}`}}); } catch {}
  sessionStorage.removeItem("verisecurify_admin_token"); authToken = null; clearInterval(refreshTimer); showLogin();
}
$("refreshButton").addEventListener("click", loadDashboard);
$("logoutButton").addEventListener("click", logout);
if (authToken) showDashboard(); else showLogin();
