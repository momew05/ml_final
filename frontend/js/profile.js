document.addEventListener("DOMContentLoaded", async () => {

    const gallery = document.querySelector("#gallery-grid");

    const message = document.querySelector("#gallery-message");

    const count = document.querySelector("#prediction-count");


    const emotions = {
        happy: {
            title: "Счастье",
            emoji: "☀︎"
        },

        sad: {
            title: "Грусть",
            emoji: "ᴖ̈"
        },

        angry: {
            title: "Злость",
            emoji: "ᵎ!ᵎ"
        },

        relaxed: {
            title: "Спокойствие",
            emoji: "ꕤ"
        }
    };


    function toPercent(value) {
        const number = Number(value || 0);

        return number <= 1
            ? number * 100
            : number;
    }


    // Загрузка фотографии с авторизацией
    async function loadImage(imageUrl, imageElement) {

        try {

            const response = await apiFetch(imageUrl);

            if (!response.ok) {
                throw new Error("Не удалось загрузить фотографию.");
            }

            const blob = await response.blob();

            const url = URL.createObjectURL(blob);

            imageElement.src = url;

        } catch (error) {

            console.error("Ошибка загрузки изображения:", error);

            imageElement.alt = "Фотография недоступна";
        }
    }


    // Создание карточки анализа
    function createCard(item) {

        const label = item.label || item.predicted_label;

        const emotion = emotions[label] || {
            title: label || "Неизвестно",
            emoji: "🐾"
        };

        const confidence = toPercent(item.confidence);

        const card = document.createElement("article");

        card.className = "prediction-card";


        // Фотография
        const image = document.createElement("img");

        image.alt = "Фотография собаки";

        image.loading = "lazy";


        // Информация
        const info = document.createElement("div");

        info.className = "prediction-info";


        const title = document.createElement("h3");

        title.textContent =
            emotion.emoji + " " + emotion.title;


        const confidenceText = document.createElement("p");

        confidenceText.textContent =
            "Уверенность: " + confidence.toFixed(1) + "%";


        const date = document.createElement("p");

        if (item.created_at) {

            date.textContent = new Date(item.created_at)
                .toLocaleString("ru-RU");

        }


        // Кнопка удаления
        const deleteButton = document.createElement("button");

        deleteButton.className = "prediction-delete";

        deleteButton.textContent = "Удалить запись";

        deleteButton.addEventListener("click", async () => {

            const confirmed = confirm(
                "Ты действительно хочешь удалить этот анализ?"
            );

            if (!confirmed) {
                return;
            }

            deleteButton.disabled = true;

            try {

                const response = await apiFetch(
                    "/predictions/" + item.id,
                    {
                        method: "DELETE"
                    }
                );

                if (!response.ok) {
                    const data = await response.json().catch(() => ({}));

                    throw new Error(
                        typeof data.detail === "string"
                            ? data.detail
                            : "Не удалось удалить запись."
                    );
                }

                card.remove();

                const remaining = gallery.children.length;

                count.textContent = remaining + " анализов";

                if (remaining === 0) {
                    message.textContent =
                        "Пока здесь пусто. Загрузи первую фотографию!";
                }

            } catch (error) {

                alert(error.message);

                deleteButton.disabled = false;
            }

        });


        info.append(
            title,
            confidenceText,
            date,
            deleteButton
        );

        card.append(image, info);

        // Загружаем изображение после создания карточки
        if (item.image_url) {
            loadImage(item.image_url, image);
        }

        return card;
    }


    // Получение истории с сервера
    async function loadHistory() {

        try {

            message.textContent = "Загружаем историю...";

            const response = await apiFetch("/predictions");

            const data = await readJson(response);

            // Поддерживаем и обычный список, и объект со списком
            const predictions = Array.isArray(data)
                ? data
                : data.items || data.predictions || [];

            gallery.replaceChildren();

            count.textContent = predictions.length + " анализов";


            if (predictions.length === 0) {

                message.textContent =
                    "Пока здесь пусто. Загрузи первую фотографию!";

                return;
            }


            message.textContent = "";

            predictions.forEach(item => {

                const card = createCard(item);

                gallery.appendChild(card);

            });

        } catch (error) {

            console.error("Ошибка загрузки истории:", error);

            message.textContent = error.message;

        }
    }


    await loadHistory();

});