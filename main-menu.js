// DOM elements
const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const authSection = document.getElementById("authSection");
const signupSection = document.getElementById("signupSection");
const menuSection = document.getElementById("menuSection");
const welcomeMsg = document.getElementById("welcomeMsg");
const signUpToggle = document.getElementById("signUpToggle");
const loginToggle = document.getElementById("loginToggle");
const logoutBtn = document.getElementById("logoutBtn");
const mainContainer = document.getElementById("mainContainer");
const profileName = document.getElementById("profileName");

// Toggle login/signup
signUpToggle.addEventListener("click", (e) => {
  e.preventDefault();
  authSection.style.display = "none";
  signupSection.style.display = "block";
});

loginToggle.addEventListener("click", (e) => {
  e.preventDefault();
  signupSection.style.display = "none";
  authSection.style.display = "block";
});

// Log in
loginForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = e.target.username.value.trim();

  if (username) {
    transitionToMainMenu(username);
    localStorage.setItem("username", username);
  }
});

// Sign up
signupForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const username = e.target.newUsername.value.trim();

  if (username) {
    transitionToMainMenu(username);
    localStorage.setItem("username", username);
  }
});

// Log out
logoutBtn.addEventListener("click", () => {
  localStorage.removeItem("username");
  menuSection.style.display = "none";
  mainContainer.style.display = "flex";
  authSection.style.display = "block";
  signupSection.style.display = "none";
});

// Page load check
window.addEventListener("load", () => {
  const savedUser = localStorage.getItem("username");
  if (savedUser) transitionToMainMenu(savedUser);
});

// Transition helper
function transitionToMainMenu(username) {
  mainContainer.style.display = "none";
  menuSection.style.display = "block";
  welcomeMsg.textContent = `Welcome, ${username}!`;
  profileName.textContent = username;
}
