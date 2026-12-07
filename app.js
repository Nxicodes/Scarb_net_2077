// --- 1. SCARBOROUGH MAP GRAPH ---
  const SCARBOROUGH_GRAPH = {
  DON_VALLEY_STATION: {
    name: "Don Valley Station",
    led: 31,
    neighbors: ["SCARBOROUGH_GO", "KENNEDY_STATION"]
  },
  SCARBOROUGH_GO: {
    name: "Scarborough Go",
    led: 54,
    neighbors: ["DON_VALLEY_STATION", "KENNEDY_STATION"]
  },
  AGINCOURT_GO: {
    name: "Agincourt GO",
    led: 32,
    neighbors: ["KENNEDY_STATION", "SCARBOROUGH_CENTRE_STATION", "PACIFIC_MALL"]
  },
  KENNEDY_STATION: {
    name: "Kennedy Station",
    led: 81,
    neighbors: ["DON_VALLEY_STATION", "SCARBOROUGH_GO", "AGINCOURT_GO", "LAWRENCE_RT_STATION", "GUILDWOOD_GO_STATION"]
  },
  LAWRENCE_RT_STATION: {
    name: "Lawrence RT Station",
    led: 82,
    neighbors: ["KENNEDY_STATION", "SCARBOROUGH_CENTRE_STATION"]
  },
  SCARBOROUGH_CENTRE_STATION: {
    name: "Scarborough Centre Station",
    led: 95,
    neighbors: ["LAWRENCE_RT_STATION", "AGINCOURT_GO", "PACIFIC_MALL"]
  },
  PACIFIC_MALL: {
    name: "Pacific Mall (Steeles & Kennedy)",
    led: 38,
    neighbors: ["AGINCOURT_GO", "SCARBOROUGH_CENTRE_STATION"]
  },
  GUILDWOOD_GO_STATION: {
    name: "Guildwood GO Station",
    led: 154,
    neighbors: ["KENNEDY_STATION", "MORNINGSIDE_KINGSTON_RD"]
  },
  MORNINGSIDE_KINGSTON_RD: {
    name: "Morningside & Kingston Rd",
    led: 13,
    neighbors: ["GUILDWOOD_GO_STATION"]
  }
};

// --- 2. PERSONALITY DAILY SCHEDULES ---
const LIFESTYLES = {
  PACIFIC_MALL_FOODIE: {
    label: "Pacific Mall Foodie & Shopper",
    events: [
      { hour: 10, target: "AGINCOURT_GO",              activity: "Morning coffee near Agincourt GO" },
      { hour: 12, target: "PACIFIC_MALL",              activity: "Bubble tea & lunch at Pacific Mall" },
      { hour: 16, target: "SCARBOROUGH_CENTRE_STATION", activity: "Afternoon shopping at STC" },
      { hour: 20, target: "HOME",                      activity: "Heading home for the night" }
    ]
  },
  EAST_COMMUTER: {
    label: "Lakeshore East Commuter",
    events: [
      { hour: 8,  target: "GUILDWOOD_GO_STATION",      activity: "Morning train to Guildwood GO" },
      { hour: 12, target: "MORNINGSIDE_KINGSTON_RD",   activity: "Lunch at Morningside & Kingston" },
      { hour: 17, target: "KENNEDY_STATION",           activity: "Transferring at Kennedy Station" },
      { hour: 20, target: "HOME",                      activity: "Heading home for the night" }
    ]
  },
  CROSSTOWN_RIDER: {
    label: "Crosstown & RT Rider",
    events: [
      { hour: 8,  target: "DON_VALLEY_STATION",        activity: "Morning shift near Don Valley" },
      { hour: 13, target: "LAWRENCE_RT_STATION",       activity: "Afternoon stop at Lawrence RT" },
      { hour: 16, target: "SCARBOROUGH_CENTRE_STATION", activity: "Evening hangout at STC" },
      { hour: 21, target: "HOME",                      activity: "Riding transit back home" }
    ]
  },
  GO_TRAIN_EXPLORER: {
    label: "GO Corridor Explorer",
    events: [
      { hour: 9,  target: "SCARBOROUGH_GO",            activity: "Morning walk by Scarborough GO" },
      { hour: 13, target: "AGINCOURT_GO",              activity: "Afternoon trip up to Agincourt GO" },
      { hour: 17, target: "GUILDWOOD_GO_STATION",      activity: "Sunset stroll by Guildwood GO" },
      { hour: 20, target: "HOME",                      activity: "Returning home to rest" }
    ]
  }
};

let port = null;
let writer = null;
let loopTimer = null;
let nextCharId = 1;
const roster = [];

const connectBtn = document.getElementById("connectBtn");
const addCharBtn = document.getElementById("addCharBtn");
const simulateBtn = document.getElementById("simulateBtn");
const stopBtn = document.getElementById("stopBtn");
const personalitySel = document.getElementById("personality");
const rosterList = document.getElementById("rosterList");
const statusBanner = document.getElementById("statusBanner");
const logBox = document.getElementById("log");

