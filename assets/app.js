"use strict";

const cards = window.STUDY_CARDS;
const ui = Object.fromEntries([
  "languages", "decks", "review-only", "saved-count", "topic", "counter", "position",
  "card", "card-inner", "front", "back", "front-content", "back-content", "front-num",
  "back-num", "empty", "empty-title", "empty-copy", "empty-action", "study-actions",
  "back-one", "next-one", "flip", "again", "known", "undo", "announcement", "swipe-tag",
].map(id => [id, document.getElementById(id)]));

const dictionary = {
  vi: {
    midterm: "ÔN TẬP GIỮA KỲ", title: "Từ vựng học", intro: "441 thẻ ôn tập · 10 chủ đề",
    collection: "BỘ THẺ", studyTitle: "Góc ôn tập", saved: "Xem lại", all: "Tất cả",
    mc: "Trắc nghiệm", review: "Review", topic: "Chủ đề", allTopics: "Mọi chủ đề",
    question: "CÂU HỎI", answer: "ĐÁP ÁN", reveal: "Xem đáp án", seeQuestion: "Xem câu hỏi",
    markReview: "Ôn lại", known: "Đã nhớ", undo: "Hoàn tác", previous: "Thẻ trước",
    next: "Thẻ sau", position: "Vị trí thẻ", language: "Ngôn ngữ", card: "Thẻ",
    gesture: "Vuốt trái để ôn lại · vuốt phải nếu đã nhớ",
    recall: "Tự nghĩ câu trả lời, sau đó lật thẻ để đối chiếu.",
    variants: "Các cách viết khác (tiếng Anh)", finished: "Đã đến cuối bộ thẻ",
    finishedCopy: "Bạn có thể học lại hoặc mở những thẻ đã đánh dấu cần ôn.",
    restart: "Học lại từ đầu", noSaved: "Chưa có thẻ cần ôn trong bộ lọc này",
    noSavedCopy: "Đánh dấu “Ôn lại” để lưu thẻ vào danh sách xem lại.",
    showAll: "Về bộ thẻ", markReviewStatus: "Đã lưu để ôn lại", markKnownStatus: "Đã đánh dấu là nhớ",
  },
  en: {
    midterm: "MIDTERM STUDY", title: "Lexicology", intro: "441 study cards · 10 topics",
    collection: "STUDY DECK", studyTitle: "Study room", saved: "Saved", all: "All",
    mc: "Multiple choice", review: "Review", topic: "Topic", allTopics: "All topics",
    question: "QUESTION", answer: "ANSWER", reveal: "Show answer", seeQuestion: "Show question",
    markReview: "Review", known: "Got it", undo: "Undo", previous: "Previous card",
    next: "Next card", position: "Card position", language: "Language", card: "Card",
    gesture: "Swipe left to review · swipe right if you remember",
    recall: "Recall the answer, then flip the card to check.",
    variants: "Other accepted forms", finished: "End of this deck",
    finishedCopy: "Start again or open your saved review cards.",
    restart: "Restart deck", noSaved: "No saved cards in this selection",
    noSavedCopy: "Mark a card for review to find it here later.",
    showAll: "Back to the deck", markReviewStatus: "Saved for review", markKnownStatus: "Marked as remembered",
  },
};

const topics = {
  mc: [
    ["Words & lexicology", "Từ và từ vựng học"], ["Semantics", "Ngữ nghĩa học"],
    ["Phraseology", "Cụm từ cố định"],
  ],
  review: [
    ["Morphemes", "Hình vị"], ["Free & bound morphemes", "Hình vị tự do và phụ thuộc"],
    ["Derivational & inflectional morphemes", "Hình vị phái sinh và biến tố"],
    ["Word-formation processes", "Các quá trình cấu tạo từ"], ["Word analysis", "Phân tích từ"],
    ["Denotation & connotation", "Nghĩa biểu vật và hàm liên tưởng"],
    ["Additional items", "Bài tập bổ sung"],
  ],
};

const storageKey = "tv-nn-study-v1";
let stored = {};
try {
  stored = JSON.parse(localStorage.getItem(storageKey) || "{}") ?? {};
} catch {
  // The deck still works when storage is unavailable.
}
let language = ["en", "vi", "bi"].includes(stored.language) ? stored.language : "vi";
let deck = ["all", "mc", "review"].includes(stored.deck) ? stored.deck : "all";
let topic = typeof stored.topic === "string" ? stored.topic : "all";
let savedOnly = stored.savedOnly === true;
const marks = new Map(cards
  .filter(card => ["review", "known"].includes(stored.marks?.[card.id]))
  .map(card => [card.id, stored.marks[card.id]]));
