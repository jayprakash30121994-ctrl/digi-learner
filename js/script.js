/* =========================================================
   Digi Learners - Interactive JavaScript (Beginner-Friendly)
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  // 1. Update Footer Year Automatically
  const yearEl = document.getElementById("year");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // 2. Mobile Navigation Toggle
  const menuToggle = document.getElementById("menu-toggle");
  const navMenu = document.getElementById("nav-menu");
  const navLinks = document.querySelectorAll(".nav-link");

  if (menuToggle && navMenu) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navMenu.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    // Close mobile menu when a link is clicked
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        navMenu.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 3. Sticky Header Shadow & Active Link Highlight
  const header = document.getElementById("header");
  const sections = document.querySelectorAll("main section[id]");
  const hasHashNavLinks = Array.from(navLinks).some((link) =>
    (link.getAttribute("href") || "").startsWith("#")
  );

  // Highlight current page link automatically on multi-page routes
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  navLinks.forEach((link) => {
    const href = link.getAttribute("href");
    if (href === currentPage) {
      link.classList.add("active");
    }
  });

  window.addEventListener("scroll", () => {
    if (header) {
      header.classList.toggle("scrolled", window.scrollY > 20);
    }

    if (!hasHashNavLinks) return;

    const scrollPosition = window.scrollY + 120;
    sections.forEach((section) => {
      const top = section.offsetTop;
      const height = section.offsetHeight;
      const id = section.getAttribute("id");

      if (scrollPosition >= top && scrollPosition < top + height) {
        navLinks.forEach((link) => {
          link.classList.remove("active");
          if (link.getAttribute("href") === `#${id}`) {
            link.classList.add("active");
          }
        });
      }
    });
  });

  // 4. Course Category Filter Tabs
  const filterButtons = document.querySelectorAll(".filter-btn");
  const courseCards = document.querySelectorAll(".course-card");

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      // Update active button state
      filterButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const selectedCategory = btn.dataset.filter;

      courseCards.forEach((card) => {
        const cardCategory = card.dataset.category;
        const shouldShow = selectedCategory === "all" || cardCategory === selectedCategory;
        card.classList.toggle("hidden", !shouldShow);
      });
    });
  });

  // 5. Pre-select Course & Booking Type When Clicking "Enquire Now" or via URL (?course=...&type=demo)
  const enrollButtons = document.querySelectorAll(".enroll-btn");
  const courseSelect = document.getElementById("course");
  const bookingTypeSelect = document.getElementById("booking-type");
  const demoDateGroup = document.getElementById("demo-date-group");
  const preferredDemoDateInput = document.getElementById("preferred-demo-date");

  function toggleDemoDateField() {
    if (!bookingTypeSelect || !demoDateGroup) return;
    const isDemo = bookingTypeSelect.value === "demo_class";
    demoDateGroup.classList.toggle("hidden", !isDemo);
    if (!isDemo && preferredDemoDateInput) {
      preferredDemoDateInput.value = "";
    }
  }

  if (bookingTypeSelect) {
    bookingTypeSelect.addEventListener("change", toggleDemoDateField);
  }

  if (courseSelect || bookingTypeSelect) {
    const params = new URLSearchParams(window.location.search);
    const courseFromUrl = params.get("course");
    const typeFromUrl = params.get("type");
    if (courseSelect && courseFromUrl) {
      courseSelect.value = courseFromUrl;
    }
    if (bookingTypeSelect && typeFromUrl === "demo") {
      bookingTypeSelect.value = "demo_class";
    }
  }

  toggleDemoDateField();

  enrollButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const chosenCourse = button.dataset.course;
      if (courseSelect && chosenCourse) {
        courseSelect.value = chosenCourse;
      }
    });
  });

  // 6. FAQ Accordion (One open at a time)
  const faqItems = document.querySelectorAll(".faq-item");

  faqItems.forEach((item) => {
    const questionBtn = item.querySelector(".faq-question");

    questionBtn.addEventListener("click", () => {
      const isAlreadyActive = item.classList.contains("active");

      // Close all items first
      faqItems.forEach((otherItem) => {
        otherItem.classList.remove("active");
        const otherBtn = otherItem.querySelector(".faq-question");
        if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
      });

      // Open clicked item if it was previously closed
      if (!isAlreadyActive) {
        item.classList.add("active");
        questionBtn.setAttribute("aria-expanded", "true");
      }
    });
  });

  // 7. Contact & Demo Booking Form Validation + Supabase Insert
  const contactForm = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");
  const submitBtn = document.getElementById("submit-enquiry-btn");
  const courseIdByTitle = new Map();

  // Optional non-blocking sync of active course UUIDs from public.courses
  async function loadCourseIdsFromSupabase() {
    const client =
      typeof window.getDigiSupabaseClient === "function"
        ? window.getDigiSupabaseClient()
        : null;
    if (!client || !courseSelect) return;

    try {
      const { data, error } = await client
        .from("courses")
        .select("id, title, is_active, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });

      if (error || !Array.isArray(data) || data.length === 0) return;

      data.forEach((courseRow) => {
        if (courseRow.title && courseRow.id) {
          courseIdByTitle.set(courseRow.title, courseRow.id);
        }
      });
    } catch (err) {
      console.warn("Could not fetch courses from Supabase:", err);
    }
  }

  loadCourseIdsFromSupabase();

  if (contactForm && formStatus) {
    const bookingTypeInput = document.getElementById("booking-type");
    const nameInput = document.getElementById("name");
    const phoneInput = document.getElementById("phone");
    const emailInput = document.getElementById("email");
    const courseInput = document.getElementById("course");
    const preferredModeInput = document.getElementById("preferred-mode");
    const preferredBatchInput = document.getElementById("preferred-batch");
    const preferredDemoDateInputEl = document.getElementById("preferred-demo-date");
    const messageInput = document.getElementById("message");
    let isSubmitting = false;

    // Clear field error highlight while user types or changes selection
    [
      bookingTypeInput,
      nameInput,
      phoneInput,
      emailInput,
      courseInput,
      preferredModeInput,
      preferredBatchInput,
      preferredDemoDateInputEl,
      messageInput,
    ].forEach((field) => {
      if (!field) return;
      field.addEventListener("input", () => field.classList.remove("input-error"));
      field.addEventListener("change", () => field.classList.remove("input-error"));
    });

    contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      // Prevent duplicate in-flight submissions (e.g. rapid double-clicks or Enter key)
      if (isSubmitting) return;

      // Clear previous field errors
      [nameInput, phoneInput, emailInput, courseInput].forEach((field) => {
        if (field) field.classList.remove("input-error");
      });

      const bookingType = bookingTypeInput ? bookingTypeInput.value : "admission_inquiry";
      const name = nameInput ? nameInput.value.trim() : "";
      const phone = phoneInput ? phoneInput.value.trim() : "";
      const email = emailInput ? emailInput.value.trim() : "";
      const course = courseInput ? courseInput.value.trim() : "";
      const preferredMode = preferredModeInput ? preferredModeInput.value : "flexible";
      const preferredBatch = preferredBatchInput ? preferredBatchInput.value : "flexible";
      const preferredDemoDate =
        bookingType === "demo_class" && preferredDemoDateInputEl && preferredDemoDateInputEl.value
          ? preferredDemoDateInputEl.value
          : null;
      const message = messageInput ? messageInput.value.trim() : "";

      const phoneDigits = phone.replace(/\D/g, "");
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      // Validate all required fields
      if (name.length < 2) {
        showStatus("Please enter the student's full name (at least 2 characters).", "error");
        if (nameInput) {
          nameInput.classList.add("input-error");
          nameInput.focus();
        }
        return;
      }

      if (phoneDigits.length < 10 || phoneDigits.length > 13) {
        showStatus("Please enter a valid 10-digit mobile number.", "error");
        if (phoneInput) {
          phoneInput.classList.add("input-error");
          phoneInput.focus();
        }
        return;
      }

      if (!emailPattern.test(email)) {
        showStatus("Please enter a valid email address.", "error");
        if (emailInput) {
          emailInput.classList.add("input-error");
          emailInput.focus();
        }
        return;
      }

      if (!course) {
        showStatus("Please select a course you are interested in.", "error");
        if (courseInput) {
          courseInput.classList.add("input-error");
          courseInput.focus();
        }
        return;
      }

      const client =
        typeof window.getDigiSupabaseClient === "function"
          ? window.getDigiSupabaseClient()
          : null;

      if (!client) {
        showStatus(
          "Booking service is currently unavailable. Please check your configuration or try again later.",
          "error"
        );
        return;
      }

      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }

      try {
        const bookingPayload = {
          booking_type: bookingType,
          student_name: name,
          mobile_number: phone,
          email: email,
          course_id: courseIdByTitle.get(course) || null,
          selected_course_name: course,
          preferred_mode: preferredMode,
          preferred_batch: preferredBatch,
          preferred_demo_date: preferredDemoDate,
          message: message || null,
          status: "pending",
          source_page: currentPage,
          whatsapp_opened: false,
        };

        // Save to Supabase public.bookings (without .select(), respecting anon INSERT-only RLS)
        const { error } = await client.from("bookings").insert([bookingPayload]);
        if (error) {
          console.error("Supabase booking insert error:", error.message);
          showStatus(
            "Unable to submit your booking right now. Please try again in a moment.",
            "error"
          );
          return;
        }

        showStatus(
          "Your booking has been submitted successfully. Our team will contact you soon.",
          "success"
        );
        contactForm.reset();
        toggleDemoDateField();
      } catch (err) {
        console.error("Unexpected error saving booking:", err);
        showStatus(
          "An unexpected error occurred while submitting your booking. Please try again.",
          "error"
        );
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit Enquiry";
        }
      }
    });
  }

  function showStatus(message, type) {
    formStatus.textContent = message;
    formStatus.className = `form-status ${type}`;
  }
});
