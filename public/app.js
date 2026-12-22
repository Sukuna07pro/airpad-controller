const isGithubPages = location.hostname.endsWith("github.io");
const socket = !isGithubPages && window.io
  ? io({ autoConnect: false, reconnection: false })
  : null;

const state = {
  leftX: 0, leftY: 0, rightX: 0, rightY: 0,
  leftTrigger: 0, rightTrigger: 0, buttons: {},
};

const $ = (selector) => document.querySelector(selector);
const sensitivityInput = $("#sensitivity");
const deadZoneInput = $("#deadZone");
const hapticsInput = $("#haptics");
const motionAimInput = $("#motionAim");
const statusDot = $("#statusDot");
const statusText = $("#statusText");
const profileName = $("#profileName");
const profileIcon = $("#profileIcon");
const profileDrawer = $("#profileDrawer");
const settingsDrawer = $("#settingsDrawer");
const editBar = $("#editBar");
const fullscreenButton = $("#fullscreenButton");
const pairingCodeInput = $("#pairingCode");
const connectButton = $("#connectButton");
const toast = $("#toast");
let toastTimeout;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 3600);
}

function syncFullscreenButton() {
  const fullscreen = Boolean(document.fullscreenElement) ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  fullscreenButton.classList.toggle("is-fullscreen", fullscreen);
  fullscreenButton.setAttribute("aria-label", fullscreen ? "Exit fullscreen" : "Enter fullscreen");
  fullscreenButton.title = fullscreen ? "Exit fullscreen" : "Fullscreen";
}

fullscreenButton.addEventListener("click", async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }

  if (document.documentElement.requestFullscreen) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      return;
    } catch {
      showToast("To hide the address bar, use your browser menu to add AirPad to your Home Screen.");
      return;
    }
  }

  if (window.navigator.standalone) {
    showToast("AirPad is already running without browser controls.");
  } else {
    showToast("Use your browser menu to add AirPad to your Home Screen for a clean fullscreen view.");
  }
});

document.addEventListener("fullscreenchange", syncFullscreenButton);
syncFullscreenButton();

function setStatus(connected, message, preview = false) {
  statusText.textContent = message;
  statusDot.className = `status-dot ${connected ? "connected" : preview ? "preview" : "error"}`;
}

if (socket) {
  socket.on("connect", () => {
    connectButton.textContent = "Disconnect phone";
    setStatus(true, "Phone linked — keyboard/mouse mode");
    closeDrawers();
  });
  socket.on("disconnect", () => {
    connectButton.textContent = "Connect phone";
    setStatus(false, "Disconnected");
  });
  socket.on("connect_error", () => setStatus(false, "Pairing failed — check code"));
  socket.on("bridge_status", (status) => setStatus(status.connected, status.message));
  socket.on("haptic", (pattern) => {
    if (hapticsInput.checked && navigator.vibrate) navigator.vibrate(pattern);
  });
  setStatus(false, "Enter PC code in Settings");
} else {
  setStatus(false, isGithubPages ? "UI preview only" : "Offline preview", isGithubPages);
}

connectButton.addEventListener("click", () => {
  if (!socket) {
    showToast("Open AirPad from the PC server address to connect.");
    return;
  }
  if (socket.connected) {
    socket.disconnect();
    return;
  }

  const code = pairingCodeInput.value.trim();
  if (!/^[a-f\d]{8}$/i.test(code)) {
    showToast("Enter the 8-character code shown in the PC server window.");
    pairingCodeInput.focus();
    return;
  }
  socket.auth = { code: code.toLowerCase() };
  setStatus(false, "Connecting to PC");
  socket.connect();
});

function setStick(element, side, clientX, clientY) {
  const rect = element.querySelector(".stick-ring").getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const radius = rect.width * 0.42;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const distance = Math.hypot(dx, dy);

  if (distance > radius) {
    dx = dx / distance * radius;
    dy = dy / distance * radius;
  }

  let x = dx / radius;
  let y = -dy / radius;
  const deadZone = Number(deadZoneInput.value) / 100;
  const magnitude = Math.hypot(x, y);
  if (magnitude < deadZone) {
    x = 0;
    y = 0;
  } else if (magnitude > 0) {
    const scaled = (magnitude - deadZone) / (1 - deadZone);
    x *= scaled / magnitude;
    y *= scaled / magnitude;
  }

  const sensitivity = Number(sensitivityInput.value) / 100;
  x = Math.max(-1, Math.min(1, x * sensitivity));
  y = Math.max(-1, Math.min(1, y * sensitivity));
  element.querySelector(".stick-knob").style.transform =
    `translate(${dx * 0.68}px, ${dy * 0.68}px)`;

  if (side === "left") {
    state.leftX = x;
    state.leftY = y;
  } else {
    state.rightX = x;
    state.rightY = y;
  }
}

