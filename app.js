const searchInput = document.getElementById("search-input");
const domainSelect = document.getElementById("domain-select");
const loadingState = document.getElementById("loading-state");
const errorState = document.getElementById("error-state");
const listingsGrid = document.getElementById("listings-grid");
const internshipSelect = document.getElementById("internship-select");
const form = document.getElementById("application-form");
const submitBtn = document.getElementById("submit-btn");
const feedback = document.getElementById("form-feedback");
const apiStatus = document.getElementById("api-status");

function validateClientForm(payload) {
  const errors = [];
  if (!payload.internshipId) errors.push("Please select an internship role.");
  if (!payload.applicantName || payload.applicantName.trim().length < 2) {
    errors.push("Full name must be at least 2 characters.");
  }
  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim())) {
    errors.push("Please enter a valid email address.");
  }
  try {
    const url = new URL(payload.portfolioUrl.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      errors.push("Portfolio URL must start with http:// or https://.");
    }
  } catch {
    errors.push("Please enter a valid portfolio URL.");
  }
  if (!payload.note || payload.note.trim().length < 10) {
    errors.push("Application note must be at least 10 characters.");
  }
  return errors;
}

function renderInternships(items) {
  listingsGrid.innerHTML = "";
  internshipSelect.innerHTML = "";

  if (!items.length) {
    listingsGrid.innerHTML = `<p class="card">No internships matched your filter.</p>`;
    return;
  }

  for (const item of items) {
    const opt = document.createElement("option");
    opt.value = String(item.id);
    opt.textContent = `${item.role} — ${item.company}`;
    internshipSelect.appendChild(opt);

    const card = document.createElement("article");
    card.className = "card";
    card.innerHTML = `
      <div class="card-top">
        <span class="domain-tag">${item.domain}</span>
      </div>
      <h2>${item.role}</h2>
      <p class="meta">${item.company} · ${item.location} · ${item.duration}</p>
      <p>${item.summary}</p>
      <p><strong>${item.stipend}</strong></p>
    `;
    listingsGrid.appendChild(card);
  }
}

async function checkHealth() {
  try {
    const res = await fetch("/health");
    const body = await res.json();
    if (res.ok && body.success) {
      apiStatus.textContent = "API Status: Healthy";
      apiStatus.className = "status-pill healthy";
      return;
    }
    throw new Error("Unhealthy");
  } catch {
    apiStatus.textContent = "API Status: Unavailable";
    apiStatus.className = "status-pill degraded";
  }
}

async function loadInternships() {
  loadingState.classList.remove("hidden");
  errorState.classList.add("hidden");
  errorState.textContent = "";

  const params = new URLSearchParams({
    search: searchInput.value.trim(),
    domain: domainSelect.value
  });

  try {
    const res = await fetch(`/api/internships?${params.toString()}`);
    const body = await res.json();
    if (!res.ok || !body.success) {
      throw new Error(body?.error?.message || "Failed to load internships");
    }
    renderInternships(body.data);
  } catch (err) {
    errorState.textContent = `Could not load listings: ${err.message}`;
    errorState.classList.remove("hidden");
    listingsGrid.innerHTML = "";
  } finally {
    loadingState.classList.add("hidden");
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    internshipId: Number(internshipSelect.value),
    applicantName: document.getElementById("applicant-name").value,
    email: document.getElementById("applicant-email").value,
    portfolioUrl: document.getElementById("portfolio-url").value,
    note: document.getElementById("application-note").value
  };

  const clientErrors = validateClientForm(payload);
  if (clientErrors.length > 0) {
    feedback.className = "feedback err";
    feedback.textContent = clientErrors.join(" ");
    feedback.classList.remove("hidden");
    return;
  }

  submitBtn.disabled = true;
  try {
    const res = await fetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const body = await res.json();

    if (!res.ok || !body.success) {
      const details = body?.error?.details?.join(" ") || body?.error?.message || "Submission failed";
      throw new Error(details);
    }

    feedback.className = "feedback ok";
    feedback.textContent = `Application submitted for ${body.data.role} (ID #${body.data.id}).`;
    feedback.classList.remove("hidden");
    form.reset();
    await loadInternships();
  } catch (err) {
    feedback.className = "feedback err";
    feedback.textContent = err.message;
    feedback.classList.remove("hidden");
  } finally {
    submitBtn.disabled = false;
  }
});

searchInput.addEventListener("input", loadInternships);
domainSelect.addEventListener("change", loadInternships);

checkHealth();
loadInternships();
