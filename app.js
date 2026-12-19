// All work screen: plain, step-by-step version.
// index.html and styles.css stay the same. Only this file changes.

// ---------- 1. Settings and the data we keep track of ----------
const STATUS_NAMES = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};
const PRIORITY_NAMES = { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

let today = "";          // the "today" date from the JSON file
let baseItems = [];      // the 50 original jobs
let items = [];          // the jobs we are showing (changes with Normal / Empty / 5x)
let peopleNames = {};    // initials -> full name, e.g. RM -> Riya Menon
let mode = "normal";     // "normal", "empty" or "overload"
let activeCard = "";     // "", "late", "blocked" or "soon"
let showDone = false;
let showAllAttention = false;
let showAllSoon = false;
let filters = { search: "", client: "", owner: "", priority: "" };

// ---------- 2. Small helper functions ----------
function getEl(id) {
  return document.getElementById(id);
}

// Turn "2026-11-20" into a day number, so we can subtract two dates.
function toDays(dateText) {
  const parts = dateText.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return Date.UTC(year, month, day) / MS_PER_DAY;
}

// Turn "2026-11-20" into "20 Nov".
function formatDate(dateText) {
  const parts = dateText.split("-");
  return Number(parts[2]) + " " + MONTHS[Number(parts[1]) - 1];
}

// Stops job titles from breaking the page if they contain < or & characters.
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- 3. The rules: what counts as late, blocked, due soon ----------
function daysUntilDue(item) {
  return toDays(item.due) - toDays(today); // negative = the date has passed
}
function isDone(item) {
  return item.status === "done";
}
function isBlocked(item) {
  return item.status === "blocked";
}
function isLate(item) {
  return !isDone(item) && daysUntilDue(item) < 0;
}
function isUrgent(item) {
  return !isDone(item) && item.priority === "urgent";
}
function isDueSoon(item) {
  return !isDone(item) && !isLate(item) && daysUntilDue(item) <= 1;
}

// ---------- 4. Loading the data ----------
async function loadData() {
  try {
    const response = await fetch("data/work-items.json");
    const data = await response.json();
    today = data.today;
    baseItems = data.items;

    const peopleResponse = await fetch("data/people-and-clients.json");
    const peopleData = await peopleResponse.json();
    for (let i = 0; i < peopleData.people.length; i++) {
      const person = peopleData.people[i];
      peopleNames[person.initials] = person.name;
    }
  } catch (error) {
    getEl("out").innerHTML =
      '<div class="empty"><b>Could not load data</b>Run the page with a local server, for example: python3 -m http.server 8000</div>';
    return;
  }

  fillFilterMenus();
  const startMode = new URLSearchParams(location.search).get("state");
  setMode(startMode === "empty" || startMode === "overload" ? startMode : "normal");
}

// Switch between Normal, Empty and 5x data.
function setMode(newMode) {
  mode = newMode;
  showAllAttention = false;
  showAllSoon = false;

  if (mode === "empty") {
    items = [];
  } else if (mode === "overload") {
    items = [];
    for (let copy = 0; copy < 5; copy++) {
      for (let i = 0; i < baseItems.length; i++) {
        const clone = Object.assign({}, baseItems[i]);
        if (copy > 0) clone.id = clone.id + "-" + (copy + 1); // keep IDs unique
        items.push(clone);
      }
    }
  } else {
    items = baseItems;
  }

  const buttons = document.querySelectorAll(".seg button");
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].setAttribute("aria-pressed", buttons[i].dataset.mode === mode);
  }
  render();
}

// ---------- 5. Filter menus and filtering ----------
function fillSelect(selectId, firstLabel, values, labelFor) {
  let html = '<option value="">' + firstLabel + "</option>";
  for (let i = 0; i < values.length; i++) {
    html += '<option value="' + escapeHtml(values[i]) + '">' + escapeHtml(labelFor(values[i])) + "</option>";
  }
  getEl(selectId).innerHTML = html;
}

function fillFilterMenus() {
  const clients = [];
  const owners = [];
  for (let i = 0; i < baseItems.length; i++) {
    const item = baseItems[i];
    if (!clients.includes(item.client)) clients.push(item.client);
    for (let j = 0; j < item.owners.length; j++) {
      if (!owners.includes(item.owners[j])) owners.push(item.owners[j]);
    }
  }
  clients.sort();
  owners.sort();

  fillSelect("client", "All clients", clients, function (c) { return c; });
  fillSelect("owner", "All owners", owners, function (o) {
    return peopleNames[o] ? o + " (" + peopleNames[o] + ")" : o;
  });
  fillSelect("priority", "Any priority", ["urgent", "high", "normal", "low"], function (p) {
    return PRIORITY_NAMES[p];
  });
}

