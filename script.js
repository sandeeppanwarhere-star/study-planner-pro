// --- 1. Data & State Management ---
let studyData = JSON.parse(localStorage.getItem('studyData')) || {};
let customSubjects = JSON.parse(localStorage.getItem('customSubjects')) || [];
let tempSubjects = []; 
let sessionHistory = JSON.parse(localStorage.getItem('sessionHistory')) || [];
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];

let timerInterval = null;
let timeLeft = 25 * 60; // seconds mein
let currentSessionTotalMinutes = 25;
let lastLoggedMinute = 0;
let timerEndTime = localStorage.getItem('timerEndTime');

const timerDisplay = document.getElementById('timer');
const subjectSelect = document.getElementById('subjectSelect');
const stopResumeBtn = document.getElementById('stopResumeBtn');
const startBtn = document.getElementById('startBtn');

// --- 2. Initialize App ---
window.onload = () => {
    renderSubjects();
    renderTasks();
    updateCountdown();
    
    const savedSub = localStorage.getItem('activeSubject');
    if (savedSub) subjectSelect.value = savedSub;
    
    const savedMins = localStorage.getItem('activeMins');
    if (savedMins) {
        document.getElementById('customMinutes').value = savedMins;
        currentSessionTotalMinutes = parseInt(savedMins);
    }

    if (timerEndTime) {
        const remaining = Math.floor((parseInt(timerEndTime) - Date.now()) / 1000);
        if (remaining > 0) {
            timeLeft = remaining;
            lastLoggedMinute = parseInt(localStorage.getItem('lastLoggedMin')) || 0;
            startTimer(true); 
        } else {
            cleanupTimerState();
        }
    } else {
        setCustomTime();
    }
    updateUI();
};

// --- 3. Toast System ---
function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerText = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

// --- 4. Timer Core Logic (FIXED) ---
function startTimer(isResuming = false) {
    if (timerInterval) return;
    
    // Naya end time calculate karo based on current timeLeft
    timerEndTime = Date.now() + (timeLeft * 1000);
    localStorage.setItem('timerEndTime', timerEndTime);

    if (!isResuming) {
        localStorage.setItem('lastLoggedMin', '0');
        localStorage.setItem('activeSubject', subjectSelect.value);
        localStorage.setItem('activeMins', currentSessionTotalMinutes);
        lastLoggedMinute = 0;
        showToast("Focus mode on! 🚀");
    }

    document.getElementById('customMinutes').disabled = true;
    subjectSelect.disabled = true;
    startBtn.disabled = true; // Start button ko disable kar do running mein
    stopResumeBtn.disabled = false;
    stopResumeBtn.textContent = "Stop";

    timerInterval = setInterval(() => {
        const now = Date.now();
        const end = parseInt(localStorage.getItem('timerEndTime'));
        timeLeft = Math.max(0, Math.floor((end - now) / 1000));
        
        updateTimerDisplay();

        let minutesPassed = currentSessionTotalMinutes - Math.ceil(timeLeft / 60);
        if (minutesPassed > lastLoggedMinute) {
            saveMinuteToAnalytics(minutesPassed - lastLoggedMinute);
            lastLoggedMinute = minutesPassed;
            localStorage.setItem('lastLoggedMin', lastLoggedMinute);
        }

        if (timeLeft <= 0) completeSession();
    }, 1000);
}

function toggleStopResume() {
    if (timerInterval) {
        // STOP/PAUSE logic
        clearInterval(timerInterval);
        timerInterval = null;
        localStorage.removeItem('timerEndTime');
        stopResumeBtn.textContent = "Resume";
        showToast("Paused.");
    } else {
        // RESUME logic
        startTimer(true); 
    }
}

function cleanupTimerState() {
    clearInterval(timerInterval);
    timerInterval = null;
    localStorage.removeItem('timerEndTime');
    localStorage.removeItem('lastLoggedMin');
    localStorage.removeItem('activeSubject');
    localStorage.removeItem('activeMins');
    document.getElementById('customMinutes').disabled = false;
    subjectSelect.disabled = false;
    startBtn.disabled = false;
    stopResumeBtn.disabled = true;
    stopResumeBtn.textContent = "Stop";
    lastLoggedMinute = 0;
    setCustomTime();
}