function bindStick(element, side) {
  const reset = () => {
    element.querySelector(".stick-knob").style.transform = "translate(0, 0)";
    if (side === "left") {
      state.leftX = 0;
      state.leftY = 0;
    } else {
      state.rightX = 0;
      state.rightY = 0;
    }
  };

  element.addEventListener("pointerdown", (event) => {
    if (document.body.classList.contains("editing")) return;
    element.setPointerCapture(event.pointerId);
    setStick(element, side, event.clientX, event.clientY);
    if (hapticsInput.checked && navigator.vibrate) navigator.vibrate(8);
  });
  element.addEventListener("pointermove", (event) => {
    if (element.hasPointerCapture(event.pointerId) &&
        !document.body.classList.contains("editing")) {
      setStick(element, side, event.clientX, event.clientY);
    }
  });
  element.addEventListener("pointerup", (event) => {
    if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
    reset();
  });
  element.addEventListener("pointercancel", reset);
}

bindStick($("#leftStick"), "left");
bindStick($("#rightStick"), "right");

document.querySelectorAll("[data-button]").forEach((button) => {
  const release = () => {
    state.buttons[button.dataset.button] = false;
    button.classList.remove("active");
  };
  button.addEventListener("pointerdown", (event) => {
    if (document.body.classList.contains("editing")) return;
    button.setPointerCapture(event.pointerId);
    state.buttons[button.dataset.button] = true;
    button.classList.add("active");
    if (hapticsInput.checked && navigator.vibrate) navigator.vibrate(12);
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
});

document.querySelectorAll("[data-trigger]").forEach((trigger) => {
  const isLeft = trigger.dataset.trigger === "LT";
  const release = () => {
    trigger.classList.remove("active");
    if (isLeft) state.leftTrigger = 0;
    else state.rightTrigger = 0;
  };
  trigger.addEventListener("pointerdown", (event) => {
    if (document.body.classList.contains("editing")) return;
    trigger.setPointerCapture(event.pointerId);
    trigger.classList.add("active");
    if (isLeft) state.leftTrigger = 1;
    else state.rightTrigger = 1;
  });
  trigger.addEventListener("pointerup", release);
  trigger.addEventListener("pointercancel", release);
});

function closeDrawers() {
  profileDrawer.classList.remove("open");
  settingsDrawer.classList.remove("open");
  profileDrawer.setAttribute("aria-hidden", "true");
  settingsDrawer.setAttribute("aria-hidden", "true");
}

$("#menuButton").addEventListener("click", () => {
  settingsDrawer.classList.remove("open");
  profileDrawer.classList.toggle("open");
});

$("#settingsButton").addEventListener("click", () => {
  profileDrawer.classList.remove("open");
  settingsDrawer.classList.toggle("open");
});

document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", closeDrawers);
});

const profileConfig = {
  story: { label: "STORY", icon: "◆" },
  fps: { label: "FPS", icon: "◎" },
  racing: { label: "RACING", icon: "≋" },
};

document.querySelectorAll("[data-profile]").forEach((button) => {
  button.addEventListener("click", () => {
    const key = button.dataset.profile;
    const config = profileConfig[key];
    document.querySelectorAll("[data-profile]").forEach((card) => card.classList.remove("active"));
    button.classList.add("active");
    profileName.textContent = config.label;
    profileIcon.textContent = config.icon;
    localStorage.setItem("airpad-profile", key);

    if (key === "racing") {
      $(".left-stick").style.opacity = ".72";
      $(".right-stick").style.opacity = ".72";
    } else {
      $(".left-stick").style.opacity = "1";
      $(".right-stick").style.opacity = "1";
    }
    closeDrawers();
  });
});

