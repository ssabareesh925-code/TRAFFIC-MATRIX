
/* =========================================================
   TRAFFIC MATRIX
   Intelligent Traffic Flow Optimisation
   Developed by: Sabarish P
   ========================================================= */

"use strict";

/* ---------------- CONFIGURATION ---------------- */

const DIRECTIONS = ["NORTH", "EAST", "SOUTH", "WEST"];

const SAMPLE_DATA = [150, 90, 120, 60];

const state = {
  traffic: [...SAMPLE_DATA],
  allocation: [0, 0, 0, 0],
  cycle: 120,
  optimised: false,
  simulationTimer: null,
  simulationIndex: 0,
  simulationRunning: false
};

const $ = id => document.getElementById(id);

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function formatNumber(value) {
  return Number(value).toLocaleString("en-IN");
}

/* ---------------- MATRIX ENGINE ---------------- */

function createDemandMatrix(values) {
  return values.map((value, index) =>
    values.map((_, column) =>
      index === column ? value : 0
    )
  );
}

function matrixSum(matrix) {
  return matrix.flat().reduce((sum, value) => sum + value, 0);
}

function getTotalDemand(values) {
  return values.reduce((sum, value) => sum + value, 0);
}

function getAverageDemand(values) {
  return values.length
    ? getTotalDemand(values) / values.length
    : 0;
}

function getBusiestRoad(values) {
  const maximum = Math.max(...values);
  const index = values.indexOf(maximum);

  return {
    direction: DIRECTIONS[index],
    vehicles: maximum,
    index
  };
}

function createSignalMatrix(values, cycle) {
  const total = getTotalDemand(values);

  if (total === 0) {
    return [0, 0, 0, 0].map((_, row) =>
      [0, 0, 0, 0].map(() => 0)
    );
  }

  // Proportional allocation
  const exact = values.map(value => value / total * cycle);

  // Largest remainder method ensures integer allocations
  const allocated = exact.map(Math.floor);
  let remaining = cycle - allocated.reduce((a, b) => a + b, 0);

  const fractions = exact.map((value, index) => ({
    index,
    fraction: value - Math.floor(value)
  }));

  fractions.sort((a, b) =>
    b.fraction - a.fraction || a.index - b.index
  );

  for (let i = 0; i < remaining; i++) {
    allocated[fractions[i].index]++;
  }

  return allocated.map((value, index) =>
    allocated.map((_, column) =>
      index === column ? value : 0
    )
  );
}

function extractDiagonal(matrix) {
  return matrix.map((row, index) => row[index]);
}

/* ---------------- INPUT HANDLING ---------------- */

function readTrafficInputs() {
  const ids = [
    "northInput",
    "eastInput",
    "southInput",
    "westInput"
  ];

  const values = ids.map(id => {
    const element = $(id);

    if (!element) {
      throw new Error("Traffic input fields are missing.");
    }

    const value = Number(element.value);

    if (
      element.value.trim() === "" ||
      !Number.isSafeInteger(value) ||
      value < 0 ||
      value > 10000
    ) {
      throw new Error(
        "Enter a whole vehicle count between 0 and 10,000 for every road."
      );
    }

    return value;
  });

  return values;
}

function readCycleTime() {
  const element = $("cycleInput");

  if (!element) {
    throw new Error("Signal cycle input is missing.");
  }

  const cycle = Number(element.value);

  if (
    element.value.trim() === "" ||
    !Number.isSafeInteger(cycle) ||
    cycle < 20 ||
    cycle > 600
  ) {
    throw new Error(
      "Enter a whole signal cycle between 20 and 600 seconds."
    );
  }

  return cycle;
}

/* ---------------- NOTIFICATION ---------------- */

function notify(message, type = "success") {
  let toast = $("tmToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "tmToast";

    Object.assign(toast.style, {
      position: "fixed",
      right: "22px",
      bottom: "22px",
      zIndex: "9999",
      maxWidth: "min(380px, calc(100vw - 35px))",
      padding: "14px 18px",
      borderRadius: "10px",
      background: "#142438",
      border: "1px solid #39d9f5",
      color: "#edf5ff",
      fontSize: "12px",
      boxShadow: "0 10px 35px rgba(0,0,0,.35)",
      transition: "opacity .2s"
    });

    document.body.appendChild(toast);
  }

  toast.style.borderColor =
    type === "error" ? "#ff687f" : "#39d9f5";

  toast.textContent = message;
  toast.style.opacity = "1";

  clearTimeout(toast._timer);

  toast._timer = setTimeout(() => {
    toast.style.opacity = "0";
  }, 3200);
}

