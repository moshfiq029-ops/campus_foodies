const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");

const restaurantCards = document.querySelectorAll(".restaurant-card");
const noResults = document.getElementById("noResults");

// Restaurant search function
function searchRestaurants() {
  const searchValue = searchInput.value.toLowerCase().trim();

  let found = 0;

  restaurantCards.forEach(function (card) {
    const restaurantName = card.querySelector("h3").textContent.toLowerCase();
    const restaurantCategory = card
      .querySelector(".restaurant-info p")
      .textContent.toLowerCase();

    if (
      restaurantName.includes(searchValue) ||
      restaurantCategory.includes(searchValue)
    ) {
      card.style.display = "block";
      found++;
    } else {
      card.style.display = "none";
    }
  });

  if (found === 0) {
    noResults.style.display = "block";
  } else {
    noResults.style.display = "none";
  }
}

// Search button click
searchBtn.addEventListener("click", searchRestaurants);

// Search using Enter key
searchInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    searchRestaurants();
  }
});

// Show all restaurants when search is cleared
searchInput.addEventListener("input", function () {
  if (searchInput.value.trim() === "") {
    restaurantCards.forEach(function (card) {
      card.style.display = "block";
    });

    noResults.style.display = "none";
  }
});
