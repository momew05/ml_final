document.addEventListener("DOMContentLoaded", () => {

    const form = document.querySelector("#auth-form");

    const tabs = document.querySelectorAll(".auth-tab");

    const usernameField = document.querySelector("#username-field");
    const username = document.querySelector("#username");

    const email = document.querySelector("#email");
    const password = document.querySelector("#password");

    const title = document.querySelector("#auth-title");
    const subtitle = document.querySelector("#auth-subtitle");

    const passwordHint = document.querySelector("#password-hint");

    const submitButton = document.querySelector("#auth-submit");
    const message = document.querySelector("#auth-message");

    const switchPrompt = document.querySelector("#switch-prompt");
    const switchButton = document.querySelector("#switch-mode");

    const forgotLink = document.querySelector("#forgot-link");

    let mode = new URLSearchParams(window.location.search).get("mode") === "register"
        ? "register"
        : "login";


    // Переключение между входом и регистрацией
    function setMode(newMode) {

        mode = newMode;

        const registering = mode === "register";

        tabs.forEach(tab => {
            tab.classList.toggle(
                "active",
                tab.dataset.mode === mode
            );
        });

        usernameField.hidden = !registering;
        username.required = registering;

        passwordHint.hidden = !registering;

        password.autocomplete = registering
            ? "new-password"
            : "current-password";

        title.textContent = registering
            ? "Создадим аккаунт?"
            : "С возвращением!";

        subtitle.textContent = registering
            ? "Заполни пару полей — и будем знакомы."
            : "Войди в аккаунт, чтобы продолжить.";

        submitButton.textContent = registering
            ? "Создать аккаунт ↗"
            : "Войти в аккаунт ↗";

        switchPrompt.textContent = registering
            ? "Уже есть аккаунт?"
            : "Впервые здесь?";

        switchButton.textContent = registering
            ? "Войти"
            : "Создать аккаунт";

        forgotLink.hidden = registering;

        message.textContent = "";
    }


    // Кнопки переключения
    tabs.forEach(tab => {
        tab.addEventListener("click", () => {
            setMode(tab.dataset.mode);
        });
    });

    switchButton.addEventListener("click", () => {
        setMode(mode === "login" ? "register" : "login");
    });


    // Восстановление пароля пока не реализовано
    forgotLink.addEventListener("click", event => {
        event.preventDefault();
        message.textContent = "Восстановление пароля пока не подключено.";
    });


    // Отправка формы
    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (!form.reportValidity()) {
            return;
        }

        const registering = mode === "register";

        const data = {
            email: email.value.trim().toLowerCase(),
            password: password.value
        };

        if (registering) {
            data.username = username.value.trim();
        }

        submitButton.disabled = true;

        submitButton.textContent = registering
            ? "Создаём аккаунт..."
            : "Выполняем вход...";

        message.textContent = "";

        try {

            const endpoint = registering
                ? "/auth/signup"
                : "/auth/login";

            const response = await apiPost(endpoint, data);

            const result = await readJson(response);

            // Сохраняем токены
            saveTokens(result);

            message.textContent = "Успешно!";

            // Переходим к анализу
            window.location.href = "main.html";

        } catch (error) {

            if (error.message.includes("Username or email already exists")) {
                message.textContent = "Такой логин или email уже заняты.";
            } else if (error.message.includes("Incorrect email or password")) {
                message.textContent = "Неверная почта или пароль.";
            } else {
                message.textContent = error.message;
            }

        } finally {

            submitButton.disabled = false;

            submitButton.textContent = mode === "register"
                ? "Создать аккаунт ↗"
                : "Войти в аккаунт ↗";
        }

    });


    // Устанавливаем начальный режим
    setMode(mode);

});