/* ---------------- MATRIX RENDERING ---------------- */

function renderMatrix(elementId, matrix) {
  const container = $(elementId);

  if (!container) return;

  const table = document.createElement("table");
  table.className = "matrix-table";

  const header = document.createElement("tr");

  const blank = document.createElement("th");
  blank.textContent = " ";
  header.appendChild(blank);

  DIRECTIONS.forEach(direction => {
    const th = document.createElement("th");
    th.textContent = direction[0];
    header.appendChild(th);
  });

  table.appendChild(header);

  matrix.forEach((row, rowIndex) => {
    const tr = document.createElement("tr");

    const heading = document.createElement("th");
    heading.textContent = DIRECTIONS[rowIndex][0];
    tr.appendChild(heading);

    row.forEach(value => {
      const td = document.createElement("td");
      td.textContent = formatNumber(value);
      tr.appendChild(td);
    });

    table.appendChild(tr);
  });

  container.replaceChildren(table);
}

function renderDemandMatrix() {
  const matrix = createDemandMatrix(state.traffic);

  renderMatrix("demandMatrix", matrix);
}

function renderSignalMatrix() {
  const container = $("signalMatrix");

  if (!container) return;

  if (!state.optimised) {
    container.innerHTML =
      '<div class="matrix-placeholder">Run optimisation to generate</div>';
    return;
  }

  const matrix = createSignalMatrix(
    state.traffic,
    state.cycle
  );

  renderMatrix("signalMatrix", matrix);
}

/* ---------------- STATISTICS ---------------- */

function updateStatistics() {
  const total = getTotalDemand(state.traffic);
  const average = getAverageDemand(state.traffic);
  const busiest = getBusiestRoad(state.traffic);

  $("totalVehicles").textContent = formatNumber(total);

  $("busiestRoad").textContent =
    total === 0 ? "NONE" : busiest.direction;

  $("averageDensity").textContent = round(average, 1);

  $("optimisationStatus").textContent =
    state.optimised ? "READY" : "PENDING";
}

/* ---------------- TRAFFIC VISUALISATION ---------------- */

