const selectionScreen = document.querySelector("#selection-screen");
const announcementScreen = document.querySelector("#announcement-screen");
const performanceScreen = document.querySelector("#performance-screen");
const activityTitle = document.querySelector("#activity-title");
const performanceArea = document.querySelector("#performance-area");
const instrumentImage = document.querySelector("#instrument-image");
const sticksImage = document.querySelector("#sticks-image");
const performancePrompt = document.querySelector("#performance-prompt");
const backButton = document.querySelector("#back-button");
const activityCards = document.querySelectorAll(".activity-card");

let audioContext;
let announcementTimeout;
let audioOutput;

function showSelection() {
  window.clearTimeout(announcementTimeout);
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  selectionScreen.hidden = false;
  announcementScreen.hidden = true;
  performanceScreen.hidden = true;
}

function showPerformance(activity) {
  selectionScreen.hidden = true;
  announcementScreen.hidden = true;
  performanceScreen.hidden = false;

  const isDrumming = activity === "drum";
  activityTitle.textContent = isDrumming ? "打鼓" : "舞獅";
  instrumentImage.src = isDrumming ? "2.png" : "4.png";
  instrumentImage.alt = isDrumming ? "兩面鼓" : "色彩繽紛的舞獅";
  sticksImage.hidden = !isDrumming;
  performancePrompt.textContent = isDrumming
    ? "點擊鼓面，敲出節慶的節奏！"
    : "點擊舞獅，欣賞一段舞獅表演！";
}

function announceDrumming() {
  selectionScreen.hidden = true;
  announcementScreen.hidden = false;
  performanceScreen.hidden = true;

  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    showPerformance("drum");
    return;
  }

  const utterance = new SpeechSynthesisUtterance("打鼓");
  utterance.lang = "zh-HK";
  utterance.rate = 0.85;
  utterance.volume = 1;
  const cantoneseVoice = window.speechSynthesis.getVoices().find((voice) =>
    /^(?:yue|zh[-_]HK|zh[-_]Hant[-_]HK)([-_]|$)/i.test(voice.lang),
  );
  if (cantoneseVoice) {
    utterance.voice = cantoneseVoice;
  }

  let hasStarted = false;
  const startActivity = () => {
    if (hasStarted) return;
    hasStarted = true;
    window.clearTimeout(announcementTimeout);
    showPerformance("drum");
  };

  utterance.addEventListener("end", startActivity, { once: true });
  utterance.addEventListener("error", startActivity, { once: true });
  announcementTimeout = window.setTimeout(() => {
    startActivity();
    window.speechSynthesis.cancel();
  }, 6000);
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function selectActivity(activity) {
  for (const card of activityCards) {
    disarmCard(card);
  }
  if (activity === "drum") {
    announceDrumming();
  } else {
    showPerformance("lion");
  }
}

function armCard(card) {
  if (card.classList.contains("is-arming")) return;
  card.classList.add("is-arming");
  card._dwellTimeout = window.setTimeout(() => {
    selectActivity(card.dataset.activity);
  }, 2000);
}

function disarmCard(card) {
  card.classList.remove("is-arming");
  window.clearTimeout(card._dwellTimeout);
}

for (const card of activityCards) {
  card.addEventListener("mouseenter", () => armCard(card));
  card.addEventListener("mouseleave", () => disarmCard(card));
  card.addEventListener("focus", () => armCard(card));
  card.addEventListener("blur", () => disarmCard(card));
  card.addEventListener("click", () => {
    disarmCard(card);
    selectActivity(card.dataset.activity);
  });
}

function getAudioContext() {
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    audioContext = new AudioContextConstructor();
    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 12;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;
    audioOutput = audioContext.createGain();
    audioOutput.gain.value = 1.35;
    audioOutput.connect(compressor);
    compressor.connect(audioContext.destination);
  }
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
  return audioContext;
}

