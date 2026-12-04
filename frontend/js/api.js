const API_URL = "http://127.0.0.1:8000";

const ACCESS_KEY = "pawfeel_access_token";
const REFRESH_KEY = "pawfeel_refresh_token";

// Получение access-токена
function getAccessToken() {
    return localStorage.getItem(ACCESS_KEY);
}

// Сохранение токенов
function saveTokens(data) {
    localStorage.setItem(ACCESS_KEY, data.access_token);
    localStorage.setItem(REFRESH_KEY, data.refresh_token);
}

// Удаление токенов
function clearTokens() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
}

// Выход из аккаунта на клиенте
function goToLogin() {
    clearTokens();
    window.location.href = "auth.html";
}

// Обновление токенов
async function refreshAccessToken() {
    const refreshToken = localStorage.getItem(REFRESH_KEY);

    if (!refreshToken) {
        goToLogin();
        throw new Error("Сессия завершена. Войди снова.");
    }

    const response = await fetch(API_URL + "/auth/refresh", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            refresh_token: refreshToken
        })
    });

    const data = await response.json();

    if (!response.ok) {
        goToLogin();
        throw new Error("Не удалось обновить сессию. Войди снова.");
    }

    saveTokens(data);

    return data.access_token;
}

// Основная функция запросов
async function apiFetch(endpoint, options = {}) {
    const headers = new Headers(options.headers || {});

    const token = getAccessToken();

    if (token) {
        headers.set("Authorization", "Bearer " + token);
    }

    let response = await fetch(API_URL + endpoint, {
        ...options,
        headers: headers
    });

    // Если access-токен истёк, обновляем его
    if (response.status === 401) {
        const newToken = await refreshAccessToken();

        headers.set("Authorization", "Bearer " + newToken);

        response = await fetch(API_URL + endpoint, {
            ...options,
            headers: headers
        });
    }

    return response;
}

// Запрос с JSON-телом
async function apiPost(endpoint, data) {
    return apiFetch(endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });
}

// Преобразование ответа в JSON
async function readJson(response) {
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const message = typeof data.detail === "string"
            ? data.detail
            : "Произошла ошибка сервера.";

        throw new Error(message);
    }

    return data;
}

// Выход из аккаунта на сервере
async function logout() {
    const refreshToken = localStorage.getItem(REFRESH_KEY);

    try {
        if (refreshToken) {
            await fetch(API_URL + "/auth/logout", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    refresh_token: refreshToken
                })
            });
        }
    } catch (error) {
        console.error("Ошибка выхода:", error);
    }

    goToLogin();
}

// Подключение кнопок выхода на страницах
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".logout-button").forEach(button => {
        button.addEventListener("click", logout);
    });
});