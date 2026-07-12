let authToken = localStorage.getItem("verisecurify_token");

if (authToken) {
  showDashboard();
} else {
  showLogin();
}

document.getElementById("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const password = document.getElementById("password").value;

  try {
    const response = await fetch("/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });

    const data = await response.json();

    if (!data.ok) {
      showError("Invalid password");
      return;
    }

    authToken = password;
    localStorage.setItem("verisecurify_token", authToken);
    document.getElementById("password").value = "";
    showDashboard();
  } catch (error) {
    showError("Login failed: " + error.message);
  }
});

function showError(message) {
  const errorEl = document.getElementById("loginError");
  errorEl.textContent = message;
  errorEl.classList.remove("hidden");
}

function showLogin() {
  document.getElementById("loginScreen").classList.add("active");
  document.getElementById("dashboardScreen").classList.add("hidden");
}

function showDashboard() {
  document.getElementById("loginScreen").classList.remove("active");
  document.getElementById("dashboardScreen").classList.remove("hidden");
  loadDashboard();
}

async function loadDashboard() {
  try {
    const response = await fetch("/admin/dashboard", {
      headers: { "Authorization": `Bearer ${authToken}` }
    });

    const data = await response.json();

    if (!data.ok) {
      logout();
      return;
    }

    const { stats } = data;

    document.getElementById("statTotalUsers").textContent = stats.totalUsers;
    document.getElementById("statVerifiedUsers").textContent = stats.verifiedUsers;
    document.getElementById("statTotalLogins").textContent = stats.totalLogins;
    document.getElementById("statUniqueIps").textContent = stats.uniqueIps;

    populateRecentLogins(stats.recentLogins);
    populateUsers(stats.users);
    populateLogs();
  } catch (error) {
    console.error("Failed to load dashboard:", error);
  }
}

function populateRecentLogins(logins) {
  const tbody = document.querySelector("#recentTable tbody");
  tbody.innerHTML = "";

  logins.forEach(login => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${login.ip}</td>
      <td>${new Date(login.timestamp).toLocaleString()}</td>
    `;
    tbody.appendChild(row);
  });
}

function populateUsers(users) {
  const tbody = document.querySelector("#usersTable tbody");
  tbody.innerHTML = "";

  users.forEach(user => {
    const row = document.createElement("tr");
    const status = user.verified ? 
      `<span class="status-verified">✓ Verified</span>` : 
      `<span class="status-pending">⏳ Pending</span>`;
    
    row.innerHTML = `
      <td>${user.email}</td>
      <td>${user.name}</td>
      <td>${status}</td>
      <td>${user.source}</td>
      <td>${new Date(user.createdAt).toLocaleDateString()}</td>
    `;
    tbody.appendChild(row);
  });
}

async function populateLogs() {
  try {
    const response = await fetch("/admin/logs", {
      headers: { "Authorization": `Bearer ${authToken}` }
    });

    const data = await response.json();

    if (!data.ok) {
      return;
    }

    const tbody = document.querySelector("#logsTable tbody");
    tbody.innerHTML = "";

    const logs = data.logs.slice().reverse();
    logs.forEach(log => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${log.ip}</td>
        <td>${new Date(log.timestamp).toLocaleString()}</td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Failed to load logs:", error);
  }
}

function logout() {
  localStorage.removeItem("verisecurify_token");
  authToken = null;
  showLogin();
}

setInterval(() => {
  if (authToken && document.getElementById("dashboardScreen").classList.contains("active")) {
    loadDashboard();
  }
}, 5000);
