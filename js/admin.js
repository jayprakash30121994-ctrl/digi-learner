/* =========================================================
   Digi Learners - Admin Authentication & Booking Dashboard
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const ALLOWED_STATUSES = [
    { value: "pending", label: "Pending" },
    { value: "contacted", label: "Contacted" },
    { value: "demo_scheduled", label: "Demo Scheduled" },
    { value: "enrolled", label: "Enrolled" },
    { value: "cancelled", label: "Cancelled" },
  ];

  const setupAlert = document.getElementById("supabase-setup-alert");
  const loginSection = document.getElementById("admin-login-section");
  const forgotSection = document.getElementById("admin-forgot-section");
  const resetSection = document.getElementById("admin-reset-section");
  const dashboardSection = document.getElementById("admin-dashboard-section");

  const loginForm = document.getElementById("admin-login-form");
  const emailInput = document.getElementById("admin-email");
  const passwordInput = document.getElementById("admin-password");
  const togglePasswordBtn = document.getElementById("toggle-password-btn");
  const loginBtn = document.getElementById("admin-login-btn");
  const authStatus = document.getElementById("admin-auth-status");

  const showForgotPasswordBtn = document.getElementById("show-forgot-password-btn");
  const forgotForm = document.getElementById("admin-forgot-form");
  const forgotEmailInput = document.getElementById("forgot-email");
  const sendRecoveryBtn = document.getElementById("send-recovery-btn");
  const backToLoginBtn = document.getElementById("back-to-login-btn");
  const forgotStatus = document.getElementById("admin-forgot-status");

  const resetForm = document.getElementById("admin-reset-form");
  const newPasswordInput = document.getElementById("new-password");
  const confirmPasswordInput = document.getElementById("confirm-password");
  const toggleNewPasswordBtn = document.getElementById("toggle-new-password-btn");
  const toggleConfirmPasswordBtn = document.getElementById("toggle-confirm-password-btn");
  const updatePasswordBtn = document.getElementById("update-password-btn");
  const resetStatus = document.getElementById("admin-reset-status");

  const adminNameDisplay = document.getElementById("admin-name-display");
  const adminEmailDisplay = document.getElementById("admin-email-display");
  const adminRoleDisplay = document.getElementById("admin-role-display");
  const refreshBtn = document.getElementById("refresh-bookings-btn");
  const logoutBtn = document.getElementById("admin-logout-btn");

  const statTotal = document.getElementById("stat-total");
  const statPending = document.getElementById("stat-pending");
  const statDemo = document.getElementById("stat-demo");
  const statEnrolled = document.getElementById("stat-enrolled");

  const filterType = document.getElementById("filter-type");
  const filterStatus = document.getElementById("filter-status");
  const filterCourse = document.getElementById("filter-course");
  const filterSearch = document.getElementById("filter-search");

  const dashboardStatus = document.getElementById("admin-dashboard-status");
  const bookingsListEl = document.getElementById("admin-bookings-list");

  let currentAdmin = null;
  let allBookings = [];
  let isRecoveryFlow = false;

  // Toggle password visibility helper
  function bindPasswordToggle(buttonEl, inputEl) {
    if (!buttonEl || !inputEl) return;
    buttonEl.addEventListener("click", () => {
      const isHidden = inputEl.type === "password";
      inputEl.type = isHidden ? "text" : "password";
      buttonEl.textContent = isHidden ? "Hide" : "Show";
    });
  }

  bindPasswordToggle(togglePasswordBtn, passwordInput);
  bindPasswordToggle(toggleNewPasswordBtn, newPasswordInput);
  bindPasswordToggle(toggleConfirmPasswordBtn, confirmPasswordInput);

  // Clear error styling while typing in recovery/reset inputs
  [forgotEmailInput, newPasswordInput, confirmPasswordInput].forEach((field) => {
    if (!field) return;
    field.addEventListener("input", () => field.classList.remove("input-error"));
  });

  // Switch between Login and Forgot Password cards
  if (showForgotPasswordBtn) {
    showForgotPasswordBtn.addEventListener("click", () => {
      if (forgotEmailInput && emailInput && emailInput.value.trim()) {
        forgotEmailInput.value = emailInput.value.trim();
      }
      setStatus(forgotStatus, "", "");
      setStatus(authStatus, "", "");
      showForgotPasswordView();
    });
  }

  if (backToLoginBtn) {
    backToLoginBtn.addEventListener("click", () => {
      setStatus(forgotStatus, "", "");
      showLoginView();
    });
  }

  const supabaseClient =
    typeof window.getDigiSupabaseClient === "function"
      ? window.getDigiSupabaseClient()
      : null;

  if (!supabaseClient) {
    if (setupAlert) setupAlert.classList.remove("hidden");
    if (loginBtn) loginBtn.disabled = true;
    if (showForgotPasswordBtn) showForgotPasswordBtn.disabled = true;
    setStatus(
      authStatus,
      "Supabase is not configured yet. Add your Project URL and Publishable Key in js/supabase-config.js.",
      "error"
    );
    return;
  }

  // Inspect incoming URL parameters for recovery state or auth link errors
  const hashString = window.location.hash ? window.location.hash.replace(/^#/, "") : "";
  const hashParams = new URLSearchParams(hashString);
  const queryParams = new URLSearchParams(window.location.search);
  const urlAuthError =
    hashParams.get("error_description") ||
    queryParams.get("error_description") ||
    hashParams.get("error") ||
    queryParams.get("error");
  const isRecoveryUrl =
    hashParams.get("type") === "recovery" || queryParams.get("type") === "recovery";

  if (isRecoveryUrl) {
    isRecoveryFlow = true;
  }

  // Listen for Supabase Auth state changes (including PASSWORD_RECOVERY)
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      isRecoveryFlow = true;
      showResetPasswordView();
      setStatus(
        resetStatus,
        "Recovery link verified. Enter and confirm your new password below.",
        "success"
      );
      if (session?.user?.email && emailInput) {
        emailInput.value = session.user.email;
      }
    }
  });

  // Check existing session on page load (after registering onAuthStateChange)
  checkSessionAndVerifyAdmin();

  // Handle Forgot Password Form (resetPasswordForEmail)
  if (forgotForm) {
    forgotForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setStatus(forgotStatus, "", "");
      if (forgotEmailInput) forgotEmailInput.classList.remove("input-error");

      const email = forgotEmailInput ? forgotEmailInput.value.trim() : "";
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(email)) {
        setStatus(forgotStatus, "Please enter a valid admin email address.", "error");
        if (forgotEmailInput) {
          forgotEmailInput.classList.add("input-error");
          forgotEmailInput.focus();
        }
        return;
      }

      if (sendRecoveryBtn) {
        sendRecoveryBtn.disabled = true;
        sendRecoveryBtn.textContent = "Sending...";
      }

      try {
        const redirectTo = `${window.location.origin}/admin.html`;
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
          redirectTo,
        });

        if (error) {
          setStatus(
            forgotStatus,
            error.message || "Unable to send recovery email right now.",
            "error"
          );
          return;
        }

        setStatus(
          forgotStatus,
          "Password recovery email sent! Open the link in your inbox (or spam folder) to set a new password.",
          "success"
        );
      } catch (err) {
        console.error("Password recovery request error:", err);
        setStatus(
          forgotStatus,
          "Unable to send recovery email. Please check your connection and try again.",
          "error"
        );
      } finally {
        if (sendRecoveryBtn) {
          sendRecoveryBtn.disabled = false;
          sendRecoveryBtn.textContent = "Send Recovery Email";
        }
      }
    });
  }

  // Handle Set New Password Form (updateUser)
  if (resetForm) {
    resetForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setStatus(resetStatus, "", "");
      [newPasswordInput, confirmPasswordInput].forEach((field) => {
        if (field) field.classList.remove("input-error");
      });

      const newPassword = newPasswordInput ? newPasswordInput.value : "";
      const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : "";

      if (newPassword.length < 8) {
        setStatus(
          resetStatus,
          "New password must be at least 8 characters long.",
          "error"
        );
        if (newPasswordInput) {
          newPasswordInput.classList.add("input-error");
          newPasswordInput.focus();
        }
        return;
      }

      if (newPassword !== confirmPassword) {
        setStatus(
          resetStatus,
          "Password and confirm password do not match.",
          "error"
        );
        if (confirmPasswordInput) {
          confirmPasswordInput.classList.add("input-error");
          confirmPasswordInput.focus();
        }
        return;
      }

      if (updatePasswordBtn) {
        updatePasswordBtn.disabled = true;
        updatePasswordBtn.textContent = "Updating...";
      }

      try {
        const {
          data: { session },
        } = await supabaseClient.auth.getSession();

        if (!session?.user) {
          setStatus(
            resetStatus,
            "Recovery session expired or invalid. Please request a new password recovery email.",
            "error"
          );
          return;
        }

        const { data, error } = await supabaseClient.auth.updateUser({
          password: newPassword,
        });

        if (error) {
          setStatus(
            resetStatus,
            error.message || "Failed to update password. Please request a fresh recovery link.",
            "error"
          );
          return;
        }

        const updatedEmail = data?.user?.email || session.user.email || "";

        // Clear recovery URL fragments and sign out so admin logs in cleanly with the new password
        isRecoveryFlow = false;
        resetForm.reset();
        if (window.history && typeof window.history.replaceState === "function") {
          window.history.replaceState({}, document.title, window.location.pathname);
        }

        await supabaseClient.auth.signOut();
        showLoginView();

        if (emailInput && updatedEmail) {
          emailInput.value = updatedEmail;
        }
        if (passwordInput) {
          passwordInput.value = "";
          passwordInput.focus();
        }

        setStatus(
          authStatus,
          "Password updated successfully! Please sign in with your new password.",
          "success"
        );
      } catch (err) {
        console.error("Password update error:", err);
        setStatus(
          resetStatus,
          "An unexpected error occurred while updating your password.",
          "error"
        );
      } finally {
        if (updatePasswordBtn) {
          updatePasswordBtn.disabled = false;
          updatePasswordBtn.textContent = "Update Password";
        }
      }
    });
  }

  // Handle Admin Login Form
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      setStatus(authStatus, "", "");

      const email = emailInput ? emailInput.value.trim() : "";
      const password = passwordInput ? passwordInput.value : "";

      if (!email || !password) {
        setStatus(authStatus, "Please enter both admin email and password.", "error");
        return;
      }

      if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = "Verifying...";
      }

      try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email,
          password,
        });

        if (error || !data?.user) {
          setStatus(
            authStatus,
            error?.message || "Invalid email or password.",
            "error"
          );
          return;
        }

        const adminProfile = await verifyAdminRecord(data.user.id);
        if (!adminProfile) {
          await supabaseClient.auth.signOut();
          setStatus(
            authStatus,
            "Access denied: Your account is not an active admin in public.admin_users.",
            "error"
          );
          return;
        }

        loginForm.reset();
        enterDashboard(adminProfile);
      } catch (err) {
        console.error("Admin sign-in error:", err);
        setStatus(
          authStatus,
          "Unable to sign in right now. Please check your connection and Supabase settings.",
          "error"
        );
      } finally {
        if (loginBtn) {
          loginBtn.disabled = false;
          loginBtn.textContent = "Sign In to Dashboard";
        }
      }
    });
  }

  // Handle Refresh
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      loadBookings();
    });
  }

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await supabaseClient.auth.signOut();
      currentAdmin = null;
      allBookings = [];
      showLoginView();
      setStatus(authStatus, "You have been signed out securely.", "success");
    });
  }

  // Filter Listeners
  [filterType, filterStatus, filterCourse].forEach((el) => {
    if (el) el.addEventListener("change", renderBookings);
  });
  if (filterSearch) {
    filterSearch.addEventListener("input", renderBookings);
  }

  async function checkSessionAndVerifyAdmin() {
    if (urlAuthError) {
      if (window.history && typeof window.history.replaceState === "function") {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      showLoginView();
      setStatus(
        authStatus,
        `Recovery link error: ${urlAuthError}. Please request a fresh recovery email.`,
        "error"
      );
      return;
    }

    try {
      const {
        data: { session },
        error,
      } = await supabaseClient.auth.getSession();

      // If opened via password recovery link, show Set New Password form instead of auto-entering dashboard
      if (isRecoveryFlow) {
        showResetPasswordView();
        if (session?.user?.email && emailInput) {
          emailInput.value = session.user.email;
        }
        return;
      }

      if (error || !session?.user) {
        showLoginView();
        return;
      }

      const adminProfile = await verifyAdminRecord(session.user.id);
      if (!adminProfile) {
        await supabaseClient.auth.signOut();
        showLoginView();
        setStatus(
          authStatus,
          "Session ended: Admin access is disabled or not registered.",
          "error"
        );
        return;
      }

      enterDashboard(adminProfile);
    } catch (err) {
      console.error("Session check error:", err);
      showLoginView();
    }
  }

  async function verifyAdminRecord(userId) {
    const { data, error } = await supabaseClient
      .from("admin_users")
      .select("user_id, email, full_name, role, is_active")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      console.error("Admin verification query failed:", error.message);
      return null;
    }

    if (!data || data.is_active !== true) {
      return null;
    }

    return data;
  }

  function showLoginView() {
    if (dashboardSection) dashboardSection.classList.add("hidden");
    if (forgotSection) forgotSection.classList.add("hidden");
    if (resetSection) resetSection.classList.add("hidden");
    if (loginSection) loginSection.classList.remove("hidden");
  }

  function showForgotPasswordView() {
    if (dashboardSection) dashboardSection.classList.add("hidden");
    if (loginSection) loginSection.classList.add("hidden");
    if (resetSection) resetSection.classList.add("hidden");
    if (forgotSection) forgotSection.classList.remove("hidden");
  }

  function showResetPasswordView() {
    if (dashboardSection) dashboardSection.classList.add("hidden");
    if (loginSection) loginSection.classList.add("hidden");
    if (forgotSection) forgotSection.classList.add("hidden");
    if (resetSection) resetSection.classList.remove("hidden");
  }

  function enterDashboard(adminProfile) {
    currentAdmin = adminProfile;
    if (adminNameDisplay) adminNameDisplay.textContent = adminProfile.full_name || "Admin";
    if (adminEmailDisplay) adminEmailDisplay.textContent = adminProfile.email || "";
    if (adminRoleDisplay) adminRoleDisplay.textContent = adminProfile.role || "admin";

    if (loginSection) loginSection.classList.add("hidden");
    if (forgotSection) forgotSection.classList.add("hidden");
    if (resetSection) resetSection.classList.add("hidden");
    if (dashboardSection) dashboardSection.classList.remove("hidden");
    setStatus(authStatus, "", "");

    loadCoursesFilter();
    loadBookings();
  }

  async function loadCoursesFilter() {
    if (!filterCourse) return;
    try {
      const { data, error } = await supabaseClient
        .from("courses")
        .select("title")
        .order("sort_order", { ascending: true });

      if (error || !Array.isArray(data)) return;

      const currentVal = filterCourse.value;
      filterCourse.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "all";
      allOpt.textContent = "All Courses";
      filterCourse.appendChild(allOpt);

      data.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.title;
        opt.textContent = c.title;
        filterCourse.appendChild(opt);
      });

      filterCourse.value = currentVal || "all";
    } catch (err) {
      console.warn("Could not load courses filter:", err);
    }
  }

  async function loadBookings() {
    if (bookingsListEl) {
      bookingsListEl.innerHTML = "";
      const loadingP = document.createElement("p");
      loadingP.className = "admin-empty-state";
      loadingP.textContent = "Loading bookings from Supabase...";
      bookingsListEl.appendChild(loadingP);
    }
    setStatus(dashboardStatus, "", "");

    try {
      const { data, error } = await supabaseClient
        .from("bookings")
        .select(
          "id, booking_type, student_name, mobile_number, email, course_id, selected_course_name, preferred_mode, preferred_batch, preferred_demo_date, message, status, admin_notes, assigned_to, source_page, whatsapp_opened, created_at, updated_at"
        )
        .order("created_at", { ascending: false });

      if (error) {
        setStatus(dashboardStatus, `Failed to load bookings: ${error.message}`, "error");
        allBookings = [];
        renderStats();
        renderBookings();
        return;
      }

      allBookings = Array.isArray(data) ? data : [];
      renderStats();
      renderBookings();
    } catch (err) {
      console.error("Error loading bookings:", err);
      setStatus(dashboardStatus, "Unexpected error while loading bookings.", "error");
    }
  }

  function renderStats() {
    const total = allBookings.length;
    const pending = allBookings.filter((b) => b.status === "pending").length;
    const demo = allBookings.filter((b) => b.booking_type === "demo_class").length;
    const enrolled = allBookings.filter((b) => b.status === "enrolled").length;

    if (statTotal) statTotal.textContent = String(total);
    if (statPending) statPending.textContent = String(pending);
    if (statDemo) statDemo.textContent = String(demo);
    if (statEnrolled) statEnrolled.textContent = String(enrolled);
  }

  function renderBookings() {
    if (!bookingsListEl) return;

    const selectedType = filterType ? filterType.value : "all";
    const selectedStatus = filterStatus ? filterStatus.value : "all";
    const selectedCourse = filterCourse ? filterCourse.value : "all";
    const query = filterSearch ? filterSearch.value.trim().toLowerCase() : "";

    const filtered = allBookings.filter((booking) => {
      if (selectedType !== "all" && booking.booking_type !== selectedType) return false;
      if (selectedStatus !== "all" && booking.status !== selectedStatus) return false;
      if (selectedCourse !== "all" && booking.selected_course_name !== selectedCourse) {
        return false;
      }
      if (query) {
        const haystack = [
          booking.student_name,
          booking.mobile_number,
          booking.email,
          booking.selected_course_name,
          booking.message,
          booking.admin_notes,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    bookingsListEl.innerHTML = "";

    if (filtered.length === 0) {
      const emptyP = document.createElement("p");
      emptyP.className = "admin-empty-state";
      emptyP.textContent = "No bookings match the current filters.";
      bookingsListEl.appendChild(emptyP);
      return;
    }

    filtered.forEach((booking) => {
      bookingsListEl.appendChild(buildBookingCard(booking));
    });
  }

  function buildBookingCard(booking) {
    const card = document.createElement("article");
    card.className = "booking-card";

    // Header row: badges + timestamp
    const headerRow = document.createElement("div");
    headerRow.className = "booking-card-header";

    const badgesWrap = document.createElement("div");
    badgesWrap.className = "booking-badges";

    const typeBadge = document.createElement("span");
    const isDemo = booking.booking_type === "demo_class";
    typeBadge.className = `type-badge ${isDemo ? "type-demo" : "type-inquiry"}`;
    typeBadge.textContent = isDemo ? "Demo Class Booking" : "Admission Inquiry";

    const statusBadge = document.createElement("span");
    statusBadge.className = `status-badge status-${booking.status || "pending"}`;
    statusBadge.textContent = formatStatusLabel(booking.status || "pending");

    badgesWrap.appendChild(typeBadge);
    badgesWrap.appendChild(statusBadge);

    const timeEl = document.createElement("span");
    timeEl.className = "booking-date";
    timeEl.textContent = formatDateTime(booking.created_at);

    headerRow.appendChild(badgesWrap);
    headerRow.appendChild(timeEl);

    // Body grid: Student info + Preferences + Admin controls
    const bodyGrid = document.createElement("div");
    bodyGrid.className = "booking-card-grid";

    // Column 1: Student & Course details
    const infoCol = document.createElement("div");
    infoCol.className = "booking-info-col";

    const nameH3 = document.createElement("h3");
    nameH3.textContent = booking.student_name;

    const courseP = document.createElement("p");
    courseP.className = "booking-course";
    courseP.textContent = booking.selected_course_name;

    const contactList = document.createElement("ul");
    contactList.className = "booking-details-list";

    const phoneLi = document.createElement("li");
    phoneLi.appendChild(createStrong("Mobile: "));
    const cleanDigits = (booking.mobile_number || "").replace(/\D/g, "");
    if (cleanDigits.length >= 10) {
      const waLink = document.createElement("a");
      const waNumber = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
      waLink.href = `https://wa.me/${waNumber}`;
      waLink.target = "_blank";
      waLink.rel = "noopener noreferrer";
      waLink.className = "inline-link";
      waLink.textContent = booking.mobile_number;
      phoneLi.appendChild(waLink);
    } else {
      phoneLi.appendChild(document.createTextNode(booking.mobile_number));
    }

    const emailLi = document.createElement("li");
    emailLi.appendChild(createStrong("Email: "));
    emailLi.appendChild(document.createTextNode(booking.email));

    const prefLi = document.createElement("li");
    prefLi.appendChild(createStrong("Preferences: "));
    const prefParts = [
      `Mode: ${booking.preferred_mode || "flexible"}`,
      `Batch: ${booking.preferred_batch || "flexible"}`,
    ];
    if (booking.preferred_demo_date) {
      prefParts.push(`Demo Date: ${booking.preferred_demo_date}`);
    }
    prefLi.appendChild(document.createTextNode(prefParts.join(" • ")));

    const metaLi = document.createElement("li");
    metaLi.appendChild(createStrong("Source: "));
    metaLi.appendChild(
      document.createTextNode(
        `${booking.source_page || "contact.html"} • WhatsApp opened: ${
          booking.whatsapp_opened ? "Yes" : "No"
        }`
      )
    );

    contactList.appendChild(phoneLi);
    contactList.appendChild(emailLi);
    contactList.appendChild(prefLi);
    contactList.appendChild(metaLi);

    infoCol.appendChild(nameH3);
    infoCol.appendChild(courseP);
    infoCol.appendChild(contactList);

    if (booking.message) {
      const msgBox = document.createElement("div");
      msgBox.className = "booking-student-msg";
      msgBox.appendChild(createStrong("Student Message: "));
      msgBox.appendChild(document.createTextNode(booking.message));
      infoCol.appendChild(msgBox);
    }

    // Column 2: Status update, Admin Notes, Save & Delete
    const controlsCol = document.createElement("div");
    controlsCol.className = "booking-controls-col";

    const statusGroup = document.createElement("div");
    statusGroup.className = "form-group";
    const statusLabel = document.createElement("label");
    statusLabel.textContent = "Booking Status";
    const statusSelect = document.createElement("select");
    ALLOWED_STATUSES.forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st.value;
      opt.textContent = st.label;
      if (booking.status === st.value) opt.selected = true;
      statusSelect.appendChild(opt);
    });
    statusGroup.appendChild(statusLabel);
    statusGroup.appendChild(statusSelect);

    const notesGroup = document.createElement("div");
    notesGroup.className = "form-group";
    const notesLabel = document.createElement("label");
    notesLabel.textContent = "Admin Notes";
    const notesArea = document.createElement("textarea");
    notesArea.rows = 3;
    notesArea.placeholder = "Add counselor follow-up notes...";
    notesArea.value = booking.admin_notes || "";
    notesGroup.appendChild(notesLabel);
    notesGroup.appendChild(notesArea);

    const actionRow = document.createElement("div");
    actionRow.className = "booking-action-row";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "btn btn-primary btn-sm";
    saveBtn.textContent = "Save Changes";

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-danger btn-sm";
    deleteBtn.textContent = "Delete";

    const cardMsg = document.createElement("span");
    cardMsg.className = "card-save-msg";

    saveBtn.addEventListener("click", async () => {
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving...";
      cardMsg.textContent = "";

      try {
        const newStatus = statusSelect.value;
        const newNotes = notesArea.value.trim() || null;

        const { error } = await supabaseClient
          .from("bookings")
          .update({
            status: newStatus,
            admin_notes: newNotes,
            assigned_to: currentAdmin ? currentAdmin.user_id : null,
          })
          .eq("id", booking.id);

        if (error) {
          cardMsg.textContent = `Error: ${error.message}`;
          cardMsg.className = "card-save-msg error";
          return;
        }

        booking.status = newStatus;
        booking.admin_notes = newNotes;
        statusBadge.className = `status-badge status-${newStatus}`;
        statusBadge.textContent = formatStatusLabel(newStatus);
        renderStats();

        cardMsg.textContent = "Saved!";
        cardMsg.className = "card-save-msg success";
      } catch (err) {
        console.error("Booking update failed:", err);
        cardMsg.textContent = "Update failed.";
        cardMsg.className = "card-save-msg error";
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Changes";
      }
    });

    deleteBtn.addEventListener("click", async () => {
      const confirmed = window.confirm(
        `Delete booking for "${booking.student_name}"? This action cannot be undone.`
      );
      if (!confirmed) return;

      deleteBtn.disabled = true;
      deleteBtn.textContent = "Deleting...";

      try {
        const { error } = await supabaseClient
          .from("bookings")
          .delete()
          .eq("id", booking.id);

        if (error) {
          cardMsg.textContent = `Delete error: ${error.message}`;
          cardMsg.className = "card-save-msg error";
          deleteBtn.disabled = false;
          deleteBtn.textContent = "Delete";
          return;
        }

        allBookings = allBookings.filter((b) => b.id !== booking.id);
        renderStats();
        renderBookings();
        setStatus(
          dashboardStatus,
          `Deleted booking for ${booking.student_name}.`,
          "success"
        );
      } catch (err) {
        console.error("Delete failed:", err);
        cardMsg.textContent = "Delete failed.";
        cardMsg.className = "card-save-msg error";
        deleteBtn.disabled = false;
        deleteBtn.textContent = "Delete";
      }
    });

    actionRow.appendChild(saveBtn);
    actionRow.appendChild(deleteBtn);
    actionRow.appendChild(cardMsg);

    controlsCol.appendChild(statusGroup);
    controlsCol.appendChild(notesGroup);
    controlsCol.appendChild(actionRow);

    bodyGrid.appendChild(infoCol);
    bodyGrid.appendChild(controlsCol);

    card.appendChild(headerRow);
    card.appendChild(bodyGrid);
    return card;
  }

  function createStrong(text) {
    const el = document.createElement("strong");
    el.textContent = text;
    return el;
  }

  function formatStatusLabel(status) {
    const found = ALLOWED_STATUSES.find((s) => s.value === status);
    return found ? found.label : status;
  }

  function formatDateTime(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function setStatus(el, msg, type) {
    if (!el) return;
    el.textContent = msg;
    el.className = type ? `form-status ${type}` : "form-status";
  }
});