// Does this job pass the search box and the three dropdowns?
function matchesFilters(item) {
  const search = filters.search.trim().toLowerCase();
  if (search !== "") {
    const text = (item.title + " " + item.id).toLowerCase();
    if (!text.includes(search)) return false;
  }
  if (filters.client !== "" && item.client !== filters.client) return false;
  if (filters.owner !== "" && !item.owners.includes(filters.owner)) return false;
  if (filters.priority !== "" && item.priority !== filters.priority) return false;
  return true;
}

// ---------- 6. Sorting ----------
function compareByDue(a, b) {
  return toDays(a.due) - toDays(b.due); // earliest date first
}
function compareAttention(a, b) {
  if (isLate(a) && !isLate(b)) return -1; // late jobs go first
  if (!isLate(a) && isLate(b)) return 1;
  return compareByDue(a, b);
}

// ---------- 7. Turning jobs into HTML ----------
function makeRow(item) {
  const left = daysUntilDue(item);
  let rowClass = "row";
  let tags = "";

  if (isLate(item)) {
    rowClass += " late";
    tags += '<span class="tag late">Late ' + -left + "d</span>";
  }
  if (isBlocked(item)) {
    rowClass += " blocked";
    tags += '<span class="tag blocked">Blocked</span>';
  }
  if (isUrgent(item)) {
    tags += '<span class="tag urgent">Urgent</span>';
  }
  if (isDueSoon(item)) {
    tags += '<span class="tag soon">' + (left === 0 ? "Due today" : "Due in " + left + "d") + "</span>";
  }
  if (tags === "") {
    tags = '<span class="tag plain">' + (isDone(item) ? "Done" : "In " + left + "d") + "</span>";
  }

  let owners = "";
  for (let i = 0; i < item.owners.length; i++) {
    const initials = item.owners[i];
    const fullName = peopleNames[initials] || initials;
    owners += '<span class="own" title="' + escapeHtml(fullName) + '">' + escapeHtml(initials) + "</span> ";
  }

  return (
    '<li class="' + rowClass + '">' +
      '<div class="flag">' + tags + "</div>" +
      "<div>" +
        '<div class="title">' + escapeHtml(item.title) + "</div>" +
        '<div class="meta"><span>' + escapeHtml(item.id) + "</span>" +
        "<span>" + escapeHtml(item.client) + " / " + escapeHtml(item.brand) + "</span>" +
        "<span>" + escapeHtml(item.type) + "</span></div>" +
      "</div>" +
      '<div class="side"><span>' + STATUS_NAMES[item.status] + "</span>" +
        '<span class="pri-' + item.priority + '">' + PRIORITY_NAMES[item.priority] + "</span>" +
        owners + "<span>" + formatDate(item.due) + "</span></div>" +
    "</li>"
  );
}

function makeList(list) {
  return '<ul class="list">' + list.map(makeRow).join("") + "</ul>";
}