function playDrumSound(context, startTime, pitch = 1) {
  const oscillator = context.createOscillator();
  const body = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(115 * pitch, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(48 * pitch, startTime + 0.22);
  body.gain.setValueAtTime(0.0001, startTime);
  body.gain.exponentialRampToValueAtTime(0.75, startTime + 0.012);
  body.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.3);
  oscillator.connect(body);
  body.connect(audioOutput);
  oscillator.start(startTime);
  oscillator.stop(startTime + 0.31);

  const noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.15), context.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i += 1) {
    noiseData[i] = Math.random() * 2 - 1;
  }
  const noise = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const snap = context.createGain();
  noise.buffer = noiseBuffer;
  filter.type = "lowpass";
  filter.frequency.value = 1400;
  snap.gain.setValueAtTime(0.0001, startTime);
  snap.gain.exponentialRampToValueAtTime(0.32, startTime + 0.008);
  snap.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);
  noise.connect(filter);
  filter.connect(snap);
  snap.connect(audioOutput);
  noise.start(startTime);
  noise.stop(startTime + 0.15);
}

function playPerformanceSound(activity) {
  const context = getAudioContext();
  if (!context) return;

  const beats = activity === "drum"
    ? [0, 0.34, 0.68, 1.02, 1.36, 1.7]
    : [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5];

  beats.forEach((offset, index) => {
    const pitch = activity === "lion" && index % 2 === 1 ? 1.28 : 1;
    playDrumSound(context, context.currentTime + offset, pitch);
  });
}

function animateDrumHit() {
  sticksImage.animate(
    [
      { transform: "translateY(0) rotate(0)" },
      { transform: "translateY(4%) rotate(2deg)", offset: 0.22 },
      { transform: "translateY(0) rotate(0)" },
    ],
    { duration: 260, easing: "ease-out" },
  );
  instrumentImage.animate(
    [{ transform: "scale(1)" }, { transform: "scale(.985)" }, { transform: "scale(1)" }],
    { duration: 180, easing: "ease-out" },
  );
}

function animateLionDance() {
  const duration = 4000;
  instrumentImage.animate(
    [
      { transform: "translate(0, 0) rotate(0) scale(1)", filter: "brightness(1) saturate(1)" },
      { transform: "translate(-2%, -4%) rotate(-6deg) scale(1.07)", filter: "brightness(1.12) saturate(1.25)", offset: 0.16 },
      { transform: "translate(3%, -1%) rotate(6deg) scale(1.04)", filter: "brightness(1.06) saturate(1.15)", offset: 0.33 },
      { transform: "translate(-3%, -3%) rotate(-5deg) scale(1.08)", filter: "brightness(1.14) saturate(1.3)", offset: 0.5 },
      { transform: "translate(2%, 0) rotate(5deg) scale(1.04)", filter: "brightness(1.08) saturate(1.18)", offset: 0.67 },
      { transform: "translate(0, -4%) rotate(-3deg) scale(1.06)", filter: "brightness(1.12) saturate(1.25)", offset: 0.84 },
      { transform: "translate(0, 0) rotate(0) scale(1)", filter: "brightness(1) saturate(1)" },
    ],
    { duration, easing: "ease-in-out" },
  );
  performanceArea.animate(
    [
      { boxShadow: "0 0 0 0 rgb(255 106 54 / 0%)" },
      { boxShadow: "0 0 34px 8px rgb(237 82 40 / 32%)", offset: 0.2 },
      { boxShadow: "0 0 42px 12px rgb(255 201 73 / 30%)", offset: 0.5 },
      { boxShadow: "0 0 34px 8px rgb(237 82 40 / 32%)", offset: 0.8 },
      { boxShadow: "0 0 0 0 rgb(255 106 54 / 0%)" },
    ],
    { duration, easing: "ease-in-out" },
  );
}

performanceArea.addEventListener("click", () => {
  if (performanceScreen.hidden) return;
  const activity = sticksImage.hidden ? "lion" : "drum";
  playPerformanceSound(activity);
  if (activity === "drum") {
    animateDrumHit();
  } else {
    animateLionDance();
  }
});

backButton.addEventListener("click", showSelection);