function log(msg) {
  logBox.innerHTML += `<div>> ${msg}</div>`;
  logBox.scrollTop = logBox.scrollHeight;
}

function initDropdowns() {
  const homeSel = document.getElementById("homeNode");
  const customSel = document.getElementById("customDestNode");
  Object.entries(SCARBOROUGH_GRAPH).forEach(([key, data], idx) => {
    homeSel.add(new Option(`${data.name} (LED #${data.led})`, key));
    customSel.add(new Option(`${data.name} (LED #${data.led})`, key));
    if (idx === 4) customSel.value = key;
  });
}
initDropdowns();

personalitySel.addEventListener("change", () => {
  const isCustom = personalitySel.value === "CUSTOM_LOOP";
  document.getElementById("customDestWrapper").style.display = isCustom ? "block" : "none";
});

// --- 3. CHARACTER ROSTER MANAGEMENT ---
function hexToRgb(hex) {
  const num = parseInt(hex.slice(1), 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function addCharacter(name, hexColor, homeKey, archetype, customDestKey = null) {
  let schedule, label;
  if (archetype === "CUSTOM_LOOP") {
    label = `Loop: ${SCARBOROUGH_GRAPH[homeKey].name} ↔ ${SCARBOROUGH_GRAPH[customDestKey].name}`;
    schedule = [
      { hour: 8,  target: customDestKey, activity: `Traveling to ${SCARBOROUGH_GRAPH[customDestKey].name}` },
      { hour: 16, target: "HOME",        activity: "Returning home" }
    ];
  } else {
    label = LIFESTYLES[archetype].label;
    schedule = LIFESTYLES[archetype].events;
  }

  roster.push({
    id: nextCharId++,
    name,
    hexColor,
    rgb: hexToRgb(hexColor),
    homeKey,
    label,
    schedule,
    // Live simulation state
    currentNode: homeKey,
    activePath: [],
    recentHistory: [homeKey],
    currentActivity: "At home",
    lastTriggeredHour: -1
  });

  renderRoster();
}

function removeCharacter(id) {
  const idx = roster.findIndex((c) => c.id === id);
  if (idx !== -1) {
    log(`Removed ${roster[idx].name} from roster.`);
    roster.splice(idx, 1);
    renderRoster();
  }
}

function renderRoster() {
  if (roster.length === 0) {
    rosterList.innerHTML = `<div style="color:#777; font-size:0.85rem;">No characters added yet.</div>`;
    return;
  }

  rosterList.innerHTML = roster
    .map(
      (c) => `
      <div class="roster-item" style="border-left-color: ${c.hexColor};">
        <div class="roster-info">
          <strong>${c.name}</strong> — <span style="color:#ffd166;">${SCARBOROUGH_GRAPH[c.currentNode].name}</span>
          <div class="roster-sub">Home: ${SCARBOROUGH_GRAPH[c.homeKey].name} | ${c.label} | <em>${c.currentActivity}</em></div>
        </div>
        <button class="remove-btn" onclick="removeCharacter(${c.id})">Remove</button>
      </div>`
    )
    .join("");
}

// Pre-populate two contrasting characters so you can test immediately
addCharacter("Alex", "#00b4ff", "AGINCOURT", "EAST_COMMUTER");
addCharacter("Maya", "#ff4d6d", "BIRCHCLIFF", "ZOO_EXPLORER");

addCharBtn.addEventListener("click", () => {
  const name = document.getElementById("charName").value.trim() || `Resident ${nextCharId}`;
  const color = document.getElementById("charColor").value;
  const homeKey = document.getElementById("homeNode").value;
  const archetype = personalitySel.value;
  const customDest = document.getElementById("customDestNode").value;

  addCharacter(name, color, homeKey, archetype, customDest);
  log(`Added ${name} (${SCARBOROUGH_GRAPH[homeKey].name}) to roster.`);
});

// --- 4. WEB SERIAL CONNECTION ---
connectBtn.addEventListener("click", async () => {
  if (!("serial" in navigator)) {
    log("ERROR: Web Serial API not supported. Use Chrome or Edge.");
    return;
  }
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });

    const textEncoder = new TextEncoderStream();
    textEncoder.readable.pipeTo(port.writable);
    writer = textEncoder.writable.getWriter();

    log("Port opened. Waiting 2s for Arduino reboot...");
    await new Promise((r) => setTimeout(r, 2000));

    connectBtn.textContent = "Connected (115200 Baud)";
    connectBtn.disabled = true;
    simulateBtn.disabled = false;
    log("Arduino ready!");
  } catch (err) {
    log(`Connection failed: ${err.message}`);
  }
});

async function sendCommand(cmd) {
  if (!writer) return;
  await writer.write(cmd + "\n");
}

