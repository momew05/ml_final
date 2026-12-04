window.addEventListener("beforeunload", () => {
    console.trace("СТРАНИЦА СОБИРАЕТСЯ ПЕРЕЗАГРУЗИТЬСЯ");
});

document.addEventListener("DOMContentLoaded", () => {

    // Элементы страницы
    const form = document.querySelector("#upload-form");

    const fileInput = document.querySelector("#dog-photo");

    const preview = document.querySelector("#image-preview");

    const message = document.querySelector("#upload-message");

    const submitButton = document.querySelector("#predict-button");

    const emptyResult = document.querySelector("#result-empty");

    const resultContent = document.querySelector("#result-content");

    const newPhotoButton = document.querySelector("#new-photo");


    // Эмоции модели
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


    let selectedFile = null;
    let previewUrl = null;


    // Сообщения пользователю
    function showMessage(text, error = false) {
        message.textContent = text;

        message.style.color = error
            ? "#d34e5b"
            : "";
    }


    // Проверка файла
    function validateFile(file) {

        if (!file) {
            showMessage("Сначала выбери фотографию.", true);
            return false;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            showMessage("Можно загружать только JPG, PNG и WEBP.", true);
            return false;
        }

        if (file.size > 5 * 1024 * 1024) {
            showMessage("Размер фотографии не должен превышать 5 МБ.", true);
            return false;
        }

        return true;
    }


    // Выбор фотографии
    function selectFile(file) {

        if (!validateFile(file)) {
            selectedFile = null;
            fileInput.value = "";
            preview.hidden = true;
            return;
        }

        selectedFile = file;

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }

        previewUrl = URL.createObjectURL(file);

        preview.src = previewUrl;
        preview.hidden = false;

        showMessage("Выбрано: " + file.name);
    }


    fileInput.addEventListener("change", () => {
        selectFile(fileInput.files[0]);
    });


    // Перетаскивание фотографии
    const dropZone = document.querySelector(".drop-zone");

    dropZone.addEventListener("dragover", event => {
        event.preventDefault();
    });

    dropZone.addEventListener("drop", event => {

        event.preventDefault();

        const file = event.dataTransfer.files[0];

        if (!file) {
            return;
        }

        selectFile(file);

        if (selectedFile) {
            const transfer = new DataTransfer();

            transfer.items.add(selectedFile);

            fileInput.files = transfer.files;
        }
    });


    // Преобразование вероятности в проценты
    function toPercent(value) {

        const number = Number(value || 0);

        return number <= 1
            ? number * 100
            : number;
    }


    // Отображение результата
    function displayResult(data) {

        const label = data.predicted_label || data.label;

        const emotion = emotions[label];

        if (!emotion) {
            throw new Error("Сервер вернул неизвестную эмоцию: " + label);
        }

        const confidence = toPercent(data.confidence);

        document.querySelector("#result-emoji").textContent =
            emotion.emoji;

        document.querySelector("#result-title").textContent =
            emotion.title;

        document.querySelector("#result-label").textContent =
            label;

        document.querySelector("#result-confidence").textContent =
            confidence.toFixed(1) + "%";

        document.querySelector("#meter-value").textContent =
            confidence.toFixed(1) + "%";

        document.querySelector("#meter-bar").style.width =
            confidence + "%";


        // Дополнительные варианты из top_k
        const topResults = document.querySelector("#top-results-list");

        topResults.replaceChildren();

        if (Array.isArray(data.top_k)) {

            data.top_k.forEach(item => {

                const itemLabel = item.label || item.class || item.emotion;

                if (itemLabel === label || !emotions[itemLabel]) {
                    return;
                }

                const itemConfidence = toPercent(item.confidence);

                const row = document.createElement("div");

                row.className = "top-result";

                const name = document.createElement("span");

                name.textContent =
                    emotions[itemLabel].emoji + " " +
                    emotions[itemLabel].title;

                const value = document.createElement("strong");

                value.textContent =
                    itemConfidence.toFixed(1) + "%";

                row.append(name, value);

                topResults.appendChild(row);
            });
        }


        // Показываем результат
        emptyResult.hidden = true;

        resultContent.hidden = false;
    }


    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const fileInput = document.querySelector("#dog-photo");
        const file = fileInput.files[0];

        if (!file) {
            console.log("Файл не выбран");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        const topK = Number(document.querySelector("#top-k").value);

        if (!Number.isInteger(topK) || topK < 1 || topK > 4) {
            throw new Error("Укажи число от 1 до 4");
        }

        try {
            const response = await apiFetch(
                `/predictions/predict?top_k=${topK}`,
                {
                    method: "POST",
                    body: formData
                }
            );

            console.log("Ответ сервера получен:", response.status);

            const result = await readJson(response);

            console.log("Результат предсказания:", result);

            displayResult(result);

        } catch (error) {
            console.error("Ошибка:", error);
        }
    });


    // Кнопка нового анализа
    newPhotoButton.addEventListener("click", () => {

        selectedFile = null;

        fileInput.value = "";

        preview.hidden = true;
        preview.removeAttribute("src");

        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
            previewUrl = null;
        }

        resultContent.hidden = true;

        emptyResult.hidden = false;

        showMessage("Выбери следующую фотографию.");
    });

});