let cfg, base, headers, editingId = null;

const $ = (id) => document.getElementById(id);
const form = $("task-form"), list = $("task-list"), msg = $("status-message");

function show(text, isError = false) {
  msg.textContent = text;
  msg.className = isError ? "error" : "";
}

async function api(path, options = {}) {
  const res = await fetch(`${base}/${cfg.tableName}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  if (!res.ok) throw new Error(`Request failed (${res.status}): ${await res.text()}`);
  return res.status === 204 ? null : res.json().catch(() => null);
}

async function loadTasks() {
  try {
    const tasks = await api("?select=*&order=id.asc");
    render(tasks);
    show("");
  } catch (e) {
    show("Could not load tasks. " + e.message, true);
  }
}

function button(cls, text, onClick) {
  const b = document.createElement("button");
  b.className = cls;
  b.type = "button";
  b.textContent = text;
  b.addEventListener("click", onClick);
  return b;
}

function render(tasks) {
  list.replaceChildren();
  if (!tasks.length) show("No tasks yet. Add your first one above.");
  for (const t of tasks) {
    const item = document.createElement("div");
    item.className = "task-item" + (t.completed ? " done" : "");
    item.dataset.id = t.id;

    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = t.title;

    const desc = document.createElement("div");
    desc.className = "task-description";
    desc.textContent = t.description || "";

    const status = document.createElement("div");
    status.className = "task-status";
    status.textContent = t.completed ? "Completed" : "Not completed";

    item.append(
      title, desc, status,
      button("toggle-task", t.completed ? "Mark incomplete" : "Mark complete", () => toggle(t)),
      button("edit-task", "Edit", () => startEdit(t)),
      button("delete-task", "Delete", () => remove(t.id))
    );
    list.append(item);
  }
}

async function toggle(t) {
  try {
    await api(`?id=eq.${t.id}`, { method: "PATCH", body: JSON.stringify({ completed: !t.completed }) });
    await loadTasks();
  } catch (e) { show("Could not update task. " + e.message, true); }
}

async function remove(id) {
  try {
    await api(`?id=eq.${id}`, { method: "DELETE" });
    await loadTasks();
  } catch (e) { show("Could not delete task. " + e.message, true); }
}

function startEdit(t) {
  editingId = t.id;
  $("task-title").value = t.title;
  $("task-description").value = t.description || "";
  $("task-submit").textContent = "Save changes";
  $("task-title").focus();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {
    title: $("task-title").value.trim(),
    description: $("task-description").value.trim(),
  };
  if (!data.title) return show("Title is required.", true);
  try {
    if (editingId === null) {
      await api("", { method: "POST", body: JSON.stringify(data), headers: { Prefer: "return=minimal" } });
    } else {
      await api(`?id=eq.${editingId}`, { method: "PATCH", body: JSON.stringify(data) });
    }
    editingId = null;
    form.reset();
    $("task-submit").textContent = "Add task";
    await loadTasks();
  } catch (err) { show("Could not save task. " + err.message, true); }
});

(async function init() {
  try {
    cfg = await (await fetch("config.json")).json();
    base = `${cfg.supabaseUrl}/rest/v1`;
    headers = {
      apikey: cfg.supabasePublishableKey,
      Authorization: `Bearer ${cfg.supabasePublishableKey}`,
      "Content-Type": "application/json",
    };
    await loadTasks();
  } catch (e) { show("Could not load configuration. " + e.message, true); }
})();
