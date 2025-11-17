document.getElementById("loginBtn").addEventListener("click", () => {
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();

  if (!name || !email) {
    alert("Please enter your name and email!");
    return;
  }

  // Store login info for one-time login
  localStorage.setItem("loggedUser", JSON.stringify({ name, email }));

  // Redirect to main page
  window.location.href = "index.html";
});
