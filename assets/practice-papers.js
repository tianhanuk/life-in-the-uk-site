"use strict";

const storageKey = "liuk-practice-v1";
const total = 24;
const duration = 45 * 60 * 1000;
const byId = (id) => document.getElementById(id);
const data = JSON.parse(byId("question-bank").textContent);

function loadAttempt() {
    try {
        const attempt = JSON.parse(sessionStorage.getItem(storageKey));
        if (attempt?.answers?.length === total &&
            attempt.answers.every((entry) => Array.isArray(entry) &&
                entry.length <= 2 && entry.every((value) => Number.isInteger(value) && value >= 0 && value < 4)) &&
            Number.isInteger(attempt.index) && attempt.index >= 0 && attempt.index < total &&
            (attempt.deadline === null || Number.isFinite(attempt.deadline))) {
            const paper = attempt.paper ?? 1;
            const questionIds = attempt.questionIds ?? data.papers[0];
            if (Number.isInteger(paper) && paper >= 1 && paper <= data.papers.length &&
                Array.isArray(questionIds) && questionIds.length === total &&
                new Set(questionIds).size === total &&
                questionIds.every((id) => typeof id === "string" && Object.hasOwn(data.questions, id))) {
                return { ...attempt, paper, questionIds };
            }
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

function renderQuestion(question, number) {
    const field = document.createElement("fieldset");
    field.className = "question";
    field.hidden = true;
    const legend = document.createElement("legend");
    legend.tabIndex = -1;
    legend.textContent = question.prompt;
    const instructions = document.createElement("p");
    instructions.className = "question-type";
    const multiple = question.correct.length === 2;
    instructions.textContent = multiple ? "Choose two answers." : "Choose one answer.";
    field.append(legend, instructions);
    for (const [index, choice] of question.choices.entries()) {
        const label = document.createElement("label");
        const input = document.createElement("input");
        const text = document.createElement("span");
        label.className = "choice";
        input.type = multiple ? "checkbox" : "radio";
        input.name = "q" + number;
        input.value = String(index);
        text.textContent = choice;
        label.append(input, text);
        field.append(label);
    }
    return field;
}

function runTest() {
    const setup = byId("setup");
    const form = byId("test");
    const picker = byId("paper-picker");
    let questions = [];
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
        questions = current.questionIds.map((id, index) => renderQuestion(data.questions[id], index + 1));
        byId("questions").replaceChildren(...questions);
        byId("paper-label").textContent = "Test " + current.paper;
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
        const paper = Number(picker.value);
        current = {
            paper,
            questionIds: data.papers[paper - 1],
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
        if (current?.finished) picker.value = String((current.paper % data.papers.length) + 1);
        setup.hidden = false;
    }
}

function renderResults() {
    const attempt = loadAttempt();
    if (!attempt?.finished) {
        byId("no-result").hidden = false;
        return;
    }

    const bank = attempt.questionIds.map((id) => data.questions[id]);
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

    byId("result-paper").textContent = "Test " + attempt.paper;
    byId("score").textContent = `${score} / ${total} (${Math.round(100 * score / total)}%)`;
    byId("verdict").textContent = score >= 18 ? "You reached the practice pass line." : "Below the practice pass line of 18 out of 24.";
    byId("time-status").hidden = !attempt.expired;
    const weakTopics = byId("weak-topics");
    const missed = [...topics].filter(([, value]) => value.missed > 0)
        .sort((a, b) => b[1].missed / b[1].total - a[1].missed / a[1].total || b[1].missed - a[1].missed);
    const guide = "../free-study-resources/";
    const revisionLinks = {
        "Values and civic life": [["Values and principles", guide + "values-and-principles/"]],
        "Geography": [["What is the UK?", guide + "what-is-the-uk/"]],
        "History": [["British history", guide + "british-history/"]],
        "Government": [["Government, law and civic life", guide + "government-and-law/"]],
        "Society and culture": [["Modern UK society", guide + "modern-society/"]],
        "People": [["People gallery", "../people/"], ["British history", guide + "british-history/"],
                   ["Modern UK society", guide + "modern-society/"]],
        "Dates and traditions": [["Important dates", "../important-dates/"], ["British history", guide + "british-history/"],
                                 ["UK traditions", guide + "modern-society/#christmas-easter-and-new-year"]],
    };
    if (missed.length === 0) {
        weakTopics.textContent = "All questions correct. Use the explanations to revisit any answers you guessed.";
    } else {
        const list = document.createElement("ul");
        for (const [name, counts] of missed) {
            const item = document.createElement("li");
            item.append(`${name}: ${counts.missed} of ${counts.total} to review. `);
            for (const [index, [label, url]] of (revisionLinks[name] ?? []).entries()) {
                const link = document.createElement("a");
                link.href = url;
                link.textContent = label;
                if (index) item.append(" · ");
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