function renderTrafficBars() {
  const container = $("trafficBars");

  if (!container) return;

  const maximum = Math.max(...state.traffic, 1);

  container.replaceChildren();

  state.traffic.forEach((value, index) => {
    const row = document.createElement("div");
    row.className = "bar-row";

    const label = document.createElement("span");
    label.textContent = DIRECTIONS[index];

    const track = document.createElement("div");
    track.className = "bar-track";

    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${value / maximum * 100}%`;

    const count = document.createElement("strong");
    count.textContent = formatNumber(value);

    track.appendChild(fill);

    row.append(label, track, count);
    container.appendChild(row);
  });
}

/* ---------------- TRAFFIC ANALYSIS ---------------- */

function updateTraffic(values) {
  stopSimulation(false);

  state.traffic = [...values];
  state.optimised = false;
  state.allocation = [0, 0, 0, 0];

  updateStatistics();
  renderTrafficBars();
  renderDemandMatrix();
  renderSignalMatrix();

  $("signalResults").innerHTML =
    '<div class="empty-state">Traffic updated. Run optimisation to calculate signal times.</div>';

  $("resultText").textContent = "Awaiting calculation";

  resetSimulation();

  notify("Traffic data successfully analysed.");
}

/* ---------------- OPTIMISATION ---------------- */

function optimiseTraffic() {
  try {
    const cycle = readCycleTime();

    state.cycle = cycle;

    const total = getTotalDemand(state.traffic);

    if (total === 0) {
      throw new Error(
        "All roads have zero traffic. Enter at least one vehicle."
      );
    }

    const matrix = createSignalMatrix(
      state.traffic,
      cycle
    );

    state.allocation = extractDiagonal(matrix);
    state.optimised = true;

    renderSignalMatrix();
    renderSignalResults();
    updateStatistics();

    const sum = state.allocation.reduce(
      (a, b) => a + b,
      0
    );

    $("resultText").textContent =
      `Total allocated green time: ${sum} seconds.`;

    notify("Signal optimisation completed successfully.");

  } catch (error) {
    notify(error.message, "error");
  }
}

function renderSignalResults() {
  const container = $("signalResults");

  if (!container) return;

  const maximum = Math.max(...state.allocation, 1);

  container.replaceChildren();

  state.allocation.forEach((seconds, index) => {
    const row = document.createElement("div");
    row.className = "signal-row";

    const label = document.createElement("span");
    label.textContent = DIRECTIONS[index];

    const track = document.createElement("div");
    track.className = "signal-track";

    const fill = document.createElement("div");
    fill.className = "signal-fill";

    fill.style.width =
      `${seconds / maximum * 100}%`;

    const result = document.createElement("strong");
    result.textContent = `${seconds} SEC`;

    track.appendChild(fill);
    row.append(label, track, result);

    container.appendChild(row);
  });
}

/* ---------------- SIMULATION ---------------- */

function updateSignalLights(activeIndex) {
  const ids = [
    "signalNorth",
    "signalEast",
    "signalSouth",
    "signalWest"
  ];

  ids.forEach((id, index) => {
    const light = $(id);

    if (light) {
      light.classList.toggle(
        "active",
        index === activeIndex
      );
    }
  });
}

function clearSignalLights() {
  [
    "signalNorth",
    "signalEast",
    "signalSouth",
    "signalWest"
  ].forEach(id => {
    const light = $(id);
    if (light) light.classList.remove("active");
  });
}

function stopSimulation(showMessage = true) {
  if (state.simulationTimer !== null) {
    clearTimeout(state.simulationTimer);
    state.simulationTimer = null;
  }

  state.simulationRunning = false;

  const status = $("simulationStatus");

  if (status) {
    status.textContent = "STANDBY";
    status.classList.remove("running");
  }

  if (showMessage) {
    clearSignalLights();
    notify("Simulation stopped.");
  }
}

function resetSimulation() {
  stopSimulation(false);

  state.simulationIndex = 0;

  clearSignalLights();

  const status = $("simulationStatus");

  if (status) {
    status.textContent = "STANDBY";
    status.classList.remove("running");
  }

  if ($("simulationOutput")) {
    $("simulationOutput").textContent =
      "Run the simulation to observe the optimised signal sequence.";
  }
}

function runSimulationStep() {
  if (!state.simulationRunning) return;

  const index = state.simulationIndex;

  if (index >= DIRECTIONS.length) {
    state.simulationRunning = false;
    state.simulationTimer = null;

    clearSignalLights();

    $("simulationStatus").textContent = "COMPLETED";
    $("simulationStatus").classList.remove("running");

    $("simulationOutput").textContent =
      "Simulation completed. All four directions received their allocated green signal time.";

    notify("Traffic simulation completed.");
    return;
  }

  const direction = DIRECTIONS[index];
  const seconds = state.allocation[index];

  updateSignalLights(index);

  $("simulationOutput").textContent =
    `${direction} ROAD — Green signal allocation: ${seconds} seconds.`;

  state.simulationIndex++;

  // Accelerated visual demonstration:
  // 1 second represents 1 simulated signal second.
  // This is not a physical traffic-light controller.
  const duration = Math.max(1000, seconds * 1000);

  state.simulationTimer = setTimeout(
    runSimulationStep,
    duration
  );
}

function startSimulation() {
  if (!state.optimised) {
    notify(
      "Please calculate the optimised signal allocation first.",
      "error"
    );
    return;
  }

  if (state.simulationRunning) {
    notify("Simulation is already running.");
    return;
  }

  resetSimulation();

  state.simulationRunning = true;

  $("simulationStatus").textContent = "RUNNING";
  $("simulationStatus").classList.add("running");

  $("simulationOutput").textContent =
    "Traffic simulation started. Monitoring four directions...";

  notify("Simulation started.");

  runSimulationStep();
}

/* ---------------- CSV REPORT EXPORT ---------------- */

function exportReport() {
  const total = getTotalDemand(state.traffic);
  const busiest = getBusiestRoad(state.traffic);

  const rows = [
    ["TRAFFIC MATRIX - ANALYSIS REPORT"],
    ["Generated", new Date().toLocaleString()],
    ["Developed by", "Sabarish P"],
    [],
    ["Direction", "Vehicles", "Green Time (Seconds)"]
  ];

  state.traffic.forEach((vehicles, index) => {
    rows.push([
      DIRECTIONS[index],
      vehicles,
      state.optimised ? state.allocation[index] : "Not calculated"
    ]);
  });

  rows.push([]);
  rows.push(["Total Vehicles", total]);
  rows.push([
    "Busiest Road",
    total > 0 ? busiest.direction : "NONE"
  ]);
  rows.push([
    "Average Demand",
    round(getAverageDemand(state.traffic), 2)
  ]);

  if (state.optimised) {
    rows.push(["Total Green Time", state.cycle]);
  }

  const csv = rows.map(row =>
    row.map(value =>
      `"${String(value ?? "").replace(/"/g, '""')}"`
    ).join(",")
  ).join("\r\n");

  const blob = new Blob(
    ["\uFEFF", csv],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "traffic-matrix-report.csv";

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  notify("CSV report downloaded.");
}

