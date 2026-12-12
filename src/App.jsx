import { useEffect, useMemo, useRef, useState } from "react";

const STORAGE_KEY = "remindme.tasks.v1";
const REMINDER_OPTIONS = [
  { label: "At the deadline", value: 0 },
  { label: "5 minutes before", value: 5 },
  { label: "15 minutes before", value: 15 },
  { label: "30 minutes before", value: 30 },
  { label: "1 hour before", value: 60 },
  { label: "1 day before", value: 1440 }
];

function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function formatDate(value) {
  if (!value) return "No deadline";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short", month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit"
  }).format(date);
}

function App() {
  const [tasks, setTasks] = useState(loadTasks);
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [reminderMinutes, setReminderMinutes] = useState(30);
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("en-US");
  const recognitionRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  // This first version checks reminders only while this page is open.
  // Background push notifications will be added in a later stage.
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      setTasks(current => {
        let changed = false;
        const updated = current.map(task => {
          if (task.completed || task.notified || !task.deadline) return task;
          const dueAt = new Date(task.deadline).getTime();
          const reminderAt = dueAt - task.reminderMinutes * 60 * 1000;
          if (Number.isFinite(reminderAt) && now >= reminderAt) {
            changed = true;
            if ("Notification" in window && Notification.permission === "granted") {
              new Notification("RemindMe reminder", {
                body: `${task.title} — deadline ${formatDate(task.deadline)}`,
                tag: `remindme-${task.id}`
              });
            } else {
              setMessage(`Reminder due: ${task.title}. Allow notifications for desktop alerts.`);
            }
            return { ...task, notified: true };
          }
          return task;
        });
        return changed ? updated : current;
      });
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const activeTasks = tasks.filter(task => !task.completed);
  const completedTasks = tasks.filter(task => task.completed);
  const visibleTasks = useMemo(() => {
    if (filter === "active") return activeTasks;
    if (filter === "completed") return completedTasks;
    return tasks;
  }, [tasks, filter]);

  function addTask(event) {
    event.preventDefault();
    if (!title.trim()) {
      setMessage("Please enter a task name.");
      return;
    }
    if (!deadline) {
      setMessage("Please choose a deadline.");
      return;
    }
    const deadlineDate = new Date(deadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      setMessage("Please choose a valid date and time.");
      return;
    }
    const task = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title: title.trim(),
      deadline,
      reminderMinutes: Number(reminderMinutes),
      completed: false,
      notified: false,
      createdAt: new Date().toISOString()
    };
    setTasks(current => [task, ...current]);
    setTitle("");
    setDeadline("");
    setReminderMinutes(30);
    setMessage("Task added. Keep this page open for reminders in this preview version.");
  }

  function toggleTask(id) {
    setTasks(current => current.map(task =>
      task.id === id ? { ...task, completed: !task.completed, notified: task.completed ? false : task.notified } : task
    ));
  }

  function deleteTask(id) {
    setTasks(current => current.filter(task => task.id !== id));
  }

  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage("This browser does not support web notifications.");
      return;
    }
    const permission = await Notification.requestPermission();
    setMessage(permission === "granted"
      ? "Notifications enabled for this browser."
      : "Notifications were not enabled. You can change this in browser settings.");
  }

  function startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessage("Voice input is not supported in this browser. Try the latest Chrome or Edge.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    recognition.onstart = () => {
      setListening(true);
      setMessage(voiceLanguage === "bn-BD"
        ? "শুনছি... আপনার কাজটি বলুন।"
        : "Listening... Please say your task.");
    };

    recognition.onresult = event => {
      const result = event.results?.[event.results.length - 1];
      const spoken = result?.[0]?.transcript?.trim() || "";
      if (!spoken) {
        setMessage("I couldn't recognize any words. Please try again or type your task.");
        return;
      }
      setTitle(current => current.trim() ? `${current.trim()} ${spoken}` : spoken);
      setMessage(`Recognized: “${spoken}” — please review or edit it before adding the task.`);
    };

    recognition.onnomatch = () => {
      setMessage("I couldn't match the speech to words. Try speaking a little more slowly, or type the task.");
    };

    recognition.onerror = event => {
      const messages = {
        "not-allowed": "Microphone permission is blocked. Allow microphone access in your browser settings.",
        "service-not-allowed": "The browser's speech recognition service is unavailable. Try Chrome or Edge.",
        "no-speech": "I didn't hear speech. Check your microphone and try again.",
        "audio-capture": "No microphone was found. Check that your microphone is connected and enabled.",
        "network": "Speech recognition needs an internet connection. Check your connection and try again.",
        "language-not-supported": "This browser does not support the selected recognition language."
      };
      setMessage(messages[event.error] || `Voice recognition error (${event.error}). You can type your task instead.`);
    };

    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      setListening(false);
      setMessage("Couldn't start the microphone. Please try again.");
    }
  }

  const nextTask = activeTasks
    .filter(task => new Date(task.deadline).getTime() >= Date.now())
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">✓</span><span>RemindMe</span></div>
        <div className="nav-label">WORKSPACE</div>
        <button className={`nav-item ${filter === "all" ? "selected" : ""}`} onClick={() => setFilter("all")}>▦ <span>All tasks</span><b>{tasks.length}</b></button>
        <button className={`nav-item ${filter === "active" ? "selected" : ""}`} onClick={() => setFilter("active")}>◷ <span>Upcoming</span><b>{activeTasks.length}</b></button>
        <button className={`nav-item ${filter === "completed" ? "selected" : ""}`} onClick={() => setFilter("completed")}>✓ <span>Completed</span><b>{completedTasks.length}</b></button>
        <div className="sidebar-note">
          <div className="note-icon">🔔</div>
          <strong>Stay on track</strong>
          <p>Your tasks are saved in this browser in this starter version.</p>
          <button className="text-button" onClick={enableNotifications}>Enable notifications</button>
        </div>
        <div className="sidebar-footer">Personal productivity, made simple.</div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="eyebrow">YOUR PERSONAL ASSISTANT</div>
            <h1>Good to see you.</h1>
            <p className="subheading">Make time for what matters.</p>
          </div>
          <button className="notification-button" onClick={enableNotifications}>♧ <span>Enable alerts</span></button>
        </header>

        <section className="stats-grid">
          <div className="stat-card"><span className="stat-label">Total tasks</span><strong>{tasks.length}</strong><span className="stat-foot">Across your list</span></div>
          <div className="stat-card"><span className="stat-label">Upcoming</span><strong>{activeTasks.length}</strong><span className="stat-foot">Still to complete</span></div>
          <div className="stat-card"><span className="stat-label">Completed</span><strong>{completedTasks.length}</strong><span className="stat-foot">Nice progress</span></div>
        </section>

        <section className="content-grid">
          <div className="panel add-panel">
            <div className="panel-heading">
              <div><div className="eyebrow">CAPTURE A TASK</div><h2>Add a reminder</h2></div>
              <span className="heading-icon">＋</span>
            </div>
            <form onSubmit={addTask}>
              <label htmlFor="task-title">What do you need to remember?</label>
              <div className="form-field" style={{ marginBottom: "10px" }}>
                <label htmlFor="voice-language">Microphone language</label>
                <select
                  id="voice-language"
                  value={voiceLanguage}
                  onChange={event => setVoiceLanguage(event.target.value)}
                  disabled={listening}
                >
                  <option value="en-US">English</option>
                  <option value="bn-BD">বাংলা</option>
                </select>
              </div>
              <div className="task-entry">
                <input id="task-title" value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Submit my assignment" />
                <button type="button" className={`mic-button ${listening ? "listening" : ""}`} onClick={startVoiceInput} title={listening ? "Stop voice input" : `Speak in ${voiceLanguage === "bn-BD" ? "Bangla" : "English"}`} aria-label={listening ? "Stop voice input" : "Start voice input"}>{listening ? "■" : "🎙"}</button>
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="deadline">Deadline</label>
                  <input id="deadline" type="datetime-local" value={deadline} onChange={event => setDeadline(event.target.value)} />
                </div>
                <div className="form-field">
                  <label htmlFor="reminder">Remind me</label>
                  <select id="reminder" value={reminderMinutes} onChange={event => setReminderMinutes(event.target.value)}>
                    {REMINDER_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </div>
              </div>
              <button className="primary-button" type="submit">＋ Add task</button>
              <p className="form-hint">Tip: Use the microphone to dictate a task, then choose its deadline.</p>
            </form>
            {message && <div className="status-message" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss">×</button></div>}
          </div>

          <div className="panel next-panel">
            <div className="eyebrow">UP NEXT</div>
            <h2>Your next deadline</h2>
            {nextTask ? <>
              <div className="next-task-title">{nextTask.title}</div>
              <div className="next-date">◷ {formatDate(nextTask.deadline)}</div>
              <div className="next-reminder">Reminder: {REMINDER_OPTIONS.find(option => option.value === nextTask.reminderMinutes)?.label || "Custom"}</div>
            </> : <div className="empty-next"><span>☀</span><p>No upcoming deadlines. Add a task to get started.</p></div>}
          </div>
        </section>

        <section className="panel task-panel">
          <div className="task-panel-heading">
            <div><div className="eyebrow">YOUR ORGANIZER</div><h2>{filter === "completed" ? "Completed tasks" : filter === "active" ? "Upcoming tasks" : "All tasks"}</h2></div>
            <div className="task-count">{visibleTasks.length} {visibleTasks.length === 1 ? "task" : "tasks"}</div>
          </div>
          {visibleTasks.length ? <div className="task-list">
            {visibleTasks.slice().sort((a, b) => new Date(a.deadline) - new Date(b.deadline)).map(task => (
              <article className={`task-row ${task.completed ? "is-complete" : ""}`} key={task.id}>
                <button className="check-button" onClick={() => toggleTask(task.id)} aria-label={task.completed ? "Mark as incomplete" : "Mark as complete"}>{task.completed ? "✓" : ""}</button>
                <div className="task-info"><strong>{task.title}</strong><span>◷ {formatDate(task.deadline)}</span></div>
                <span className="reminder-chip">{REMINDER_OPTIONS.find(option => option.value === task.reminderMinutes)?.label || "Reminder set"}</span>
                <button className="delete-button" onClick={() => deleteTask(task.id)} aria-label={`Delete ${task.title}`}>×</button>
              </article>
            ))}
          </div> : <div className="empty-list"><div className="empty-symbol">☷</div><strong>Nothing here yet</strong><p>Add your first reminder using the form above.</p></div>}
        </section>

        <footer className="page-footer">RemindMe preview · Your tasks are stored locally in this browser for now.</footer>
      </main>
    </div>
  );
}

export default App;