let selection = [];
let index = 0;
let flipped = false;
let finished = false;
let lastAction = null;
let moving = false;
let gesture = null;
let suppressClick = false;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function label(key) {
  return dictionary[language === "en" ? "en" : "vi"][key];
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      language, deck, topic, savedOnly, cardId: selection[index]?.id, marks: Object.fromEntries(marks),
    }));
  } catch {
    // Private or embedded browsers may block local storage.
  }
}

function topicKey(card) {
  return card.deck + "-" + card.section;
}

function topicName(card) {
  const pair = topics[card.deck][card.section - 1];
  return pair[language === "en" ? 0 : 1];
}

function updateTopicChoices() {
  const available = cards.filter(card => deck === "all" || card.deck === deck);
  const unique = new Map(available.map(card => [topicKey(card), topicName(card)]));
  if (!unique.has(topic)) topic = "all";
  ui.topic.replaceChildren(new Option(label("allTopics"), "all", false, topic === "all"));
  for (const [key, title] of unique) ui.topic.add(new Option(title, key, false, topic === key));
}

function updateSelection(cardId) {
  selection = cards.filter(card =>
    (deck === "all" || card.deck === deck)
    && (topic === "all" || topicKey(card) === topic)
    && (!savedOnly || marks.get(card.id) === "review"));
  index = Math.max(0, selection.findIndex(card => card.id === cardId));
}

function localized(en, vi) {
  return language === "vi" ? [vi, "", "vi"] : [en, language === "bi" && en !== vi ? vi : "", "en"];
}

function copyWithEmphasis(node, value) {
  value.split("**").forEach((part, number) => {
    if (number % 2 === 0) node.append(part);
    else {
      const strong = document.createElement("strong");
      strong.textContent = part;
      node.append(strong);
    }
  });
}

function textBlock(tag, className, value, lang) {
  const node = document.createElement(tag);
  node.className = className;
  if (lang) node.lang = lang;
  copyWithEmphasis(node, value);
  return node;
}

function renderFront(card) {
  const [question, second, lang] = localized(card.q, card.qVi);
  ui["front-content"].append(textBlock("h3", "question-text", question, lang));
  if (second) ui["front-content"].append(textBlock("p", "question-alt", second, "vi"));
  if (card.deck === "review") {
    ui["front-content"].append(textBlock("p", "recall", label("recall")));
    return;
  }
  const options = document.createElement("ol");
  options.className = "options";
  card.options.forEach((option, i) => {
    const [primary, alternative, optionLang] = localized(option, card.optionsVi[i]);
    const item = document.createElement("li");
    const text = textBlock("div", "option-text", primary, optionLang);
    if (alternative) text.append(textBlock("span", "option-alt", alternative, "vi"));
    item.append(textBlock("span", "letter", "ABCD"[i]), text);
    options.append(item);
  });
  ui["front-content"].append(options);
}

function renderBack(card) {
  const en = card.options?.[card.correct] ?? card.answers?.[0];
  const vi = card.optionsVi?.[card.correct] ?? card.answerVi;
  const [answer, second, lang] = localized(en, vi);
  const heading = textBlock("h3", "answer-text", answer, lang);
  if (card.deck === "mc") heading.prepend(textBlock("span", "correct-letter", "ABCD"[card.correct]));
  ui["back-content"].append(heading);
  if (second) ui["back-content"].append(textBlock("p", "answer-alt", second, "vi"));
  if (card.deck === "review" && language === "vi" && en !== vi) {
    ui["back-content"].append(textBlock("p", "answer-alt", en, "en"));
  }
  const forms = card.answers?.slice(1);
  if (forms?.length) {
    const variants = document.createElement("details");
    variants.className = "alternatives";
    const list = document.createElement("ul");
    for (const form of forms) list.append(textBlock("li", "", form, "en"));
    variants.append(textBlock("summary", "", label("variants")), list);
    ui["back-content"].append(variants);
  }
}