// --- 5. SHORTEST PATHFINDER (BFS) ---
function findRoute(startKey, endKey) {
  if (startKey === endKey) return [startKey];
  const queue = [[startKey]];
  const visited = new Set([startKey]);

  while (queue.length > 0) {
    const path = queue.shift();
    const current = path[path.length - 1];
    if (current === endKey) return path;

    for (const neighbor of SCARBOROUGH_GRAPH[current].neighbors) {
      if (!visited.has(neighbor) && SCARBOROUGH_GRAPH[neighbor]) {
        visited.add(neighbor);
        queue.push([...path, neighbor]);
      }
    }
  }
  return [startKey];
}

function formatClock(totalMinutes) {
  const day = Math.floor(totalMinutes / 1440) + 1;
  const minsInDay = totalMinutes % 1440;
  const hh = String(Math.floor(minsInDay / 60)).padStart(2, "0");
  const mm = String(minsInDay % 60).padStart(2, "0");
  return { day, hour: Math.floor(minsInDay / 60), text: `Day ${day} | ${hh}:${mm}` };
}

// --- 6. MULTI-CHARACTER SIMULATION ENGINE ---
simulateBtn.addEventListener("click", () => {
  if (roster.length === 0) {
    log("Add at least one character before starting.");
    return;
  }
  if (loopTimer) clearInterval(loopTimer);

  const speedMs = parseInt(document.getElementById("charSpeed").value, 10);
  const trailLen = parseInt(document.getElementById("trailLength").value, 10);

  // Reset all characters to their homes at 06:00 Day 1
  roster.forEach((c) => {
    c.currentNode = c.homeKey;
    c.activePath = [];
    c.recentHistory = [c.homeKey];
    c.currentActivity = "At home";
    c.lastTriggeredHour = -1;
  });

  let simMinutes = 6 * 60;
  simulateBtn.disabled = true;
  stopBtn.disabled = false;
  log(`Started simulation with ${roster.length} character(s).`);

  loopTimer = setInterval(async () => {
    const clock = formatClock(simMinutes);

    // Frame buffer maps LED index -> { r, g, b } so multiple characters blend cleanly
    const frameBuffer = new Map();

    for (const char of roster) {
      // 1. Check character's schedule for the current hour
      if (clock.hour !== char.lastTriggeredHour) {
        const event = char.schedule.find((e) => e.hour === clock.hour);
        if (event) {
          char.lastTriggeredHour = clock.hour;
          const destKey = event.target === "HOME" ? char.homeKey : event.target;
          char.currentActivity = event.activity;

          if (destKey !== char.currentNode) {
            char.activePath = findRoute(char.currentNode, destKey).slice(1);
            log(`[${clock.text}] ${char.name}: ${char.currentActivity} → ${SCARBOROUGH_GRAPH[destKey].name}`);
          }
        }
      }

      // 2. Advance movement or decay breadcrumb trail
      if (char.activePath.length > 0) {
        char.currentNode = char.activePath.shift();
        char.recentHistory.push(char.currentNode);
        if (char.recentHistory.length > trailLen + 1) {
          char.recentHistory.shift();
        }
      } else if (char.recentHistory.length > 1) {
        char.recentHistory.shift();
      }

      // 3. Accumulate character's pixels into the shared LED frame buffer
      for (let i = 0; i < char.recentHistory.length; i++) {
        const node = SCARBOROUGH_GRAPH[char.recentHistory[i]];
        const dist = char.recentHistory.length - 1 - i;
        const fade = dist === 0 ? 1.0 : Math.max(0.15, 1 - dist / (trailLen + 1));

        const existing = frameBuffer.get(node.led) || { r: 0, g: 0, b: 0 };
        frameBuffer.set(node.led, {
          r: Math.min(255, existing.r + Math.round(char.rgb.r * fade)),
          g: Math.min(255, existing.g + Math.round(char.rgb.g * fade)),
          b: Math.min(255, existing.b + Math.round(char.rgb.b * fade))
        });
      }
    }

    // 4. Push merged frame to Arduino in one clean batch
    await sendCommand("CLEAR");
    for (const [ledIdx, color] of frameBuffer.entries()) {
      await sendCommand(`${ledIdx},${color.r},${color.g},${color.b}`);
    }
    await sendCommand("SHOW");

    statusBanner.textContent = `${clock.text} — ${roster.length} Active Resident(s)`;
    renderRoster();
    simMinutes += 15;
  }, speedMs);
});

stopBtn.addEventListener("click", async () => {
  if (loopTimer) clearInterval(loopTimer);
  loopTimer = null;
  await sendCommand("CLEAR");
  await sendCommand("SHOW");
  simulateBtn.disabled = false;
  stopBtn.disabled = true;
  statusBanner.textContent = "Simulation Stopped";
  log("Simulation stopped and matrix cleared.");
});