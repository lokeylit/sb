// =======================
//  BRAND COLORS
// =======================
const cNew = "#009f52";       // teal
const cLoyal = "#8a48db";     // deep teal
const cMale = "#00b0c7";      // blue-teal
const cFemale = "#ff8db1";    // soft pink

// =======================
//  HORIZONTAL BAR CHART (New vs Loyal Patients)
// =======================
const yearlyCtx = document.getElementById("yearlyChart").getContext("2d");

new Chart(yearlyCtx, {
    type: "bar",
    data: {
        labels: ["New Patients", "Loyal Patients"],
        datasets: [{
            label: "Count",
            data: [320, 420],   // dummy yearly values
            backgroundColor: [cNew, cLoyal],
            borderRadius: 12,
            barThickness: 28
        }]
    },
    options: {
        indexAxis: "y",  // horizontal bars
        responsive: true,
        maintainAspectRatio: false,

        plugins: {
            legend: { display: false },

            tooltip: {
                enabled: true,
                backgroundColor: "white",
                titleColor: "#444",
                bodyColor: "#07d3c9",
                borderColor: "#07d3c9",
                borderWidth: 1
            },

            datalabels: {
                color: "#333",
                anchor: "end",
                align: "right",
                offset: 4,
                font: {
                    size: 13,
                    weight: "600",
                    family: "Inter"
                }
            }
        },

        scales: {
            x: {
                beginAtZero: true,
                ticks: {
                    font: { family: "Inter" }
                },
                grid: { display: false }
            },
            y: {
                ticks: {
                    font: { family: "Inter" }
                },
                grid: { display: false }
            }
        }
    },
    plugins: [ChartDataLabels]
});


// =======================
//  DONUT CHART (Male vs Female)
// =======================
const genderCtx = document.getElementById("genderChart").getContext("2d");

new Chart(genderCtx, {
    type: "doughnut",
    data: {
        labels: ["Male", "Female"],
        datasets: [{
            data: [58, 42],   // dummy ratio
            backgroundColor: [cMale, cFemale],
            borderWidth: 0
        }]
    },
    options: {
        cutout: "55%",
        responsive: true,
        maintainAspectRatio: false,

        plugins: {
            legend: {
                position: "bottom",
                labels: {
                    font: { family: "Inter" }
                }
            },

            tooltip: {
                enabled: true,
                backgroundColor: "white",
                titleColor: "#444",
                bodyColor: "#07d3c9",
                borderColor: "#07d3c9",
                borderWidth: 1
            },

            datalabels: {
                color: "#333",
                font: {
                    size: 14,
                    weight: "600",
                    family: "Inter"
                },
                formatter: (value) => value + "%"
            }
        }
    },
    plugins: [ChartDataLabels]
});