function resetTimer() {
    if (lastLoggedMinute > 0) saveSessionToHistory(subjectSelect.value, lastLoggedMinute);
    cleanupTimerState();
    updateUI();
    showToast("Timer reset.");
}

function completeSession() {
    saveSessionToHistory(subjectSelect.value, currentSessionTotalMinutes);
    showToast("Shabash! Session saved. 🎉");
    cleanupTimerState();
    updateUI();
}

function setCustomTime() {
    let m = parseInt(document.getElementById('customMinutes').value) || 25;
    currentSessionTotalMinutes = m;
    timeLeft = m * 60;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const m = Math.max(0, Math.floor(timeLeft / 60));
    const s = Math.max(0, timeLeft % 60);
    // Agat timeLeft number nahi hai to 00:00 dikhao
    if (isNaN(m) || isNaN(s)) {
        timerDisplay.textContent = "00:00";
    } else {
        timerDisplay.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
}

// --- 5. Subject Management ---
function renderSubjects() {
    const currentVal = subjectSelect.value;
    subjectSelect.innerHTML = `
        <option value="General">General</option>
        <option value="Physics">Physics</option>
        <option value="Maths">Maths</option>
        <option value="Coding">Coding</option>
        <option value="ADD_NEW">+ Add New</option>
    `;
    
    [...customSubjects, ...tempSubjects].forEach(sub => {
        const opt = document.createElement('option');
        opt.value = sub; opt.textContent = sub;
        subjectSelect.insertBefore(opt, subjectSelect.lastElementChild);
    });
    
    if (currentVal !== "ADD_NEW") subjectSelect.value = currentVal;
}

function handleSubjectChange() {
    if (subjectSelect.value === 'ADD_NEW') {
        document.getElementById('subjectModal').style.display = 'block';
    }
}

function confirmNewSubject(perm) {
    const input = document.getElementById('newSubInput');
    const val = input.value.trim();
    if (!val) return closeModal();

    const allSubs = [...Array.from(subjectSelect.options).map(o => o.value.toLowerCase())];
    if (allSubs.includes(val.toLowerCase())) {
        showToast("Bhai, ye subject pehle se hai!");
        return closeModal();
    }

    if (perm) {
        customSubjects.push(val);
        localStorage.setItem('customSubjects', JSON.stringify(customSubjects));
    } else {
        tempSubjects.push(val);
    }
    renderSubjects();
    subjectSelect.value = val;
    closeModal();
    showToast("Subject Added!");
}

function closeModal() {
    document.getElementById('subjectModal').style.display = 'none';
    if (subjectSelect.value === 'ADD_NEW') subjectSelect.value = 'General';
}

function deleteSubject(subName) {
    if (confirm(`Delete "${subName}"?`)) {
        customSubjects = customSubjects.filter(s => s !== subName);
        localStorage.setItem('customSubjects', JSON.stringify(customSubjects));
        renderSubjects();
        updateUI();
        showToast("Subject Deleted.");
    }
}

// --- 6. Task Management ---
function addTask() {
    const input = document.getElementById('taskInput');
    const val = input.value.trim();
    if (!val) return;
    if (tasks.some(t => t.toLowerCase() === val.toLowerCase())) {
        showToast("Task pehle se hai!");
        return;
    }
    tasks.push(val);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    input.value = '';
    renderTasks();
    showToast("Task added! 🎯");
}

function renderTasks() {
    const list = document.getElementById('taskList');
    if (tasks.length === 0) {
        list.innerHTML = `<li style="color:#64748b; border:none; justify-content:center;">No tasks yet.</li>`;
    } else {
        list.innerHTML = tasks.map((t, i) => 
            `<li><span>${t}</span><button class="del-btn" onclick="removeTask(${i})">X</button></li>`).join('');
    }
}

function removeTask(i) {
    tasks.splice(i, 1);
    localStorage.setItem('tasks', JSON.stringify(tasks));
    renderTasks();
}

// --- 7. Analytics & Charts ---
let barChart = null;
let pieChart = null;

function updateUI() {
    const today = new Date().toISOString().split('T')[0];
    const data = studyData[today] || { total: 0, subjects: {} };
    
    document.getElementById('today-time').innerText = `${data.total} min`;
    
    document.getElementById('summaryList').innerHTML = Object.entries(data.subjects)
        .map(([s, m]) => {
            const isCustom = customSubjects.includes(s);
            return `<li>
                ${s}: ${m}m 
                ${isCustom ? `<button onclick="deleteSubject('${s}')" class="del-btn" style="margin:0; padding:2px 8px;">Delete</button>` : ''}
            </li>`;
        }).join('');
    
    const todayHistory = sessionHistory.filter(h => h.date === today);
    const historyList = document.getElementById('sessionHistoryList');
    if (todayHistory.length === 0) historyList.innerHTML = `<p style="color:#64748b; font-size:12px; text-align:center;">No sessions today.</p>`;
    else historyList.innerHTML = todayHistory.map(h => `<div style="margin-bottom:5px; font-size:13px;"><b>${h.time}</b>: ${h.subject} (${h.duration}m)</div>`).join('');

    updateStreak();
    updateGoalUI();
    renderCharts(data);
}

function renderCharts(todayData) {
    const barCtx = document.getElementById('weeklyChart').getContext('2d');
    if (barChart) barChart.destroy();
    
    const labels = []; const values = [];
    for (let i = 6; i >= 0; i--) {
        let d = new Date(); d.setDate(d.getDate() - i);
        let s = d.toISOString().split('T')[0];
        labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
        values.push((studyData[s]?.total || 0) / 60);
    }
    
    barChart = new Chart(barCtx, {
        type: 'bar',
        data: { labels, datasets: [{ label: 'Hours', data: values, backgroundColor: '#6366f1', borderRadius: 8 }] },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
                x: { ticks: { color: '#94a3b8' }, grid: { display: false } }
            }
        }
    });

    const pieCtx = document.getElementById('pieChart').getContext('2d');
    if (pieChart) pieChart.destroy();
    const subLabels = Object.keys(todayData.subjects);
    const subValues = Object.values(todayData.subjects);
    
    if (subLabels.length > 0) {
        pieChart = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: subLabels,
                datasets: [{ 
                    data: subValues, 
                    backgroundColor: ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#a855f7'],
                    borderWidth: 0
                }]
            },
            options: { 
                responsive: true, 
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: '#fff' } } }
            }
        });
    }
}

