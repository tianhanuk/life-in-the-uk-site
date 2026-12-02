"use strict";

const storageKey = "liuk-practice-v1";
const total = 24;
const duration = 45 * 60 * 1000;
const byId = (id) => document.getElementById(id);

function loadAttempt() {
    try {
        const attempt = JSON.parse(sessionStorage.getItem(storageKey));
        if (attempt?.answers?.length === total &&
            attempt.answers.every((entry) => Array.isArray(entry) &&
                entry.length <= 2 && entry.every((value) => Number.isInteger(value) && value >= 0 && value < 4)) &&
            Number.isInteger(attempt.index) && attempt.index >= 0 && attempt.index < total &&
            (attempt.deadline === null || Number.isFinite(attempt.deadline))) {
            return attempt;
        }
    } catch {
        return null;
    }
    return null;
}

function saveAttempt(attempt) {
    try {
        sessionStorage.setItem(storageKey, JSON.stringify(attempt));
        return true;
    } catch {
        byId("storage-error").hidden = false;
        return false;
    }
}

function runTest() {
    const setup = byId("setup");
    const form = byId("test");
    const questions = [...form.querySelectorAll(".question")];
    const progress = byId("progress");
    const clock = byId("timer");
    const back = byId("back");
    const next = byId("next");
    const finish = byId("finish");
    const early = byId("finish-early");
    const confirm = byId("confirm-finish");
    const choiceMessage = byId("choice-message");
    let current = loadAttempt();
    let interval;

    function updateProgress() {
        progress.value = current.answers.filter((answer, index) =>
            answer.length === (questions[index].querySelector("input").type === "radio" ? 1 : 2)
        ).length;
        byId("progress-label").textContent = `Question ${current.index + 1} of ${total} · ${progress.value} answered`;
    }

    function displayQuestion(focus, previousIndex) {
        if (previousIndex !== undefined) questions[previousIndex].hidden = true;
        const question = questions[current.index];
        question.hidden = false;
        confirm.hidden = true;
        choiceMessage.hidden = true;
        back.disabled = current.index === 0;
        next.hidden = current.index === total - 1;
        finish.hidden = !next.hidden;
        early.hidden = !finish.hidden;
        updateProgress();
        if (focus) {
            question.querySelector("legend").focus({ preventScroll: true });
            form.scrollIntoView({ block: "start" });
        }
    }

    function move(offset) {
        const previous = current.index;
        current.index += offset;
        saveAttempt(current);
        displayQuestion(true, previous);
    }

    function submitAttempt(expired) {
        expired ||= current.deadline !== null && Date.now() >= current.deadline;
        const completed = { ...current, finished: true, expired };
        if (saveAttempt(completed)) {
            clearInterval(interval);
            window.location.assign("../results/");
        }
    }

    function updateClock() {
        const seconds = Math.max(0, Math.ceil((current.deadline - Date.now()) / 1000));
        const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
        clock.textContent = `${minutes}:${String(seconds % 60).padStart(2, "0")} left`;
        if (seconds === 0) {
            clearInterval(interval);
            submitAttempt(true);
        }
    }

    function openAttempt(focus) {
        setup.hidden = true;
        form.hidden = false;
        questions.forEach((question, index) => {
            for (const input of question.querySelectorAll("input")) {
                input.checked = current.answers[index].includes(Number(input.value));
            }
        });
        displayQuestion(focus);
        if (current.deadline !== null) {
            clock.hidden = false;
            interval = setInterval(updateClock, 250);
            updateClock();
        }
    }

    function requestResults(trigger) {
        const remaining = total - progress.value;
        if (remaining === 0) {
            submitAttempt(false);
            return;
        }
        const label = byId("confirm-label");
        label.textContent = `You have ${remaining} incomplete ${remaining === 1 ? "question" : "questions"}. Incomplete answers score zero.`;
        confirm.hidden = false;
        label.focus();
        byId("keep-going").onclick = () => {
            confirm.hidden = true;
            trigger.focus();
        };
    }

    byId("start").addEventListener("click", () => {
        current = {
            answers: Array.from({ length: total }, () => []),
            index: 0,
            deadline: byId("timed").checked ? Date.now() + duration : null,
            finished: false,
        };
        if (saveAttempt(current)) openAttempt(true);
    });
    back.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    form.addEventListener("change", (event) => {
        const input = event.target;
        const selected = [...questions[current.index].querySelectorAll("input:checked")];
        if (selected.length > 2) {
            input.checked = false;
            choiceMessage.hidden = false;
            return;
        }
        choiceMessage.hidden = true;
        current.answers[current.index] = selected.map((option) => Number(option.value));
        saveAttempt(current);
        updateProgress();
    });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        requestResults(finish.hidden ? early : finish);
    });
    early.addEventListener("click", () => requestResults(early));
    byId("confirm-submit").addEventListener("click", () => submitAttempt(false));

    if (current && !current.finished) {
        openAttempt(false);
    } else {
        setup.hidden = false;
    }
}

function renderResults() {
    const attempt = loadAttempt();
    if (!attempt?.finished) {
        byId("no-result").hidden = false;
        return;
    }

    const bank = JSON.parse(byId("question-bank").textContent);
    const topics = new Map();
    const review = byId("review");
    let score = 0;
    for (const [index, question] of bank.entries()) {
        const selected = attempt.answers[index];
        const correct = selected.length === question.correct.length &&
            question.correct.every((choice) => selected.includes(choice));
        const topic = topics.get(question.topic) ?? { missed: 0, total: 0 };
        topic.total += 1;
        topic.missed += Number(!correct);
        topics.set(question.topic, topic);
        score += Number(correct);

        const item = document.createElement("details");
        const title = document.createElement("summary");
        const answers = document.createElement("p");
        const explanation = document.createElement("p");
        title.textContent = `${index + 1}. ${question.prompt} (${correct ? "Correct" : "Review"})`;
        const list = (indices) => indices.map((choice) => question.choices[choice]).join(" · ");
        answers.textContent = `Your answer: ${list(selected) || "Skipped"}. Correct answer: ${list(question.correct)}.`;
        explanation.textContent = question.explanation;
        item.append(title, answers, explanation);
        review.append(item);
    }

    byId("score").textContent = `${score} / ${total} (${Math.round(100 * score / total)}%)`;
    byId("verdict").textContent = score >= 18 ? "You reached the practice pass line." : "Below the practice pass line of 18 out of 24.";
    byId("time-status").hidden = !attempt.expired;
    const weakTopics = byId("weak-topics");
    const missed = [...topics].filter(([, value]) => value.missed > 0)
        .sort((a, b) => b[1].missed / b[1].total - a[1].missed / a[1].total || b[1].missed - a[1].missed);
    const topicPaths = {
        "History": "../history-timeline/",
        "Dates and traditions": "../important-dates/",
        "People": "../people/",
        "Geography": "../geography/",
    };
    if (missed.length === 0) {
        weakTopics.textContent = "All questions correct. Use the explanations to revisit any answers you guessed.";
    } else {
        const list = document.createElement("ul");
        for (const [name, counts] of missed) {
            const item = document.createElement("li");
            item.append(`${name}: ${counts.missed} of ${counts.total} to review. `);
            if (topicPaths[name]) {
                const link = document.createElement("a");
                link.href = topicPaths[name];
                link.textContent = `Revise ${name.toLowerCase()}`;
                item.append(link);
            }
            list.append(item);
        }
        weakTopics.append(list);
    }
    byId("result").hidden = false;
}

window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
});

if (byId("test")) runTest();
if (byId("result")) renderResults();
