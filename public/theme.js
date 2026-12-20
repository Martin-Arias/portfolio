const theme = document.querySelector("#theme");
theme.onclick = () => {
  const dark = document.documentElement.classList.toggle("dark");
  theme.setAttribute("aria-pressed", String(dark));
  theme.title = dark ? "Switch to light mode" : "Switch to dark mode";
};