// ---------- 8. Drawing the whole page ----------
function render() {
  if (today === "") return;

  // Step 1: apply the search box and dropdowns.
  const filtered = items.filter(matchesFilters);

  // Step 2: count for the three cards.
  const counts = {
    late: filtered.filter(isLate).length,
    blocked: filtered.filter(isBlocked).length,
    soon: filtered.filter(isDueSoon).length,
  };

  getEl("sub").textContent =
    items.length + " jobs, today is " + formatDate(today);

  const cardInfo = [
    { key: "late", label: "Late" },
    { key: "blocked", label: "Blocked" },
    { key: "soon", label: "Due today or tomorrow" },
  ];
  let cardsHtml = "";
  for (let i = 0; i < cardInfo.length; i++) {
    const key = cardInfo[i].key;
    cardsHtml +=
      '<button class="card ' + key + '" data-card="' + key + '" aria-pressed="' + (activeCard === key) + '">' +
      "<b>" + counts[key] + "</b><span>" + cardInfo[i].label + "</span></button>";
  }
  getEl("cards").innerHTML = cardsHtml;

  // Step 3: if a card is selected, keep only that kind of job.
  let shown = filtered;
  if (activeCard === "late") shown = filtered.filter(isLate);
  if (activeCard === "blocked") shown = filtered.filter(isBlocked);
  if (activeCard === "soon") shown = filtered.filter(isDueSoon);

  // Step 4: split into open and done, then into "needs attention" and the rest.
  const openJobs = shown.filter(function (item) { return !isDone(item); });
  const doneJobs = shown.filter(isDone);
  const attention = openJobs
    .filter(function (item) { return isLate(item) || isBlocked(item) || isUrgent(item); })
    .sort(compareAttention);
  const soon = openJobs
    .filter(function (item) { return isDueSoon(item) && !isBlocked(item) && !isUrgent(item); })
    .sort(compareByDue);
  const rest = openJobs
    .filter(function (item) { return !isLate(item) && !isBlocked(item) && !isUrgent(item) && !isDueSoon(item); })
    .sort(compareByDue);

  // Step 5: build the HTML.
  let html = "";

  if (items.length === 0) {
    html = '<div class="empty"><b>No work yet</b>Jobs will show here as soon as they are added.</div>';
  } else if (shown.length === 0) {
    html = '<div class="empty"><b>No jobs match</b>Clear a filter to see more.</div>';
  } else {
    // While a counter is tapped, hide this section if it has nothing to show.
    if (attention.length > 0 || activeCard === "") {
      html += '<h2>Needs attention <span class="count">' + attention.length + "</span></h2>";
    }

    if (attention.length === 0 && activeCard === "") {
      html += '<div class="empty good"><b>Nothing late or blocked</b>You are clear.</div>';
    } else if (attention.length > 0) {
      const limit = mode === "overload" ? 5 : 20;
      const tooMany = attention.length > limit && !showAllAttention && activeCard === "";
      html += makeList(tooMany ? attention.slice(0, limit) : attention);
      if (tooMany) {
        html += '<button class="ghost more" id="moreAtt">Show all ' + attention.length + "</button>";
      }
    }

    if (soon.length > 0) {
      html += '<h2>Due today or tomorrow <span class="count">' + soon.length + "</span></h2>";
      const soonLimit = mode === "overload" ? 5 : 20;
      const soonTooMany = soon.length > soonLimit && !showAllSoon && activeCard === "";
      html += makeList(soonTooMany ? soon.slice(0, soonLimit) : soon);
      if (soonTooMany) {
        html += '<button class="ghost more" id="moreSoon">Show all ' + soon.length + "</button>";
      }
    }

    if (rest.length > 0) {
      html += '<h2>Everything else <span class="count">' + rest.length + "</span></h2>";

      // Group the remaining jobs by client.
      const groups = {};
      for (let i = 0; i < rest.length; i++) {
        const client = rest[i].client;
        if (!groups[client]) groups[client] = [];
        groups[client].push(rest[i]);
      }
      const clientNames = Object.keys(groups);
      for (let i = 0; i < clientNames.length; i++) {
        const name = clientNames[i];
        const list = groups[name];
        html +=
          '<details class="grp"' + (mode === "overload" ? "" : " open") + ">" +
          "<summary><b>" + escapeHtml(name) + '</b><span class="count">' +
          list.length + " jobs, next due " + formatDate(list[0].due) + "</span></summary>" +
          makeList(list) + "</details>";
      }
    }

    if (doneJobs.length > 0) {
      if (showDone) {
        html += '<h2>Done <span class="count">' + doneJobs.length + "</span></h2>" + makeList(doneJobs);
        html += '<button class="ghost more" id="doneBtn">Hide done</button>';
      } else {
        html += '<button class="ghost more" id="doneBtn">Show done (' + doneJobs.length + ")</button>";
      }
    }
  }

  getEl("out").innerHTML = html;
}

// ---------- 9. Reacting to clicks and typing ----------
function toggleTheme() {
  const root = document.documentElement;
  let current = root.getAttribute("data-theme");
  if (!current) {
    current = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  root.setAttribute("data-theme", current === "dark" ? "light" : "dark");
}

function clearFilters() {
  filters = { search: "", client: "", owner: "", priority: "" };
  activeCard = "";
  getEl("q").value = "";
  getEl("client").value = "";
  getEl("owner").value = "";
  getEl("priority").value = "";
  render();
}

document.addEventListener("click", function (event) {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.dataset.card) {
    // Click a card to filter; click it again to turn the filter off.
    activeCard = activeCard === button.dataset.card ? "" : button.dataset.card;
    render();
  } else if (button.dataset.mode) {
    setMode(button.dataset.mode);
  } else if (button.id === "doneBtn") {
    showDone = !showDone;
    render();
  } else if (button.id === "moreAtt") {
    showAllAttention = true;
    render();
  } else if (button.id === "moreSoon") {
    showAllSoon = true;
    render();
  } else if (button.id === "clear") {
    clearFilters();
  } else if (button.id === "theme") {
    toggleTheme();
  }
});

getEl("q").addEventListener("input", function (e) { filters.search = e.target.value; render(); });
getEl("client").addEventListener("input", function (e) { filters.client = e.target.value; render(); });
getEl("owner").addEventListener("input", function (e) { filters.owner = e.target.value; render(); });
getEl("priority").addEventListener("input", function (e) { filters.priority = e.target.value; render(); });

// ---------- 10. Start ----------
loadData();
