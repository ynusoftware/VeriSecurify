let currentUser = {
  email: "",
  name: "",
  phone: "",
  userId: "",
  verificationToken: ""
};

document.getElementById("registrationForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const name = document.getElementById("name").value.trim();
  const phone = document.getElementById("phone").value.trim();

  if (!email || !name) {
    showError("Email and name are required");
    return;
  }

  currentUser = { email, name, phone };

  try {
    const response = await fetch("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, name, phone })
    });

    const data = await response.json();

    if (!data.ok) {
      showError(data.error || "Registration failed");
      return;
    }

    currentUser.userId = data.userId;
    currentUser.verificationToken = data.developmentVerificationToken || "";
    document.getElementById("emailDisplay").textContent = email;
    
    if (data.developmentVerificationToken) {
      document.getElementById("verificationToken").value = data.developmentVerificationToken;
    }
    
    goToStep(2);
  } catch (error) {
    showError("Network error: " + error.message);
  }
});

async function verifyEmail() {
  const token = document.getElementById("verificationToken").value.trim();

  if (!token) {
    showError("Please enter your verification token");
    return;
  }

  try {
    const response = await fetch(`/auth/verify/${token}`);
    const data = await response.json();

    if (!data.ok) {
      showError(data.error || "Verification failed");
      return;
    }

    document.getElementById("successEmail").textContent = data.email;
    document.getElementById("successId").textContent = data.userId;
    goToStep(3);
  } catch (error) {
    showError("Network error: " + error.message);
  }
}

function goToStep(step) {
  document.querySelectorAll(".verification-step").forEach(s => s.classList.add("hidden"));
  document.getElementById(`step${step}`).classList.remove("hidden");
}

function goBack() {
  goToStep(1);
  document.getElementById("registrationForm").reset();
}

function startOver() {
  goToStep(1);
  document.getElementById("registrationForm").reset();
  document.getElementById("verificationToken").value = "";
  currentUser = { email: "", name: "", phone: "", userId: "", verificationToken: "" };
}

function showError(message) {
  const errorBox = document.getElementById("errorNotification");
  document.getElementById("errorText").textContent = message;
  errorBox.classList.remove("hidden");
}

function closeError() {
  document.getElementById("errorNotification").classList.add("hidden");
}

const linkToken = new URLSearchParams(window.location.search).get("token");
if (linkToken) {
  document.getElementById("verificationToken").value = linkToken;
  goToStep(2);
  verifyEmail();
}
