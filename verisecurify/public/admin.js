let authToken = sessionStorage.getItem("verisecurify_admin_token");
let refreshTimer;
let eventPage = 1, userPage = 1;
let eventPages = 1, userPages = 1;
const $ = id => document.getElementById(id);
const knownEventTypes = ["demo.registration","demo.verification","demo.rate_limit","demo.request_check","verification.website","auth.registered","auth.verified","auth.login_failed","security.admin_login","security.admin_login_failed","security.admin_logout","security.rate_limited","security.website_check","security.account_marked_malicious","security.account_malicious_cleared","security.account_removed"];
for (const type of knownEventTypes) { const option = document.createElement("option"); option.value = type; option.textContent = type; $("eventType").appendChild(option); }
const escapeText = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
const formatDate = value => value ? new Date(value).toLocaleString() : "—";
const formatUptime = seconds => {
  const days = Math.floor(seconds / 86400), hours = Math.floor(seconds % 86400 / 3600), minutes = Math.floor(seconds % 3600 / 60);
  return [days ? days + "d" : "", hours ? hours + "h" : "", minutes + "m"].filter(Boolean).join(" ");
};
function showLogin(message = "") {
  $("loginScreen").classList.remove("hidden");
  $("dashboardScreen").classList.add("hidden");
  $("loginError").textContent = message;
}
function showDashboard() {
  $("loginScreen").classList.add("hidden");
  $("dashboardScreen").classList.remove("hidden");
  refreshAll();
  clearInterval(refreshTimer);
  refreshTimer = setInterval(refreshAll, 15000);
}
async function api(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${authToken}` } });
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : null;
  if (response.status === 401) {
    sessionStorage.removeItem("verisecurify_admin_token"); authToken = null; clearInterval(refreshTimer);
    showLogin("Your session expired. Please sign in again."); throw new Error("Session expired");
  }
  if (!response.ok || (data && data.ok === false)) throw new Error(data?.error || "Request failed");
  return data || response;
}
async function refreshAll() {
  try {
    const { stats } = await api("/admin/dashboard");
    $("statTotalUsers").textContent = stats.totalUsers;
    $("statVerifiedUsers").textContent = stats.verifiedUsers;
    $("verifiedHint").textContent = `${stats.pendingUsers} pending verification`;
    $("statEvents").textContent = stats.eventsLast24Hours;
    $("statSecurity").textContent = stats.securitySignals;
    $("statRisk").textContent = stats.highRiskUsers ?? 0;
    $("statMalicious").textContent = stats.maliciousUsers ?? 0;
    $("activeSessions").textContent = stats.activeSessions;
    $("eventBreakdown").textContent = `Info ${stats.bySeverity.info} · Warning ${stats.bySeverity.warning} · High ${stats.bySeverity.high}`;
    renderChart(stats.hourly || []);
    $("lastUpdated").textContent = `Updated ${new Date().toLocaleTimeString()}`;
    await Promise.all([loadHealth(), loadEvents(), loadUsers()]);
  } catch (error) {
    if (error.message !== "Session expired") $("lastUpdated").textContent = "Could not refresh data";
  }
}
function renderChart(points) {
  const chart = $("activityChart");
  chart.replaceChildren();
  const max = Math.max(1, ...points.map(point => point.count));
  points.forEach((point, index) => {
    const column = document.createElement("div");
    column.className = "chart-column";
    column.title = `${new Date(point.hour).toLocaleTimeString([], { hour: "2-digit" })} · ${point.count} events`;
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max(3, Math.round(point.count / max * 100))}%`;
    const label = document.createElement("small");
    label.textContent = index % 3 === 0 ? new Date(point.hour).toLocaleTimeString([], { hour: "2-digit" }) : "";
    column.append(bar, label);
    chart.appendChild(column);
  });
}
async function loadHealth() {
  try {
    const health = await api("/admin/health");
    $("healthBadge").className = "status-pill healthy"; $("healthBadge").innerHTML = "<i></i> All systems operational";
    $("serviceStatus").textContent = health.status;
    $("serviceDetail").textContent = health.eventStorage.writable ? "Event storage is writable" : "Event storage is unavailable";
    $("serverUptime").textContent = formatUptime(health.uptimeSeconds);
    $("runtimeDetail").textContent = `${escapeText(health.nodeVersion)} · ${escapeText(health.environment)}`;
  } catch (error) {
    if (error.message !== "Session expired") {
      $("healthBadge").className = "status-pill degraded"; $("healthBadge").textContent = "Health check unavailable";
      $("serviceStatus").textContent = "Unknown"; $("serviceDetail").textContent = error.message;
    }
  }
}
function queryString(values) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value && value !== "all") params.set(key, value);
  return params.toString();
}
function currentEventFilters() {
  return { search: $("eventSearch").value.trim(), severity: $("eventSeverity").value, type: $("eventType").value };
}
async function loadEvents() {
  const query = queryString({ ...currentEventFilters(), page: eventPage, limit: 25 });
  const data = await api("/admin/events?" + query);
  eventPages = data.pages;
  const body = $("eventsBody");
  if (!data.events.length) body.innerHTML = '<tr><td colspan="5" class="empty">No events match these filters.</td></tr>';
  else body.innerHTML = data.events.map(event => `<tr><td><strong>${escapeText(event.message)}</strong><small class="event-type">${escapeText(event.type)}</small></td><td><span class="severity ${escapeText(event.severity)}">${escapeText(event.severity)}</span></td><td>${escapeText(event.source)}</td><td>${escapeText(formatDate(event.timestamp))}</td><td><code title="${escapeText(event.id)}">${escapeText(event.id.slice(0, 8))}</code></td></tr>`).join("");
  $("eventPageInfo").textContent = `Page ${eventPage} of ${eventPages} · ${data.total} events`;
  $("eventPrev").disabled = eventPage <= 1; $("eventNext").disabled = eventPage >= eventPages;
}
async function loadUsers() {
  const query = queryString({ search: $("userSearch").value.trim(), status: $("userStatus").value, risk: $("userRisk").value, page: userPage, limit: 25 });
  const data = await api("/admin/users?" + query);
  userPages = data.pages;
  $("userCount").textContent = `${data.total} accounts`;
  const body = $("usersBody");
  if (!data.users.length) body.innerHTML = '<tr><td colspan="6" class="empty">No accounts match this search.</td></tr>';
  else body.innerHTML = data.users.map(user => {
    const status = user.malicious ? "Malicious" : user.verified ? "Verified" : "Pending";
    const statusClass = user.malicious ? "malicious" : user.verified ? "verified" : "pending";
    const riskTitle = (user.riskReasons || []).join(" ");
    const action = user.malicious
      ? `<button class="ghost moderation-action" data-action="clear" data-id="${escapeText(user.id)}">Clear flag</button>`
      : `<button class="ghost moderation-action danger-action" data-action="flag" data-id="${escapeText(user.id)}">Mark malicious</button>`;
    return `<tr><td><strong>${escapeText(user.name || "Unnamed user")}</strong><small class="event-type">${escapeText(user.email)} · ${escapeText(user.id.slice(0, 8))}</small></td><td><span class="user-status ${statusClass}">${status}</span></td><td><span class="risk-score ${escapeText(user.riskLevel)}" title="${escapeText(riskTitle)}">${user.riskScore}/100 · ${escapeText(user.riskLevel)}</span><small class="event-type">${escapeText(riskTitle)}</small></td><td>${escapeText(user.source)}</td><td>${escapeText(formatDate(user.createdAt))}</td><td><div class="user-actions">${action}<button class="ghost moderation-action danger-action" data-action="remove" data-id="${escapeText(user.id)}">Remove</button></div></td></tr>`;
  }).join("");
  $("userPageInfo").textContent = `Page ${userPage} of ${userPages} · ${data.total} accounts`;
  $("userPrev").disabled = userPage <= 1; $("userNext").disabled = userPage >= userPages;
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
$("refreshButton").addEventListener("click", refreshAll);
$("logoutButton").addEventListener("click", async () => {
  try { await fetch("/admin/logout", {method:"POST",headers:{Authorization:`Bearer ${authToken}`}}); } catch {}
  sessionStorage.removeItem("verisecurify_admin_token"); authToken = null; clearInterval(refreshTimer); showLogin();
});
$("applyEventFilters").addEventListener("click", () => { eventPage = 1; loadEvents().catch(error => $("eventsBody").innerHTML = `<tr><td colspan="5" class="empty">${escapeText(error.message)}</td></tr>`); });
$("applyUserFilters").addEventListener("click", () => { userPage = 1; loadUsers().catch(error => $("usersBody").innerHTML = `<tr><td colspan="6" class="empty">${escapeText(error.message)}</td></tr>`); });
$("eventPrev").addEventListener("click", () => { eventPage = Math.max(1, eventPage - 1); loadEvents(); });
$("eventNext").addEventListener("click", () => { eventPage = Math.min(eventPages, eventPage + 1); loadEvents(); });

$("usersBody").addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "remove" && !confirm("Permanently remove this account? This cannot be undone.")) return;
  let reason = "";
  if (action === "flag") {
    reason = prompt("Why is this account being marked malicious?") || "";
    if (!reason.trim()) return;
  }
  button.disabled = true;
  try {
    if (action === "remove") {
      await api("/admin/users/" + encodeURIComponent(id), { method:"DELETE" });
    } else {
      await api("/admin/users/" + encodeURIComponent(id) + (action === "flag" ? "/mark-malicious" : "/clear-malicious"), {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ reason })
      });
    }
    await refreshAll();
  } catch (error) {
    alert(error.message);
    button.disabled = false;
  }
});

$("userPrev").addEventListener("click", () => { userPage = Math.max(1, userPage - 1); loadUsers(); });
$("userNext").addEventListener("click", () => { userPage = Math.min(userPages, userPage + 1); loadUsers(); });
$("exportEvents").addEventListener("click", async () => {
  const button = $("exportEvents"); button.disabled = true;
  try {
    const response = await api("/admin/events/export?" + queryString(currentEventFilters()));
    const blob = await response.blob(), url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "verisecurify-security-events.csv"; link.click();
    URL.revokeObjectURL(url);
  } catch (error) { $("lastUpdated").textContent = error.message; }
  finally { button.disabled = false; }
});
if (authToken) showDashboard(); else showLogin();