function updateStreak() {
    let streak = 0; let d = new Date();
    while (true) {
        let s = d.toISOString().split('T')[0];
        if (studyData[s] && studyData[s].total > 0) { streak++; d.setDate(d.getDate() - 1); } 
        else break;
    }
    document.getElementById('streak-count').innerText = `${streak} Days`;
}

function saveMinuteToAnalytics(m) {
    const today = new Date().toISOString().split('T')[0];
    const sub = subjectSelect.value;
    if (!studyData[today]) studyData[today] = { total: 0, subjects: {} };
    studyData[today].total += m;
    studyData[today].subjects[sub] = (studyData[today].subjects[sub] || 0) + m;
    localStorage.setItem('studyData', JSON.stringify(studyData));
    updateUI();
}

function saveSessionToHistory(sub, mins) {
    sessionHistory.unshift({
        subject: sub, duration: mins,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: new Date().toISOString().split('T')[0]
    });
    if (sessionHistory.length > 15) sessionHistory.pop();
    localStorage.setItem('sessionHistory', JSON.stringify(sessionHistory));
}

function updateGoalUI() {
    const goal = localStorage.getItem('dailyGoal') || 0;
    const today = new Date().toISOString().split('T')[0];
    const done = (studyData[today]?.total || 0) / 60;
    const perc = goal > 0 ? Math.min((done / goal) * 100, 100) : 0;
    document.getElementById('goalText').innerText = `Goal: ${goal} Hrs`;
    document.getElementById('progressBar').value = perc;
    document.getElementById('progressPercent').innerText = `${Math.round(perc)}%`;
    document.getElementById('goal-left').innerText = `${Math.max(0, goal - done).toFixed(1)} hr`;
}

function saveGoal() {
    localStorage.setItem('dailyGoal', document.getElementById('goalHours').value);
    updateGoalUI();
    showToast("Goal saved!");
}

function setExamDate() {
    localStorage.setItem('examDate', document.getElementById('examDate').value);
    updateCountdown();
    showToast("Date set!");
}

function updateCountdown() {
    const date = localStorage.getItem('examDate');
    if (!date) return;
    const diff = new Date(date) - new Date();
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    document.getElementById('countdown').innerText = days > 0 ? `${days} Days Left!` : "Exam Day!";
}