function renderChrome() {
  document.documentElement.lang = language === "en" ? "en" : "vi";
  document.title = label("title") + " · Flashcards";
  for (const node of document.querySelectorAll("[data-label]")) node.textContent = label(node.dataset.label);
  ui.languages.setAttribute("aria-label", label("language"));
  ui.decks.setAttribute("aria-label", label("collection"));
  for (const button of ui.languages.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.dataset.lang === language);
  }
  for (const button of ui.decks.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button.dataset.deck === deck);
  }
  ui["review-only"].setAttribute("aria-pressed", savedOnly);
  ui["saved-count"].textContent = [...marks.values()].filter(mark => mark === "review").length;
  ui.position.setAttribute("aria-label", label("position"));
  ui["back-one"].setAttribute("aria-label", label("previous"));
  ui["next-one"].setAttribute("aria-label", label("next"));
  ui["back-one"].title = label("previous") + " (←)";
  ui["next-one"].title = label("next") + " (→)";
  ui.flip.title = label("reveal") + " (Space)";
}

function showFace(showAnswer, focusTarget) {
  const outgoing = showAnswer ? ui.front : ui.back;
  const incoming = showAnswer ? ui.back : ui.front;
  const moveFocus = outgoing.contains(document.activeElement) || focusTarget;
  flipped = showAnswer;
  incoming.removeAttribute("inert");
  incoming.removeAttribute("aria-hidden");
  if (moveFocus) incoming.querySelector("[data-flip]").focus({ preventScroll: true });
  outgoing.setAttribute("inert", "");
  outgoing.setAttribute("aria-hidden", "true");
  ui["card-inner"].classList.toggle("is-flipped", showAnswer);
  const action = label(showAnswer ? "seeQuestion" : "reveal");
  ui.flip.setAttribute("aria-label", action);
  ui.flip.title = action + " (Space)";
}

function render(keepSide = false) {
  renderChrome();
  const card = selection[index];
  const active = Boolean(card) && !finished;
  const position = finished ? selection.length : card ? index + 1 : 0;
  ui.counter.textContent = position + " / " + selection.length;
  ui.position.max = selection.length || 1;
  ui.position.value = position;
  ui.card.hidden = !active;
  ui.empty.hidden = active;
  ui["study-actions"].hidden = !active;
  ui["back-one"].disabled = !active || index === 0;
  ui["next-one"].disabled = !active || index === selection.length - 1;
  ui.undo.disabled = !lastAction;
  if (active) {
    ui["front-content"].replaceChildren();
    ui["back-content"].replaceChildren();
    renderFront(card);
    renderBack(card);
    ui["front-content"].scrollTop = 0;
    ui["back-content"].scrollTop = 0;
    const context = topicName(card) + " · " + String(card.n).padStart(3, "0");
    ui["front-num"].textContent = context;
    ui["back-num"].textContent = context;
    showFace(keepSide && flipped);
  } else {
    ui["empty-title"].textContent = label(finished ? "finished" : "noSaved");
    ui["empty-copy"].textContent = label(finished ? "finishedCopy" : "noSavedCopy");
    ui["empty-action"].textContent = label(finished ? "restart" : "showAll");
  }
  persist();
}

function resetFilter() {
  finished = false;
  lastAction = null;
  updateTopicChoices();
  updateSelection();
  render();
}

function turnPage(direction) {
  if (moving || finished || !selection[index + direction]) return;
  index += direction;
  render();
  ui.announcement.textContent = label("card") + " " + (index + 1);
}

function flipCard(focusTarget) {
  if (moving || finished || !selection[index]) return;
  showFace(!flipped, focusTarget);
  ui.announcement.textContent = label(flipped ? "answer" : "question");
}

function markCard(mark) {
  const card = selection[index];
  if (moving || finished || !card) return;
  moving = true;
  lastAction = { id: card.id, previous: marks.get(card.id) };
  const nextId = selection[index + 1]?.id;
  marks.set(card.id, mark);
  const style = ui.card.style;
  ui.card.classList.remove("dragging");
  style.transform = "translateX(" + (mark === "known" ? "48%" : "-48%") + ") rotate(" + (mark === "known" ? 12 : -12) + "deg)";
  style.opacity = "0";
  const focusedAction = ui["study-actions"].contains(document.activeElement);
  window.setTimeout(() => {
    updateSelection(nextId);
    finished = !nextId && selection.length > 0;
    style.removeProperty("transform");
    style.removeProperty("opacity");
    ui["swipe-tag"].style.opacity = "0";
    moving = false;
    render();
    if (focusedAction && (finished || !selection.length)) ui["empty-action"].focus();
    ui.announcement.textContent = label(mark === "known" ? "markKnownStatus" : "markReviewStatus");
  }, reducedMotion.matches ? 0 : 170);
}