/* ---------------- SAMPLE DATA ---------------- */

function loadSampleData() {
  const sample = [
    [150, 90, 120, 60],
    [80, 170, 110, 100],
    [200, 60, 90, 50],
    [45, 110, 160, 85]
  ];

  const selected =
    sample[Math.floor(Math.random() * sample.length)];

  [
    "northInput",
    "eastInput",
    "southInput",
    "westInput"
  ].forEach((id, index) => {
    $(id).value = selected[index];
  });

  updateTraffic(selected);

  notify("Sample traffic scenario loaded.");
}

/* ---------------- NAVIGATION ---------------- */

function setupNavigation() {
  const menuToggle = $("menuToggle");
  const sidebar = $("sidebar");

  menuToggle?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach(item =>
        item.classList.remove("active")
      );

      link.classList.add("active");
      sidebar?.classList.remove("open");
    });
  });
}

/* ---------------- EVENT HANDLERS ---------------- */

function setupEvents() {
  $("trafficForm")?.addEventListener("submit", event => {
    event.preventDefault();

    try {
      const values = readTrafficInputs();
      updateTraffic(values);
    } catch (error) {
      notify(error.message, "error");
    }
  });

  $("sampleBtn")?.addEventListener(
    "click",
    loadSampleData
  );

  $("optimiseBtn")?.addEventListener(
    "click",
    optimiseTraffic
  );

  $("startSimulation")?.addEventListener(
    "click",
    startSimulation
  );

  $("stopSimulation")?.addEventListener(
    "click",
    () => stopSimulation(true)
  );

  $("resetSimulation")?.addEventListener(
    "click",
    resetSimulation
  );

  setupNavigation();
}

/* ---------------- INITIALISATION ---------------- */

function initialiseTrafficMatrix() {
  try {
    const requiredIds = [
      "totalVehicles",
      "busiestRoad",
      "averageDensity",
      "optimisationStatus",
      "trafficBars",
      "demandMatrix",
      "signalMatrix",
      "signalResults",
      "resultText",
      "cycleInput",
      "trafficForm",
      "simulationOutput"
    ];

    const missing = requiredIds.filter(id => !$(id));

    if (missing.length) {
      throw new Error(
        "Missing HTML elements: " + missing.join(", ")
      );
    }

    setupEvents();

    updateStatistics();
    renderTrafficBars();
    renderDemandMatrix();
    renderSignalMatrix();

    resetSimulation();

    console.info(
      "%c TRAFFIC MATRIX INITIALISED ",
      "background:#39d9f5;color:#08111c;font-weight:bold;padding:8px"
    );

    console.info("Traffic data:", state.traffic);
    console.info(
      "Demand matrix:",
      createDemandMatrix(state.traffic)
    );

    notify("TRAFFIC MATRIX is ready.");

  } catch (error) {
    console.error(
      "TRAFFIC MATRIX INITIALISATION FAILED:",
      error
    );

    notify(
      "Application initialisation failed: " + error.message,
      "error"
    );
  }
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initialiseTrafficMatrix,
    { once: true }
  );
} else {
  initialiseTrafficMatrix();
}