function loadProfile() {
  const key = localStorage.getItem("airpad-profile") || "story";
  const config = profileConfig[key] || profileConfig.story;
  profileName.textContent = config.label;
  profileIcon.textContent = config.icon;
  document.querySelectorAll("[data-profile]").forEach((card) => {
    card.classList.toggle("active", card.dataset.profile === key);
  });
  if (key === "racing") {
    $(".left-stick").style.opacity = ".72";
    $(".right-stick").style.opacity = ".72";
  }
}

sensitivityInput.addEventListener("input", () => {
  $("#sensitivityValue").textContent = `${sensitivityInput.value}%`;
  localStorage.setItem("airpad-sensitivity", sensitivityInput.value);
});

deadZoneInput.addEventListener("input", () => {
  $("#deadZoneValue").textContent = `${deadZoneInput.value}%`;
  localStorage.setItem("airpad-deadzone", deadZoneInput.value);
});

$("#resetSettings").addEventListener("click", () => {
  sensitivityInput.value = 100;
  deadZoneInput.value = 10;
  hapticsInput.checked = true;
  motionAimInput.checked = false;
  $("#sensitivityValue").textContent = "100%";
  $("#deadZoneValue").textContent = "10%";
});

motionAimInput.addEventListener("change", async () => {
  if (!motionAimInput.checked) return;
  if (typeof DeviceOrientationEvent !== "undefined" &&
      typeof DeviceOrientationEvent.requestPermission === "function") {
    try {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission !== "granted") motionAimInput.checked = false;
    } catch {
      motionAimInput.checked = false;
    }
  }
});

window.addEventListener("deviceorientation", (event) => {
  if (!motionAimInput.checked || event.gamma == null || event.beta == null) return;
  state.rightX = Math.max(-1, Math.min(1, event.gamma / 25));
  state.rightY = Math.max(-1, Math.min(1, (event.beta - 45) / 25));
});

$("#editLayout").addEventListener("click", () => {
  closeDrawers();
  document.body.classList.add("editing");
  editBar.classList.add("open");
  editBar.setAttribute("aria-hidden", "false");
});

$("#finishEdit").addEventListener("click", () => {
  document.body.classList.remove("editing");
  editBar.classList.remove("open");
  editBar.setAttribute("aria-hidden", "true");
  const positions = {};
  document.querySelectorAll(".rebindable").forEach((element) => {
    positions[element.dataset.control] = element.style.transform || "";
  });
  localStorage.setItem("airpad-layout", JSON.stringify(positions));
});

document.querySelectorAll(".rebindable").forEach((element) => {
  let offsetX = 0;
  let offsetY = 0;
  element.addEventListener("pointerdown", (event) => {
    if (!document.body.classList.contains("editing")) return;
    const rect = element.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;
    element.setPointerCapture(event.pointerId);
    element.classList.add("dragging");
  });
  element.addEventListener("pointermove", (event) => {
    if (!element.classList.contains("dragging")) return;
    const rect = $("#controller").getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width - 50, event.clientX - rect.left - offsetX));
    const y = Math.max(0, Math.min(rect.height - 50, event.clientY - rect.top - offsetY));
    const base = element.getBoundingClientRect();
    const dx = x - (base.left - rect.left);
    const dy = y - (base.top - rect.top);
    element.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  element.addEventListener("pointerup", () => element.classList.remove("dragging"));
  element.addEventListener("pointercancel", () => element.classList.remove("dragging"));
});

try {
  const positions = JSON.parse(localStorage.getItem("airpad-layout") || "{}");
  Object.entries(positions).forEach(([control, transform]) => {
    const element = document.querySelector(`[data-control="${control}"]`);
    if (element && transform) element.style.transform = transform;
  });
} catch {}

const savedSensitivity = localStorage.getItem("airpad-sensitivity");
const savedDeadZone = localStorage.getItem("airpad-deadzone");
if (savedSensitivity) sensitivityInput.value = savedSensitivity;
if (savedDeadZone) deadZoneInput.value = savedDeadZone;
$("#sensitivityValue").textContent = `${sensitivityInput.value}%`;
$("#deadZoneValue").textContent = `${deadZoneInput.value}%`;
loadProfile();

setInterval(() => {
  if (socket && socket.connected) socket.emit("controller_state", state);
}, 16);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
