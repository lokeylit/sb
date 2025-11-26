// graph.js - dynamic dashboard backed by Supabase (use with the dashboard.html above)

// --------------------------
// CONFIG
// --------------------------
const SUPABASE_URL = "https://smfxajdemzmzusrcpwtx.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNtZnhhamRlbXptenVzcmNwd3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI3MDc2MTUsImV4cCI6MjA3ODI4MzYxNX0.Bww3-2LAID1z-zyxZog2JvmM_3G1yNJHxsqdVhV6M7s";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// --------------------------
// DOM references
// --------------------------
const canvas = document.getElementById("patientChart");
const ctx = canvas.getContext("2d");
const filterSelect = document.querySelector(".filter-select");
const mainCountEl = document.querySelector(".main-count");
const chartBubble = document.getElementById("chartBubble");
const addBtn = document.querySelector(".add-btn");

const statusFilter = document.getElementById("statusFilter");
statusFilter.addEventListener("change", () => {
    const selected = statusFilter.value.toLowerCase();

    const filtered = window.todaysAptsOriginal
        .filter(a => (a.status || "").toLowerCase() === selected)
        .sort((a,b) => new Date(a.appointment_date) - new Date(b.appointment_date));

    renderAppointmentCards(filtered);
});





// --------------------------
// Auth
// --------------------------
const clinicId = parseInt(localStorage.getItem("clinic_id"));
if (!clinicId) console.error("clinic_id missing");

// --------------------------
// Date helpers
// --------------------------
const TODAY = new Date();
const startOfToday = new Date(TODAY); startOfToday.setHours(0,0,0,0);
const endOfToday = new Date(TODAY); endOfToday.setHours(23,59,59,999);

// --------------------------
// Chart shadow
// --------------------------
const originalStroke = ctx.stroke;
ctx.stroke = function() {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.20)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;
    originalStroke.apply(this, arguments);
    ctx.restore();
};

// --------------------------
// State
// --------------------------
let patientsById = {};
let doctorsById = {};
let appointments = [];
let viewerChart = null;
window.todaysAptsOriginal = [];

// --------------------------
// Aggregators
// --------------------------
function aggregateMonthly(arr, year = TODAY.getFullYear()) {
    const counts = new Array(12).fill(0);
    arr.forEach(a => {
        if (!a.appointment_date) return;
        const d = new Date(a.appointment_date);
        if (d.getFullYear() === year) counts[d.getMonth()]++;
    });
    return counts;
}

function aggregateYearly(arr, years = []) {
    return years.map(y =>
        arr.reduce((acc, a) => {
            if (!a.appointment_date) return acc;
            const d = new Date(a.appointment_date);
            return acc + (d.getFullYear() === y ? 1 : 0);
        }, 0)
    );
}

function aggregateDaily(arr, daysBack = 5, offset = 0) {
    const labels = [];
    const counts = [];
    for (let i = 0; i <= daysBack; i++) {
        const d = new Date();
        d.setDate(d.getDate() + offset - (daysBack - i));
        d.setHours(0,0,0,0);

        const start = new Date(d);
        const end = new Date(d); end.setHours(23,59,59,999);

        const count = arr.filter(a => {
            if (!a.appointment_date) return false;
            const dt = new Date(a.appointment_date);
            return dt >= start && dt <= end;
        }).length;

        labels.push(`${d.getDate()} ${d.toLocaleString("en-US",{month:"short"})}`);
        counts.push(count);
    }
    return { labels, counts };
}

// --------------------------
// Chart + UI Updates
// --------------------------
function showBubble(x,y,value) {
    chartBubble.style.left = x + "px";
    chartBubble.style.top = (y - 28) + "px";
    chartBubble.innerHTML = value;
    chartBubble.style.opacity = 1;
}

function hideBubble() {
    chartBubble.style.opacity = 0;
}

function updateMainCount(total) {
    mainCountEl.innerText = total ?? 0;
}

function updateSubCountToday(count) {
    const sub = document.querySelector(".stats-center .sub-count");
    if (sub) sub.innerText = count;
}

function createChart(labels, dataArr) {
    if (viewerChart) viewerChart.destroy();

    viewerChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [{
                data: dataArr,
                borderColor: "#fff",
                borderWidth: 4,
                tension: 0.45,
                fill: false,
                pointRadius: (ctx) => {
                    if (filterSelect.value === "Monthly") 
                        return ctx.dataIndex === TODAY.getMonth() ? 8 : 0;
                    if (filterSelect.value === "Daily")
                        return ctx.dataIndex === labels.length - 1 ? 8 : 0;
                    if (filterSelect.value === "Yearly")
                        return ctx.dataIndex === labels.length - 1 ? 8 : 0;
                    return 0;
                },
                pointBackgroundColor: "#ffd400"
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { display:false }, ticks: { color:"#fff" }},
                y: { display:false,
                    grace: '20%'
                 }
            },
            plugins: {
                legend: { display:false },
                tooltip: {
                    enabled:false,
                    external: (ctx) => {
                        const tt = ctx.tooltip;
                        if (!tt || !tt.opacity) return hideBubble();
                        const val = tt.dataPoints?.[0]?.raw ?? "";
                        showBubble(tt.caretX, tt.caretY, val);
                    }
                }
            }
        }
    });
}

// --------------------------
// Card Rendering
// --------------------------
function clearStaticCards() {
    document.querySelectorAll(".card-link, .patient-card").forEach(n => n.remove());
    document.querySelectorAll(".no-appts-placeholder").forEach(n => n.remove());
}

