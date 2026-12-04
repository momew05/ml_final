document.addEventListener("DOMContentLoaded", () => {

    const buttons = document.querySelectorAll(".theme-toggle");

    // Загружаем сохранённую тему
    const savedTheme = localStorage.getItem("pawfeel_theme");

    if (savedTheme) {
        document.documentElement.dataset.theme = savedTheme;
    }

    function updateButtons() {
        const dark = document.documentElement.dataset.theme === "dark";

        buttons.forEach(button => {
            button.textContent = dark ? "☀" : "☾";
        });
    }

    updateButtons();

    buttons.forEach(button => {
        button.addEventListener("click", () => {

            const currentTheme = document.documentElement.dataset.theme;

            const newTheme = currentTheme === "dark"
                ? "light"
                : "dark";

            document.documentElement.dataset.theme = newTheme;

            localStorage.setItem("pawfeel_theme", newTheme);

            updateButtons();
        });
    });

});