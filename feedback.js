// Tab switching

const tabButtons = document.querySelectorAll(".tab-btn");
const feedbackForms = document.querySelectorAll(".feedback-form");

tabButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    const selectedTab = button.dataset.tab;

    tabButtons.forEach((btn) => btn.classList.remove("active"));
    feedbackForms.forEach((form) => form.classList.remove("active"));

    button.classList.add("active");

    document.getElementById(selectedTab).classList.add("active");
  });
});

// Star rating

const stars = document.querySelectorAll("#starRating button");
const ratingValue = document.getElementById("ratingValue");
const ratingMessage = document.getElementById("ratingMessage");

stars.forEach(function (star) {
  star.addEventListener("click", function () {
    const rating = Number(star.dataset.rating);

    ratingValue.value = rating;

    stars.forEach(function (item) {
      const itemRating = Number(item.dataset.rating);

      item.classList.toggle("selected", itemRating <= rating);
    });

    ratingMessage.textContent = rating + " out of 5 stars selected";
  });
});

// Review form submission

const reviewForm = document.getElementById("reviewForm");

reviewForm.addEventListener("submit", function (event) {
  event.preventDefault();

  if (Number(ratingValue.value) === 0) {
    alert("Please select a star rating.");
    return;
  }

  alert("Review form validated successfully!");

  reviewForm.reset();

  ratingValue.value = 0;
  stars.forEach((star) => star.classList.remove("selected"));

  ratingMessage.textContent = "Select your rating";
});

// Evidence image preview

const evidenceInput = document.getElementById("evidence");
const evidencePreview = document.getElementById("evidencePreview");

evidenceInput.addEventListener("change", function () {
  const file = evidenceInput.files[0];

  if (!file) {
    evidencePreview.style.display = "none";
    return;
  }

  if (!file.type.startsWith("image/")) {
    alert("Please select an image file.");
    evidenceInput.value = "";
    evidencePreview.style.display = "none";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Image size must be less than 5 MB.");
    evidenceInput.value = "";
    evidencePreview.style.display = "none";
    return;
  }

  evidencePreview.src = URL.createObjectURL(file);
  evidencePreview.style.display = "block";
});

// Complaint form submission

const complaintForm = document.getElementById("complaintForm");

complaintForm.addEventListener("submit", function (event) {
  event.preventDefault();

  alert("Complaint form validated successfully!");

  complaintForm.reset();

  evidencePreview.style.display = "none";
});