function renderAppointmentCards(list) {
    const container = document.querySelector(".dashboard-container");
    clearStaticCards();

    if (list.length === 0) {
        const ph = document.createElement("div");
        ph.className = "no-appts-placeholder";
        ph.style.textAlign = "center";
        ph.style.padding = "18px";
        ph.style.color = "#777";
        ph.innerText = "No appointments today";
        addBtn.before(ph);
        return;
    }

    list.forEach((appt, idx) => {
        const patient = patientsById[appt.patient_id] || {};

        const link = document.createElement("a");
        link.className = "card-link";
        link.href = `patientprofile.html?id=${patient.patient_id}`;

        const card = document.createElement("div");
        card.className = "patient-card";

        const left = document.createElement("div");
        left.className = "left";

        const pid = document.createElement("p");
        pid.className = "pid";

        const tag = document.createElement("span");
        const isNew = !patient.total_visits || patient.total_visits <= 1;
        tag.className = isNew ? "tag new-tag" : "tag loyal-tag";
        tag.innerText = isNew ? "NEW" : "LOYAL";

        pid.innerHTML = `#${patient.patient_id} `;
        pid.appendChild(tag);

        const name = document.createElement("p");
        name.className = "pname";
        name.innerText = patient.name || "Unknown";

        const meta = document.createElement("p");
        meta.className = "meta";
        const g = patient.gender === "Female" ? "♀" : patient.gender === "Male" ? "♂" : "⚧";
        meta.innerText = `${g} ${patient.gender || ""} • 📅 ${patient.age || ""}`;

        left.appendChild(pid);
        left.appendChild(name);
        left.appendChild(meta);

        const right = document.createElement("div");
        right.className = "right";

        const idxNum = document.createElement("h2");
        idxNum.className = "count";
        idxNum.innerText = String(idx + 1).padStart(2,"0");

        const arrow = document.createElement("span");
        arrow.className = "go";
        arrow.innerText = "→";

        right.appendChild(idxNum);
        right.appendChild(arrow);

        card.appendChild(left);
        card.appendChild(right);
        link.appendChild(card);

        addBtn.before(link);
    });
}

// --------------------------
// Load Dashboard
// --------------------------
async function loadDashboard() {
    try {
        // Patients
        const { data: patients } = await sb
            .from("patients")
            .select("*")
            .eq("clinic_id", clinicId);

        patientsById = {};
        patients.forEach(p => patientsById[p.patient_id] = p);

        // Doctors
        const { data: docs } = await sb
            .from("doctors")
            .select("*")
            .eq("clinic_id", clinicId);

        doctorsById = {};
        docs.forEach(d => doctorsById[d.doctor_id] = d);
        // Fetch clinic details to get photo
            const { data: clinicData } = await sb
            .from("clinics")
            .select("clinic_photo_url,clinic_name")
            .eq("clinic_id", clinicId)
            .single();

            // Update clinic photo if available
            const clinicPhoto = document.getElementById("clinicPhoto");
            if (clinicData && clinicData.clinic_photo_url) {
            clinicPhoto.src = clinicData.clinic_photo_url;
            }
            // Update clinic name in header
            const clinicNameText = document.getElementById("clinicNameText");
            if (clinicData && clinicData.clinic_name) {
                clinicNameText.innerText = clinicData.clinic_name;
            }



        // Appointments
        const { data: appts } = await sb
            .from("appointments")
            .select("appointment_id, clinic_id, patient_id, appointment_date, notes, status")
            .eq("clinic_id", clinicId)
            .order("appointment_date", { ascending: true });

        appointments = appts;
        appointments.forEach(a => a._dt = a.appointment_date ? new Date(a.appointment_date) : null);

        // Today
        const todaysApts = appointments.filter(a => a._dt && a._dt >= startOfToday && a._dt <= endOfToday);

        console.log("RAW Today appointments:", todaysApts);
        console.log("Statuses:", todaysApts.map(a => a.status));

        updateMainCount(Object.keys(patientsById).length);
        updateSubCountToday(todaysApts.length);

        window.todaysAptsOriginal = todaysApts;

        // Chart
        const now = new Date();
        const monthly = aggregateMonthly(appointments, now.getFullYear());
        updateMainCount(monthly[now.getMonth()]);

        createChart(
            ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"],
            monthly
        );

        // Cards
        // Cards – but first apply DEFAULT filter (Scheduled)
        statusFilter.value = "Scheduled";

        const defaultFiltered = todaysApts.filter(a =>
            (a.status || "").toLowerCase() === "scheduled"
        );

renderAppointmentCards(defaultFiltered);


    } catch (err) {
        console.error("Dashboard load error", err);
        alert("Could not load dashboard.");
    }
}

// --------------------------
// Filters
// --------------------------
filterSelect.addEventListener("change", () => {
    hideBubble();

    if (filterSelect.value === "Monthly") {
        const now = new Date();
        const m = aggregateMonthly(appointments, now.getFullYear());
        createChart(
            ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"],
            m
        );
        updateMainCount(m[now.getMonth()]);
    }

    if (filterSelect.value === "Yearly") {
        const years = [...new Set(appointments.map(a => a._dt?.getFullYear()))]
            .filter(Boolean)
            .sort()
            .slice(-2);

        const data = aggregateYearly(appointments, years);
        createChart(years.map(String), data);
        updateMainCount(data[data.length-1]);
    }

    if (filterSelect.value === "Daily") {
        const daily = aggregateDaily(appointments, 5, 0);
        createChart(daily.labels, daily.counts);
        updateMainCount(daily.counts[daily.counts.length - 1]);
    }
});

// --------------------------
// Init
// --------------------------
loadDashboard();