function undo() {
  if (moving || !lastAction) return;
  if (lastAction.previous) marks.set(lastAction.id, lastAction.previous);
  else marks.delete(lastAction.id);
  updateSelection(lastAction.id);
  lastAction = null;
  finished = false;
  render();
}

function ignoreGesture(target) {
  return target.closest("button, summary, a");
}

ui.card.addEventListener("pointerdown", event => {
  if (moving || !event.isPrimary || event.button !== 0 || ignoreGesture(event.target)) return;
  suppressClick = false;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
});

ui.card.addEventListener("pointermove", event => {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (!gesture.dragging) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
      gesture = null;
      return;
    }
    if (Math.abs(dx) < 12) return;
    gesture.dragging = true;
    ui.card.classList.add("dragging");
    ui.card.setPointerCapture(event.pointerId);
  }
  ui.card.style.transform = "translateX(" + dx * .55 + "px) rotate(" + Math.max(-12, Math.min(12, dx / 16)) + "deg)";
  ui["swipe-tag"].classList.toggle("left", dx < 0);
  ui["swipe-tag"].textContent = label(dx < 0 ? "markReview" : "known");
  ui["swipe-tag"].style.opacity = String(Math.min(1, Math.abs(dx) / 100));
});

function finishGesture(event, cancelled) {
  if (gesture?.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dragged = gesture.dragging;
  gesture = null;
  ui.card.classList.remove("dragging");
  if (dragged) {
    suppressClick = true;
    window.setTimeout(() => { suppressClick = false; }, 240);
  }
  if (!cancelled && dragged && Math.abs(dx) >= Math.min(94, ui.card.clientWidth * .24)) {
    markCard(dx > 0 ? "known" : "review");
  } else {
    ui.card.style.removeProperty("transform");
    ui["swipe-tag"].style.opacity = "0";
  }
}

ui.card.addEventListener("pointerup", event => finishGesture(event, false));
ui.card.addEventListener("pointercancel", event => finishGesture(event, true));
ui.card.addEventListener("lostpointercapture", event => {
  if (event.target === ui.card) finishGesture(event, true);
});

ui.languages.addEventListener("click", event => {
  const button = event.target.closest("[data-lang]");
  if (!button || moving || language === button.dataset.lang) return;
  language = button.dataset.lang;
  updateTopicChoices();
  render(true);
});
ui.decks.addEventListener("click", event => {
  const button = event.target.closest("[data-deck]");
  if (!button || moving || deck === button.dataset.deck) return;
  deck = button.dataset.deck;
  topic = "all";
  resetFilter();
});
ui.topic.addEventListener("change", () => {
  if (moving) {
    ui.topic.value = topic;
    return;
  }
  topic = ui.topic.value;
  resetFilter();
});
ui["review-only"].addEventListener("click", () => {
  if (moving) return;
  savedOnly = !savedOnly;
  resetFilter();
});
ui["empty-action"].addEventListener("click", () => {
  if (!finished) savedOnly = false;
  resetFilter();
});
ui.card.addEventListener("click", event => {
  if (!suppressClick && !event.target.closest("summary") && !window.getSelection()?.toString()) {
    flipCard(event.target.closest("[data-flip]"));
  }
});
ui.flip.addEventListener("click", () => flipCard());
ui["back-one"].addEventListener("click", () => turnPage(-1));
ui["next-one"].addEventListener("click", () => turnPage(1));
ui.again.addEventListener("click", () => markCard("review"));
ui.known.addEventListener("click", () => markCard("known"));
ui.undo.addEventListener("click", undo);
document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest("input, select, textarea, summary")) return;
  if (event.key === " " && !event.target.closest("button")) {
    event.preventDefault();
    flipCard();
  } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    turnPage(event.key === "ArrowLeft" ? -1 : 1);
  }
});

updateTopicChoices();
updateSelection(stored.cardId);
render();
