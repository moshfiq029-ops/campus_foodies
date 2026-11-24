// Restaurant information

const restaurants = {
  "food-corner": {
    name: "Food Corner",
    category: "Rice • Biryani • Fast Food",
    rating: "⭐ 4.5",
    reviewCount: "(120 Reviews)",
    description:
      "Food Corner is a student-friendly restaurant offering delicious local meals, biryani and fast food at affordable prices.",
    status: "Good Status",
    address: "Beside Daffodil International University",
    contact: "01700000000",
    hours: "10:00 AM – 10:00 PM",
    facilities: "Dine-in • Takeaway",

    images: [
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1000",
      "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=500",
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500",
    ],

    menu: [
      {
        name: "Chicken Biryani",
        description: "Chicken, rice and special spices",
        price: 180,
      },
      {
        name: "Beef Khichuri",
        description: "Traditional beef khichuri",
        price: 150,
      },
      {
        name: "Chicken Burger",
        description: "Chicken patty with fresh vegetables",
        price: 120,
      },
      {
        name: "Fresh Lemon Juice",
        description: "Freshly prepared lemon drink",
        price: 50,
      },
    ],

    reviews: [
      {
        name: "Student One",
        rating: 5,
        comment: "Food quality was good and the price was reasonable.",
        date: "November 15, 2026",
      },
      {
        name: "Student Two",
        rating: 4,
        comment: "Good food, but the service could be faster.",
        date: "November 12, 2026",
      },
    ],
  },

  "campus-cafe": {
    name: "Campus Cafe",
    category: "Burgers • Pizza • Snacks",
    rating: "⭐ 4.2",
    reviewCount: "(85 Reviews)",
    description:
      "Campus Cafe is a comfortable place for students to enjoy burgers, pizza, snacks and refreshing drinks.",
    status: "Needs Review",
    address: "Near Daffodil International University",
    contact: "01800000000",
    hours: "9:00 AM – 11:00 PM",
    facilities: "Dine-in • Takeaway • Wi-Fi",

    images: [
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1000",
      "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=500",
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500",
    ],

    menu: [
      {
        name: "Chicken Burger",
        description: "Classic chicken burger",
        price: 150,
      },
      {
        name: "Cheese Pizza",
        description: "Pizza with mozzarella cheese",
        price: 250,
      },
      { name: "French Fries", description: "Crispy potato fries", price: 80 },
      { name: "Cold Coffee", description: "Chilled coffee drink", price: 100 },
    ],

    reviews: [
      {
        name: "Student Three",
        rating: 4,
        comment: "Nice place for snacks and coffee.",
        date: "November 14, 2026",
      },
      {
        name: "Student Four",
        rating: 4,
        comment: "Pizza was good, but service was a little slow.",
        date: "November 10, 2026",
      },
    ],
  },

  "spice-house": {
    name: "Spice House",
    category: "Chinese • Thai • Noodles",
    rating: "⭐ 4.7",
    reviewCount: "(150 Reviews)",
    description:
      "Spice House offers delicious Chinese and Thai dishes with a variety of noodles and spicy meals.",
    status: "Good Status",
    address: "Near Daffodil International University",
    contact: "01900000000",
    hours: "11:00 AM – 10:30 PM",
    facilities: "Dine-in • Takeaway",

    images: [
      "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1000",
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=500",
      "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=500",
    ],

    menu: [
      {
        name: "Chicken Chow Mein",
        description: "Chinese-style chicken noodles",
        price: 180,
      },
      { name: "Thai Soup", description: "Hot and spicy Thai soup", price: 150 },
      {
        name: "Fried Rice",
        description: "Special Chinese fried rice",
        price: 160,
      },
      { name: "Chicken Fry", description: "Crispy fried chicken", price: 130 },
    ],

    reviews: [
      {
        name: "Student Five",
        rating: 5,
        comment: "Amazing noodles and delicious food.",
        date: "November 16, 2026",
      },
      {
        name: "Student Six",
        rating: 4,
        comment: "Good taste and friendly environment.",
        date: "November 11, 2026",
      },
    ],
  },
};

// Get selected restaurant from URL

const params = new URLSearchParams(window.location.search);

const restaurantId = params.get("restaurant") || "food-corner";

const restaurant = restaurants[restaurantId];

// Check restaurant

if (!restaurant) {
  document.querySelector(".restaurant-page").innerHTML =
    "<h2>Restaurant not found!</h2><a href='index.html'>Back to Home</a>";
} else {
  // Update restaurant information

  document.getElementById("restaurantName").textContent = restaurant.name;

  document.getElementById("restaurantBreadcrumb").textContent = restaurant.name;

  document.getElementById("restaurantCategory").textContent =
    restaurant.category;

  document.getElementById("restaurantRating").textContent = restaurant.rating;

  document.getElementById("reviewCount").textContent = restaurant.reviewCount;

  document.getElementById("restaurantDescription").textContent =
    restaurant.description;

  document.getElementById("restaurantAddress").textContent = restaurant.address;

  document.getElementById("restaurantContact").textContent = restaurant.contact;

  document.getElementById("restaurantHours").textContent = restaurant.hours;

  document.getElementById("restaurantFacilities").textContent =
    restaurant.facilities;

  document.getElementById("safetyStatusHeader").textContent = restaurant.status;

  document.getElementById("safetyStatusSidebar").textContent =
    restaurant.status;

  // Update images

  document.getElementById("mainPhoto").src = restaurant.images[0];

  document.getElementById("photoTwo").src = restaurant.images[1];

  document.getElementById("photoThree").src = restaurant.images[2];

  // Update menu

  const menuList = document.getElementById("menuList");

  menuList.innerHTML = "";

  restaurant.menu.forEach((item) => {
    menuList.innerHTML += `
            <div class="menu-item">
                <div>
                    <h3>${item.name}</h3>
                    <p>${item.description}</p>
                </div>

                <strong>৳${item.price}</strong>
            </div>
        `;
  });

  // Update reviews

  const reviewsList = document.getElementById("reviewsList");

  reviewsList.innerHTML = "";

  restaurant.reviews.forEach((review) => {
    reviewsList.innerHTML += `
            <div class="review-card">

                <div class="review-top">
                    <strong>${review.name}</strong>
                    <span>⭐ ${review.rating}.0</span>
                </div>

                <p>${review.comment}</p>

                <small>${review.date}</small>

            </div>
        `;
  });
}
