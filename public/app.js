import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, connectAuthEmulator, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore, connectFirestoreEmulator, doc, setDoc, collection, addDoc, getDoc, getDocs, query, where, onSnapshot, serverTimestamp, deleteDoc, updateDoc, writeBatch, limit, orderBy, getCountFromServer, startAfter, waitForPendingWrites } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-functions.js";
import {
  completedExerciseSetRows,
  filterScorableSets,
  isCompletedSet,
  isNewPRBeatsCurrent,
  prSetVolume,
} from "./js/setScoring.js";
import { PR_GROUPS, buildPrRecords, daysBetweenKeys } from "./js/prRecords.js";
import { buildProgress } from "./js/progressStats.js";
import {
  applyDraftDateChoice,
  buildDateCorrectionRequest,
  compareSetPerformance,
  countLoggedSets,
  draftHasMeaningfulProgress,
  formatCalendarDate,
  localCalendarDateKey,
  moveListItem,
  moveRoutine,
  parseRoutineImport,
  needsWorkoutDateConfirmation,
  normalizeCachedExerciseSessions,
  previousSetPlaceholder,
  progressStateMessage,
  resolveExerciseSessions,
  resolveNewWorkoutDate,
  selectEmptyStaleDraftIds,
  sortRoutines,
  selectPreviousExerciseSessions,
  workoutExercisesFromRoutine,
  routineExercisesFromWorkout,
  setPlaceholder,
  targetsLine,
} from "./js/workoutSession.js";

const firebaseConfig = { 
  apiKey: "AIzaSyBXKNG9Aoc_a6yRBJYinEl8ec-i_5YwHhI",
  authDomain: "gym-k2.firebaseapp.com",
  projectId: "gym-k2",
  storageBucket: "gym-k2.firebasestorage.app",
  messagingSenderId: "356873632895",
  appId: "1:356873632895:web:e7368bf53ba1ead14c534a" 
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app);
// Local testing only: on localhost with ?emulators=1 the app talks to the Firebase emulators, and
// window.__testSignIn(email, password) signs in a test user (Google sign-in can't run there).
const USE_EMULATORS = ["localhost", "127.0.0.1"].includes(location.hostname) && new URLSearchParams(location.search).has("emulators");
if (USE_EMULATORS) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  window.__testSignIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
}
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const els = {
  activeWorkoutBadge: document.getElementById("activeWorkoutBadge"),
  mobileMenuBtn: document.getElementById("mobileMenuBtn"),
  mobileNavPanel: document.getElementById("mobileNavPanel"),
  aiErrorBanner: document.getElementById("aiErrorBanner"),
  homeView: document.getElementById("homeView"),
  recentView: document.getElementById("recentView"),
  routinesView: document.getElementById("routinesView"),
  userLabel: document.getElementById("userLabel"), signInBtn: document.getElementById("loginBtn"), signOutBtn: document.getElementById("logoutBtn"), searchInput: document.getElementById("searchInput"), searchBtn: document.getElementById("searchBtn"), createCustomExerciseBtn: document.getElementById("createCustomExerciseBtn"), searchResults: document.getElementById("searchResults"), dateInput: document.getElementById("dateInput"), unitSelect: document.getElementById("unitSelect"), startWorkoutBtn: document.getElementById("startWorkoutBtn"), finishWorkoutBtn: document.getElementById("finishWorkoutBtn"), resumeDraftBtn: document.getElementById("resumeDraftBtn"), discardWorkoutBtn: document.getElementById("discardWorkoutBtn"), saveTemplateBtn: document.getElementById("saveTemplateBtn"), updateTemplateBtn: document.getElementById("updateTemplateBtn"), templatesList: document.getElementById("templatesList"), saveStatus: document.getElementById("saveStatus"), workoutExercises: document.getElementById("workoutExercises"), prsList: document.getElementById("prsList"), analyticsContent: document.getElementById("analyticsContent"), recentWorkouts: document.getElementById("recentWorkouts"), recentWorkoutsPreview: document.getElementById("recentWorkoutsPreview"), loadMoreWorkoutsBtn: document.getElementById("loadMoreWorkoutsBtn"),
  workoutModal: document.getElementById("workoutModal"), modalTitle: document.getElementById("modalTitle"), modalContent: document.getElementById("modalContent"), closeModalBtn: document.getElementById("closeModalBtn"),
  toggleTimerBtn: document.getElementById("toggleTimerBtn"), restTimerWidget: document.getElementById("restTimerWidget"), timerDisplay: document.getElementById("timerDisplay"), timerAddBtn: document.getElementById("timerAddBtn"), timerPlayPauseBtn: document.getElementById("timerPlayPauseBtn"), timerStopBtn: document.getElementById("timerStopBtn"), timerCloseBtn: document.getElementById("timerCloseBtn"),
  templateModal: document.getElementById("templateModal"), closeTemplateModalBtn: document.getElementById("closeTemplateModalBtn"), editTemplateName: document.getElementById("editTemplateName"), editTemplateExercises: document.getElementById("editTemplateExercises"), saveTemplateChangesBtn: document.getElementById("saveTemplateChangesBtn"), deleteTemplateModalBtn: document.getElementById("deleteTemplateModalBtn"),
  importRoutinesModal: document.getElementById("importRoutinesModal"), openImportRoutinesBtn: document.getElementById("openImportRoutinesBtn"), closeImportRoutinesBtn: document.getElementById("closeImportRoutinesBtn"), importRoutinesInput: document.getElementById("importRoutinesInput"), importRoutinesError: document.getElementById("importRoutinesError"), importRoutinesPreviewWrap: document.getElementById("importRoutinesPreviewWrap"), importRoutinesPreview: document.getElementById("importRoutinesPreview"), previewImportRoutinesBtn: document.getElementById("previewImportRoutinesBtn"), saveImportRoutinesBtn: document.getElementById("saveImportRoutinesBtn"),
  aiModal: document.getElementById("aiModal"), openAiModalBtn: document.getElementById("openAiModalBtn"), openAiModalBtnRoutines: document.getElementById("openAiModalBtnRoutines"), closeAiModalBtn: document.getElementById("closeAiModalBtn"), aiPromptInput: document.getElementById("aiPromptInput"), generateAiBtn: document.getElementById("generateAiBtn"), aiPreviewWrap: document.getElementById("aiPreviewWrap"), aiPreviewList: document.getElementById("aiPreviewList"), aiPreviewActions: document.getElementById("aiPreviewActions"), applyAiPreviewBtn: document.getElementById("applyAiPreviewBtn"), discardAiPreviewBtn: document.getElementById("discardAiPreviewBtn"),
  workoutNotesWrap: document.getElementById("workoutNotesWrap"), workoutNotesInput: document.getElementById("workoutNotesInput"),
  draftRecoveryDialog: document.getElementById("draftRecoveryDialog"), draftRecoveryText: document.getElementById("draftRecoveryText"), draftRecoveryResume: document.getElementById("draftRecoveryResume"), draftRecoveryDiscard: document.getElementById("draftRecoveryDiscard"),
  workoutDateDialog: document.getElementById("workoutDateDialog"), workoutDateDialogTitle: document.getElementById("workoutDateDialogTitle"), workoutDateDialogText: document.getElementById("workoutDateDialogText"), workoutDateMoveBtn: document.getElementById("workoutDateMoveBtn"), workoutDateKeepBtn: document.getElementById("workoutDateKeepBtn"), workoutDateCancelBtn: document.getElementById("workoutDateCancelBtn"),
  editWorkoutNameBtn: document.getElementById("editWorkoutNameBtn"),
  editWorkoutDateBtn: document.getElementById("editWorkoutDateBtn"),
  removeWorkoutBtn: document.getElementById("removeWorkoutBtn"),
  editWorkoutFocusBtn: document.getElementById("editWorkoutFocusBtn"),
  themeColorInput: document.getElementById("themeColorInput"),
  healthStatus: document.getElementById("healthStatus"),
  healthTokenBtn: document.getElementById("healthTokenBtn"),
  healthSetup: document.getElementById("healthSetup"),
  themeColorValue: document.getElementById("themeColorValue"),
  themePreviewSwatch: document.getElementById("themePreviewSwatch"),
  themeResetBtn: document.getElementById("themeResetBtn"),
};

let currentUser = null; let activeWorkoutRef = null; let autosaveTimer = null; let saveIndicatorTimer = null; let draftRecoveryShownThisSession = false;
let pendingAiRoutine = null;
let dateInputManuallySelected = false;
let workoutDateConfirmation = null;
let pendingWorkoutDateDecision = null;
const LOCAL_DRAFT_KEY_PREFIX = "k2_gym_workout_draft_v1:";
const EXERCISE_PROGRESS_CACHE_KEY_PREFIX = "k2_gym_exercise_progress_v1:";
const AUTOSAVE_DEBOUNCE_MS = 800;
const AI_PROMPT_MAX_LENGTH = 600;
const WORKOUT_FOCUS_OPTIONS = ["Legs", "Chest", "Shoulders", "Back"];
const INTEGRITY_CHECK_COOLDOWN_MS = 12 * 60 * 60 * 1000;
const INTEGRITY_CHECK_KEY_PREFIX = "k2_integrity_check_v1:";
const APP_THEME_STORAGE_KEY = "k2_app_theme_v1";
const DEFAULT_APP_THEME_COLOR = "#34d399";
// Small chevron buttons used to reorder routines and exercises. Each one is a full 40x40 square,
// matching the favorite-star button they usually sit next to exactly (not just close to it).
const MOVE_BTN_CLASS = "w-10 h-10 rounded-md border border-zinc-600 text-zinc-300 hover:bg-zinc-700 flex items-center justify-center text-base transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent";
// routineName, focus, notes — all persisted on the draft document + mirrored in localStorage
const workoutState = { exercises: [], templateId: null, routineName: "Custom Workout", focus: [], notes: "" };
let currentRoute = "home";
let isFinishingWorkout = false;
let isDiscardingWorkout = false;
const exerciseProgressCache = new Map();
// Shared newest-first pages of finalized workouts used to build per-exercise history (see loadFinalHistoryPage).
let finalHistoryPages = { uid: null, pages: [] };
const exerciseProgressLoadsStarted = new WeakSet();

function routeFromHash() {
  const hash = String(window.location.hash || "").replace(/^#/, "").toLowerCase();
  if (hash === "recent") return "recent";
  if (hash === "routines") return "routines";
  return "home";
}

function setRouteView(route) {
  currentRoute = route;
  els.homeView?.classList.toggle("hidden", route !== "home");
  els.recentView?.classList.toggle("hidden", route !== "recent");
  els.routinesView?.classList.toggle("hidden", route !== "routines");
  if (route === "recent" && currentUser) {
    ensureRecentWorkoutsPageLoaded().catch((e) => {
      console.error("Recent workouts route load failed", e);
      renderRecentWorkoutsError("Could not load workouts.");
    });
  }
  if (route === "routines" && currentUser) {
    loadTemplates().catch((e) => console.error("Routines route load failed", e));
  }
}

function handleRouteChange() {
  setRouteView(routeFromHash());
}

window.addEventListener("hashchange", handleRouteChange);
handleRouteChange();

function normalizeThemeHex(value) {
  const hex = String(value || "").trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : DEFAULT_APP_THEME_COLOR;
}

function hexToRgb(hex) {
  const normalized = normalizeThemeHex(hex).slice(1);
  return {
    r: parseInt(normalized.slice(0, 2), 16),
    g: parseInt(normalized.slice(2, 4), 16),
    b: parseInt(normalized.slice(4, 6), 16),
  };
}

function mixHex(baseHex, targetHex, weight) {
  const base = hexToRgb(baseHex);
  const target = hexToRgb(targetHex);
  const blend = (from, to) => Math.round(from + (to - from) * weight);
  const parts = [blend(base.r, target.r), blend(base.g, target.g), blend(base.b, target.b)]
    .map((part) => part.toString(16).padStart(2, "0"));
  return `#${parts.join("")}`;
}

function applyThemeColor(themeColor) {
  const accent = normalizeThemeHex(themeColor);
  const { r, g, b } = hexToRgb(accent);
  const root = document.documentElement;
  root.style.setProperty("--app-accent", accent);
  root.style.setProperty("--app-accent-hover", mixHex(accent, "#ffffff", 0.12));
  root.style.setProperty("--app-accent-soft-bg", `rgba(${r}, ${g}, ${b}, 0.14)`);
  root.style.setProperty("--app-accent-soft-bg-strong", `rgba(${r}, ${g}, ${b}, 0.24)`);
  root.style.setProperty("--app-accent-soft-border", `rgba(${r}, ${g}, ${b}, 0.45)`);
  root.style.setProperty("--app-accent-shadow", `rgba(${r}, ${g}, ${b}, 0.22)`);
  root.style.setProperty("--app-accent-text-hover", mixHex(accent, "#ffffff", 0.22));
  root.style.setProperty("--app-accent-ring", `rgba(${r}, ${g}, ${b}, 0.34)`);
  root.dataset.appThemeColor = accent;
  return accent;
}

function getStoredThemeColor() {
  try {
    return normalizeThemeHex(localStorage.getItem(APP_THEME_STORAGE_KEY));
  } catch (_) {
    return DEFAULT_APP_THEME_COLOR;
  }
}

function persistThemeColor(themeColor) {
  const accent = applyThemeColor(themeColor);
  try {
    localStorage.setItem(APP_THEME_STORAGE_KEY, accent);
  } catch (_) {
    // Ignore storage failures and still keep the current page themed.
  }
  return accent;
}

function updateThemeSettingsUi() {
  const accent = getStoredThemeColor();
  if (els.themeColorInput) els.themeColorInput.value = accent;
  if (els.themeColorValue) els.themeColorValue.textContent = accent.toUpperCase();
  if (els.themePreviewSwatch) els.themePreviewSwatch.style.backgroundColor = accent;
  document.querySelectorAll("[data-theme-color]").forEach((button) => {
    const isActive = normalizeThemeHex(button.dataset.themeColor) === accent;
    button.classList.toggle("is-active", isActive);
  });
}

function initThemeSettingsPage() {
  if (!els.themeColorInput) return;
  updateThemeSettingsUi();
  els.themeColorInput.addEventListener("input", (event) => {
    const accent = persistThemeColor(event.target.value);
    if (els.themeColorValue) els.themeColorValue.textContent = accent.toUpperCase();
    if (els.themePreviewSwatch) els.themePreviewSwatch.style.backgroundColor = accent;
    updateThemeSettingsUi();
  });
  document.querySelectorAll("[data-theme-color]").forEach((button) => {
    button.addEventListener("click", () => {
      persistThemeColor(button.dataset.themeColor);
      updateThemeSettingsUi();
    });
  });
  els.themeResetBtn?.addEventListener("click", () => {
    persistThemeColor(DEFAULT_APP_THEME_COLOR);
    updateThemeSettingsUi();
  });
}

applyThemeColor(getStoredThemeColor());

// NEW: Helper to safely format dates in your local timezone, ignoring UTC
function toLocalISODate(d) {
  return localCalendarDateKey(d);
}

function todayISO() { 
  return toLocalISODate(new Date()); 
}
if (els.dateInput) els.dateInput.value = todayISO();

function selectedWorkoutDate() {
  return els.dateInput?.value || todayISO();
}

function setWorkoutDateInput(dateKey, options = {}) {
  if (els.dateInput && dateKey) els.dateInput.value = dateKey;
  dateInputManuallySelected = options.manuallySelected === true;
}

function markWorkoutDateConfirmed(selectedDate, currentDate = todayISO()) {
  workoutDateConfirmation = {
    workoutId: activeWorkoutRef?.id || null,
    selectedDate,
    currentDate,
  };
}

function clearWorkoutDateConfirmation() {
  workoutDateConfirmation = null;
}

function dateConfirmationNeeded(selectedDate = selectedWorkoutDate(), currentDate = todayISO()) {
  return needsWorkoutDateConfirmation({
    selectedDate,
    currentDate,
    confirmedSelectedDate: workoutDateConfirmation?.workoutId === activeWorkoutRef?.id
      ? workoutDateConfirmation.selectedDate
      : null,
    confirmedCurrentDate: workoutDateConfirmation?.workoutId === activeWorkoutRef?.id
      ? workoutDateConfirmation.currentDate
      : null,
  });
}

function resolveDateForNewWorkout() {
  const date = resolveNewWorkoutDate({
    selectedDate: els.dateInput?.value,
    manuallySelected: dateInputManuallySelected,
    now: new Date(),
  });
  setWorkoutDateInput(date, { manuallySelected: dateInputManuallySelected });
  clearWorkoutDateConfirmation();
  return date;
}

function requestWorkoutDateDecision(selectedDate, currentDate, reason = "resume") {
  if (selectedDate === currentDate) return Promise.resolve("keep");
  if (pendingWorkoutDateDecision) return pendingWorkoutDateDecision;
  const originalLabel = formatCalendarDate(selectedDate);
  const currentLabel = formatCalendarDate(currentDate);
  if (!els.workoutDateDialog) {
    if (confirm(`This workout is dated ${originalLabel}. Move it to ${currentLabel}?`)) return Promise.resolve("move");
    if (confirm(`Keep this workout on ${originalLabel}? Select Cancel to leave the draft unchanged.`)) return Promise.resolve("keep");
    return Promise.resolve("cancel");
  }

  if (els.workoutDateDialogTitle) {
    els.workoutDateDialogTitle.textContent = reason === "resume" ? "Choose workout date" : "Confirm workout date";
  }
  if (els.workoutDateDialogText) {
    els.workoutDateDialogText.textContent = reason === "resume"
      ? `This unfinished workout is dated ${originalLabel}. Your current local date is ${currentLabel}. Choose the intended calendar date before continuing.`
      : `This workout is dated ${originalLabel}, but your current local date is ${currentLabel}. Confirm the intended calendar date before saving.`;
  }
  if (els.workoutDateMoveBtn) els.workoutDateMoveBtn.textContent = "Move workout to today";
  if (els.workoutDateKeepBtn) els.workoutDateKeepBtn.textContent = `Keep ${formatCalendarDate(selectedDate, { includeYear: false })}`;

  pendingWorkoutDateDecision = new Promise((resolve) => {
    const finish = (choice) => {
      els.workoutDateMoveBtn?.removeEventListener("click", move);
      els.workoutDateKeepBtn?.removeEventListener("click", keep);
      els.workoutDateCancelBtn?.removeEventListener("click", cancel);
      els.workoutDateDialog?.removeEventListener("cancel", cancelEvent);
      if (els.workoutDateDialog?.open) els.workoutDateDialog.close();
      pendingWorkoutDateDecision = null;
      resolve(choice);
    };
    const move = () => finish("move");
    const keep = () => finish("keep");
    const cancel = () => finish("cancel");
    const cancelEvent = (event) => { event.preventDefault(); finish("cancel"); };
    els.workoutDateMoveBtn?.addEventListener("click", move);
    els.workoutDateKeepBtn?.addEventListener("click", keep);
    els.workoutDateCancelBtn?.addEventListener("click", cancel);
    els.workoutDateDialog?.addEventListener("cancel", cancelEvent);
    els.workoutDateDialog.showModal();
  });
  return pendingWorkoutDateDecision;
}

async function persistActiveWorkoutDateOnly(dateKey) {
  if (!activeWorkoutRef || !currentUser) return;
  setWorkoutDateInput(dateKey, { manuallySelected: true });
  writeLocalDraftSnapshot();
  try {
    await updateDoc(activeWorkoutRef, { date: dateKey, dateKey });
    setSaveIndicator("Workout date updated", "saved", 2200);
  } catch (error) {
    console.warn("Workout date update will retry with draft sync", error);
    setSaveIndicator("Offline — date choice saved on this device", "offline", 0);
  }
}

async function confirmActiveWorkoutDate(reason = "finalize") {
  if (!activeWorkoutRef) return false;
  const selectedDate = selectedWorkoutDate();
  const currentDate = todayISO();
  if (!dateConfirmationNeeded(selectedDate, currentDate)) return true;
  const choice = await requestWorkoutDateDecision(selectedDate, currentDate, reason);
  if (choice === "cancel") return false;
  const chosenDate = choice === "move" ? currentDate : selectedDate;
  if (choice === "move") await persistActiveWorkoutDateOnly(chosenDate);
  markWorkoutDateConfirmed(chosenDate, currentDate);
  return true;
}

async function recheckWorkoutDateAfterReturn() {
  const currentDate = todayISO();
  if (!activeWorkoutRef) {
    if (!dateInputManuallySelected && els.dateInput?.value !== currentDate) {
      setWorkoutDateInput(currentDate, { manuallySelected: false });
    }
    return;
  }
  if (dateConfirmationNeeded(selectedWorkoutDate(), currentDate)) {
    await confirmActiveWorkoutDate("focus");
  }
}

function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m])); }
function formatTimeDisplay(ms) { return !ms ? "" : new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
function setStatus(msg, type = "info") {
  if (!els.saveStatus) return;
  els.saveStatus.innerHTML = `<span class="${type === 'error' ? 'text-red-400' : 'text-emerald-400'}">${escapeHtml(msg)}</span>`;
  window.setTimeout(() => { els.saveStatus.innerHTML = ""; }, type === "error" ? 8000 : 3000);
}

function setFinishButtonState({ disabled = false, label = "Finish & Save" } = {}) {
  if (!els.finishWorkoutBtn) return;
  els.finishWorkoutBtn.disabled = disabled;
  els.finishWorkoutBtn.textContent = label;
}

/** Autosave line next to timer: supports saving / saved / offline (offline stays until next success). */
function setSaveIndicator(msg, kind = "saved", clearAfterMs = 2200) {
  if (!els.saveStatus) return;
  if (saveIndicatorTimer) { clearTimeout(saveIndicatorTimer); saveIndicatorTimer = null; }
  const cls = kind === "error" ? "text-red-400" : kind === "offline" ? "text-orange-400" : kind === "saving" ? "text-amber-300" : "text-emerald-400";
  els.saveStatus.innerHTML = `<span class="${cls}">${escapeHtml(msg)}</span>`;
  if (clearAfterMs > 0 && kind !== "offline") saveIndicatorTimer = setTimeout(() => { els.saveStatus.innerHTML = ""; }, clearAfterMs);
}

function setActiveBadge() {
  if (els.activeWorkoutBadge) { els.activeWorkoutBadge.classList.toggle("hidden", !activeWorkoutRef); els.activeWorkoutBadge.textContent = activeWorkoutRef ? "IN PROGRESS" : ""; }
  if (els.saveTemplateBtn) els.saveTemplateBtn.classList.toggle("hidden", !activeWorkoutRef);
  if (els.discardWorkoutBtn) els.discardWorkoutBtn.classList.toggle("hidden", !activeWorkoutRef);
  if (els.updateTemplateBtn) els.updateTemplateBtn.classList.toggle("hidden", !(activeWorkoutRef && workoutState.templateId));
  els.workoutNotesWrap?.classList.toggle("hidden", !activeWorkoutRef);
}

function setAuthUI() {
  const signedIn = !!currentUser;
  els.signInBtn?.classList.toggle("hidden", signedIn);
  els.signOutBtn?.classList.toggle("hidden", !signedIn);
  if (els.startWorkoutBtn) els.startWorkoutBtn.disabled = !signedIn || !!activeWorkoutRef;
  if (els.finishWorkoutBtn) els.finishWorkoutBtn.disabled = isFinishingWorkout || !signedIn || !activeWorkoutRef;
}

function syncFocusUI() {
  document.querySelectorAll('input[name="workoutFocus"]').forEach(cb => { cb.checked = workoutState.focus.includes(cb.value); });
}

function resetWorkoutState(options = {}) {
  const clearLocal = options.clearLocal !== false;
  if (clearLocal) clearLocalDraft();
  activeWorkoutRef = null;
  workoutState.exercises = [];
  workoutState.templateId = null;
  workoutState.routineName = "Custom Workout";
  workoutState.focus = [];
  workoutState.notes = "";
  clearWorkoutDateConfirmation();
  dateInputManuallySelected = false;
  setWorkoutDateInput(todayISO(), { manuallySelected: false });
  if (els.workoutNotesInput) els.workoutNotesInput.value = "";
  syncFocusUI();
  if (els.resumeDraftBtn) els.resumeDraftBtn.disabled = true;
  setActiveBadge();
  renderWorkoutBuilder();
}

// ==================== DRAFT & AUTOSAVE (Firestore + localStorage) ====================
function localDraftStorageKey(uid) {
  return uid ? `${LOCAL_DRAFT_KEY_PREFIX}${uid}` : null;
}

function clearLocalDraftForUid(uid) {
  const k = localDraftStorageKey(uid);
  if (!k) return;
  try { localStorage.removeItem(k); } catch (_) { /* quota / private mode */ }
}

function clearLocalDraft() {
  clearLocalDraftForUid(currentUser?.uid);
}

function integrityCheckStorageKey(uid) {
  return uid ? `${INTEGRITY_CHECK_KEY_PREFIX}${uid}` : null;
}

function markIntegrityCheckRun(uid) {
  const key = integrityCheckStorageKey(uid);
  if (!key) return;
  try { localStorage.setItem(key, String(Date.now())); } catch (_) { /* storage unavailable */ }
}

function shouldRunIntegrityCheck(uid) {
  const key = integrityCheckStorageKey(uid);
  if (!key) return false;
  try {
    const last = Number(localStorage.getItem(key) || 0);
    return !last || (Date.now() - last) >= INTEGRITY_CHECK_COOLDOWN_MS;
  } catch (_) {
    return true;
  }
}

async function runIntegrityCheckIfDue(force = false) {
  if (!currentUser) return null;
  if (!force && !shouldRunIntegrityCheck(currentUser.uid)) return null;
  try {
    const runWorkoutIntegrityCheck = httpsCallable(functions, "runWorkoutIntegrityCheck");
    const response = await runWorkoutIntegrityCheck({});
    markIntegrityCheckRun(currentUser.uid);
    return response?.data?.report || null;
  } catch (e) {
    console.warn("Integrity check failed", e);
    return null;
  }
}

/** Snapshot for local backup (same device, survives refresh / offline). */
function buildLocalDraftSnapshot() {
  if (!activeWorkoutRef || !currentUser) return null;
  return {
    workoutId: activeWorkoutRef.id,
    updatedAtMs: Date.now(),
    exercises: workoutState.exercises.map(({ progress: _progress, ...exercise }) =>
      JSON.parse(JSON.stringify(exercise))
    ),
    routineName: workoutState.routineName,
    focus: [...workoutState.focus],
    templateId: workoutState.templateId,
    date: selectedWorkoutDate(),
    dateKey: selectedWorkoutDate(),
    unit: els.unitSelect?.value || "lb",
    notes: workoutState.notes || "",
  };
}

function writeLocalDraftSnapshot() {
  const k = localDraftStorageKey(currentUser?.uid);
  if (!k || !activeWorkoutRef) return;
  try {
    localStorage.setItem(k, JSON.stringify(buildLocalDraftSnapshot()));
  } catch (_) { /* quota */ }
}

function readLocalDraftSnapshot() {
  const k = localDraftStorageKey(currentUser?.uid);
  if (!k) return null;
  try {
    const raw = localStorage.getItem(k);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

async function fetchSortedDraftWorkouts() {
  if (!currentUser) return [];
  const q = query(collection(db, "users", currentUser.uid, "workouts"), where("status", "==", "draft"));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
}

/** Creates a new draft document in Firestore (empty or with exercises); returns the DocumentReference. */
async function createWorkoutDraftInFirestore(initial = {}) {
  const intendedDate = initial.dateKey ?? initial.date ?? selectedWorkoutDate();
  const payload = {
    date: intendedDate,
    dateKey: intendedDate,
    unit: initial.unit ?? els.unitSelect?.value ?? "lb",
    exercises: initial.exercises ?? [],
    routineName: initial.routineName ?? "Custom Workout",
    focus: initial.focus ?? [],
    templateId: initial.templateId ?? null,
    notes: initial.notes ?? "",
  };
  try {
    const createWorkoutDraft = httpsCallable(functions, "createWorkoutDraft");
    const response = await createWorkoutDraft(payload);
    const workoutId = response?.data?.workoutId;
    if (!workoutId) throw new Error("Draft creation did not return a workout id.");
    return doc(db, "users", currentUser.uid, "workouts", workoutId);
  } catch (e) {
    const code = String(e?.code || "");
    const message = String(e?.message || "");
    const shouldFallback =
      code === "functions/not-found" ||
      code === "functions/unimplemented" ||
      code === "functions/internal" ||
      /createworkoutdraft/i.test(message) ||
      /not found/i.test(message) ||
      /unimplemented/i.test(message);
    if (!shouldFallback) throw e;
    console.warn("Falling back to client-side draft creation", { code, message });
    const docRef = await addDoc(collection(db, "users", currentUser.uid, "workouts"), {
      status: "draft",
      ...payload,
      startedAt: serverTimestamp(),
      updatedAtMs: Date.now(),
      finalizationId: null,
      finalizedAtMs: null,
      finalizedByUid: null,
      archivedAtMs: null,
      archivedByUid: null,
    });
    return doc(db, "users", currentUser.uid, "workouts", docRef.id);
  }
}

function sanitizeDraftExercisesForStorage(exercises) {
  return (Array.isArray(exercises) ? exercises : []).slice(0, 50).map((exercise, exerciseIndex) => ({
    exerciseId: String(exercise?.exerciseId || "").slice(0, 120),
    name: String(exercise?.name || "Exercise").slice(0, 120),
    exerciseNote: String(exercise?.exerciseNote || "").slice(0, 500),
    sets: (Array.isArray(exercise?.sets) ? exercise.sets : []).slice(0, 25).map((set) => ({
      weight: set?.weight == null ? "" : String(set.weight).slice(0, 24),
      reps: set?.reps == null ? "" : String(set.reps).slice(0, 24),
      rpe: set?.rpe == null ? "" : String(set.rpe).slice(0, 24),
    })),
    addedAt: Number(exercise?.addedAt) || (Date.now() + exerciseIndex),
    firstEditTime: Number(exercise?.firstEditTime) || null,
    lastEditTime: Number(exercise?.lastEditTime) || null,
  })).filter((exercise) => exercise.exerciseId);
}

/** Persists local snapshot first, then Firestore. On network failure, local copy still has latest edits. */
async function saveWorkoutDraft() {
  // Never write status:"draft" while finishing: a late draft write landing after finalizeWorkout
  // would turn the saved workout back into a draft (and re-trigger the resume prompt).
  if (!activeWorkoutRef || !currentUser || isFinishingWorkout || isDiscardingWorkout) return;
  const draftRef = activeWorkoutRef;
  writeLocalDraftSnapshot();
  setSaveIndicator("Saving…", "saving", 0);
  const payload = {
    status: "draft",
    exercises: sanitizeDraftExercisesForStorage(workoutState.exercises),
    routineName: workoutState.routineName,
    focus: workoutState.focus,
    templateId: workoutState.templateId,
    date: selectedWorkoutDate(),
    dateKey: selectedWorkoutDate(),
    unit: els.unitSelect?.value || "lb",
    notes: workoutState.notes || "",
    updatedAtMs: Date.now(),
  };
  try {
    await setDoc(draftRef, payload, { merge: true });
    if (activeWorkoutRef === draftRef) setSaveIndicator("Saved", "saved", 2200);
  } catch (e) {
    console.error("Draft cloud save failed", e);
    // The workout was finished or replaced while this write was in flight; the error is moot.
    if (activeWorkoutRef !== draftRef) return;
    const code = String(e?.code || "");
    if (code === "permission-denied" || code === "functions/permission-denied") {
      setSaveIndicator("Save failed — permission denied", "error", 5000);
      return;
    }
    if (code === "invalid-argument") {
      setSaveIndicator("Save failed — invalid workout data", "error", 5000);
      return;
    }
    setSaveIndicator("Offline — draft saved on this device; will sync when you are back online", "offline", 0);
  }
}

function scheduleAutosave() {
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => { saveWorkoutDraft().catch(() => {}); }, AUTOSAVE_DEBOUNCE_MS);
}

/** Apply in-memory state + UI from a draft row (Firestore shape). Re-merges local backup after cloud read so offline edits win when newer. */
async function loadWorkoutDraft(draftRow, options = {}) {
  if (!currentUser || !draftRow?.id) return;
  const snap = await getDoc(doc(db, "users", currentUser.uid, "workouts", draftRow.id));
  if (!snap.exists() || snap.data().status !== "draft") {
    setStatus("Draft no longer available.", "error");
    clearLocalDraft();
    await updateResumeDraftButtonState();
    return;
  }
  const cloud = { id: snap.id, ...snap.data() };
  const d = mergeLocalDraftIfNewer(cloud, readLocalDraftSnapshot());
  activeWorkoutRef = doc(db, "users", currentUser.uid, "workouts", d.id);
  workoutState.exercises = normalizeWorkoutExercisesArray(d.exercises);
  workoutState.templateId = d.templateId || null;
  workoutState.routineName = d.routineName || "Custom Workout";
  workoutState.focus = d.focus || [];
  workoutState.notes = d.notes || "";
  const restoredDate = options.dateOverride || d.dateKey || d.date || todayISO();
  setWorkoutDateInput(restoredDate, { manuallySelected: true });
  if (options.confirmedCurrentDate) markWorkoutDateConfirmed(restoredDate, options.confirmedCurrentDate);
  if (els.unitSelect) els.unitSelect.value = d.unit || "lb";
  if (els.workoutNotesInput) els.workoutNotesInput.value = workoutState.notes;
  syncFocusUI();
  setActiveBadge();
  setAuthUI();
  renderWorkoutBuilder();
  if (options.dateChoice === "move") await persistActiveWorkoutDateOnly(restoredDate);
  else await saveWorkoutDraft();
  await updateResumeDraftButtonState();
  setStatus("Workout resumed", "info");
}

/** Merge Firestore draft with newer local snapshot when IDs match (e.g. offline edits). */
function mergeLocalDraftIfNewer(cloudDraft, localSnap) {
  if (!localSnap || localSnap.workoutId !== cloudDraft.id) return cloudDraft;
  if ((localSnap.updatedAtMs || 0) <= (cloudDraft.updatedAtMs || 0)) return cloudDraft;
  return {
    ...cloudDraft,
    exercises: normalizeWorkoutExercisesArray(localSnap.exercises),
    routineName: localSnap.routineName,
    focus: localSnap.focus,
    templateId: localSnap.templateId,
    notes: localSnap.notes,
    date: localSnap.date,
    dateKey: localSnap.dateKey || localSnap.date,
    unit: localSnap.unit,
    updatedAtMs: localSnap.updatedAtMs,
  };
}

/** The newest unfinished draft (merged with a newer local backup) and how many unfinished drafts exist. */
async function resolveUnfinishedDrafts() {
  const cloudList = await fetchSortedDraftWorkouts();
  const localSnap = readLocalDraftSnapshot();
  const meaningfulCloudList = cloudList.filter(draftHasMeaningfulProgress);
  const meaningfulLocalSnap = draftHasMeaningfulProgress(localSnap) ? localSnap : null;
  if (meaningfulCloudList.length === 0) {
    if (!meaningfulLocalSnap?.workoutId) return { best: null, count: 0 };
    const s = await getDoc(doc(db, "users", currentUser.uid, "workouts", localSnap.workoutId));
    if (!s.exists() || s.data().status !== "draft") {
      clearLocalDraft();
      return { best: null, count: 0 };
    }
    return { best: mergeLocalDraftIfNewer({ id: s.id, ...s.data() }, meaningfulLocalSnap), count: 1 };
  }
  let best = meaningfulCloudList[0];
  best = mergeLocalDraftIfNewer(best, meaningfulLocalSnap);
  if (!draftHasMeaningfulProgress(best)) return { best: null, count: 0 };
  return { best, count: meaningfulCloudList.length };
}

async function resolveDraftRowForResume() {
  return (await resolveUnfinishedDrafts()).best;
}

/**
 * Deletes drafts that hold nothing the user authored (started, then abandoned) so they stop piling up.
 * Never touches a draft with exercises, notes, focus or a routine, and skips recent ones and the active workout.
 */
async function purgeEmptyStaleDrafts() {
  if (!currentUser) return 0;
  const uid = currentUser.uid;
  const ids = selectEmptyStaleDraftIds(await fetchSortedDraftWorkouts(), { activeId: activeWorkoutRef?.id || null });
  await Promise.all(ids.map((id) =>
    deleteDoc(doc(db, "users", uid, "workouts", id)).catch((e) => console.warn("Could not remove empty draft", id, e))
  ));
  return ids.length;
}

async function updateResumeDraftButtonState() {
  if (!els.resumeDraftBtn) return;
  if (!currentUser) {
    els.resumeDraftBtn.disabled = true;
    return;
  }
  if (activeWorkoutRef) {
    els.resumeDraftBtn.disabled = true;
    return;
  }
  try {
    const row = await resolveDraftRowForResume();
    els.resumeDraftBtn.disabled = !row;
  } catch (_) {
    els.resumeDraftBtn.disabled = true;
  }
}

/** Delete only the targeted draft workout doc and clear the matching local backup. */
async function discardWorkoutDraft(workoutId = activeWorkoutRef?.id || null) {
  if (!currentUser || !workoutId) return;
  if (activeWorkoutRef?.id === workoutId) {
    // Stop pending or late autosaves from re-creating the document while it is being deleted.
    isDiscardingWorkout = true;
    if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
  }
  try {
    await deleteDoc(doc(db, "users", currentUser.uid, "workouts", workoutId));
    const localSnap = readLocalDraftSnapshot();
    if (localSnap?.workoutId === workoutId) clearLocalDraft();
    if (activeWorkoutRef?.id === workoutId) {
      resetWorkoutState({ clearLocal: false });
      setAuthUI();
      setSaveIndicator("", "saved", 1);
    }
  } finally {
    isDiscardingWorkout = false;
  }
  setStatus("Draft discarded", "info");
}

/** Finish: same document becomes `final` — no duplicate completed rows. */
async function completeWorkoutFromDraft() {
  if (isFinishingWorkout || isDiscardingWorkout) return;
  if (!currentUser) {
    setStatus("Sign in before saving a workout.", "error");
    return;
  }
  if (!activeWorkoutRef) {
    setStatus("Start or resume a workout before finishing.", "error");
    return;
  }
  if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
  const finalExercises = [];
  workoutState.exercises.forEach((ex) => {
    const validSets = ex.sets.filter((s) => {
      const r = parseInt(String(s.reps ?? ""), 10) || 0;
      const w = String(s.weight ?? "").trim();
      return r > 0 || w !== "";
    });
    if (validSets.length > 0) {
      const { progress: _progress, ...finalExercise } = ex;
      finalExercises.push({ ...finalExercise, sets: validSets });
    }
  });
  if (finalExercises.length === 0) {
    return setStatus("Add reps (or weight + reps) to at least one set to finish.", "error");
  }
  finalExercises.sort((a, b) => {
    const timeA = a.firstEditTime || a.addedAt || 0;
    const timeB = b.firstEditTime || b.addedAt || 0;
    return timeA - timeB;
  });
  setFinishButtonState({ disabled: true, label: "Saving..." });
  setStatus("Finishing...", "info");
  isFinishingWorkout = true;
  try {
    if (!await confirmActiveWorkoutDate("finalize")) {
      setStatus("Workout not saved. Your draft is preserved.", "info");
      return;
    }
    writeLocalDraftSnapshot();
    // Let any autosave already sent reach the server before finalizing so it cannot land afterwards.
    // Bounded: offline, pending writes never ack and finalize will fail on its own anyway.
    await Promise.race([waitForPendingWrites(db), new Promise((resolve) => setTimeout(resolve, 5000))]).catch(() => {});
    const finalizedDate = selectedWorkoutDate();
    const finalizeWorkout = httpsCallable(functions, "finalizeWorkout");
    const finalizationId = `${activeWorkoutRef.id}_${Date.now()}`;
    const response = await finalizeWorkout({
      workoutId: activeWorkoutRef.id,
      finalizationId,
      exercises: finalExercises,
      routineName: workoutState.routineName,
      focus: workoutState.focus,
      date: finalizedDate,
      dateKey: finalizedDate,
      unit: els.unitSelect?.value || "lb",
      notes: workoutState.notes || "",
      templateId: workoutState.templateId,
    });
    if (!response?.data?.ok) throw new Error("Finalize did not return success.");
    invalidateFinalSetsCache(finalExercises.map((exercise) => exercise.exerciseId));
    resetWorkoutAnalyticsCaches();
    clearLocalDraft();
    resetWorkoutState({ clearLocal: false });
    const savedDate = response.data.workoutDate || finalizedDate;
    const verificationWarning = String(response?.data?.verificationWarning || "").trim();
    setStatus(
      verificationWarning
        ? `Workout saved for ${savedDate}. Verification warning recorded.`
        : `Workout verified and saved for ${savedDate}.`,
      "info"
    );
    setAuthUI();
    updateResumeDraftButtonState().catch(() => {});
    loadAnalytics().catch(() => {});
    loadProgressPage().catch(() => {});
    refreshRecentWorkoutsPage({ reset: true, renderLoading: false }).catch(() => {});
    scheduleAnalyticsRefresh();
  } catch (e) {
    console.error("Finish workout failed", e);
    const code = String(e?.code || "").replace(/^functions\//, "");
    const message = String(e?.message || "").trim();
    if (code === "failed-precondition" && /already finalized/i.test(message)) {
      // An earlier attempt went through but its response was lost. The workout is saved; drop the
      // stale draft state so it is not autosaved back to draft or offered for resume.
      clearLocalDraft();
      resetWorkoutState({ clearLocal: false });
      resetWorkoutAnalyticsCaches();
      setStatus("This workout was already saved by an earlier attempt.", "info");
      refreshRecentWorkoutsPage({ reset: true, renderLoading: false }).catch(() => {});
      loadAnalytics().catch(() => {});
      return;
    }
    setStatus(message || (code ? `Finish failed: ${code}` : "Finish failed"), "error");
  } finally {
    isFinishingWorkout = false;
    setFinishButtonState({ disabled: false, label: "Finish & Save" });
    setAuthUI();
  }
}

async function resumeLatestDraft() {
  if (!currentUser) return;
  try {
    els.draftRecoveryDialog?.close();
    const row = await resolveDraftRowForResume();
    if (!row) { setStatus("No draft to resume.", "error"); return; }
    const originalDate = row.dateKey || row.date || todayISO();
    const currentDate = todayISO();
    let choice = "keep";
    if (originalDate !== currentDate) choice = await requestWorkoutDateDecision(originalDate, currentDate, "resume");
    const resolution = applyDraftDateChoice(row, choice, currentDate);
    if (resolution.cancelled) {
      setStatus("Draft preserved. Resume it when you are ready.", "info");
      return;
    }
    await loadWorkoutDraft(resolution.draft, {
      dateOverride: resolution.selectedDate,
      dateChoice: choice,
      confirmedCurrentDate: currentDate,
    });
  } catch (e) {
    console.error(e);
    setStatus("Failed to resume draft", "error");
  }
}

function showDraftRecoveryDialog(row, count = 1, intro = "") {
  draftRecoveryShownThisSession = true;
  const localSnap = readLocalDraftSnapshot();
  const parts = [];
  if (intro) parts.push(intro);
  if (count > 1) parts.push(`You have ${count} unfinished workouts. This is the most recent.`);
  parts.push(`Last saved: ${new Date(row.updatedAtMs || Date.now()).toLocaleString()}`);
  parts.push(`Workout date: ${formatCalendarDate(row.dateKey || row.date)}.`);
  parts.push(`${(row.exercises || []).length} exercise(s), ${countLoggedSets(row.exercises)} logged set(s).`);
  if (draftHasMeaningfulProgress(localSnap) && localSnap?.workoutId === row.id) parts.push("A backup exists on this device (used if it is newer).");
  if (els.draftRecoveryText) els.draftRecoveryText.textContent = parts.join(" ");
  if (els.draftRecoveryDialog && !els.draftRecoveryDialog.open) els.draftRecoveryDialog.showModal();
}

async function offerDraftRecoveryIfNeeded() {
  if (!currentUser || activeWorkoutRef || draftRecoveryShownThisSession) return;
  const uidAtStart = currentUser.uid;
  await updateResumeDraftButtonState();
  const { best: row, count } = await resolveUnfinishedDrafts();
  if (!currentUser || currentUser.uid !== uidAtStart || activeWorkoutRef || draftRecoveryShownThisSession) return;
  if (!row) return;
  showDraftRecoveryDialog(row, count);
}

/**
 * One unfinished workout at a time: silently starting another would orphan the old draft and bring the
 * resume prompt back forever. Returns true (after showing the prompt) when the caller must not start a new one.
 */
async function blockStartIfUnfinishedDraft() {
  if (!currentUser || activeWorkoutRef) return false;
  let found;
  try { found = await resolveUnfinishedDrafts(); } catch (_) { return false; }
  if (!found.best) return false;
  showDraftRecoveryDialog(found.best, found.count, "Finish or discard this workout before starting a new one.");
  return true;
}

function suppressDraftRecoveryForNewStart() {
  draftRecoveryShownThisSession = true;
  els.draftRecoveryDialog?.close();
}

// Focus + session fields trigger debounced save
document.querySelectorAll('input[name="workoutFocus"]').forEach(cb => {
  cb.addEventListener("change", () => {
    workoutState.focus = Array.from(document.querySelectorAll('input[name="workoutFocus"]:checked')).map(el => el.value);
    scheduleAutosave();
  });
});
els.dateInput?.addEventListener("change", () => {
  dateInputManuallySelected = true;
  clearWorkoutDateConfirmation();
  scheduleAutosave();
});
els.unitSelect?.addEventListener("change", () => {
  renderAllSetComparisons();
  scheduleAutosave();
});
els.workoutNotesInput?.addEventListener("input", () => {
  workoutState.notes = els.workoutNotesInput.value;
  scheduleAutosave();
});

els.resumeDraftBtn?.addEventListener("click", () => resumeLatestDraft());
els.discardWorkoutBtn?.addEventListener("click", async () => {
  if (!currentUser || !activeWorkoutRef || isFinishingWorkout || isDiscardingWorkout) return;
  const logged = countLoggedSets(workoutState.exercises);
  const detail = logged > 0 ? `${logged} logged set(s) will be permanently deleted.` : "Nothing has been logged yet.";
  if (!confirm(`Discard this workout? ${detail} This cannot be undone.`)) return;
  try {
    await discardWorkoutDraft(activeWorkoutRef.id);
    await updateResumeDraftButtonState();
  } catch (e) {
    console.error("Discard workout failed", e);
    setStatus("Could not discard workout", "error");
  }
});
els.draftRecoveryResume?.addEventListener("click", () => resumeLatestDraft());
els.draftRecoveryDiscard?.addEventListener("click", async () => {
  try {
    els.draftRecoveryDiscard.disabled = true;
    const { best: row } = await resolveUnfinishedDrafts();
    if (!row?.id) {
      clearLocalDraft();
      els.draftRecoveryDialog?.close();
      await updateResumeDraftButtonState();
      return;
    }
    const logged = countLoggedSets(row.exercises);
    if (logged > 0 && !confirm(`Permanently delete the unfinished workout from ${formatCalendarDate(row.dateKey || row.date)} (${logged} logged set(s))? This cannot be undone.`)) return;
    await discardWorkoutDraft(row.id);
    // Several drafts can exist: keep the prompt open for the next one so they can be cleared one by one.
    const next = await resolveUnfinishedDrafts();
    if (next.best) showDraftRecoveryDialog(next.best, next.count);
    else els.draftRecoveryDialog?.close();
    await updateResumeDraftButtonState();
  } catch (e) {
    console.error(e);
    setStatus("Could not discard draft", "error");
  } finally {
    els.draftRecoveryDiscard.disabled = false;
  }
});

window.addEventListener("online", () => {
  if (activeWorkoutRef && currentUser) saveWorkoutDraft().catch(() => {});
  workoutState.exercises.forEach((exercise) => {
    if (exercise.progress?.status === "offline" || exercise.progress?.status === "error") {
      ensureExerciseProgressLoaded(exercise, { force: true }).catch(() => {});
    }
  });
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && activeWorkoutRef) {
    if (autosaveTimer) { clearTimeout(autosaveTimer); autosaveTimer = null; }
    writeLocalDraftSnapshot();
    saveWorkoutDraft().catch(() => {});
  } else if (document.visibilityState === "visible") {
    recheckWorkoutDateAfterReturn().catch((error) => console.warn("Workout date recheck failed", error));
  }
});

// ==================== FAVORITE EXERCISES (Firestore user doc + localStorage backup) ====================
const FAVORITE_LS_PREFIX = "k2_favorite_exercise_ids_v1:";
let favoriteExerciseIdSet = new Set();
let favoritePersistTimer = null;

function readLocalFavoriteIds(uid) {
  if (!uid) return [];
  try {
    const raw = localStorage.getItem(FAVORITE_LS_PREFIX + uid);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(id => typeof id === "string") : [];
  } catch (_) {
    return [];
  }
}

function writeLocalFavoriteIds(uid, ids) {
  if (!uid) return;
  try {
    localStorage.setItem(FAVORITE_LS_PREFIX + uid, JSON.stringify([...ids]));
  } catch (_) { /* quota */ }
}

/** Merge cloud + local id lists (union), persist both when cloud was missing entries. */
async function initFavoriteExercisesForUser() {
  if (!currentUser) {
    favoriteExerciseIdSet = new Set();
    return;
  }
  const localIds = readLocalFavoriteIds(currentUser.uid);
  let cloudIds = [];
  try {
    const u = await getDoc(doc(db, "users", currentUser.uid));
    if (u.exists() && Array.isArray(u.data().favoriteExerciseIds)) {
      cloudIds = u.data().favoriteExerciseIds.filter(id => typeof id === "string");
    }
  } catch (_) { /* offline */ }
  const merged = [...new Set([...cloudIds, ...localIds])];
  favoriteExerciseIdSet = new Set(merged);
  writeLocalFavoriteIds(currentUser.uid, merged);
  if (merged.length !== cloudIds.length || merged.some((id, i) => id !== cloudIds[i])) {
    try {
      await setDoc(doc(db, "users", currentUser.uid), { favoriteExerciseIds: merged }, { merge: true });
    } catch (_) { /* offline: local backup only */ }
  }
}

function scheduleFavoritePersist() {
  if (!currentUser) return;
  if (favoritePersistTimer) clearTimeout(favoritePersistTimer);
  favoritePersistTimer = setTimeout(async () => {
    favoritePersistTimer = null;
    const ids = [...favoriteExerciseIdSet];
    writeLocalFavoriteIds(currentUser.uid, ids);
    try {
      await setDoc(doc(db, "users", currentUser.uid), { favoriteExerciseIds: ids }, { merge: true });
    } catch (e) {
      console.error("Favorite sync failed", e);
    }
  }, 500);
}

function toggleFavoriteExercise(exerciseId) {
  if (!exerciseId) return;
  if (favoriteExerciseIdSet.has(exerciseId)) favoriteExerciseIdSet.delete(exerciseId);
  else favoriteExerciseIdSet.add(exerciseId);
  scheduleFavoritePersist();
}

function isExerciseFavorite(exerciseId) {
  return favoriteExerciseIdSet.has(exerciseId);
}

/** Ensure each exercise row has exerciseNote for older saved workouts. */
function normalizeWorkoutExercisesArray(arr) {
  return (arr || []).map(ex => ({
    ...ex,
    exerciseNote: ex.exerciseNote != null ? String(ex.exerciseNote) : "",
    lastSets: (Array.isArray(ex.lastSets) ? ex.lastSets : []).filter(isCompletedSet),
  }));
}

// After a deploy a new service worker takes over. Reload onto the new version, but never in the middle of a workout:
// the page then keeps running and the new version loads the next time the app is opened.
if ("serviceWorker" in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloadingForUpdate = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloadingForUpdate || activeWorkoutRef || isFinishingWorkout || isDiscardingWorkout) return;
    reloadingForUpdate = true;
    window.location.reload();
  });
}

window.addEventListener("beforeunload", () => {
  if (activeWorkoutRef && currentUser) {
    try { localStorage.setItem(localDraftStorageKey(currentUser.uid), JSON.stringify(buildLocalDraftSnapshot())); } catch (_) { /* ignore */ }
  }
});

// ==================== AUTH ====================
function formatAuthError(error) {
  const code = String(error?.code || "").replace(/^auth\//, "");
  if (code === "unauthorized-domain") return "Sign-in failed: this domain is not authorized in Firebase Auth.";
  if (code === "popup-blocked") return "Popup was blocked. Redirecting to Google sign-in...";
  if (code === "popup-closed-by-user" || code === "cancelled-popup-request") return "Popup closed. Redirecting to Google sign-in...";
  return `Sign-in failed${code ? `: ${code}` : "."}`;
}

async function startGoogleSignIn() {
  if (!els.signInBtn) return;
  els.signInBtn.disabled = true;
  setStatus("Opening Google sign-in...", "info");
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    console.error("FIREBASE AUTH ERROR:", {
      code: error?.code || null,
      message: error?.message || String(error),
    });
    setStatus(formatAuthError(error), "error");
    const code = String(error?.code || "");
    if (
      code === "auth/popup-blocked" ||
      code === "auth/popup-closed-by-user" ||
      code === "auth/cancelled-popup-request"
    ) {
      await signInWithRedirect(auth, googleProvider);
      return;
    }
  } finally {
    els.signInBtn.disabled = false;
  }
}

getRedirectResult(auth).catch((error) => {
  console.error("FIREBASE AUTH REDIRECT ERROR:", {
    code: error?.code || null,
    message: error?.message || String(error),
  });
  setStatus(formatAuthError(error), "error");
});

els.signInBtn?.addEventListener("click", () => startGoogleSignIn());
els.signOutBtn?.addEventListener("click", () => signOut(auth));

async function runBootstrapStep(label, task) {
  try {
    return await task();
  } catch (e) {
    console.error(`Bootstrap step failed: ${label}`, e);
    return null;
  }
}

onAuthStateChanged(auth, async (user) => {
  const prevUser = currentUser;
  currentUser = user || null;
  invalidateFinalSetsCache();
  if (els.userLabel) els.userLabel.textContent = currentUser ? currentUser.displayName || currentUser.email : "";
  if (prevUser && !currentUser) clearLocalDraftForUid(prevUser.uid);
  draftRecoveryShownThisSession = false;
  if (!currentUser) {
    favoriteExerciseIdSet = new Set();
    resetWorkoutAnalyticsCaches();
    resetRecentWorkoutsState();
    resetWorkoutState({ clearLocal: false });
    setAuthUI();
    if (els.templatesList) els.templatesList.innerHTML = `<div class="text-zinc-500 text-sm">Sign in to see routines.</div>`;
    workoutHeartRates.clear();
    if (els.healthStatus) els.healthStatus.textContent = "Sign in to set this up.";
    renderRecentWorkoutsSignedOut();
    renderPrsSignedOut();
    renderProgressSignedOut();
    renderCoachSignedOut();
    renderMachinePhotosSignedOut();
    renderExerciseLinksSignedOut();
    handleRouteChange();
    return;
  }
  await runBootstrapStep("lastSeen", () =>
    setDoc(doc(db, "users", currentUser.uid), { lastSeen: serverTimestamp() }, { merge: true })
  );
  await runBootstrapStep("favorites", () => initFavoriteExercisesForUser());
  runBootstrapStep("prs page", async () => loadPrsPage());
  runBootstrapStep("machine photos", async () => loadMachinePhotosPage());
  runBootstrapStep("exercise links", async () => loadExerciseLinksPage());
  runBootstrapStep("coach page", async () => loadCoachPage());
  runBootstrapStep("analytics", () => loadAnalytics());
  runBootstrapStep("templates", () => loadTemplates());
  runBootstrapStep("integrity check", () => runIntegrityCheckIfDue());
  if (els.healthStatus) runBootstrapStep("health status", () => renderHealthStatus());
  setAuthUI();
  setActiveBadge();
  renderWorkoutBuilder();
  await runBootstrapStep("progress page", () => loadProgressPage());
  await runBootstrapStep("draft cleanup", () => purgeEmptyStaleDrafts());
  await runBootstrapStep("resume button", () => updateResumeDraftButtonState());
  await runBootstrapStep("draft recovery", () => offerDraftRecoveryIfNeeded());
  handleRouteChange();
  if (els.searchInput && !normalizeSearchText(els.searchInput.value)) {
    await runBootstrapStep("search bootstrap", () => searchExercises(""));
  }
});

// ==================== SEARCH & EXERCISES ====================
// Old behavior used Firestore `keywords array-contains <entire query>` plus prefix range on custom names.
// That only matched when a keyword entry equaled the full typed string (no typos / singular-plural / partial phrases).
// We score the full catalog in memory (cached after first load) with normalized text, per-token matching, plural
// hints, Levenshtein fuzzy scores, and a small alias map—then sort by relevance.

/** Lowercase, trim, collapse whitespace, strip most punctuation for comparison */
function normalizeSearchText(raw) {
  return String(raw ?? "")
    .toLowerCase()
    .replace(/[''`]/g, "")
    .replace(/[^a-z0-9\s-]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function searchTokenize(s) {
  return normalizeSearchText(s).split(/\s+/).filter(Boolean);
}

/** Common abbreviations → extra terms scored against the exercise (no DB changes). */
const SEARCH_ALIAS_EXPANSIONS = {
  rdl: "romanian deadlift",
  ohp: "overhead press",
  bb: "barbell",
  db: "dumbbell",
  kb: "kettlebell",
  tbar: "t bar",
  cgbp: "close grip bench",
};

function expandQueryWithAliases(normalizedQuery) {
  const parts = [normalizedQuery];
  for (const tok of searchTokenize(normalizedQuery)) {
    if (SEARCH_ALIAS_EXPANSIONS[tok]) parts.push(SEARCH_ALIAS_EXPANSIONS[tok]);
  }
  return normalizeSearchText(parts.join(" "));
}

/** Classic Levenshtein distance; word lengths stay small so this stays cheap */
function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  const row = new Array(n + 1);
  for (let j = 0; j <= n; j++) row[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = row[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return row[n];
}

/** Singular/plural-style variants for a token (lightweight English heuristics) */
function morphVariants(tok) {
  const out = new Set([tok]);
  if (tok.length >= 4 && tok.endsWith("ies")) out.add(tok.slice(0, -3) + "y");
  if (tok.length >= 4 && tok.endsWith("es") && !tok.endsWith("ses")) {
    out.add(tok.slice(0, -2));
    out.add(tok.slice(0, -1));
  }
  if (tok.length >= 3 && tok.endsWith("s") && !tok.endsWith("ss")) out.add(tok.slice(0, -1));
  if (tok.length >= 3 && !tok.endsWith("s")) out.add(tok + "s");
  return [...out];
}

function scoreQueryTokenAgainstWord(qt, w) {
  if (!qt || !w) return 0;
  if (qt.length === 1) return w === qt ? 5200 : 0;
  if (w === qt) return 10000;
  if (w.startsWith(qt)) return 8800;
  if (w.includes(qt)) return 7600;
  const variants = new Set([...morphVariants(qt), ...morphVariants(w)]);
  for (const v of variants) {
    if (v === w || w === v) return 9200;
    if (w.startsWith(v) || v.startsWith(w)) return 8400;
    if (w.includes(v) || v.includes(w)) return 7200;
  }
  const d = levenshtein(qt, w);
  const maxL = Math.max(qt.length, w.length);
  if (maxL <= 5 && d === 1) return 6800;
  if (maxL <= 10 && d <= 2) return 5600 - d * 180;
  if (maxL <= 16 && d <= 3) return 4000 - d * 220;
  return 0;
}

/** One query token vs. all distinct words in the exercise + substring in full haystack */
function bestScoreForQueryToken(qt, wordSet, haystack) {
  let best = 0;
  const alias = SEARCH_ALIAS_EXPANSIONS[qt];
  if (alias) {
    const subTokens = searchTokenize(alias);
    const subScores = subTokens.map(st => {
      let s = 0;
      for (const w of wordSet) s = Math.max(s, scoreQueryTokenAgainstWord(st, w));
      if (haystack.includes(st)) s = Math.max(s, 8000);
      return s;
    });
    if (subScores.length) {
      const combined = Math.min(...subScores) * 0.35 + (subScores.reduce((a, b) => a + b, 0) / subScores.length) * 0.65;
      best = Math.max(best, combined);
    }
  }
  for (const w of wordSet) best = Math.max(best, scoreQueryTokenAgainstWord(qt, w));
  if (haystack.includes(qt)) best = Math.max(best, 8600);
  return best;
}

/**
 * Full-string bonuses (exact / prefix / contains) plus per-token scores.
 * Each token must clear a floor (min score) or the row is dropped—reduces unrelated hits.
 */
function scoreExerciseAgainstQuery(expandedQueryNorm, exerciseName, keywordList) {
  const nameNorm = normalizeSearchText(exerciseName);
  const kwFlat = (keywordList || []).map(k => normalizeSearchText(String(k))).join(" ");
  const haystack = `${nameNorm} ${kwFlat}`;
  const words = new Set(searchTokenize(`${nameNorm} ${kwFlat}`));
  const qTokens = searchTokenize(expandedQueryNorm);
  if (!qTokens.length) return 0;

  let score = 0;
  if (nameNorm === expandedQueryNorm) score += 200000;
  else if (nameNorm.startsWith(expandedQueryNorm)) score += 120000;
  else if (nameNorm.includes(expandedQueryNorm)) score += 90000;

  const tokenScores = qTokens.map(qt => bestScoreForQueryToken(qt, words, haystack));
  const minTok = Math.min(...tokenScores);
  const avgTok = tokenScores.reduce((a, b) => a + b, 0) / tokenScores.length;
  if (minTok < 2000) return 0;
  score += avgTok * 10 + minTok * 5;
  score -= nameNorm.length * 0.15;
  return score;
}

const CUSTOM_EXERCISE_CAP = 200;

/** Final scores combine token scores × weighting + substring bonuses (~30k for the weakest match that still passes per-token floor). */
const SEARCH_MIN_SCORE = 30000;
/** Your own exercises (with history) rank above an equally good ExerciseDB match. */
const YOUR_EXERCISE_BONUS = 20000;

/** Map exercise id → display meta for favorites strip (no duplicate exercise rows). */
async function buildExerciseMetaMap() {
  const map = new Map();
  const customSnap = await getDocs(
    query(collection(db, "users", currentUser.uid, "custom_exercises"), limit(CUSTOM_EXERCISE_CAP))
  );
  customSnap.forEach((d) => {
    map.set(d.id, { name: d.data().name, subtitle: "Custom Exercise", isCustom: true });
  });
  const [links, exdb] = await Promise.all([loadExerciseLinks(), loadExdbIndex()]);
  for (const id of favoriteExerciseIdSet) {
    if (map.has(id)) continue;
    const link = links.get(id);
    if (link) { map.set(id, { name: link.name, subtitle: link.exdbName ? `Yours · ${titleCase(link.exdbName)}` : "Yours", isCustom: false }); continue; }
    const fromExdb = id.startsWith("exdb_") && exdb.find((ex) => ex.id === id);
    if (fromExdb) map.set(id, { name: fromExdb.name, subtitle: [...(fromExdb.equipment || [])].map(titleCase).join(", "), isCustom: false });
  }
  const favCatalogIds = [...favoriteExerciseIdSet].filter((id) => !map.has(id)).slice(0, 50);
  await Promise.all(
    favCatalogIds.map(async (id) => {
      try {
        const s = await getDoc(doc(db, "catalog_exercises", id));
        if (!s.exists()) return;
        const data = s.data();
        map.set(s.id, { name: data.name, subtitle: (data.equipmentNames || []).join(", "), isCustom: false });
      } catch (_) { /* offline */ }
    })
  );
  return map;
}

/** When search box is empty: show starred exercises at top (still one row per id). */
async function renderFavoritesSectionOnly() {
  if (!els.searchResults || !currentUser) return;
  els.searchResults.innerHTML = "";
  if (favoriteExerciseIdSet.size === 0) {
    els.searchResults.innerHTML = `<div class="text-zinc-500">Type to search the exercise library.</div>`;
    return;
  }
  const metaMap = await buildExerciseMetaMap();
  const head = document.createElement("div");
  head.className = "text-xs font-bold text-amber-400/90 uppercase tracking-wider mb-3 flex items-center gap-2";
  head.innerHTML = `<i class="fa-solid fa-star"></i> Favorites`;
  els.searchResults.appendChild(head);
  let n = 0;
  for (const id of favoriteExerciseIdSet) {
    const m = metaMap.get(id);
    if (m) {
      renderSearchItem(id, m.name, m.subtitle, m.isCustom);
      n++;
    }
  }
  if (n === 0) {
    els.searchResults.innerHTML = `<div class="text-zinc-500">Favorite exercises are loading or IDs are outdated — try a search.</div>`;
    return;
  }
  const hint = document.createElement("div");
  hint.className = "text-zinc-500 text-xs mt-4 pt-4 border-t border-zinc-800";
  hint.textContent = "Type above to search the full library.";
  els.searchResults.appendChild(hint);
}

els.searchBtn?.addEventListener("click", () => searchExercises(els.searchInput.value));
els.searchInput?.addEventListener("keydown", e => e.key === "Enter" && searchExercises(els.searchInput.value));
els.createCustomExerciseBtn?.addEventListener("click", () => promptCreateCustomExercise());

async function saveCustomExerciseByName(name, { addToActiveWorkout = true } = {}) {
  if (!currentUser) {
    setStatus("Sign in to create custom exercises.", "error");
    return null;
  }
  const cleanName = String(name || "").trim();
  const nameLower = normalizeSearchText(cleanName);
  if (!cleanName || !nameLower) {
    setStatus("Enter an exercise name first.", "error");
    return null;
  }

  const existingSnap = await getDocs(
    query(collection(db, "users", currentUser.uid, "custom_exercises"), where("nameLower", "==", nameLower), limit(1))
  );
  const existing = existingSnap.empty ? null : { id: existingSnap.docs[0].id, ...existingSnap.docs[0].data() };
  const exercise = existing || {
    id: (await addDoc(collection(db, "users", currentUser.uid, "custom_exercises"), {
      name: cleanName.slice(0, 120),
      nameLower,
      createdAt: serverTimestamp(),
    })).id,
    name: cleanName.slice(0, 120),
  };

  if (addToActiveWorkout && activeWorkoutRef) {
    addExerciseToWorkout(exercise.id, exercise.name || cleanName);
  }
  if (els.searchInput) els.searchInput.value = exercise.name || cleanName;
  await searchExercises(exercise.name || cleanName);
  setStatus(existing ? "Custom exercise already exists." : "Custom exercise saved.", "info");
  return exercise;
}

async function promptCreateCustomExercise() {
  const suggested = String(els.searchInput?.value || "").trim();
  const name = prompt("Custom exercise name", suggested);
  if (!name || !name.trim()) return;
  try {
    await saveCustomExerciseByName(name, { addToActiveWorkout: true });
  } catch (e) {
    console.error("Custom exercise creation failed", e);
    setStatus("Failed to create custom exercise.", "error");
  }
}

async function searchExercises(term) {
  if (!els.searchResults || !currentUser) return;
  els.searchResults.innerHTML = `<div class="text-zinc-500">Searching...</div>`;
  const t = normalizeSearchText(term);
  if (!t) {
    await renderFavoritesSectionOnly();
    return;
  }

  try {
    const expanded = expandQueryWithAliases(t);
    // Your exercises (the ones in your history, under your names - picking one keeps its history and
    // records), your custom exercises, then ExerciseDB. An ExerciseDB exercise linked to one of yours is
    // folded into yours, so it never shows twice.
    const [exdb, links, customSnap] = await Promise.all([
      loadExdbIndex(),
      loadExerciseLinks(),
      getDocs(query(collection(db, "users", currentUser.uid, "custom_exercises"), limit(CUSTOM_EXERCISE_CAP))),
    ]);
    const ranked = [];
    const linkedExdb = new Set();
    for (const [id, link] of links) {
      if (link.exdbId) linkedExdb.add(link.exdbId);
      const sc = Math.max(
        scoreExerciseAgainstQuery(expanded, link.name, []),
        link.exdbName ? scoreExerciseAgainstQuery(expanded, link.exdbName, []) : 0
      );
      if (sc >= SEARCH_MIN_SCORE) {
        ranked.push({ id, name: link.name, subtitle: link.exdbName ? `Yours · ${titleCase(link.exdbName)}` : "Yours", isCustom: false, score: sc + YOUR_EXERCISE_BONUS });
      }
    }
    customSnap.forEach(d => {
      if (links.has(d.id)) return;
      const data = d.data();
      const sc = scoreExerciseAgainstQuery(expanded, data.name, [data.nameLower || "", data.name || ""]);
      if (sc >= SEARCH_MIN_SCORE) {
        ranked.push({
          id: d.id,
          name: data.name,
          subtitle: "Custom Exercise",
          isCustom: true,
          score: sc,
        });
      }
    });
    for (const ex of exdb) {
      if (linkedExdb.has(ex.id)) continue;
      const sc = scoreExerciseAgainstQuery(expanded, ex.name, [...(ex.equipment || []), ...(ex.target || []), ...(ex.bodyParts || [])]);
      if (sc >= SEARCH_MIN_SCORE) {
        ranked.push({ id: ex.id, name: ex.name, subtitle: [...(ex.equipment || []), ...(ex.target || [])].map(titleCase).join(" · "), isCustom: false, score: sc });
      }
    }
    ranked.sort((a, b) => {
      const fa = favoriteExerciseIdSet.has(a.id) ? 1 : 0;
      const fb = favoriteExerciseIdSet.has(b.id) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return b.score - a.score;
    });
    const top = ranked.slice(0, 40);
    els.searchResults.innerHTML = "";

    if (top.length === 0) {
      els.searchResults.innerHTML = `
        <div class="text-zinc-400 text-sm mb-3">No exercises found. Create a personal exercise!</div>
        <button id="addCustomExBtn" class="w-full bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 border border-emerald-500/50 py-3 rounded-xl font-medium transition-colors">
          + Save Custom: "${escapeHtml(term)}"
        </button>
      `;
      document.getElementById("addCustomExBtn").onclick = async () => {
        try {
          await saveCustomExerciseByName(term, { addToActiveWorkout: true });
        } catch(e) { setStatus("Failed to save custom exercise.", "error"); }
      };
      return;
    }
    top.forEach(row => renderSearchItem(row.id, row.name, row.subtitle, row.isCustom));
  } catch (e) { els.searchResults.innerHTML = `<div class="text-red-400">Search failed.</div>`; }
}

function renderSearchItem(id, name, subtitle, isCustom) {
    const div = document.createElement("div");
    div.className = "flex justify-between items-center gap-2 p-4 bg-zinc-800 rounded-xl hover:bg-zinc-700 border border-zinc-700 transition-colors";
    const fav = isExerciseFavorite(id);
    const starCls = fav ? "text-amber-400" : "text-zinc-500";
    const starSolid = fav ? "fa-solid" : "fa-regular";
    let html = `<button type="button" class="fav-star shrink-0 w-9 h-9 rounded-lg border border-zinc-600 hover:bg-zinc-900 flex items-center justify-center ${starCls}" title="${fav ? "Remove from favorites" : "Add to favorites"}"><i class="fa-star ${starSolid}"></i></button>`;
    html += `<div class="cursor-pointer flex-1 min-w-0" onclick="window.triggerAdd('${id}', '${name.replace(/'/g, "\\'")}')"><div class="font-medium text-zinc-100">${escapeHtml(name)}</div><div class="text-xs text-zinc-400">${escapeHtml(subtitle)}</div></div>`;
    if (isCustom) html += `<button class="deleteCustomBtn text-zinc-500 hover:text-red-500 px-3 py-1 transition-colors" data-id="${id}"><i class="fa-solid fa-trash"></i></button>`;
    div.innerHTML = html;
    div.querySelector(".fav-star").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleFavoriteExercise(id);
      searchExercises(els.searchInput.value);
    });
    if (isCustom) {
        div.querySelector(".deleteCustomBtn").onclick = async (e) => {
            e.stopPropagation();
            if (confirm(`Delete custom exercise "${name}"?`)) {
              favoriteExerciseIdSet.delete(id);
              writeLocalFavoriteIds(currentUser.uid, [...favoriteExerciseIdSet]);
              try { await setDoc(doc(db, "users", currentUser.uid), { favoriteExerciseIds: [...favoriteExerciseIdSet] }, { merge: true }); } catch (_) {}
              await deleteDoc(doc(db, "users", currentUser.uid, "custom_exercises", id));
              searchExercises(els.searchInput.value);
            }
        };
    }
    els.searchResults.appendChild(div);
}

window.triggerAdd = function(id, name) { addExerciseToWorkout(id, name); };

function addExerciseToWorkout(id, name) {
  if (!activeWorkoutRef) return setStatus("Start a workout first!", "error");
  if (workoutState.exercises.some(e => e.exerciseId === id)) return setStatus("Already added");
  const exerciseEntry = { exerciseId: id, name, exerciseNote: "", sets: [{weight:"", reps:"", rpe:""}], lastSets: [], addedAt: Date.now(), firstEditTime: null, lastEditTime: null };
  workoutState.exercises.push(exerciseEntry);
  renderWorkoutBuilder(); scheduleAutosave();
}

async function findOrCreateExerciseId(name) {
    if (!currentUser) return null;
    const t = normalizeSearchText(name);
    const cQ = query(collection(db, "users", currentUser.uid, "custom_exercises"), where("nameLower", "==", t));
    const cS = await getDocs(cQ);
    if (!cS.empty) return { id: cS.docs[0].id, name: cS.docs[0].data().name };
    const expanded = expandQueryWithAliases(t);
    // Your exercises first (keeps their history), then ExerciseDB.
    const [links, exdb] = await Promise.all([loadExerciseLinks(), loadExdbIndex()]);
    let best = null;
    let bestScore = -1;
    const consider = (id, displayName, sc) => {
      if (sc > bestScore) {
        bestScore = sc;
        best = { id, name: displayName };
      }
    };
    const linkedExdb = new Set();
    for (const [id, link] of links) {
      if (link.exdbId) linkedExdb.add(link.exdbId);
      consider(id, link.name, Math.max(scoreExerciseAgainstQuery(expanded, link.name, []), link.exdbName ? scoreExerciseAgainstQuery(expanded, link.exdbName, []) : 0) + YOUR_EXERCISE_BONUS);
    }
    for (const ex of exdb) {
      if (!linkedExdb.has(ex.id)) consider(ex.id, ex.name, scoreExerciseAgainstQuery(expanded, ex.name, [...(ex.equipment || []), ...(ex.target || [])]));
    }
    const FIND_OR_CREATE_MIN_SCORE = 30000;
    if (best && bestScore >= FIND_OR_CREATE_MIN_SCORE) return best;
    const newRef = await addDoc(collection(db, "users", currentUser.uid, "custom_exercises"), { name: name.trim(), nameLower: t, createdAt: serverTimestamp() });
    return { id: newRef.id, name: name.trim() };
}

function buildFallbackAiExerciseId(name, index) {
  const normalized = normalizeSearchText(name).replace(/\s+/g, "_").slice(0, 48) || "exercise";
  return `ai_${Date.now()}_${index}_${normalized}`;
}

async function resolveExerciseIdForAi(name, index) {
  try {
    const match = await findOrCreateExerciseId(name);
    if (match?.id && match?.name) return match;
  } catch (e) {
    if (/permission|insufficient/i.test(String(e?.message || ""))) {
      console.warn("AI exercise lookup fell back to local-only id", { name, message: e.message });
      return { id: buildFallbackAiExerciseId(name, index), name: name.trim() || "Exercise" };
    }
    throw e;
  }
  return { id: buildFallbackAiExerciseId(name, index), name: name.trim() || "Exercise" };
}

/** Clears cached “last sets” reads and chart workout sample after workout/PR changes. */
function exerciseProgressStorageKey(uid, exerciseId) {
  return uid && exerciseId ? `${EXERCISE_PROGRESS_CACHE_KEY_PREFIX}${uid}:${encodeURIComponent(exerciseId)}` : null;
}

function readLocalExerciseProgress(exerciseId) {
  const key = exerciseProgressStorageKey(currentUser?.uid, exerciseId);
  if (!key) return null;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    const sessions = normalizeCachedExerciseSessions(stored?.sessions, 5, isCompletedSet);
    if (!sessions.length) return null;
    return {
      sessions,
      pr: stored?.pr && typeof stored.pr === "object" ? stored.pr : null,
      exerciseNote: String(stored?.exerciseNote || sessions[0]?.exerciseNote || "").slice(0, 500),
    };
  } catch (_) {
    return null;
  }
}

function writeLocalExerciseProgress(exerciseId, progress) {
  const key = exerciseProgressStorageKey(currentUser?.uid, exerciseId);
  const sessions = normalizeCachedExerciseSessions(progress?.sessions, 5, isCompletedSet);
  if (!key || !sessions.length) return;
  try {
    localStorage.setItem(key, JSON.stringify({
      sessions,
      pr: progress?.pr || null,
      exerciseNote: String(progress?.exerciseNote || sessions[0]?.exerciseNote || "").slice(0, 500),
      cachedAtMs: Date.now(),
    }));
  } catch (_) { /* storage unavailable */ }
}

function clearLocalExerciseProgress(exerciseIds) {
  (Array.isArray(exerciseIds) ? exerciseIds : []).forEach((exerciseId) => {
    const key = exerciseProgressStorageKey(currentUser?.uid, exerciseId);
    if (!key) return;
    try { localStorage.removeItem(key); } catch (_) { /* storage unavailable */ }
  });
}

function hydrateExerciseProgressReference(exercise) {
  const existingSessions = normalizeCachedExerciseSessions(exercise?.progress?.sessions, 5, isCompletedSet);
  const localProgress = existingSessions.length ? null : readLocalExerciseProgress(exercise?.exerciseId);
  const sessions = existingSessions.length ? existingSessions : (localProgress?.sessions || []);
  exercise.lastSets = sessions[0]?.sets || [];
  if (sessions.length) {
    exercise.progress = {
      status: navigator.onLine === false ? "offline" : (exercise.progress?.status || "loading"),
      sessions,
      pr: exercise.progress?.pr || localProgress?.pr || null,
      exerciseNote: exercise.progress?.exerciseNote || localProgress?.exerciseNote || "",
    };
  }
}

function invalidateFinalSetsCache(exerciseIds = []) {
  finalHistoryPages = { uid: null, pages: [] };
  exerciseProgressCache.clear();
  clearLocalExerciseProgress(exerciseIds);
}

async function fetchLastFinalSetsForExerciseSafe(exerciseId) {
  const context = await fetchLastExerciseContextSafe(exerciseId);
  return context.sets;
}

async function fetchLastExerciseContextSafe(exerciseId) {
  const fallback = { sets: [], exerciseNote: "" };
  if (!currentUser || !exerciseId) return fallback;
  try {
    const progress = await fetchExerciseProgress(exerciseId);
    return {
      sets: progress.sessions?.[0]?.sets || [],
      exerciseNote: String(progress.exerciseNote || "").slice(0, 500),
    };
  } catch (_) { /* offline with no validated cache */ }
  return fallback;
}

function findExerciseCard(exerciseId) {
  return [...(els.workoutExercises?.querySelectorAll("[data-exercise-id]") || [])]
    .find((card) => card.dataset.exerciseId === exerciseId) || null;
}

function formatProgressSet(set, unit) {
  const weight = String(set?.weight ?? "").trim() || "0";
  const reps = String(set?.reps ?? "").trim() || "0";
  return `${escapeHtml(weight)} ${escapeHtml(unit)} × ${escapeHtml(reps)}`;
}

function bestProgressSet(progress) {
  if (progress?.pr && Number(progress.pr.reps) > 0) {
    return { set: progress.pr, unit: progress.pr.unit === "kg" ? "kg" : "lb" };
  }
  const currentUnit = els.unitSelect?.value || "lb";
  const candidates = (progress?.sessions || []).flatMap((session) =>
    session.unit === currentUnit
      ? filterScorableSets(session.sets).map((set) => ({ set, unit: session.unit }))
      : []
  );
  if (!candidates.length) return null;
  return candidates.reduce((best, candidate) =>
    isNewPRBeatsCurrent(candidate.set, best.set) ? candidate : best
  );
}

function exerciseProgressHtml(exercise) {
  const progress = exercise.progress || { status: "loading", sessions: [] };
  const sessions = progress.sessions || [];
  const stateMessage = progressStateMessage(progress.status, sessions.length);
  if (!sessions.length) {
    const retry = progress.status === "offline" || progress.status === "error"
      ? `<button type="button" class="retry-progress mt-2 text-xs font-semibold text-emerald-400 hover:text-emerald-300">Retry</button>`
      : "";
    return `<div class="exercise-progress rounded-xl border border-zinc-700 bg-zinc-950/60 px-4 py-3 mb-4 text-sm text-zinc-400">${escapeHtml(stateMessage)}${retry}</div>`;
  }

  const latest = sessions[0];
  const best = bestProgressSet(progress);
  const warning = stateMessage
    ? `<div class="mb-2 text-xs ${progress.status === "offline" ? "text-amber-300" : "text-red-300"}">${escapeHtml(stateMessage)}</div>`
    : "";
  const latestSets = latest.sets.map((set, index) =>
    `<div class="flex justify-between gap-3"><span class="text-zinc-500">Set ${index + 1}</span><span class="font-medium text-zinc-200">${formatProgressSet(set, latest.unit)}</span></div>`
  ).join("");
  const history = sessions.map((session) => `
    <div class="border-t border-zinc-800 py-2 first:border-t-0 first:pt-0">
      <div class="mb-1 text-xs font-semibold text-zinc-300">${escapeHtml(formatCalendarDate(session.date))}</div>
      <div class="text-xs text-zinc-500">${session.sets.map((set) => formatProgressSet(set, session.unit)).join(" · ")}</div>
    </div>`).join("");
  return `<section class="exercise-progress rounded-xl border border-zinc-700 bg-zinc-950/60 px-4 py-3 mb-4" aria-label="Previous performance for ${escapeHtml(exercise.name)}">
    ${warning}
    <div class="flex flex-wrap items-baseline justify-between gap-2 mb-2">
      <div class="text-sm font-semibold text-zinc-200">Last time — ${escapeHtml(formatCalendarDate(latest.date, { includeYear: false }))}</div>
      ${best ? `<div class="text-xs font-semibold text-amber-300">Best: ${formatProgressSet(best.set, best.unit)}</div>` : ""}
    </div>
    <div class="space-y-1 text-xs">${latestSets}</div>
    <details class="mt-3 border-t border-zinc-800 pt-2">
      <summary class="cursor-pointer select-none text-xs font-semibold text-emerald-400">Recent history (${sessions.length})</summary>
      <div class="mt-2">${history}</div>
    </details>
  </section>`;
}

function comparisonDirectionHtml(label, value) {
  const presentation = {
    increased: { symbol: "↑", text: "increased", className: "text-emerald-400" },
    same: { symbol: "=", text: "same", className: "text-zinc-400" },
    decreased: { symbol: "↓", text: "decreased", className: "text-amber-300" },
  }[value];
  if (!presentation) return "";
  return `<span class="${presentation.className}">${escapeHtml(label)} ${presentation.symbol} ${presentation.text}</span>`;
}

function setComparisonHtml(exercise, setIndex) {
  const previousSession = exercise.progress?.sessions?.[0];
  const previousSet = previousSession?.sets?.[setIndex];
  if (!previousSet) return "";
  const currentUnit = els.unitSelect?.value || "lb";
  if (previousSession.unit !== currentUnit) {
    return `<span class="text-zinc-500">Previous set used ${escapeHtml(previousSession.unit)}; comparison unavailable.</span>`;
  }
  const comparison = compareSetPerformance(exercise.sets[setIndex], previousSet, prSetVolume);
  if (!comparison.comparable) return `<span class="text-zinc-500">Compared with ${formatProgressSet(previousSet, previousSession.unit)}</span>`;
  return [
    comparisonDirectionHtml("Weight", comparison.weight),
    comparisonDirectionHtml("Reps", comparison.reps),
    comparisonDirectionHtml("Score", comparison.score),
  ].filter(Boolean).join(`<span class="text-zinc-700"> · </span>`);
}

function updateSetComparisonRow(card, exercise, setIndex) {
  const target = [...card.querySelectorAll("[data-comparison-idx]")]
    .find((row) => Number(row.dataset.comparisonIdx) === setIndex);
  if (target) target.innerHTML = setComparisonHtml(exercise, setIndex);
}

function updateExerciseSetPlaceholders(card, exercise) {
  card.querySelectorAll("[data-idx]").forEach((row) => {
    const setIndex = Number(row.dataset.idx);
    const weightInput = row.querySelector(".w");
    const repsInput = row.querySelector(".r");
    if (weightInput) weightInput.placeholder = setPlaceholder(exercise, setIndex, "weight");
    if (repsInput) repsInput.placeholder = setPlaceholder(exercise, setIndex, "reps");
  });
}

function renderAllSetComparisons() {
  workoutState.exercises.forEach((exercise) => updateExerciseProgressPanel(exercise));
}

function updateExerciseProgressPanel(exercise) {
  const card = findExerciseCard(exercise.exerciseId);
  const panel = card?.querySelector(".exercise-progress");
  if (!card || !panel) return;
  panel.outerHTML = exerciseProgressHtml(exercise);
  card.querySelector(".retry-progress")?.addEventListener("click", () => ensureExerciseProgressLoaded(exercise, { force: true }));
  updateExerciseSetPlaceholders(card, exercise);
  exercise.sets.forEach((_set, index) => updateSetComparisonRow(card, exercise, index));
}

// Newest finalized workouts, read once per session and shared by every exercise card. Each card used to page
// through the whole history on its own, so a 6-exercise workout re-read the same documents six times over.
const FINAL_HISTORY_PAGE_SIZE = 50;
const FINAL_HISTORY_MAX_PAGES = 4;

function loadFinalHistoryPage(index) {
  const uid = currentUser.uid;
  if (finalHistoryPages.uid !== uid) finalHistoryPages = { uid, pages: [] };
  const state = finalHistoryPages;
  if (!state.pages[index]) {
    const load = (async () => {
      const previous = index > 0 ? await loadFinalHistoryPage(index - 1) : null;
      if (previous && !previous.hasMore) return { workouts: [], cursor: null, hasMore: false };
      const constraints = [
        where("status", "==", "final"),
        orderBy("updatedAtMs", "desc"),
        limit(FINAL_HISTORY_PAGE_SIZE),
      ];
      if (previous) constraints.push(startAfter(previous.cursor));
      const snap = await getDocs(query(collection(db, "users", uid, "workouts"), ...constraints));
      return {
        workouts: snap.docs.map((workoutSnap) => ({ id: workoutSnap.id, ...workoutSnap.data() })),
        cursor: snap.docs[snap.docs.length - 1] || null,
        hasMore: snap.size === FINAL_HISTORY_PAGE_SIZE,
      };
    })();
    state.pages[index] = load;
    // A failed read must not be cached, or every later card would fail the same way until reload.
    load.catch(() => { if (state.pages[index] === load) delete state.pages[index]; });
  }
  return state.pages[index];
}

async function fetchExerciseProgress(exerciseId) {
  const cacheKey = `${currentUser?.uid || "signed-out"}:${exerciseId}`;
  if (exerciseProgressCache.has(cacheKey)) return exerciseProgressCache.get(cacheKey);
  const request = (async () => {
    const localProgress = readLocalExerciseProgress(exerciseId);
    // Stops after FINAL_HISTORY_MAX_PAGES pages: an exercise you have never logged would otherwise read every
    // workout you have ever saved. `complete` is false when the cap cut the scan short.
    const fetchFinalizedSessions = async () => {
      const workouts = [];
      let sessions = [];
      for (let index = 0; index < FINAL_HISTORY_MAX_PAGES; index++) {
        const page = await loadFinalHistoryPage(index);
        workouts.push(...page.workouts);
        sessions = selectPreviousExerciseSessions(
          workouts,
          exerciseId,
          activeWorkoutRef?.id || null,
          5,
          isCompletedSet,
          completedExerciseSetRows
        );
        if (sessions.length >= 5 || !page.hasMore) return { sessions, complete: true };
      }
      return { sessions, complete: false };
    };
    const [historyResult, lastSetsResult, prResult] = await Promise.allSettled([
      fetchFinalizedSessions(),
      getDoc(doc(db, "users", currentUser.uid, "exercise_last_sets", exerciseId)),
      getDoc(doc(db, "users", currentUser.uid, "prs", exerciseId)),
    ]);
    const lastData = lastSetsResult.status === "fulfilled" && lastSetsResult.value.exists()
      ? lastSetsResult.value.data()
      : null;
    const derivedSessions = lastData &&
      lastData.sourceExerciseCompleted === true &&
      (lastData.unit === "lb" || lastData.unit === "kg") &&
      lastData.sourceWorkoutId !== activeWorkoutRef?.id
      ? normalizeCachedExerciseSessions([{
        workoutId: lastData.sourceWorkoutId || "last-sets-cache",
        date: lastData.sourceWorkoutDate || "",
        unit: lastData.unit,
        exerciseNote: String(lastData.exerciseNote || "").slice(0, 500),
        sets: lastData.sets,
        updatedAtMs: Number(lastData.updatedAtMs) || 0,
      }], 1, isCompletedSet)
      : [];
    const historyUnavailable = historyResult.status === "rejected" || navigator.onLine === false;
    const sessions = resolveExerciseSessions({
      history: historyResult.status === "fulfilled" ? historyResult.value : null,
      derivedSessions,
      cachedSessions: localProgress?.sessions || [],
      historyUnavailable,
      limit: 5,
      isCompletedSet,
    });
    const latestSession = sessions[0] || null;
    const pr = prResult.status === "fulfilled" && prResult.value.exists()
      ? prResult.value.data()
      : localProgress?.pr || null;
    const exerciseNote = latestSession?.exerciseNote || (
      lastData && latestSession && lastData.sourceWorkoutId === latestSession.workoutId ? String(lastData.exerciseNote || "").slice(0, 500) : ""
    ) || String(localProgress?.exerciseNote || "").slice(0, 500);
    const progress = {
      status: historyUnavailable ? (navigator.onLine === false ? "offline" : "error") : "ready",
      sessions,
      pr,
      exerciseNote,
    };
    if (sessions.length) writeLocalExerciseProgress(exerciseId, progress);
    else if (!historyUnavailable) clearLocalExerciseProgress([exerciseId]);
    return progress;
  })();
  exerciseProgressCache.set(cacheKey, request);
  return request;
}

async function ensureExerciseProgressLoaded(exercise, options = {}) {
  if (!currentUser || !exercise?.exerciseId) return;
  const cacheKey = `${currentUser.uid}:${exercise.exerciseId}`;
  if (options.force) exerciseProgressCache.delete(cacheKey);
  const localProgress = readLocalExerciseProgress(exercise.exerciseId);
  const initialSessions = normalizeCachedExerciseSessions([
    ...(exercise.progress?.sessions || []),
    ...(localProgress?.sessions || []),
  ], 5, isCompletedSet);
  exercise.progress = {
    status: navigator.onLine === false && initialSessions.length ? "offline" : "loading",
    sessions: initialSessions,
    pr: exercise.progress?.pr || localProgress?.pr || null,
    exerciseNote: exercise.progress?.exerciseNote || localProgress?.exerciseNote || "",
  };
  exercise.lastSets = initialSessions[0]?.sets || (exercise.lastSets || []).filter(isCompletedSet);
  updateExerciseProgressPanel(exercise);
  try {
    const progress = await fetchExerciseProgress(exercise.exerciseId);
    if (!workoutState.exercises.includes(exercise)) return;
    exercise.progress = progress;
    exercise.lastSets = progress.sessions?.[0]?.sets || [];
    if (!exercise.exerciseNote && progress.exerciseNote) {
      exercise.exerciseNote = progress.exerciseNote;
      const card = findExerciseCard(exercise.exerciseId);
      const note = card?.querySelector(".exercise-note-input");
      if (note && !note.value) note.value = progress.exerciseNote;
      scheduleAutosave();
    }
    updateExerciseProgressPanel(exercise);
  } catch (error) {
    console.warn("Exercise progress load failed", error);
    exercise.progress = { status: navigator.onLine === false ? "offline" : "error", sessions: [] };
    exerciseProgressCache.delete(cacheKey);
    updateExerciseProgressPanel(exercise);
  }
}

// ==================== SECURE AI GENERATOR ====================
function clearAiError() {
  if (!els.aiErrorBanner) return;
  els.aiErrorBanner.textContent = "";
  els.aiErrorBanner.classList.add("hidden");
}

function showAiError(msg) {
  const text = msg || "Something went wrong.";
  if (els.aiErrorBanner) {
    els.aiErrorBanner.textContent = text;
    els.aiErrorBanner.classList.remove("hidden");
  } else {
    alert(text);
  }
}

function clearAiPreview() {
  pendingAiRoutine = null;
  if (els.aiPreviewList) els.aiPreviewList.innerHTML = "";
  els.aiPreviewWrap?.classList.add("hidden");
  els.aiPreviewActions?.classList.add("hidden");
}

function renderAiPreview(aiExercises) {
  if (!els.aiPreviewList) return;
  els.aiPreviewList.innerHTML = "";
  aiExercises.forEach((ex, index) => {
    const card = document.createElement("div");
    card.className = "rounded-xl border border-zinc-800 bg-zinc-950/80 px-4 py-3";
    card.innerHTML = `<div class="flex items-start justify-between gap-3"><div><div class="font-medium text-zinc-100">${index + 1}. ${escapeHtml(ex.name)}</div><div class="mt-1 text-sm text-zinc-400">${escapeHtml(String(ex.sets))} sets × ${escapeHtml(ex.reps)}</div></div></div>`;
    els.aiPreviewList.appendChild(card);
  });
  els.aiPreviewWrap?.classList.remove("hidden");
  els.aiPreviewActions?.classList.remove("hidden");
}

async function applyPendingAiRoutine() {
  if (!currentUser || !pendingAiRoutine?.exercises?.length) return;
  if (activeWorkoutRef && !confirm("You have an active workout in progress. Replace it with this AI routine?")) return;
  if (await blockStartIfUnfinishedDraft()) return;
  suppressDraftRecoveryForNewStart();
  clearAiError();
  try {
    els.applyAiPreviewBtn.disabled = true;
    els.discardAiPreviewBtn.disabled = true;
    els.applyAiPreviewBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-2"></i> Applying...`;

    const newExercises = [];
    for (const [index, aiEx] of pendingAiRoutine.exercises.entries()) {
      const dbMatch = await resolveExerciseIdForAi(aiEx.name, index);
      const lastContext = await fetchLastExerciseContextSafe(dbMatch.id);
      const generatedSets = [];
      const numSets = Number(aiEx.sets) || 3;
      for (let i = 0; i < numSets; i++) generatedSets.push({ weight: "", reps: String(aiEx.reps || "10"), rpe: "" });
      newExercises.push({
        exerciseId: dbMatch.id,
        name: dbMatch.name,
        exerciseNote: lastContext.exerciseNote,
        sets: generatedSets,
        lastSets: lastContext.sets,
        addedAt: Date.now(),
        firstEditTime: null,
        lastEditTime: null,
      });
    }

    let targetWorkoutRef = activeWorkoutRef;
    if (!targetWorkoutRef) {
      const workoutDate = resolveDateForNewWorkout();
      targetWorkoutRef = await createWorkoutDraftInFirestore({
        exercises: [],
        date: workoutDate,
        dateKey: workoutDate,
        unit: els.unitSelect?.value || "lb",
      });
    }

    activeWorkoutRef = targetWorkoutRef;
    workoutState.exercises = newExercises;
    workoutState.templateId = null;
    workoutState.routineName = "AI Generated Routine";
    workoutState.focus = [];
    workoutState.notes = "";
    if (els.workoutNotesInput) els.workoutNotesInput.value = "";
    syncFocusUI();
    await saveWorkoutDraft();
    clearAiPreview();
    els.aiModal?.close();
    if (els.aiPromptInput) els.aiPromptInput.value = "";
    setActiveBadge();
    setAuthUI();
    renderWorkoutBuilder();
    await updateResumeDraftButtonState();
    setStatus("AI routine loaded into your workout draft.", "info");
  } catch (e) {
    console.error("AI apply failed", e);
    showAiError(e?.message || "Could not apply this AI routine.");
  } finally {
    els.applyAiPreviewBtn.disabled = false;
    els.discardAiPreviewBtn.disabled = false;
    els.applyAiPreviewBtn.innerHTML = `Use Routine`;
  }
}

function openAiRoutineModal() {
  if (!currentUser) return alert("Please sign in to use the AI Generator.");
  clearAiError();
  clearAiPreview();
  els.aiModal?.showModal();
}
els.openAiModalBtn?.addEventListener("click", openAiRoutineModal);
els.openAiModalBtnRoutines?.addEventListener("click", openAiRoutineModal);
els.closeAiModalBtn?.addEventListener("click", () => { clearAiError(); clearAiPreview(); els.aiModal?.close(); });

els.generateAiBtn?.addEventListener("click", async () => {
  const prompt = (els.aiPromptInput?.value || "").trim();
  if (!prompt) {
    showAiError("Enter a workout prompt first.");
    return;
  }
  if (prompt.length > AI_PROMPT_MAX_LENGTH) {
    showAiError(`Keep the prompt under ${AI_PROMPT_MAX_LENGTH} characters.`);
    return;
  }
  clearAiError();
  try {
    els.generateAiBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-2"></i> Generating...`;
    els.generateAiBtn.disabled = true;
    const generateRoutine = httpsCallable(functions, "generateAiRoutine");
    const response = await generateRoutine({ prompt });
    const payload = response.data;
    if (!payload || typeof payload !== "object") {
      showAiError("Unexpected response from the server. Try again later.");
      return;
    }
    if (!payload.ok || !Array.isArray(payload.exercises) || payload.exercises.length === 0) {
      showAiError(payload.error || "We could not build a routine from that prompt.");
      return;
    }
    pendingAiRoutine = {
      prompt,
      exercises: payload.exercises,
      generatedAtMs: Date.now(),
    };
    renderAiPreview(payload.exercises);
    setStatus("AI routine preview ready.", "info");
  } catch (e) {
    console.error("AI Generation Error", e);
    const msg = e?.message || "Failed to generate AI routine.";
    showAiError(/resource-exhausted|too-many-requests|unauthenticated|invalid-argument/i.test(String(e?.code || msg)) ? msg : `${msg} If this persists, confirm the function is deployed and configured.`);
  } finally {
    els.generateAiBtn.innerHTML = `Generate Routine`;
    els.generateAiBtn.disabled = false;
  }
});
els.applyAiPreviewBtn?.addEventListener("click", () => applyPendingAiRoutine());
els.discardAiPreviewBtn?.addEventListener("click", () => {
  clearAiPreview();
  clearAiError();
  setStatus("AI routine discarded.", "info");
});

// ==================== TEMPLATES ====================
let currentEditTemplateId = null; let currentEditTemplateExercises = [];
let loadedTemplates = [];

function renderTemplatesList() {
    if (!els.templatesList) return;
    els.templatesList.innerHTML = "";
    if (!loadedTemplates.length) { els.templatesList.innerHTML = `<div class="text-zinc-500 text-sm">No routines saved yet.</div>`; return; }
    loadedTemplates.forEach((template, position) => {
        const div = document.createElement("div"); div.className = "bg-zinc-800 p-4 rounded-xl border border-zinc-700 flex justify-between items-center hover:border-indigo-500/50 transition-colors group";
        div.innerHTML = `<div class="flex flex-col gap-1 pr-3"><button type="button" class="moveTemplateUp ${MOVE_BTN_CLASS}" title="Move up" aria-label="Move ${escapeHtml(template.name)} up"${position === 0 ? " disabled" : ""}><i class="fa-solid fa-chevron-up"></i></button><button type="button" class="moveTemplateDown ${MOVE_BTN_CLASS}" title="Move down" aria-label="Move ${escapeHtml(template.name)} down"${position === loadedTemplates.length - 1 ? " disabled" : ""}><i class="fa-solid fa-chevron-down"></i></button></div><div class="flex-1 pr-4 min-w-0"><div class="font-bold text-zinc-100 group-hover:text-indigo-400 transition-colors">${escapeHtml(template.name)}${template.coach ? ` <span class="ml-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wide text-emerald-300">Coach</span>` : ""}</div><div class="text-xs text-zinc-400 mt-1">${(template.exercises || []).map(e => e.name).join(", ").substring(0, 40)}...</div></div><div class="flex items-center gap-2"><button class="editTemplateBtn text-zinc-400 hover:text-white px-3 py-2 rounded-lg bg-zinc-700/50 hover:bg-zinc-700 transition-colors border border-zinc-700"><i class="fa-solid fa-pen"></i></button><button class="startTemplateBtn bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-lg shadow-indigo-900/20 transition-colors">Start</button></div>`;
        div.querySelector(".startTemplateBtn").onclick = () => startWorkoutFromTemplate(template.id, template);
        div.querySelector(".editTemplateBtn").onclick = () => openTemplateEditModal(template.id, template);
        div.querySelector(".moveTemplateUp").onclick = () => moveTemplate(template.id, -1);
        div.querySelector(".moveTemplateDown").onclick = () => moveTemplate(template.id, 1);
        els.templatesList.appendChild(div);
    });
}

async function loadTemplates() {
    if (!currentUser || !els.templatesList) return;
    try {
        const q = query(collection(db, "users", currentUser.uid, "templates"), limit(100));
        const snap = await getDocs(q);
        loadedTemplates = sortRoutines(snap.docs.map((d) => {
            const data = d.data();
            return { ...data, id: d.id, createdAtMs: typeof data.createdAt?.toMillis === "function" ? data.createdAt.toMillis() : 0 };
        }));
        renderTemplatesList();
    } catch (e) {
        console.error("Failed to load routines", e);
        els.templatesList.innerHTML = `<div class="text-red-400 rounded-xl border border-red-500/20 bg-red-500/5 py-6 px-4 text-center text-sm">Could not load routines.</div>`;
    }
}

/** Reorders the routines list and saves the new order so it is the same next time. */
async function moveTemplate(id, delta) {
    if (!currentUser) return;
    const { routines, updates } = moveRoutine(loadedTemplates, id, delta);
    if (!updates.length) return;
    const previous = loadedTemplates;
    loadedTemplates = routines;
    renderTemplatesList();
    try {
        const batch = writeBatch(db);
        updates.forEach(({ id: templateId, order }) => batch.update(doc(db, "users", currentUser.uid, "templates", templateId), { order }));
        await batch.commit();
    } catch (e) {
        console.error("Failed to save routine order", e);
        loadedTemplates = previous;
        renderTemplatesList();
        setStatus("Could not save the new routine order.", "error");
    }
}

function openTemplateEditModal(id, template) { currentEditTemplateId = id; els.editTemplateName.value = template.name; currentEditTemplateExercises = [...(template.exercises || [])]; renderEditTemplateExercises(); els.templateModal.showModal(); }
function renderEditTemplateExercises() {
    els.editTemplateExercises.innerHTML = ""; if (currentEditTemplateExercises.length === 0) { els.editTemplateExercises.innerHTML = `<div class="text-zinc-500 text-sm">No exercises.</div>`; return; }
    currentEditTemplateExercises.forEach((ex, idx) => {
        const div = document.createElement("div"); div.className = "flex justify-between items-center bg-zinc-800 border border-zinc-700 p-3 rounded-lg";
        const last = currentEditTemplateExercises.length - 1;
        div.innerHTML = `<span class="text-sm font-medium text-zinc-200 flex-1 min-w-0 truncate">${escapeHtml(ex.name)}</span><div class="flex items-center gap-2"><button type="button" class="ex-move-up ${MOVE_BTN_CLASS}" title="Move up" aria-label="Move ${escapeHtml(ex.name)} up"${idx === 0 ? " disabled" : ""}><i class="fa-solid fa-chevron-up"></i></button><button type="button" class="ex-move-down ${MOVE_BTN_CLASS}" title="Move down" aria-label="Move ${escapeHtml(ex.name)} down"${idx === last ? " disabled" : ""}><i class="fa-solid fa-chevron-down"></i></button><button type="button" class="ex-remove text-red-400 hover:text-red-300 px-3 py-1 bg-red-400/10 rounded border border-red-400/20" title="Remove"><i class="fa-solid fa-minus"></i></button></div>`;
        div.querySelector(".ex-move-up").onclick = () => { currentEditTemplateExercises = moveListItem(currentEditTemplateExercises, idx, -1); renderEditTemplateExercises(); };
        div.querySelector(".ex-move-down").onclick = () => { currentEditTemplateExercises = moveListItem(currentEditTemplateExercises, idx, 1); renderEditTemplateExercises(); };
        div.querySelector(".ex-remove").onclick = () => { currentEditTemplateExercises.splice(idx, 1); renderEditTemplateExercises(); }; els.editTemplateExercises.appendChild(div);
    });
}
els.saveTemplateChangesBtn?.addEventListener("click", async () => {
    if (!currentEditTemplateId || !currentUser) return; const newName = els.editTemplateName.value.trim(); if (!newName) return alert("Name cannot be empty.");
    try { els.saveTemplateChangesBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`; els.saveTemplateChangesBtn.disabled = true; await updateDoc(doc(db, "users", currentUser.uid, "templates", currentEditTemplateId), { name: newName, exercises: currentEditTemplateExercises }); els.templateModal.close(); loadTemplates(); setStatus("Routine updated", "info"); } catch (e) { alert("Failed to save changes."); } finally { els.saveTemplateChangesBtn.innerHTML = `Save Changes`; els.saveTemplateChangesBtn.disabled = false; }
});
els.deleteTemplateModalBtn?.addEventListener("click", async () => {
    if (!currentEditTemplateId || !currentUser) return;
    if (confirm("Permanently delete this routine?")) {
        try { els.deleteTemplateModalBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`; els.deleteTemplateModalBtn.disabled = true; await deleteDoc(doc(db, "users", currentUser.uid, "templates", currentEditTemplateId)); els.templateModal.close(); loadTemplates(); setStatus("Routine deleted", "info"); } catch (e) { alert("Failed to delete."); } finally { els.deleteTemplateModalBtn.innerHTML = `<i class="fa-solid fa-trash"></i>`; els.deleteTemplateModalBtn.disabled = false; }
    }
});
els.closeTemplateModalBtn?.addEventListener("click", () => els.templateModal.close());

els.saveTemplateBtn?.addEventListener("click", async () => {
    if (!currentUser || !activeWorkoutRef || workoutState.exercises.length === 0) return setStatus("Add exercises to save a routine.", "error");
    const name = prompt("Name your routine (e.g., 'Leg Day', 'Upper Body'):"); if (!name || !name.trim()) return;
    try { const templateExercises = routineExercisesFromWorkout(workoutState.exercises); const docRef = await addDoc(collection(db, "users", currentUser.uid, "templates"), { name: name.trim(), exercises: templateExercises, createdAt: serverTimestamp() }); workoutState.templateId = docRef.id; setActiveBadge(); setStatus("Routine saved successfully!", "info"); loadTemplates(); } catch(e) { setStatus("Failed to save routine.", "error"); }
});

els.updateTemplateBtn?.addEventListener("click", async () => {
    if (!currentUser || !activeWorkoutRef || !workoutState.templateId) return;
    try { els.updateTemplateBtn.disabled = true; els.updateTemplateBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Updating...`; const templateExercises = routineExercisesFromWorkout(workoutState.exercises); await updateDoc(doc(db, "users", currentUser.uid, "templates", workoutState.templateId), { exercises: templateExercises }); setStatus("Routine updated!", "info"); loadTemplates(); } catch(e) { setStatus("Failed to update routine.", "error"); } finally { els.updateTemplateBtn.disabled = false; els.updateTemplateBtn.innerHTML = `Update Routine`; }
});

// ==================== IMPORT ROUTINES ====================
// Paste routines as JSON (for example a coach's weekly plan) and add each one as a new routine with its set targets.
// It only ever adds routines: it never edits or deletes one you already have.
let pendingImportRoutines = [];

function showImportError(message) {
    if (!els.importRoutinesError) return;
    els.importRoutinesError.textContent = message || "";
    els.importRoutinesError.classList.toggle("hidden", !message);
}

function resetImportRoutines() {
    pendingImportRoutines = [];
    showImportError("");
    if (els.importRoutinesPreview) els.importRoutinesPreview.innerHTML = "";
    els.importRoutinesPreviewWrap?.classList.add("hidden");
    if (els.saveImportRoutinesBtn) { els.saveImportRoutinesBtn.disabled = true; els.saveImportRoutinesBtn.textContent = "Add routines"; }
}

function previewImportRoutines() {
    resetImportRoutines();
    const { routines, error } = parseRoutineImport(els.importRoutinesInput?.value || "");
    if (error) return showImportError(error);
    pendingImportRoutines = routines;
    const taken = new Set(loadedTemplates.map((t) => String(t.name || "").trim().toLowerCase()));
    els.importRoutinesPreview.innerHTML = routines.map((r) => `<div class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3"><div class="font-bold text-zinc-100">${escapeHtml(r.name)}</div>${taken.has(r.name.toLowerCase()) ? `<div class="text-xs text-amber-300">You already have a routine with this name. This adds a second one.</div>` : ""}<ul class="mt-1 divide-y divide-zinc-800">${r.exercises.map((e) => `<li class="flex justify-between gap-3 py-1.5 text-sm"><span class="min-w-0 text-zinc-200">${escapeHtml(e.name)}</span><span class="shrink-0 text-right text-zinc-400">${escapeHtml(targetsLine(e.targets))}</span></li>`).join("")}</ul></div>`).join("");
    els.importRoutinesPreviewWrap.classList.remove("hidden");
    els.saveImportRoutinesBtn.disabled = false;
    els.saveImportRoutinesBtn.textContent = `Add ${routines.length} routine${routines.length === 1 ? "" : "s"}`;
}

async function saveImportedRoutines() {
    if (!currentUser) return showImportError("Sign in to import routines.");
    if (!pendingImportRoutines.length) return;
    els.saveImportRoutinesBtn.disabled = true;
    els.saveImportRoutinesBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-2"></i>Adding...`;
    showImportError("");
    const remaining = [...pendingImportRoutines];
    let added = 0;
    try {
        while (remaining.length) {
            const r = remaining[0];
            const exercises = [];
            for (const ex of r.exercises) {
                // Your own exercise first, so its history and PRs carry over; otherwise ExerciseDB, otherwise a new custom one.
                const match = ex.exerciseId ? { id: ex.exerciseId, name: ex.name } : await findOrCreateExerciseId(ex.name);
                if (!match?.id) continue;
                exercises.push({ exerciseId: match.id, name: match.name || ex.name, targets: ex.targets, ...(ex.targetNote ? { targetNote: ex.targetNote } : {}) });
            }
            if (exercises.length) {
                await addDoc(collection(db, "users", currentUser.uid, "templates"), { name: r.name, exercises, createdAt: serverTimestamp(), ...(r.note ? { coach: { reportId: "", note: r.note } } : {}) });
                added += 1;
            }
            remaining.shift();
        }
        els.importRoutinesModal.close();
        if (els.importRoutinesInput) els.importRoutinesInput.value = "";
        resetImportRoutines();
        setStatus(`${added} routine${added === 1 ? "" : "s"} added.`, "info");
    } catch (e) {
        console.error("Routine import failed", e);
        // Keep only the routines that weren't saved, so trying again doesn't add the same one twice.
        pendingImportRoutines = remaining;
        showImportError(`${added ? `Added ${added}. ` : ""}Couldn't add the rest. Check your connection and press the button again.`);
        els.saveImportRoutinesBtn.disabled = false;
        els.saveImportRoutinesBtn.textContent = `Add ${remaining.length} routine${remaining.length === 1 ? "" : "s"}`;
    } finally {
        loadTemplates();
    }
}

els.openImportRoutinesBtn?.addEventListener("click", () => {
    if (!currentUser) return setStatus("Sign in to import routines.", "error");
    resetImportRoutines();
    els.importRoutinesModal.showModal();
});
els.closeImportRoutinesBtn?.addEventListener("click", () => els.importRoutinesModal.close());
els.importRoutinesInput?.addEventListener("input", () => { if (pendingImportRoutines.length) resetImportRoutines(); });
els.previewImportRoutinesBtn?.addEventListener("click", previewImportRoutines);
els.saveImportRoutinesBtn?.addEventListener("click", saveImportedRoutines);

async function startWorkoutFromTemplate(templateId, template) {
    if (!currentUser) return;
    if (activeWorkoutRef && !confirm("You have an active workout. Discard it and start this routine?")) return;
    if (await blockStartIfUnfinishedDraft()) return;
    try {
        suppressDraftRecoveryForNewStart();
        setStatus("Starting Routine...");
        if (els.startWorkoutBtn) els.startWorkoutBtn.disabled = true;
        if (activeWorkoutRef) { await deleteDoc(activeWorkoutRef); clearLocalDraft(); }
        const workoutDate = resolveDateForNewWorkout();
        const newExercises = workoutExercisesFromRoutine(template.exercises);
        activeWorkoutRef = await createWorkoutDraftInFirestore({
          exercises: newExercises,
          templateId,
          routineName: template.name,
          date: workoutDate,
          dateKey: workoutDate,
          unit: els.unitSelect?.value || "lb",
        });
        workoutState.exercises = newExercises;
        workoutState.templateId = templateId;
        workoutState.routineName = template.name;
        workoutState.focus = [];
        workoutState.notes = "";
        if (els.workoutNotesInput) els.workoutNotesInput.value = "";
        syncFocusUI();
        setActiveBadge();
        setAuthUI();
        renderWorkoutBuilder();
        await saveWorkoutDraft();
        await updateResumeDraftButtonState();
        setStatus(template.coach?.note ? `Coach's plan started ✓ ${template.coach.note}` : "Routine started ✓");
        if (currentRoute === "routines") {
          history.pushState(null, "", "index.html");
          handleRouteChange();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
    } catch (e) { setStatus("Failed to start routine.", "error"); } finally { if (els.startWorkoutBtn) els.startWorkoutBtn.disabled = false; }
}

// ==================== WORKOUT FLOW & UI ====================
els.startWorkoutBtn?.addEventListener("click", async () => {
  if (!currentUser || activeWorkoutRef) return;
  try {
    if (await blockStartIfUnfinishedDraft()) return;
    suppressDraftRecoveryForNewStart();
    setStatus("Starting...");
    els.startWorkoutBtn.disabled = true;
    const workoutDate = resolveDateForNewWorkout();
    activeWorkoutRef = await createWorkoutDraftInFirestore({
      exercises: [],
      date: workoutDate,
      dateKey: workoutDate,
      unit: els.unitSelect?.value || "lb",
      routineName: "Custom Workout",
    });
    workoutState.exercises = [];
    workoutState.templateId = null;
    workoutState.routineName = "Custom Workout";
    workoutState.focus = [];
    workoutState.notes = "";
    if (els.workoutNotesInput) els.workoutNotesInput.value = "";
    syncFocusUI();
    await saveWorkoutDraft();
    setActiveBadge();
    setAuthUI();
    renderWorkoutBuilder();
    await updateResumeDraftButtonState();
    setStatus("Workout started ✓");
  } catch (e) {
    setStatus("Failed to start workout.", "error");
  } finally {
    if (els.startWorkoutBtn) els.startWorkoutBtn.disabled = false;
  }
});

els.finishWorkoutBtn?.addEventListener("click", () => completeWorkoutFromDraft());
els.loadMoreWorkoutsBtn?.addEventListener("click", () => refreshRecentWorkoutsPage({ reset: false, renderLoading: false }).catch((e) => {
  console.error("Load more workouts failed", e);
  renderRecentWorkoutsError("Could not load more workouts.");
}));

function renderWorkoutBuilder() {
  if (!els.workoutExercises) return; els.workoutExercises.innerHTML = "";
  if (!currentUser) { els.workoutExercises.innerHTML = `<div class="text-zinc-500 text-center py-8">Sign in to start a workout.</div>`; return; }
  if (!activeWorkoutRef) { els.workoutExercises.innerHTML = `<div class="text-zinc-500 text-center py-8">Select a routine above or start an empty workout.</div>`; return; }
  if (!workoutState.exercises.length) { els.workoutExercises.innerHTML = `<div class="text-zinc-500 text-center py-8">Search and add an exercise to begin tracking.</div>`; return; }

  workoutState.exercises.forEach((ex, exIndex) => {
    hydrateExerciseProgressReference(ex);
    const card = document.createElement("div"); card.className = "bg-zinc-900 border border-zinc-700 rounded-2xl p-5 mb-4";
    card.dataset.exerciseId = ex.exerciseId;
    function trackTime() { if (!ex.firstEditTime) ex.firstEditTime = Date.now(); ex.lastEditTime = Date.now(); }
    const setsHtml = ex.sets.map((s, idx) => {
      const phW = setPlaceholder(ex, idx, "weight");
      const phR = setPlaceholder(ex, idx, "reps");
      return `
        <div class="grid grid-cols-[1fr_1fr_3.5rem] items-end gap-2 sm:flex sm:flex-wrap sm:gap-3 bg-zinc-800 p-3 sm:p-4 rounded-xl border border-zinc-700 mb-3" data-idx="${idx}">
          <div class="col-span-2 row-start-1 self-center text-xs font-semibold text-zinc-300 sm:hidden">Set ${idx + 1}</div>
          <div class="min-w-0 sm:flex-1"><label class="block text-xs text-zinc-400 mb-1"><span class="hidden sm:inline">Set ${idx + 1} - </span>Weight</label><input class="w w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 sm:px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500" type="number" step="0.5" value="${escapeHtml(s.weight)}" placeholder="${escapeHtml(phW)}"></div>
          <div class="min-w-0 sm:flex-1"><label class="block text-xs text-zinc-400 mb-1">Reps</label><input class="r w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 sm:px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500" type="text" value="${escapeHtml(s.reps)}" placeholder="${escapeHtml(phR)}"></div>
          <div class="min-w-0 sm:flex-1"><label class="block text-xs text-zinc-400 mb-1">RPE</label><input class="p w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2 sm:px-3 py-2 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500" type="number" step="0.5" value="${escapeHtml(s.rpe)}" placeholder="-"></div>
          <button class="rem col-start-3 row-start-1 justify-self-end px-2 py-1 sm:px-3 sm:py-2 text-red-400 hover:text-red-300 transition-colors" aria-label="Delete set ${idx + 1}"><i class="fa-solid fa-trash"></i></button>
          <div class="set-comparison col-span-3 w-full text-[11px] leading-relaxed" data-comparison-idx="${idx}">${setComparisonHtml(ex, idx)}</div>
        </div>`;
    }).join("");
    if (ex.exerciseNote == null) ex.exerciseNote = "";
    const favOn = isExerciseFavorite(ex.exerciseId);
    card.innerHTML = `<div class="flex justify-between items-start gap-2 mb-2">
      <div class="font-bold text-xl text-emerald-400 flex-1 min-w-0">${exerciseNameButton(ex.exerciseId, ex.name)}</div>
      <div class="flex flex-col gap-1 shrink-0"><button type="button" class="ex-move-up ${MOVE_BTN_CLASS}" title="Move exercise up" aria-label="Move ${escapeHtml(ex.name)} up"${exIndex === 0 ? " disabled" : ""}><i class="fa-solid fa-chevron-up"></i></button><button type="button" class="ex-move-down ${MOVE_BTN_CLASS}" title="Move exercise down" aria-label="Move ${escapeHtml(ex.name)} down"${exIndex === workoutState.exercises.length - 1 ? " disabled" : ""}><i class="fa-solid fa-chevron-down"></i></button></div>
      <button type="button" class="ex-fav-toggle shrink-0 w-10 h-10 rounded-lg border border-zinc-600 hover:bg-zinc-800 text-amber-400 flex items-center justify-center" title="${favOn ? "Remove from favorites" : "Add to favorites"}" aria-label="Favorite"><i class="fa-star ${favOn ? "fa-solid" : "fa-regular"}"></i></button>
    </div>
    <label class="block text-xs text-zinc-500 mb-1">Notes</label>
    <textarea class="exercise-note-input w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 resize-y min-h-[60px] mb-4" rows="2" placeholder="Add note for this exercise">${escapeHtml(ex.exerciseNote)}</textarea>
    ${ex.targets?.length ? `<div class="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-sm"><span class="font-semibold text-emerald-300"><i class="fa-solid fa-bullseye mr-1"></i>Coach target:</span> <span class="text-zinc-200">${escapeHtml(targetsLine(ex.targets))}</span>${ex.targetNote ? `<div class="mt-0.5 text-xs text-zinc-400">${escapeHtml(ex.targetNote)}</div>` : ""}</div>` : ""}<div class="flex flex-wrap gap-2 mb-4"><button class="addSet bg-zinc-800 hover:bg-zinc-700 text-zinc-100 px-4 py-2 rounded-lg text-sm border border-zinc-600">+ Add Set</button><button class="copyLast bg-zinc-800 hover:bg-zinc-700 text-zinc-100 px-4 py-2 rounded-lg text-sm border border-zinc-600">Copy Last</button>${ex.targets?.length ? `<button class="fillTargets bg-emerald-900/40 hover:bg-emerald-900/70 text-emerald-200 px-4 py-2 rounded-lg text-sm border border-emerald-700/60">Fill targets</button>` : ""}<button class="removeExercise text-red-400 hover:text-red-300 px-4 py-2 text-sm ml-auto">Remove</button></div>${exerciseProgressHtml(ex)}<div>${setsHtml}</div>`;
    const moveExercise = (delta) => { workoutState.exercises = moveListItem(workoutState.exercises, exIndex, delta); renderWorkoutBuilder(); scheduleAutosave(); };
    card.querySelector(".ex-move-up").addEventListener("click", () => moveExercise(-1));
    card.querySelector(".ex-move-down").addEventListener("click", () => moveExercise(1));
    card.querySelector(".ex-fav-toggle").addEventListener("click", (e) => {
      e.preventDefault();
      toggleFavoriteExercise(ex.exerciseId);
      renderWorkoutBuilder();
    });
    card.querySelector(".exercise-note-input").addEventListener("input", (e) => {
      ex.exerciseNote = e.target.value;
      trackTime();
      scheduleAutosave();
    });
    card.querySelector(".addSet").addEventListener("click", () => { ex.sets.push({ weight: "", reps: "", rpe: "" }); trackTime(); renderWorkoutBuilder(); scheduleAutosave(); });
    card.querySelector(".copyLast").addEventListener("click", () => { if (!ex.lastSets?.length) return setStatus("No previous sets found"); ex.sets = ex.lastSets.map(s => ({ weight: s.weight, reps: s.reps, rpe: "" })); trackTime(); renderWorkoutBuilder(); scheduleAutosave(); });
    card.querySelector(".fillTargets")?.addEventListener("click", () => {
      // The coach's weight and reps in every set it planned (sets already logged keep what you typed).
      ex.targets.forEach((t, i) => {
        const set = ex.sets[i] || (ex.sets[i] = { weight: "", reps: "", rpe: "" });
        if (!String(set.weight ?? "").trim() && !String(set.reps ?? "").trim()) Object.assign(set, { weight: t.weight, reps: t.reps });
      });
      trackTime(); renderWorkoutBuilder(); scheduleAutosave();
    });
    card.querySelector(".removeExercise").addEventListener("click", () => { workoutState.exercises.splice(exIndex, 1); renderWorkoutBuilder(); scheduleAutosave(); });
    card.querySelectorAll("[data-idx]").forEach(row => {
      const idx = Number(row.dataset.idx);
      row.querySelector(".w").addEventListener("input", e => { ex.sets[idx].weight = e.target.value; trackTime(); updateSetComparisonRow(card, ex, idx); scheduleAutosave(); });
      row.querySelector(".r").addEventListener("input", e => { ex.sets[idx].reps = e.target.value; trackTime(); updateSetComparisonRow(card, ex, idx); scheduleAutosave(); });
      row.querySelector(".p").addEventListener("input", e => { ex.sets[idx].rpe = e.target.value; trackTime(); scheduleAutosave(); });
      row.querySelector(".rem").addEventListener("click", () => { ex.sets.splice(idx, 1); if (!ex.sets.length) ex.sets.push({ weight: "", reps: "", rpe: "" }); trackTime(); renderWorkoutBuilder(); scheduleAutosave(); });
    });
    els.workoutExercises.appendChild(card);
    card.querySelector(".retry-progress")?.addEventListener("click", () => ensureExerciseProgressLoaded(ex, { force: true }));
    if (!exerciseProgressLoadsStarted.has(ex)) {
      exerciseProgressLoadsStarted.add(ex);
      ensureExerciseProgressLoaded(ex).catch(() => {});
    }
  });
}

// ==================== PRS, ANALYTICS & CHARTS ====================
// Records are worked out from every finished workout (js/prRecords.js), so they always match the workouts:
// fixing a set in a workout fixes its records.
let prPage = null;

async function loadPrsPage() {
  if (!currentUser || !els.prsList) return;
  els.prsList.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Loading your records…</div>`;
  try {
    const snap = await getDocs(query(
      collection(db, "users", currentUser.uid, "workouts"),
      where("status", "==", "final"),
      orderBy("updatedAtMs", "desc"),
      limit(2000)
    ));
    const workouts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const data = buildPrRecords(workouts, { completedSets: completedExerciseSetRows, today: localCalendarDateKey() });
    prPage = { data, group: "All", sort: "group", search: "", showOneOffs: false, recentShown: 9 };
    renderPrsPage();
    const linked = location.hash.match(/^#ex=(.+)$/);
    if (linked) openPrDetail(decodeURIComponent(linked[1]));
  } catch (e) {
    console.error("PR page load failed", e);
    els.prsList.innerHTML = `<div class="rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-6 text-center text-sm text-red-300">Couldn't load your workouts. Check your connection and reload the page.</div>`;
  }
}

function renderPrsSignedOut() {
  if (els.prsList) els.prsList.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Log in to see your personal records.</div>`;
}

const prNum = (n) => String(Math.round((Number(n) || 0) * 10) / 10);
const prSetText = (s) => (s ? (Number(s.weight) > 0 ? `${prNum(s.weight)} ${s.unit} × ${s.reps}` : `${s.reps} reps`) : "");

function prShortDate(key) {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  const sameYear = y === new Date().getFullYear();
  return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, { month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) });
}

function prDaysAgo(key) {
  const days = daysBetweenKeys(key, localCalendarDateKey());
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

const PR_KINDS = {
  heaviest: { label: "Heaviest ever", cls: "border-amber-400/30 bg-amber-400/10 text-amber-300", icon: "fa-weight-hanging" },
  strength: { label: "Stronger set", cls: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300", icon: "fa-bolt" },
  reps: { label: "Most reps", cls: "border-sky-400/30 bg-sky-400/10 text-sky-300", icon: "fa-repeat" },
};

function prKindBadge(kind) {
  const k = PR_KINDS[kind] || PR_KINDS.strength;
  return `<span class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${k.cls}"><i class="fa-solid ${k.icon}"></i>${k.label}</span>`;
}

// What a PR beat, in words: "+90 lb · was 540 lb × 10 (Mar 6)".
function prGainText(pr) {
  const was = `was ${prSetText(pr.previous)} (${prShortDate(pr.previous.date)})`;
  if (pr.kind === "heaviest") return `+${prNum(pr.gain)} ${pr.set.unit} · ${was}`;
  if (pr.kind === "reps") return `+${pr.gain} rep${pr.gain === 1 ? "" : "s"} · ${was}`;
  return `Est. 1-rep max ${Math.round(pr.estimatedMax)} ${pr.set.unit} (+${Math.round(pr.gain)}) · best before: ${prSetText(pr.previous)}`;
}

function prStatusChip(ex) {
  const chip = (cls, text) => `<span class="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cls}">${text}</span>`;
  if (ex.status === "new") return chip("border-emerald-400/30 bg-emerald-400/10 text-emerald-300", `<i class="fa-solid fa-arrow-trend-up mr-1.5"></i>PR ${prDaysAgo(ex.lastPr.date)}`);
  if (ex.status === "stalled") return chip("border-amber-400/30 bg-amber-400/10 text-amber-300", `No PR in ${ex.sessionsSincePr} sessions`);
  if (ex.status === "resting") return chip("border-zinc-700 bg-zinc-800/60 text-zinc-400", `Not done since ${prShortDate(ex.lastDate)}`);
  if (ex.status === "baseline") return chip("border-zinc-700 bg-zinc-800/60 text-zinc-400", `Done once · ${prShortDate(ex.lastDate)}`);
  return chip("border-zinc-700 bg-zinc-800/60 text-zinc-300", ex.lastPr ? `Last PR ${prShortDate(ex.lastPr.date)}` : "No PR yet");
}

function prSparkline(values, color, width = 72, height = 22) {
  if (!values || values.length < 2) return `<span class="inline-block" style="width:${width}px"></span>`;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = (i) => 2 + (i / (values.length - 1)) * (width - 4);
  const y = (v) => height - 2 - ((v - lo) / Math.max(1e-9, hi - lo)) * (height - 4);
  const points = values.map((v, i) => `${x(i).toFixed(1)},${(hi === lo ? height / 2 : y(v)).toFixed(1)}`).join(" ");
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true" class="shrink-0"><polyline points="${points}" fill="none" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

function renderPrsPage() {
  if (!prPage || !els.prsList) return;
  const { summary, feed, exercises } = prPage.data;
  if (!exercises.length) {
    els.prsList.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm leading-relaxed text-zinc-500">No records yet. Finish a workout with at least one set that has reps, and your bests show up here.</div>`;
    return;
  }
  const trend = summary.prsLast30 - summary.prsPrevious30;
  const trendText = trend > 0 ? `<span class="text-emerald-400"><i class="fa-solid fa-arrow-up mr-1"></i>${trend} more</span> than the 30 days before` : trend < 0 ? `<span class="text-amber-300"><i class="fa-solid fa-arrow-down mr-1"></i>${-trend} fewer</span> than the 30 days before` : "same as the 30 days before";
  const tile = (label, value, sub, attrs = "") => `<div ${attrs} class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 ${attrs ? "cursor-pointer transition hover:border-zinc-600" : ""}"><div class="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">${label}</div><div class="mt-1 text-2xl font-black text-white">${value}</div><div class="mt-1 text-xs leading-snug text-zinc-400">${sub}</div></div>`;
  const jump = summary.biggestJump;
  const tiles = [
    tile("PRs · last 30 days", summary.prsLast30, trendText),
    tile("Exercises improving", `${summary.improvedLast30}<span class="text-base font-semibold text-zinc-500"> of ${summary.trainedLast30}</span>`, "you trained in the last 30 days set a PR"),
    tile("Stalled", summary.stalled, summary.stalled ? "no PR in 5+ sessions. Tap to see them" : "every exercise you train is moving", summary.stalled ? `data-pr-show-stalled role="button" tabindex="0"` : ""),
    jump
      ? tile("Biggest jump · 30 days", `+${jump.pct}%`, `${escapeHtml(jump.name)}: est. 1-rep max ${Math.round(jump.from)} → ${Math.round(jump.to)}`, `data-pr-ex="${escapeHtml(jump.exerciseId)}" role="button" tabindex="0"`)
      : tile("Latest PR", summary.lastPr ? prShortDate(summary.lastPr.date) : "—", summary.lastPr ? escapeHtml(summary.lastPr.name) : "none yet"),
  ].join("");

  els.prsList.innerHTML = `
    <section class="grid grid-cols-2 gap-3 lg:grid-cols-4">${tiles}</section>
    <section class="mt-8">
      <div class="mb-3 flex items-baseline justify-between gap-3"><h2 class="text-lg font-bold text-zinc-100">Recent PRs</h2><span class="text-xs text-zinc-500">${feed.length} PRs since ${prShortDate(exercises.reduce((a, e) => (e.firstDate < a ? e.firstDate : a), exercises[0].firstDate))}</span></div>
      <div id="prRecent"></div>
    </section>
    <section id="prAllExercises" class="mt-8 scroll-mt-20">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-zinc-100">All exercises</h2>
        <div class="flex w-full gap-2 sm:w-auto">
          <input id="prSearch" type="search" placeholder="Find an exercise" value="${escapeHtml(prPage.search)}" class="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none sm:w-56" />
          <select id="prSort" aria-label="Sort exercises" class="rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 focus:border-emerald-500 focus:outline-none">
            <option value="group">By muscle</option><option value="recent">Latest PR</option><option value="stalled">Stalled first</option><option value="trained">Most trained</option><option value="name">A–Z</option>
          </select>
        </div>
      </div>
      <div id="prGroupChips" class="mb-4 flex flex-wrap gap-2"></div>
      <div id="prExerciseList"></div>
    </section>`;
  document.getElementById("prSort").value = prPage.sort;
  renderPrRecent();
  renderPrExerciseList();
}

function renderPrRecent() {
  const box = document.getElementById("prRecent");
  if (!box) return;
  const { feed } = prPage.data;
  if (!feed.length) {
    box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">No PRs yet. Your first session of each exercise is the starting point; beat it next time.</div>`;
    return;
  }
  const shown = feed.slice(0, prPage.recentShown);
  const cards = shown.map((pr) => `
    <button type="button" data-pr-ex="${escapeHtml(pr.exerciseId)}" class="w-[78%] min-w-0 shrink-0 snap-start rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 text-left transition hover:border-zinc-600 sm:w-auto">
      <div class="flex items-center justify-between gap-2">${prKindBadge(pr.kind)}<span class="text-xs text-zinc-500">${prShortDate(pr.date)}</span></div>
      <div class="mt-2 truncate font-semibold text-zinc-100">${escapeHtml(pr.name)}</div>
      <div class="mt-0.5 text-2xl font-black tracking-tight text-white">${Number(pr.set.weight) > 0 ? `${prNum(pr.set.weight)}<span class="ml-1 text-sm font-semibold text-zinc-400">${pr.set.unit} × ${pr.set.reps}</span>` : `${pr.set.reps}<span class="ml-1 text-sm font-semibold text-zinc-400">reps</span>`}</div>
      <div class="mt-1 text-xs leading-snug text-zinc-400">${escapeHtml(prGainText(pr))}</div>
    </button>`).join("");
  const more = feed.length > shown.length
    ? `<button type="button" data-pr-more class="mt-3 w-full rounded-xl border border-zinc-800 py-2.5 text-sm font-semibold text-zinc-300 transition hover:border-zinc-600 hover:text-white">Show older PRs (${feed.length - shown.length} more)</button>`
    : "";
  box.innerHTML = `<div class="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">${cards}</div>${more}`;
}

function prVisibleExercises() {
  const search = prPage.search.trim().toLowerCase();
  return prPage.data.exercises.filter((ex) =>
    (search ? ex.name.toLowerCase().includes(search) : prPage.showOneOffs || ex.sessionCount > 1) &&
    (prPage.group === "All" || ex.group === prPage.group));
}

function prSortExercises(list) {
  const byTrained = (a, b) => b.sessionCount - a.sessionCount || a.name.localeCompare(b.name);
  const sorted = [...list];
  if (prPage.sort === "name") return sorted.sort((a, b) => a.name.localeCompare(b.name));
  if (prPage.sort === "recent") return sorted.sort((a, b) => (b.lastPr?.date || "").localeCompare(a.lastPr?.date || "") || byTrained(a, b));
  if (prPage.sort === "stalled") {
    const rank = (ex) => (ex.status === "stalled" ? 0 : ex.status === "steady" ? 1 : ex.status === "new" ? 2 : 3);
    return sorted.sort((a, b) => rank(a) - rank(b) || b.sessionsSincePr - a.sessionsSincePr || byTrained(a, b));
  }
  return sorted.sort(byTrained);
}

function prExerciseRow(ex) {
  const color = ex.status === "new" ? "#34d399" : ex.status === "stalled" ? "#fbbf24" : "#71717a";
  const metric = (label, value, sub = "") => `<div class="min-w-0 sm:w-32"><div class="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">${label}</div><div class="truncate text-base font-bold text-zinc-100">${value}${sub ? `<span class="ml-1 text-xs font-medium text-zinc-400">${sub}</span>` : ""}</div></div>`;
  const metrics = ex.bodyweight
    ? metric("Most reps", ex.mostReps.reps, "reps") + (ex.heaviest ? metric("Most added", prNum(ex.heaviest.weight), `${ex.heaviest.unit} × ${ex.heaviest.reps}`) : metric("Load", "Bodyweight"))
    : metric("Heaviest", prNum(ex.heaviest?.weight), `${ex.heaviest?.unit || ""} × ${ex.heaviest?.reps || 0}`) + metric("Est. 1-rep max", Math.round(ex.best?.estimatedMax || 0), ex.best?.unit || "");
  return `
    <button type="button" data-pr-ex="${escapeHtml(ex.id)}" class="flex w-full flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-left transition hover:border-zinc-600 sm:flex-row sm:items-center">
      <div class="flex min-w-0 flex-1 items-start justify-between gap-3">
        <div class="min-w-0"><div class="font-semibold leading-snug text-zinc-100 sm:truncate">${escapeHtml(ex.name)}</div><div class="text-xs text-zinc-500">${ex.sessionCount} session${ex.sessionCount === 1 ? "" : "s"} · last ${prShortDate(ex.lastDate)}</div></div>
        <div class="sm:hidden">${prStatusChip(ex)}</div>
      </div>
      <div class="grid grid-cols-[1fr_1fr_auto] items-center gap-3 sm:flex sm:gap-4">${metrics}${prSparkline(ex.trend, color)}</div>
      <div class="hidden w-40 justify-end sm:flex">${prStatusChip(ex)}</div>
    </button>`;
}

function renderPrExerciseList() {
  const listBox = document.getElementById("prExerciseList");
  const chipBox = document.getElementById("prGroupChips");
  if (!listBox || !chipBox) return;
  const counted = prPage.data.exercises.filter((ex) => prPage.showOneOffs || prPage.search.trim() || ex.sessionCount > 1);
  const groups = PR_GROUPS.filter((g) => counted.some((ex) => ex.group === g));
  chipBox.innerHTML = ["All", ...groups].map((g) => {
    const n = g === "All" ? counted.length : counted.filter((ex) => ex.group === g).length;
    const active = prPage.group === g;
    return `<button type="button" data-pr-group="${g}" aria-pressed="${active}" class="rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "border-emerald-500 bg-emerald-500/15 text-emerald-300" : "border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200"}">${g} <span class="${active ? "text-emerald-400/70" : "text-zinc-600"}">${n}</span></button>`;
  }).join("");

  const visible = prSortExercises(prVisibleExercises());
  let html = "";
  if (!visible.length) {
    html = `<div class="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">No exercises match.</div>`;
  } else if (prPage.sort === "group" && prPage.group === "All") {
    for (const g of PR_GROUPS) {
      const rows = visible.filter((ex) => ex.group === g);
      if (!rows.length) continue;
      html += `<h3 class="mb-2 mt-5 text-xs font-bold uppercase tracking-wider text-zinc-500 first:mt-0">${g} <span class="text-zinc-700">· ${rows.length}</span></h3><div class="space-y-2">${rows.map(prExerciseRow).join("")}</div>`;
    }
  } else {
    html = `<div class="space-y-2">${visible.map(prExerciseRow).join("")}</div>`;
  }
  const oneOffs = prPage.data.exercises.filter((ex) => ex.sessionCount === 1 && (prPage.group === "All" || ex.group === prPage.group)).length;
  if (!prPage.search.trim() && oneOffs) {
    html += `<button type="button" data-pr-oneoffs class="mt-4 w-full rounded-xl border border-zinc-800 py-2.5 text-sm font-semibold text-zinc-400 transition hover:border-zinc-600 hover:text-white">${prPage.showOneOffs ? `Hide the ${oneOffs} exercises done only once` : `Show ${oneOffs} exercises done only once`}</button>`;
  }
  listBox.innerHTML = html;
}

// The detail chart: one point per session (estimated 1-rep max, or reps for bodyweight), PR sessions in gold.
function prChartSvg(ex, width) {
  const sessions = ex.sessions;
  if (sessions.length < 2) return "";
  const height = 170;
  const padL = 34;
  const padR = 8;
  const padT = 10;
  const padB = 22;
  const span = Math.max(1, daysBetweenKeys(sessions[0].date, sessions[sessions.length - 1].date));
  const scores = sessions.map((s) => s.score);
  const lo = Math.floor(Math.min(...scores) * 0.95);
  const hi = Math.ceil(Math.max(...scores) * 1.03);
  const x = (s) => padL + (daysBetweenKeys(sessions[0].date, s.date) / span) * (width - padL - padR);
  const y = (v) => padT + (1 - (v - lo) / Math.max(1, hi - lo)) * (height - padT - padB);
  const best = Math.max(...scores);
  const line = sessions.map((s) => `${x(s).toFixed(1)},${y(s.score).toFixed(1)}`).join(" ");
  const dots = sessions.map((s) => s.pr
    ? `<circle cx="${x(s).toFixed(1)}" cy="${y(s.score).toFixed(1)}" r="4" fill="#fbbf24" stroke="#111" stroke-width="1.5"><title>${prShortDate(s.date)}: PR</title></circle>`
    : `<circle cx="${x(s).toFixed(1)}" cy="${y(s.score).toFixed(1)}" r="2" fill="#34d399"/>`).join("");
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${ex.bodyweight ? "Most reps" : "Estimated 1-rep max"} per session" style="display:block">
    <line x1="${padL}" x2="${width - padR}" y1="${y(best)}" y2="${y(best)}" stroke="#fbbf24" stroke-opacity="0.35" stroke-dasharray="3 3"/>
    <text x="0" y="${y(hi) + 8}" fill="#a1a1aa" font-size="10">${hi}</text>
    <text x="0" y="${y(lo)}" fill="#a1a1aa" font-size="10">${lo}</text>
    <text x="${padL}" y="${height - 4}" fill="#71717a" font-size="10">${prShortDate(sessions[0].date)}</text>
    <text x="${width - padR}" y="${height - 4}" fill="#71717a" font-size="10" text-anchor="end">${prShortDate(sessions[sessions.length - 1].date)}</text>
    <polyline points="${line}" fill="none" stroke="#34d399" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
}

function openPrDetail(exerciseId) {
  const ex = prPage?.data.exercises.find((e) => e.id === exerciseId);
  const dialog = document.getElementById("prDetailDialog");
  const content = document.getElementById("prDetailContent");
  if (!ex || !dialog || !content) return;
  const stat = (label, value, sub) => `<div class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3"><div class="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">${label}</div><div class="mt-0.5 text-lg font-black text-white">${value}</div><div class="text-xs text-zinc-500">${sub}</div></div>`;
  const stats = ex.bodyweight
    ? stat("Most reps", `${ex.mostReps.reps} reps`, prShortDate(ex.mostReps.date)) +
      (ex.heaviest ? stat("Most added weight", prSetText(ex.heaviest), prShortDate(ex.heaviest.date)) : stat("Sessions", ex.sessionCount, `since ${prShortDate(ex.firstDate)}`))
    : stat("Heaviest", prSetText(ex.heaviest), prShortDate(ex.heaviest.date)) +
      stat("Est. 1-rep max", `${Math.round(ex.best.estimatedMax)} ${ex.best.unit}`, `from ${prSetText(ex.best)} · ${prShortDate(ex.best.date)}`);
  const recordRows = ex.recordSets.map((s) => `<div class="flex items-center justify-between gap-3 border-t border-zinc-800 py-2 text-sm first:border-t-0"><span class="font-semibold text-zinc-100">${prSetText(s)}</span><span class="text-xs text-zinc-500">${prShortDate(s.date)}</span></div>`).join("");
  const history = [...ex.prs].reverse().map((pr) => `<div class="border-t border-zinc-800 py-2.5 first:border-t-0"><div class="flex flex-wrap items-center justify-between gap-2"><span class="flex items-center gap-2">${prKindBadge(pr.kind)}<span class="font-semibold text-zinc-100">${prSetText(pr.set)}</span></span><span class="text-xs text-zinc-500">${prShortDate(pr.date)}</span></div><div class="mt-1 text-xs text-zinc-400">${escapeHtml(prGainText(pr))}</div></div>`).join("");
  const recent = [...ex.sessions].reverse().slice(0, 5).map((s) => `<div class="border-t border-zinc-800 py-2 first:border-t-0"><div class="flex items-center justify-between text-xs"><span class="font-semibold text-zinc-300">${prShortDate(s.date)}</span>${s.pr ? prKindBadge(s.pr) : ""}</div><div class="mt-1 text-xs text-zinc-500">${s.sets.map(prSetText).join(" · ")}</div></div>`).join("");
  content.innerHTML = `
    <div class="mb-4 flex items-start justify-between gap-3">
      <div class="min-w-0"><h3 class="text-xl font-bold text-white">${exerciseNameButton(ex.id, ex.name)}</h3><div class="mt-0.5 text-xs text-zinc-500">${ex.group} · ${ex.sessionCount} session${ex.sessionCount === 1 ? "" : "s"} since ${prShortDate(ex.firstDate)} · ${ex.prs.length} PR${ex.prs.length === 1 ? "" : "s"}</div></div>
      <button type="button" data-pr-close class="-mr-1 rounded-lg p-2 text-zinc-500 outline-none transition hover:bg-zinc-800 hover:text-white focus-visible:ring-2 focus-visible:ring-zinc-500" aria-label="Close"><i class="fa-solid fa-xmark text-lg"></i></button>
    </div>
    <div class="mb-4">${prStatusChip(ex)}</div>
    <div class="grid grid-cols-2 gap-3">${stats}</div>
    ${ex.sessions.length > 1 ? `<div class="mt-5"><div class="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500">${ex.bodyweight ? "Most reps" : "Estimated 1-rep max"} per session <span class="font-normal normal-case tracking-normal text-zinc-600">· gold = PR</span></div><div id="prDetailChart"></div></div>` : ""}
    ${recordRows ? `<div class="mt-5"><div class="text-xs font-bold uppercase tracking-wider text-zinc-500">Unbeaten sets</div><div class="mb-1 text-xs text-zinc-600">No other set had as much weight and as many reps. Beat one of these to set a PR.</div>${recordRows}</div>` : ""}
    <div class="mt-5"><div class="mb-1 text-xs font-bold uppercase tracking-wider text-zinc-500">PR history</div>${history || `<div class="py-2 text-sm text-zinc-500">No PRs yet. ${ex.sessionCount === 1 ? "Your first session is the starting point." : "Beat your best set to get one."}</div>`}</div>
    <div class="mt-5"><div class="mb-1 text-xs font-bold uppercase tracking-wider text-zinc-500">Recent sessions</div>${recent}</div>
    <p class="mt-5 text-xs leading-relaxed text-zinc-600">A wrong number here comes from a logged set: edit that workout and this page follows.</p>`;
  if (!dialog.open) dialog.showModal();
  content.scrollTop = 0;
  // Drawn once the dialog is open, so it can be as wide as the dialog really is.
  const chart = document.getElementById("prDetailChart");
  if (chart) chart.innerHTML = prChartSvg(ex, Math.max(240, Math.min(640, chart.clientWidth || 300)));
}

els.prsList?.addEventListener("click", (event) => {
  if (!prPage) return;
  const target = event.target.closest("[data-pr-ex],[data-pr-group],[data-pr-more],[data-pr-oneoffs],[data-pr-show-stalled]");
  if (!target) return;
  if (target.hasAttribute("data-pr-ex")) return openPrDetail(target.getAttribute("data-pr-ex"));
  if (target.hasAttribute("data-pr-group")) {
    prPage.group = target.getAttribute("data-pr-group");
    return renderPrExerciseList();
  }
  if (target.hasAttribute("data-pr-more")) {
    prPage.recentShown += 9;
    return renderPrRecent();
  }
  if (target.hasAttribute("data-pr-oneoffs")) {
    prPage.showOneOffs = !prPage.showOneOffs;
    return renderPrExerciseList();
  }
  if (target.hasAttribute("data-pr-show-stalled")) {
    prPage.sort = "stalled";
    prPage.group = "All";
    const sort = document.getElementById("prSort");
    if (sort) sort.value = "stalled";
    renderPrExerciseList();
    document.getElementById("prAllExercises")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
els.prsList?.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches("[role=button]")) {
    event.preventDefault();
    event.target.click();
  }
});
els.prsList?.addEventListener("input", (event) => {
  if (!prPage || event.target.id !== "prSearch") return;
  prPage.search = event.target.value;
  renderPrExerciseList();
});
els.prsList?.addEventListener("change", (event) => {
  if (!prPage || event.target.id !== "prSort") return;
  prPage.sort = event.target.value;
  renderPrExerciseList();
});
document.getElementById("prDetailDialog")?.addEventListener("click", (event) => {
  const dialog = event.currentTarget;
  if (event.target === dialog || event.target.closest("[data-pr-close]")) dialog.close();
});

let analyticsWindowWorkouts = [];

function workoutSummariesCollection() {
  return collection(db, "users", currentUser.uid, "workout_summaries");
}

function mergeWorkoutLikeRecords(...lists) {
  const byId = new Map();
  const scoreRecord = (record) => {
    let score = 0;
    if (Array.isArray(record?.exerciseSummaries) && record.exerciseSummaries.length) score += 4;
    if (Array.isArray(record?.exercises) && record.exercises.length) score += 3;
    if (Array.isArray(record?.focus) && record.focus.length) score += 2;
    if (typeof record?.routineName === "string" && record.routineName.trim()) score += 1;
    return score;
  };

  lists.forEach((list) => {
    (list || []).forEach((record) => {
      if (!record?.id) return;
      const existing = byId.get(record.id);
      if (!existing) {
        byId.set(record.id, record);
        return;
      }
      const merged = { ...existing, ...record };
      const existingScore = scoreRecord(existing);
      const nextScore = scoreRecord(record);
      if (nextScore > existingScore) {
        byId.set(record.id, merged);
        return;
      }
      if (nextScore === existingScore && (Number(record.updatedAtMs) || 0) >= (Number(existing.updatedAtMs) || 0)) {
        byId.set(record.id, merged);
      } else {
        byId.set(record.id, { ...record, ...existing });
      }
    });
  });

  return [...byId.values()];
}

function resetWorkoutAnalyticsCaches() {
  analyticsWindowWorkouts = [];
}

function scheduleAnalyticsRefresh(delayMs = 1500) {
  window.setTimeout(() => {
    resetWorkoutAnalyticsCaches();
    loadAnalytics().catch(() => {});
  }, delayMs);
}

/** Canonical order for heatmap segments (matches legend). */
const HEAT_FOCUS_ORDER = ["Legs", "Chest", "Shoulders", "Back"];
/** Tailwind-equivalent single-cell classes (1 category only). */
const HEAT_SINGLE_CLASS = {
  Legs: "heat-legs-fill shadow-[0_0_8px_rgba(59,130,246,0.5)]",
  Chest: "heat-chest-fill shadow-[0_0_8px_rgba(249,115,22,0.5)]",
  Shoulders: "heat-shoulders-fill shadow-[0_0_8px_rgba(168,85,247,0.5)]",
  Back: "heat-back-cell",
  _none: "bg-zinc-400 shadow-[0_0_8px_rgba(161,161,170,0.5)]",
};
/** Hex for multi-segment CSS gradients (same hues as legend). */
const HEAT_HEX = { Legs: "#3b82f6", Chest: "#f97316", Shoulders: "#a855f7", Back: "#10b981" };

/** Unique focus categories for a calendar day across all finished workouts; max 4; repeats in same category count once. */
function uniqueHeatFocusesForDay(dayWorkouts) {
  const seen = new Set();
  (dayWorkouts || []).forEach((w) => {
    (w.focus || []).forEach((f) => {
      if (HEAT_FOCUS_ORDER.includes(f)) seen.add(f);
    });
  });
  return HEAT_FOCUS_ORDER.filter((f) => seen.has(f)).slice(0, 4);
}

/**
 * Build background for one heatmap cell: 1 = solid Tailwind class; 2 = diagonal split TL–BR;
 * 3 = three 120° conic wedges; 4 = four 90° quadrants (conic from center).
 */
function heatmapCellVisual(focuses, hasWorkout) {
  if (!hasWorkout) return { kind: "rest", className: "bg-zinc-800", style: null };
  const n = focuses.length;
  if (n === 0) return { kind: "single", className: HEAT_SINGLE_CLASS._none, style: null };
  if (n === 1) return { kind: "single", className: HEAT_SINGLE_CLASS[focuses[0]] || HEAT_SINGLE_CLASS._none, style: null };
  const hex = focuses.map((f) => HEAT_HEX[f]);
  if (n === 2) {
    return {
      kind: "split",
      className: "shadow-[0_0_6px_rgba(0,0,0,0.35)]",
      style: `background:linear-gradient(135deg,${hex[0]} 50%,${hex[1]} 50%)`,
    };
  }
  if (n === 3) {
    return {
      kind: "split",
      className: "shadow-[0_0_6px_rgba(0,0,0,0.35)]",
      style: `background:conic-gradient(from 0deg at 50% 50%,${hex[0]} 0deg 120deg,${hex[1]} 120deg 240deg,${hex[2]} 240deg 360deg)`,
    };
  }
  return {
    kind: "split",
    className: "shadow-[0_0_6px_rgba(0,0,0,0.35)]",
    style: `background:conic-gradient(from 0deg at 50% 50%,${hex[0]} 0deg 90deg,${hex[1]} 90deg 180deg,${hex[2]} 180deg 270deg,${hex[3]} 270deg 360deg)`,
  };
}

function parseStoredWorkoutDate(dateValue) {
  if (typeof dateValue !== "string") return null;
  const trimmed = dateValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const parsed = new Date(`${trimmed}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function workoutDisplayMeta(w) {
  const storedDate = parseStoredWorkoutDate(w?.date);
  let displayDate = w.date;
  let timeString = "";
  let dDate = w.date;
  if (storedDate) {
    displayDate = storedDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    dDate = toLocalISODate(storedDate);
    if (w.updatedAtMs) {
      const updatedDate = new Date(w.updatedAtMs);
      if (!Number.isNaN(updatedDate.getTime())) {
        timeString = updatedDate.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
      }
    }
  } else if (w.updatedAtMs) {
    const dObj = new Date(w.updatedAtMs);
    displayDate = dObj.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    timeString = dObj.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    dDate = toLocalISODate(dObj);
  } else if (displayDate && String(displayDate).length > 10 && !String(displayDate).includes("-")) {
    const dObj = new Date(Number(displayDate));
    displayDate = dObj.toLocaleDateString();
    timeString = dObj.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    dDate = toLocalISODate(dObj);
  }
  return { displayDate, timeString, dDate };
}

function workoutDateSortMs(workout) {
  const storedDate = parseStoredWorkoutDate(workout?.date);
  if (storedDate) return storedDate.getTime();
  const updatedAtMs = Number(workout?.updatedAtMs) || 0;
  return updatedAtMs > 0 ? updatedAtMs : 0;
}

function compareWorkoutsByDateDesc(a, b) {
  const dateDiff = workoutDateSortMs(b) - workoutDateSortMs(a);
  if (dateDiff !== 0) return dateDiff;
  return (Number(b?.updatedAtMs) || 0) - (Number(a?.updatedAtMs) || 0);
}

function workoutFullDisplayDate(workout) {
  const { displayDate, timeString } = workoutDisplayMeta(workout || {});
  return timeString ? `${displayDate} at ${timeString}` : displayDate;
}

// ---- Settings -> Heart rate from Apple Health: when readings last arrived, and a code for Health Auto Export.
async function renderHealthStatus() {
  if (!els.healthStatus || !currentUser) return;
  const snap = await getDoc(doc(db, "users", currentUser.uid, "private", "health"));
  const d = snap.exists() ? snap.data() : {};
  if (els.healthTokenBtn) els.healthTokenBtn.textContent = d.tokenHash ? "Make a new code" : "Set up heart rate";
  if (!d.tokenHash) {
    els.healthStatus.textContent = "Not set up yet. Tap Set up heart rate, then add the automation below in Health Auto Export.";
  } else if (!d.lastReceivedAtMs) {
    els.healthStatus.textContent = "Set up - waiting for the first readings from Health Auto Export (run Manual export once).";
  } else {
    const when = new Date(d.lastReceivedAtMs).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    els.healthStatus.innerHTML = `<i class="fa-solid fa-circle-check mr-2 text-emerald-400"></i>Readings last arrived ${escapeHtml(when)} (${Number(d.lastReadings) || 0} readings). Heart rate shows beside each workout it covers.`;
  }
}

if (els.healthTokenBtn) {
  els.healthTokenBtn.addEventListener("click", async () => {
    if (!currentUser) return setStatus("Sign in first.", "error");
    if (els.healthTokenBtn.textContent === "Make a new code" && !confirm("Make a new code? The automation in Health Auto Export will need the new one.")) return;
    els.healthTokenBtn.disabled = true;
    try {
      const { data } = await httpsCallable(functions, "createHealthToken")();
      document.getElementById("healthUrl").textContent = data.url;
      document.getElementById("healthHeader").textContent = `Bearer ${data.token}`;
      els.healthSetup?.classList.remove("hidden");
      await renderHealthStatus();
    } catch (e) {
      console.error("createHealthToken failed", e);
      setStatus("Could not make a code. Try again.", "error");
    } finally {
      els.healthTokenBtn.disabled = false;
    }
  });
  document.querySelectorAll(".health-copy").forEach((btn) =>
    btn.addEventListener("click", async () => {
      const text = document.getElementById(btn.dataset.copy)?.textContent || "";
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = "Copied";
        setTimeout(() => (btn.textContent = "Copy"), 1500);
      } catch {
        setStatus("Couldn't copy - press and hold the text to copy it.", "info");
      }
    }),
  );
}

// ---- Heart rate from Apple Health (functions: healthHeartRate -> users/{uid}/workoutHeartRate/{workoutId}).
const workoutHeartRates = new Map(); // workoutId -> { avg, max, min, minutes, series } | null (none)

async function loadHeartRates(workouts) {
  if (!currentUser) return false;
  const missing = (workouts || []).filter((w) => w?.id && !workoutHeartRates.has(w.id));
  if (!missing.length) return false;
  await Promise.all(missing.map(async (w) => {
    try {
      const snap = await getDoc(doc(db, "users", currentUser.uid, "workoutHeartRate", w.id));
      workoutHeartRates.set(w.id, snap.exists() ? snap.data() : null);
    } catch {
      workoutHeartRates.set(w.id, null);
    }
  }));
  return true;
}

// The session's heart rate as an SVG line: small beside a list row, full width in the workout details.
function heartRateSvg(hr, { width = 72, height = 22, axes = false } = {}) {
  const series = Array.isArray(hr?.series) ? hr.series : [];
  if (series.length < 2) return "";
  const pad = axes ? 26 : 2;
  const lastX = Math.max(1, series[series.length - 1].m);
  const lo = Math.min(hr.min ?? Infinity, ...series.map((p) => p.b)) - 5;
  const hi = Math.max(hr.max ?? -Infinity, ...series.map((p) => p.b)) + 5;
  const x = (m) => pad + (m / lastX) * (width - pad - 2);
  const y = (b) => height - (axes ? 16 : 2) - ((b - lo) / Math.max(1, hi - lo)) * (height - (axes ? 22 : 4));
  const points = series.map((p) => `${x(p.m).toFixed(1)},${y(p.b).toFixed(1)}`).join(" ");
  const labels = axes
    ? `<text x="0" y="${y(hi - 5) + 4}" fill="#a1a1aa" font-size="10">${hi - 5}</text><text x="0" y="${y(lo + 5) + 4}" fill="#a1a1aa" font-size="10">${lo + 5}</text><text x="${pad}" y="${height - 2}" fill="#71717a" font-size="10">0 min</text><text x="${width - 2}" y="${height - 2}" fill="#71717a" font-size="10" text-anchor="end">${lastX} min</text><line x1="${pad}" x2="${width - 2}" y1="${y(hr.avg)}" y2="${y(hr.avg)}" stroke="#fb7185" stroke-opacity="0.35" stroke-dasharray="3 3"/>`
    : "";
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true" style="display:block">${labels}<polyline points="${points}" fill="none" stroke="#fb7185" stroke-width="${axes ? 2 : 1.5}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

// Workout details: the session's heart rate - numbers and the graph - when Apple Health has it.
async function fillModalHeartRate(workout) {
  const box = document.getElementById("modalHeartRate");
  if (!box || !workout?.id) return;
  await loadHeartRates([workout]);
  const hr = workoutHeartRates.get(workout.id);
  if (!hr || currentModalWorkoutId !== workout.id) return;
  const width = Math.max(240, Math.min(560, box.clientWidth || 320));
  box.innerHTML = `<div class="mb-6 rounded-2xl border border-rose-500/20 bg-rose-500/5 px-4 py-3"><div class="mb-2 flex flex-wrap items-baseline gap-x-4 gap-y-1"><span class="text-xs font-bold uppercase tracking-wide text-rose-300"><i class="fa-solid fa-heart-pulse mr-2"></i>Heart rate</span><span class="text-sm text-zinc-200"><b class="text-white">${hr.avg}</b> avg · <b class="text-white">${hr.max}</b> max · ${hr.min} min <span class="text-zinc-500">bpm</span></span></div>${heartRateSvg(hr, { width, height: 120, axes: true })}<div class="mt-1 text-xs text-zinc-500">From Apple Health · ${hr.minutes} minutes recorded</div></div>`;
  // Each exercise's own heart rate, beside its time (i = its place in workout.exercises).
  for (const ex of Array.isArray(hr.exercises) ? hr.exercises : []) {
    const chip = els.modalContent.querySelector(`[data-hr-ex="${Number(ex.i)}"]`);
    if (!chip) continue;
    chip.title = `Heart rate during this exercise: ${ex.avg} avg, ${ex.max} max, ${ex.min} min bpm (${ex.minutes} minutes recorded)`;
    chip.innerHTML = `<i class="fa-solid fa-heart-pulse"></i><span>${ex.avg} avg · ${ex.max} max</span>${heartRateSvg(ex, { width: 40, height: 14 })}`;
    chip.classList.remove("hidden");
    chip.classList.add("flex");
  }
}

function heartRateBadge(hr, compact = false) {
  if (!hr) return "";
  return `<div class="flex items-center gap-2 text-xs text-rose-300" title="Heart rate from Apple Health: ${hr.minutes} minutes recorded"><i class="fa-solid fa-heart-pulse"></i><span>${hr.avg} avg · ${hr.max} max</span>${compact ? "" : heartRateSvg(hr)}</div>`;
}

function createWorkoutListItem(workout, options = {}) {
  const { compact = false } = options;
  const { displayDate, timeString } = workoutDisplayMeta(workout);
  const fullDateStr = workoutFullDisplayDate(workout);
  const div = document.createElement("div");
  div.className = compact
    ? "rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2 transition hover:border-emerald-500/50"
    : "bg-zinc-800 p-4 rounded-xl flex justify-between items-center border border-zinc-700 cursor-pointer hover:border-emerald-500/50 transition-colors";
  const exerciseCount = Number(workout.exerciseCount || (workout.exercises || []).length || (workout.exerciseSummaries || []).length || 0);
  const hasSessionNotes = typeof workout.notes === "string" && workout.notes.trim().length > 0;
  if (compact) {
    div.innerHTML = `<div class="flex items-center justify-between gap-3"><div class="min-w-0"><div class="truncate text-sm font-semibold text-zinc-200">${escapeHtml(workout.routineName || "Custom Workout")}</div><div class="text-xs text-zinc-500">${escapeHtml(displayDate)} ${escapeHtml(timeString)}</div>${heartRateBadge(workoutHeartRates.get(workout.id), true)}</div><div class="shrink-0 text-xs font-bold text-emerald-400">${exerciseCount}</div></div>`;
  } else {
    div.innerHTML = `<div><div class="font-medium text-zinc-200">${escapeHtml(displayDate)} <span class="text-zinc-500 text-xs ml-1">${escapeHtml(timeString)}</span></div><div class="text-xs text-zinc-500">${exerciseCount} exercises${hasSessionNotes ? ` <span class="ml-2 text-amber-400"><i class="fa-regular fa-note-sticky mr-1"></i>Notes</span>` : ""}</div>${heartRateBadge(workoutHeartRates.get(workout.id))}</div><div class="text-right text-emerald-400 font-bold">${escapeHtml(workout.routineName || "Custom Workout")}</div>`;
  }
  div.onclick = (event) => {
    event.preventDefault();
    event.stopPropagation();
    openWorkoutDetailsFromSummary(workout, fullDateStr);
  };
  return div;
}

let recentWorkoutsRows = [];
let recentWorkoutsCursor = null;
let recentWorkoutsHasMore = true;
let recentWorkoutsLoading = false;
const RECENT_WORKOUTS_PAGE_SIZE = 20;

function resetRecentWorkoutsState() {
  recentWorkoutsRows = [];
  recentWorkoutsCursor = null;
  recentWorkoutsHasMore = true;
  recentWorkoutsLoading = false;
}

function renderRecentWorkoutsSignedOut() {
  if (els.recentWorkouts) els.recentWorkouts.innerHTML = `<div class="text-zinc-500 rounded-xl border border-dashed border-zinc-800 py-10 px-4 text-center text-sm">Sign in to see workout history.</div>`;
  if (els.recentWorkoutsPreview) els.recentWorkoutsPreview.innerHTML = `<div class="text-sm text-zinc-500">Sign in to preview workouts.</div>`;
  els.loadMoreWorkoutsBtn?.classList.add("hidden");
}

function renderRecentWorkoutsError(message) {
  if (els.recentWorkouts) els.recentWorkouts.innerHTML = `<div class="text-red-400 rounded-xl border border-red-500/20 bg-red-500/5 py-6 px-4 text-center text-sm">${escapeHtml(message)}</div>`;
  els.loadMoreWorkoutsBtn?.classList.add("hidden");
}

function renderRecentWorkoutsPreview(rows) {
  if (!els.recentWorkoutsPreview) return;
  const list = (rows || recentWorkoutsRows).slice(0, 3);
  els.recentWorkoutsPreview.innerHTML = "";
  if (!currentUser) return renderRecentWorkoutsSignedOut();
  if (!list.length) {
    els.recentWorkoutsPreview.innerHTML = `<div class="text-sm text-zinc-500">No saved workouts yet.</div>`;
    return;
  }
  list.forEach((workout) => els.recentWorkoutsPreview.appendChild(createWorkoutListItem(workout, { compact: true })));
}

function renderRecentWorkoutsPage() {
  if (!els.recentWorkouts) return;
  if (!currentUser) return renderRecentWorkoutsSignedOut();
  els.recentWorkouts.innerHTML = "";
  if (!recentWorkoutsRows.length) {
    els.recentWorkouts.innerHTML = `<div class="text-zinc-500 rounded-xl border border-dashed border-zinc-800 py-10 px-4 text-center text-sm">No saved workouts yet.</div>`;
  } else {
    recentWorkoutsRows.forEach((workout) => els.recentWorkouts.appendChild(createWorkoutListItem(workout)));
  }
  if (els.loadMoreWorkoutsBtn) {
    els.loadMoreWorkoutsBtn.classList.toggle("hidden", !recentWorkoutsHasMore || recentWorkoutsRows.length === 0);
    els.loadMoreWorkoutsBtn.disabled = recentWorkoutsLoading;
    els.loadMoreWorkoutsBtn.innerHTML = recentWorkoutsLoading ? `<i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading...` : "Load more workouts";
  }
}

async function refreshRecentWorkoutsPage(options = {}) {
  if (!currentUser) return;
  const { reset = false, renderLoading = true } = options;
  if (recentWorkoutsLoading) return;
  if (reset) resetRecentWorkoutsState();
  if (!recentWorkoutsHasMore) {
    renderRecentWorkoutsPage();
    return;
  }
  recentWorkoutsLoading = true;
  if (renderLoading && els.recentWorkouts && recentWorkoutsRows.length === 0) {
    els.recentWorkouts.innerHTML = `<div class="text-zinc-500 rounded-xl border border-zinc-800 py-10 px-4 text-center text-sm"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Loading workouts...</div>`;
  }
  renderRecentWorkoutsPage();
  try {
    const constraints = [
      where("status", "==", "final"),
      orderBy("updatedAtMs", "desc"),
    ];
    if (recentWorkoutsCursor) constraints.push(startAfter(recentWorkoutsCursor));
    constraints.push(limit(RECENT_WORKOUTS_PAGE_SIZE));
    const snap = await getDocs(query(collection(db, "users", currentUser.uid, "workouts"), ...constraints));
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    recentWorkoutsRows = mergeWorkoutLikeRecords(recentWorkoutsRows, rows)
      .sort((a, b) => (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0));
    recentWorkoutsCursor = snap.docs[snap.docs.length - 1] || recentWorkoutsCursor;
    recentWorkoutsHasMore = snap.docs.length === RECENT_WORKOUTS_PAGE_SIZE;
    // Heart rate beside each one, as soon as it's looked up.
    loadHeartRates(rows).then((changed) => {
      if (!changed) return;
      renderRecentWorkoutsPage();
      renderRecentWorkoutsPreview();
    });
    analyticsWindowWorkouts = mergeWorkoutLikeRecords(analyticsWindowWorkouts, rows)
      .sort(compareWorkoutsByDateDesc);
    renderRecentWorkoutsPreview();
  } catch (e) {
    console.error("Recent workouts query failed", e);
    renderRecentWorkoutsError("Could not load workouts.");
  } finally {
    recentWorkoutsLoading = false;
    renderRecentWorkoutsPage();
  }
}

async function ensureRecentWorkoutsPageLoaded() {
  if (!currentUser) return renderRecentWorkoutsSignedOut();
  if (recentWorkoutsRows.length) {
    renderRecentWorkoutsPage();
    return;
  }
  await refreshRecentWorkoutsPage({ reset: true, renderLoading: true });
}

function workoutFallsWithinDateWindow(workout, minDateStr) {
  const { dDate } = workoutDisplayMeta(workout || {});
  return typeof dDate === "string" && dDate >= minDateStr;
}

async function fetchDateWindowRows(baseConstraintsFactory, minDateStr, pageSize = 120, maxPages = 6) {
  const rows = [];
  let cursor = null;

  for (let page = 0; page < maxPages; page += 1) {
    const constraints = [...baseConstraintsFactory(minDateStr)];
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(pageSize));

    const snap = await getDocs(query(...constraints));
    if (snap.empty) break;

    snap.docs.forEach((d) => {
      rows.push({ id: d.id, ...d.data() });
    });

    cursor = snap.docs[snap.docs.length - 1] || null;
    if (snap.docs.length < pageSize) break;
  }

  return rows;
}

async function loadAnalytics() {
  if (!currentUser || !els.analyticsContent) return;
  try {
    const summariesCol = workoutSummariesCollection();
    const workoutsCol = collection(db, "users", currentUser.uid, "workouts");
    let totalWorkoutsDisplay = "0";
    try {
      const [summaryCountSnap, rawCountSnap] = await Promise.all([
        getCountFromServer(summariesCol).catch(() => null),
        getCountFromServer(query(workoutsCol, where("status", "==", "final"))).catch(() => null),
      ]);
      const summaryCount = Number(summaryCountSnap?.data().count || 0);
      const rawCount = Number(rawCountSnap?.data().count || 0);
      totalWorkoutsDisplay = String(Math.max(summaryCount, rawCount));
    } catch (e) {
      console.warn("Workout summary count aggregation failed; using capped read fallback.", e);
      const approx = await getDocs(query(workoutsCol, where("status", "==", "final"), limit(500)));
      totalWorkoutsDisplay = approx.size >= 500 ? "500+" : String(approx.size);
    }

    const today = new Date();
    const minD = new Date(today);
    minD.setDate(minD.getDate() - 89);
    const minDateStr = toLocalISODate(minD);

    let summaryWindowRows = [];
    try {
      summaryWindowRows = await fetchDateWindowRows(
        (windowMinDateStr) => [
          summariesCol,
          where("date", ">=", windowMinDateStr),
          orderBy("date", "desc"),
        ],
        minDateStr
      );
    } catch (e) {
      console.warn("Analytics summary date-window query failed", e);
    }
    let rawWindowRows = [];
    try {
      rawWindowRows = await fetchDateWindowRows(
        (windowMinDateStr) => [
          workoutsCol,
          where("status", "==", "final"),
          where("date", ">=", windowMinDateStr),
          orderBy("date", "desc"),
        ],
        minDateStr
      );
    } catch (e) {
      console.warn("Analytics raw date-window query failed", e);
    }
    let recentSummaryRows = [];
    try {
      const snapRecent = await getDocs(
        query(summariesCol, orderBy("updatedAtMs", "desc"), limit(8))
      );
      recentSummaryRows = snapRecent.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      recentSummaryRows = [];
    }
    let recentRawRows = [];
    try {
      const rawRecent = await getDocs(
        query(workoutsCol, where("status", "==", "final"), orderBy("updatedAtMs", "desc"), limit(8))
      );
      recentRawRows = rawRecent.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (e) {
      recentRawRows = [];
    }
    const mergedRecentRows = mergeWorkoutLikeRecords(recentSummaryRows, recentRawRows);
    const recentWindowRows = mergedRecentRows.filter((w) => workoutFallsWithinDateWindow(w, minDateStr));
    analyticsWindowWorkouts = mergeWorkoutLikeRecords(summaryWindowRows, rawWindowRows, recentWindowRows)
      .filter((w) => workoutFallsWithinDateWindow(w, minDateStr));

    let recentList = mergeWorkoutLikeRecords(analyticsWindowWorkouts, mergedRecentRows)
      .sort(compareWorkoutsByDateDesc)
      .slice(0, 8);
    if (recentList.length === 0) recentList = [...mergedRecentRows].sort(compareWorkoutsByDateDesc).slice(0, 8);

    renderRecentWorkoutsPreview(recentList);
    const workoutsByDate = {};

    analyticsWindowWorkouts.forEach((w) => {
      const { dDate } = workoutDisplayMeta(w);
      if (!workoutsByDate[dDate]) workoutsByDate[dDate] = [];
      workoutsByDate[dDate].push(w);
    });

    // Generate Unified Analytics & Heatmap Layout
    let heatHtml = `<div id="heatmapGrid" class="flex flex-wrap gap-1.5 justify-center mt-5 mb-3">`;
    for (let i = 89; i >= 0; i--) {
        const d = new Date(today); d.setDate(d.getDate() - i); const dateStr = toLocalISODate(d);
        const dayWorkouts = workoutsByDate[dateStr] || [];
        const uniqueFocuses = uniqueHeatFocusesForDay(dayWorkouts);
        const vis = heatmapCellVisual(uniqueFocuses, dayWorkouts.length > 0);
        const baseCell = "w-4 h-4 rounded-sm cursor-pointer hover:ring-2 hover:ring-zinc-400 transition-all overflow-hidden shrink-0";
        const tip = dayWorkouts.length
          ? (uniqueFocuses.length ? `${dateStr} — ${uniqueFocuses.join(", ")}` : `${dateStr} — workout (no focus selected)`)
          : dateStr;
        const styleAttr = vis.kind === "split" && vis.style ? ` style="${escapeHtml(vis.style)}"` : "";
        heatHtml += `<div class="${baseCell} ${vis.className}" data-date="${dateStr}" data-focus="${escapeHtml(uniqueFocuses.join(", "))}" title="${escapeHtml(tip)}"${styleAttr}></div>`;
    }
    heatHtml += `</div>`;

    els.analyticsContent.innerHTML = `
      <div class="col-span-1 md:col-span-2 flex flex-col md:flex-row items-center gap-6 p-2">
          <div class="text-center md:border-r border-zinc-700 md:pr-8">
              <div class="text-5xl font-black text-white">${escapeHtml(totalWorkoutsDisplay)}</div>
              <div class="text-xs text-zinc-400 mt-2 tracking-widest uppercase">Total Workouts</div>
          </div>
          <div class="flex-1 w-full text-center">
              <div class="text-sm font-medium text-zinc-300">90-Day Workout Focus</div>
              ${heatHtml}
              <div class="text-xs text-zinc-500 flex justify-center gap-4 flex-wrap">
                  <span class="flex items-center gap-1"><div class="w-2 h-2 rounded-sm heat-legs-fill"></div> Legs</span>
                  <span class="flex items-center gap-1"><div class="w-2 h-2 rounded-sm heat-chest-fill"></div> Chest</span>
                  <span class="flex items-center gap-1"><div class="w-2 h-2 rounded-sm heat-shoulders-fill"></div> Shoulders</span>
                  <span class="flex items-center gap-1"><div class="w-2 h-2 rounded-sm heat-back-fill"></div> Back</span>
              </div>
              <div id="newHeatSelectedDateDisplay" class="mt-4 text-sm hidden px-4 py-2 bg-zinc-800/80 rounded-lg border border-zinc-700"></div>
          </div>
      </div>
    `;

    // Click listener for the new heatmap (closest: multi-color cells use same outer div as gradient)
    const newGrid = els.analyticsContent.querySelector("#heatmapGrid");
    newGrid?.addEventListener("click", (e) => {
        const cell = e.target.closest("[data-date]");
        if (!cell) return;
        const dateClicked = cell.getAttribute("data-date");
        const displayBox = document.getElementById("newHeatSelectedDateDisplay");
        openHeatmapDateDetails(dateClicked, displayBox);
    });
  } catch (e) { console.error("Analytics error", e); }
}

let currentModalWorkoutId = null;
let currentModalWorkout = null;
let currentModalDisplayDate = "";
async function openWorkoutDetailsFromSummary(summary, displayDate) {
  if (!currentUser || !summary?.id) return;
  try {
    const snap = await getDoc(doc(db, "users", currentUser.uid, "workouts", summary.id));
    if (!snap.exists()) {
      showWorkoutDetailsModal(summary, displayDate);
      setStatus("Loaded summary view. Full workout details are no longer available.", "info");
      return;
    }
    showWorkoutDetailsModal({ id: snap.id, ...snap.data() }, displayDate);
  } catch (e) {
    console.error("Workout details load failed", e);
    if (Array.isArray(summary.exerciseSummaries) && summary.exerciseSummaries.length) {
      showWorkoutDetailsModal(summary, displayDate);
      setStatus("Loaded summary view because the full workout could not be fetched.", "info");
      return;
    }
    setStatus("Could not load workout details.", "error");
  }
}

function workoutsForLocalDate(dateStr) {
  return mergeWorkoutLikeRecords(analyticsWindowWorkouts, recentWorkoutsRows)
    .filter((workout) => workoutDisplayMeta(workout).dDate === dateStr)
    .sort(compareWorkoutsByDateDesc);
}

function openHeatmapDateDetails(dateStr, displayBox) {
  if (!dateStr || !displayBox) return;
  const dObj = new Date(`${dateStr}T12:00:00`);
  const displayDate = dObj.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const dayWorkouts = workoutsForLocalDate(dateStr);
  displayBox.classList.remove("hidden");

  if (dayWorkouts.length === 0) {
    displayBox.innerHTML = `<span class="text-zinc-400">${escapeHtml(displayDate)}:</span> <span class="text-zinc-500 ml-2">No workouts saved for this date.</span>`;
    return;
  }

  if (dayWorkouts.length === 1) {
    displayBox.innerHTML = `<span class="text-zinc-400">${escapeHtml(displayDate)}:</span> <span class="text-emerald-400 ml-2">Opening workout details...</span>`;
    openWorkoutDetailsFromSummary(dayWorkouts[0], workoutFullDisplayDate(dayWorkouts[0]));
    return;
  }

  displayBox.innerHTML = `<div class="mb-3"><span class="text-zinc-400">${escapeHtml(displayDate)}:</span> <span class="font-bold text-white ml-2">${dayWorkouts.length} workouts</span></div><div class="space-y-2" id="heatmapDayWorkoutList"></div>`;
  const list = displayBox.querySelector("#heatmapDayWorkoutList");
  dayWorkouts.forEach((workout) => list.appendChild(createWorkoutListItem(workout, { compact: true })));
}

function showWorkoutDetailsModal(workout, displayDate) {
    currentModalWorkout = workout;
    currentModalDisplayDate = displayDate;
    currentModalWorkoutId = workout.id; els.modalTitle.textContent = `Workout Details`;
    // Date and removal go through server functions that only accept saved (final) workouts.
    const isSavedWorkout = workout.status === "final";
    if (els.editWorkoutDateBtn) els.editWorkoutDateBtn.disabled = !isSavedWorkout;
    if (els.removeWorkoutBtn) els.removeWorkoutBtn.disabled = !isSavedWorkout;
    const focusText = Array.isArray(workout.focus) && workout.focus.length ? workout.focus.join(", ") : "No focus selected";
    const sessionNotes = typeof workout.notes === "string" ? workout.notes.trim() : "";
    let contentHtml = `<div class="text-sm text-zinc-400 mb-6 pb-4 border-b border-zinc-800">${displayDate} <br/>Routine: <span class="font-bold text-emerald-400">${escapeHtml(workout.routineName || 'Custom Workout')}</span><br/>Focus: <span class="font-bold text-blue-300">${escapeHtml(focusText)}</span></div><div id="modalHeartRate"></div>`;
    if (isSavedWorkout && workout.id) {
        contentHtml += `<a href="coach.html#workout=${encodeURIComponent(workout.id)}&go=1" class="mb-6 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-3 text-sm font-bold text-emerald-300 transition hover:bg-emerald-500/20"><i class="fa-solid fa-person-chalkboard"></i> Ask the coach about this workout</a>`;
    }
    if (sessionNotes) {
        contentHtml += `<div class="mb-6 rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3"><div class="mb-1 text-xs font-bold uppercase tracking-wide text-amber-300"><i class="fa-regular fa-note-sticky mr-2"></i>Session Notes</div><div class="text-sm leading-relaxed text-zinc-200 whitespace-pre-wrap">${escapeHtml(sessionNotes)}</div></div>`;
    }
    const displayExercises = Array.isArray(workout.exercises) && workout.exercises.length
      ? workout.exercises
      : (workout.exerciseSummaries || []).map((ex) => ({
          name: ex.exerciseName || ex.name || "Exercise",
          summaryOnly: true,
          bestWeight: ex.bestWeight,
          bestReps: ex.bestReps,
          bestVolume: ex.bestVolume,
        }));
    if (!displayExercises.length) {
        contentHtml += `<div class="text-sm text-zinc-500">No exercise details recorded.</div>`;
    }
    const exercisesHaveTimes = displayExercises === workout.exercises;
    displayExercises.forEach((ex, exIndex) => {
        let timeHtml = ""; let tStart = ex.firstEditTime || ex.addedAt; let tEnd = ex.lastEditTime || ex.firstEditTime || ex.addedAt;
        if (tStart && tEnd && Math.abs(tEnd - tStart) > 60000) { timeHtml = `<span class="text-xs text-zinc-500 font-normal ml-auto bg-zinc-800 px-2 py-1 rounded"><i class="fa-regular fa-clock mr-1"></i> ${formatTimeDisplay(tStart)} - ${formatTimeDisplay(tEnd)}</span>`; } else if (tStart) { timeHtml = `<span class="text-xs text-zinc-500 font-normal ml-auto bg-zinc-800 px-2 py-1 rounded"><i class="fa-regular fa-clock mr-1"></i> ${formatTimeDisplay(tStart)}</span>`; }
        const exNote = (ex.exerciseNote && String(ex.exerciseNote).trim()) ? `<div class="text-sm text-zinc-400 mb-3 pl-1 border-l-2 border-emerald-500/50 py-1"><span class="text-zinc-500 text-xs uppercase tracking-wide mr-2">Notes</span>${escapeHtml(ex.exerciseNote)}</div>` : "";
        const hrChip = exercisesHaveTimes ? `<span data-hr-ex="${exIndex}" class="hidden items-center gap-1.5 text-xs text-rose-300 font-normal bg-rose-500/10 px-2 py-1 rounded"></span>` : "";
        contentHtml += `<div class="mb-6"><div class="font-bold text-lg text-zinc-100 mb-3 flex flex-wrap items-center gap-2">${ex.exerciseId ? exerciseNameButton(ex.exerciseId, ex.name) : escapeHtml(ex.name)} <span class="ml-auto flex flex-wrap items-center justify-end gap-2">${timeHtml}${hrChip}</span></div>${exNote}`;
        if (ex.summaryOnly) {
            const bestWeight = Number(ex.bestWeight) || 0;
            const bestReps = Number(ex.bestReps) || 0;
            const bestVolume = Number(ex.bestVolume) || 0;
            if (bestWeight > 0 || bestReps > 0 || bestVolume > 0) {
                const bestWeightLabel = bestWeight > 0 ? `${bestWeight} ${workout.unit || 'lb'}` : "Bodyweight";
                contentHtml += `<div class="text-sm bg-zinc-900 p-3 rounded-lg border border-zinc-800"><span class="text-zinc-400">Best logged set:</span> <span class="font-medium">${bestWeightLabel}</span> <span class="font-medium text-emerald-400">× ${bestReps} reps</span> <span class="text-zinc-500 ml-2">(volume ${bestVolume})</span></div>`;
            } else {
                contentHtml += `<div class="text-sm text-zinc-500">Summary available, but no set-level details were stored.</div>`;
            }
        } else {
            const validSets = (ex.sets || []).filter(s => (parseInt(String(s.reps ?? ""), 10) || 0) > 0 || String(s.weight ?? "").trim() !== "");
            if(validSets.length === 0) { contentHtml += `<div class="text-sm text-zinc-500">No valid sets recorded.</div>`; } else { validSets.forEach((s, i) => { contentHtml += `<div class="flex gap-4 text-sm bg-zinc-900 p-2 rounded-lg mb-1 border border-zinc-800"><div class="text-zinc-500 w-12">Set ${i+1}</div><div class="font-medium">${s.weight} ${workout.unit || 'lb'}</div><div class="font-medium text-emerald-400">× ${s.reps} reps</div></div>`; }); }
        }
        contentHtml += `</div>`;
    });
    els.modalContent.innerHTML = contentHtml; els.workoutModal.showModal();
    fillModalHeartRate(workout);
}
els.editWorkoutNameBtn?.addEventListener("click", async () => {
    if (!currentModalWorkoutId || !currentUser) return;
    const currentName = String(currentModalWorkout?.routineName || "Custom Workout");
    const nextNameRaw = prompt("Edit routine name", currentName);
    if (nextNameRaw == null) return;
    const nextName = nextNameRaw.replace(/\s+/g, " ").trim();
    if (!nextName) return setStatus("Routine name cannot be blank.", "error");
    if (nextName.length > 80) return setStatus("Routine name must be 80 characters or less.", "error");
    if (nextName === currentName) return;
    try {
        els.editWorkoutNameBtn.disabled = true;
        els.editWorkoutNameBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i> Saving...`;
        await updateDoc(doc(db, "users", currentUser.uid, "workouts", currentModalWorkoutId), {
          routineName: nextName,
          updatedAtMs: Date.now(),
        });
        currentModalWorkout = { ...(currentModalWorkout || {}), id: currentModalWorkoutId, routineName: nextName };
        showWorkoutDetailsModal(currentModalWorkout, currentModalDisplayDate);
        resetWorkoutAnalyticsCaches();
        await loadAnalytics();
        setStatus("Routine name updated.", "info");
    } catch (e) {
        console.error("Failed to update routine name", e);
        setStatus("Failed to update routine name.", "error");
    } finally {
        els.editWorkoutNameBtn.disabled = false;
        els.editWorkoutNameBtn.innerHTML = `<i class="fa-solid fa-pen mr-1"></i> Edit Routine`;
    }
});
els.editWorkoutFocusBtn?.addEventListener("click", async () => {
    if (!currentModalWorkoutId || !currentUser) return;
    const currentFocus = Array.isArray(currentModalWorkout?.focus) ? currentModalWorkout.focus : [];
    const nextFocusRaw = prompt(`Edit focus. Use comma-separated values from: ${WORKOUT_FOCUS_OPTIONS.join(", ")}`, currentFocus.join(", "));
    if (nextFocusRaw == null) return;
    const nextFocus = [...new Set(nextFocusRaw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean))];
    const invalidFocus = nextFocus.find((item) => !WORKOUT_FOCUS_OPTIONS.includes(item));
    if (invalidFocus) return setStatus(`Invalid focus: ${invalidFocus}`, "error");
    if (nextFocus.length > 8) return setStatus("Focus is limited to 8 items.", "error");
    if (JSON.stringify(nextFocus) === JSON.stringify(currentFocus)) return;
    try {
        els.editWorkoutFocusBtn.disabled = true;
        els.editWorkoutFocusBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i> Saving...`;
        await updateDoc(doc(db, "users", currentUser.uid, "workouts", currentModalWorkoutId), {
          focus: nextFocus,
          updatedAtMs: Date.now(),
        });
        currentModalWorkout = { ...(currentModalWorkout || {}), id: currentModalWorkoutId, focus: nextFocus };
        showWorkoutDetailsModal(currentModalWorkout, currentModalDisplayDate);
        resetWorkoutAnalyticsCaches();
        await loadAnalytics();
        setStatus("Workout focus updated.", "info");
    } catch (e) {
        console.error("Failed to update workout focus", e);
        setStatus("Failed to update workout focus.", "error");
    } finally {
        els.editWorkoutFocusBtn.disabled = false;
        els.editWorkoutFocusBtn.innerHTML = `<i class="fa-solid fa-bullseye mr-1"></i> Edit Focus`;
    }
});
/** After a server-side change to a saved workout: drop every cache derived from it and reload the lists. */
async function refreshAfterSavedWorkoutChange(exerciseIds) {
  invalidateFinalSetsCache(exerciseIds);
  resetWorkoutAnalyticsCaches();
  currentModalWorkout = null; currentModalWorkoutId = null; currentModalDisplayDate = "";
  els.workoutModal?.close();
  await Promise.allSettled([
    refreshRecentWorkoutsPage({ reset: true, renderLoading: false }),
    loadAnalytics(),
  ]);
}

els.editWorkoutDateBtn?.addEventListener("click", async () => {
  if (!currentUser || !currentModalWorkout) return;
  const workout = currentModalWorkout;
  const input = prompt(`Enter the correct date for this workout as YYYY-MM-DD.\nIt is currently on ${formatCalendarDate(workout.date)}.`, workout.date || "");
  if (input == null) return;
  let request;
  try {
    request = buildDateCorrectionRequest(workout, input, { todayKey: todayISO() });
  } catch (error) {
    return setStatus(error.message, "error");
  }
  try {
    els.editWorkoutDateBtn.disabled = true;
    // Preview first: the server must find exactly this one workout before anything is changed.
    const preview = await httpsCallable(functions, "previewWorkoutDateCorrection")(request);
    const matches = preview.data?.candidates || [];
    if (matches.length !== 1 || matches[0].workoutId !== workout.id) {
      return setStatus("Could not safely match this workout to change its date. Nothing was changed.", "error");
    }
    const label = String(workout.routineName || "this workout");
    if (!confirm(`Move "${label}" (${matches[0].exercises.length} exercise(s)) from ${formatCalendarDate(request.originalDate)} to ${formatCalendarDate(request.newDate)}?\n\nOnly the date changes. Sets, notes and everything else stay the same.`)) return;
    const result = await httpsCallable(functions, "correctFinalizedWorkoutDate")(request);
    await refreshAfterSavedWorkoutChange(request.exerciseIds);
    setStatus(
      result.data?.derivedDataWarning
        ? `Workout moved to ${formatCalendarDate(request.newDate)}. Some derived data will catch up shortly.`
        : `Workout moved to ${formatCalendarDate(request.newDate)}.`,
      "info"
    );
  } catch (error) {
    console.error("Workout date change failed", error);
    setStatus(String(error?.message || "Could not change the workout date.").replace(/^functions\//, ""), "error");
  } finally {
    if (els.editWorkoutDateBtn) els.editWorkoutDateBtn.disabled = currentModalWorkout?.status !== "final";
  }
});

els.removeWorkoutBtn?.addEventListener("click", async () => {
  if (!currentUser || !currentModalWorkoutId || currentModalWorkout?.status !== "final") return;
  const workout = currentModalWorkout;
  const exerciseIds = (workout.exercises || []).map((exercise) => exercise?.exerciseId).filter(Boolean);
  if (!confirm(`Remove this workout from ${formatCalendarDate(workout.date)}${workout.routineName ? ` ("${workout.routineName}")` : ""}?\n\nIt disappears from your history, charts and "last time" numbers. It is archived rather than erased. Any personal record it set stays until you delete it on the PRs page.`)) return;
  try {
    els.removeWorkoutBtn.disabled = true;
    await httpsCallable(functions, "archiveWorkout")({ workoutId: workout.id });
    await refreshAfterSavedWorkoutChange(exerciseIds);
    setStatus("Workout removed.", "info");
  } catch (error) {
    console.error("Workout removal failed", error);
    setStatus(String(error?.message || "Could not remove the workout.").replace(/^functions\//, ""), "error");
  } finally {
    if (els.removeWorkoutBtn) els.removeWorkoutBtn.disabled = currentModalWorkout?.status !== "final";
  }
});

els.closeModalBtn?.addEventListener("click", () => { currentModalWorkout = null; currentModalWorkoutId = null; currentModalDisplayDate = ""; els.workoutModal.close(); });

// ==================== REST TIMER ====================
// Source of truth while running: wall-clock end time (timerEndAt). setInterval only refreshes the UI ~1s; iOS throttles timers in background, so we recompute remaining time from Date.now() on resume (visibility/pageshow/focus) and from each tick.
// Persisted so switching apps / locking the screen does not lose the scheduled end time.
const TIMER_STORAGE_KEY = "k2_rest_timer_state_v2";
const TIMER_DEFAULT_SECONDS = 120;
const TimerAudioContextCtor = window.AudioContext || window.webkitAudioContext;

let timerSeconds = TIMER_DEFAULT_SECONDS;
let timerEndAt = null;
let isTimerRunning = false;
let timerInterval = null;
let timerAudioContext = null;
let timerAlarmBuffer = null;
let timerAlarmBufferPromise = null;
let timerAudioUnlocked = false;

function ensureTimerAudioContext() {
  if (!TimerAudioContextCtor) return null;
  if (!timerAudioContext) {
    try {
      timerAudioContext = new TimerAudioContextCtor();
    } catch (_) {
      timerAudioContext = null;
    }
  }
  return timerAudioContext;
}

function configureTimerAudioSession() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== "ambient") {
      navigator.audioSession.type = "ambient";
    }
  } catch (_) {
    // Ignore unsupported or rejected audio session changes.
  }
}

async function loadTimerAlarmBuffer() {
  if (timerAlarmBuffer) return timerAlarmBuffer;
  if (timerAlarmBufferPromise) return timerAlarmBufferPromise;
  const context = ensureTimerAudioContext();
  if (!context) return null;
  timerAlarmBufferPromise = fetch("/rest-timer-finished.wav")
    .then((response) => {
      if (!response.ok) throw new Error(`Alarm fetch failed: ${response.status}`);
      return response.arrayBuffer();
    })
    .then((arrayBuffer) => context.decodeAudioData(arrayBuffer.slice(0)))
    .then((decodedBuffer) => {
      timerAlarmBuffer = decodedBuffer;
      return decodedBuffer;
    })
    .catch(() => null)
    .finally(() => {
      timerAlarmBufferPromise = null;
    });
  return timerAlarmBufferPromise;
}

async function primeTimerAudio() {
  configureTimerAudioSession();
  const context = ensureTimerAudioContext();
  loadTimerAlarmBuffer().catch(() => {});
  if (!context) {
    timerAudioUnlocked = false;
    return false;
  }
  if (context?.state === "suspended") {
    try {
      await context.resume();
    } catch (_) {
      // Resume can fail until Safari considers the gesture trusted.
    }
  }
  timerAudioUnlocked = context.state === "running";
  return timerAudioUnlocked;
}

function playTimerAlarmFallback() {
  const context = ensureTimerAudioContext();
  if (!context || context.state !== "running") return false;
  const pattern = [0, 0.42, 0.74];
  const baseTime = context.currentTime + 0.02;
  pattern.forEach((offset, index) => {
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(index === 1 ? 880 : 740, baseTime + offset);
    gain.gain.setValueAtTime(0.0001, baseTime + offset);
    gain.gain.exponentialRampToValueAtTime(0.22, baseTime + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, baseTime + offset + 0.24);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(baseTime + offset);
    osc.stop(baseTime + offset + 0.26);
  });
  return true;
}

function playTimerAlarmBuffer(buffer) {
  const context = ensureTimerAudioContext();
  if (!context || context.state !== "running" || !buffer) return false;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  gain.gain.value = 1;
  source.connect(gain);
  gain.connect(context.destination);
  source.start();
  return true;
}

function playTimerAlarm() {
  configureTimerAudioSession();
  const context = ensureTimerAudioContext();
  if (context?.state === "running") {
    if (timerAlarmBuffer && playTimerAlarmBuffer(timerAlarmBuffer)) return;
    loadTimerAlarmBuffer()
      .then((buffer) => {
        if (playTimerAlarmBuffer(buffer)) return;
        if (!playTimerAlarmFallback()) {
          timerAudioUnlocked = false;
        }
      })
      .catch(() => {
        if (!playTimerAlarmFallback()) {
          timerAudioUnlocked = false;
        }
      });
    return;
  }

  if (!playTimerAlarmFallback()) {
    timerAudioUnlocked = false;
  }
}

function shouldShowTimerWidget(state) {
  if (!state || typeof state !== "object") return false;
  if (state.running) return true;
  return state.visible === true;
}

function getPersistedTimerState() {
  if (isTimerRunning && timerEndAt != null) {
    return { running: true, endAt: timerEndAt, completed: false, visible: true };
  }
  return {
    running: false,
    endAt: null,
    remainingSec: timerSeconds,
    completed: timerSeconds <= 0,
    visible: !els.restTimerWidget?.classList.contains("hidden"),
  };
}

function persistTimerState() {
  try {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(getPersistedTimerState()));
  } catch (_) { /* storage unavailable */ }
}

function syncSecondsFromEndTime() {
    if (timerEndAt == null) return;
    timerSeconds = Math.max(0, Math.ceil((timerEndAt - Date.now()) / 1000));
}

function resetTimerVisuals() {
  if (!els.timerDisplay) return;
  els.timerDisplay.classList.remove("text-red-500", "animate-pulse");
  els.timerDisplay.classList.add("text-emerald-400");
}

function showTimerCompletedVisuals() {
  if (!els.timerDisplay) return;
  els.timerDisplay.classList.remove("text-emerald-400");
  els.timerDisplay.classList.add("text-red-500", "animate-pulse");
}

function updateTimerDisplay() {
  if (!els.timerDisplay) return;
  const m = Math.floor(timerSeconds / 60).toString().padStart(2, "0");
  const s = (timerSeconds % 60).toString().padStart(2, "0");
  els.timerDisplay.textContent = `${m}:${s}`;
}

function setTimerUiPaused() {
    if (!els.timerPlayPauseBtn) return;
    els.timerPlayPauseBtn.innerHTML = `<i class="fa-solid fa-play"></i>`;
    els.timerPlayPauseBtn.classList.replace("bg-amber-600", "bg-emerald-600");
    els.timerPlayPauseBtn.classList.replace("hover:bg-amber-500", "hover:bg-emerald-500");
}

function setTimerUiRunning() {
    if (!els.timerPlayPauseBtn) return;
    els.timerPlayPauseBtn.innerHTML = `<i class="fa-solid fa-pause"></i>`;
    els.timerPlayPauseBtn.classList.replace("bg-emerald-600", "bg-amber-600");
    els.timerPlayPauseBtn.classList.replace("hover:bg-emerald-500", "hover:bg-amber-500");
}

function clearTimerTick() {
    if (timerInterval != null) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function applyRestCompleteUi(playAlarm) {
    clearTimerTick();
    isTimerRunning = false;
    timerEndAt = null;
    timerSeconds = 0;
    setTimerUiPaused();
    showTimerCompletedVisuals();
    updateTimerDisplay();
    if (playAlarm) {
        playTimerAlarm();
        if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]);
    }
    persistTimerState();
}

function onTimerFinished() {
    if (!isTimerRunning) return;
    applyRestCompleteUi(true);
}

function startTimerTick() {
    clearTimerTick();
    timerInterval = setInterval(() => {
        syncSecondsFromEndTime();
        updateTimerDisplay();
        if (timerSeconds <= 0) {
            onTimerFinished();
        }
    }, 1000);
}

function recalcAfterForeground() {
    if (!isTimerRunning || timerEndAt == null) return;
    syncSecondsFromEndTime();
    updateTimerDisplay();
    if (timerSeconds <= 0) {
        onTimerFinished();
    }
}

function applyTimerStateSnapshot(state, options = {}) {
  const { playAlarmIfExpired = false, revealWidget = false } = options;
  if (!els.timerDisplay || !els.timerPlayPauseBtn) return;

  if (state?.running && typeof state.endAt === "number") {
    if (Date.now() >= state.endAt) {
      applyRestCompleteUi(playAlarmIfExpired);
    } else {
      timerEndAt = state.endAt;
      isTimerRunning = true;
      syncSecondsFromEndTime();
      setTimerUiRunning();
      resetTimerVisuals();
      updateTimerDisplay();
      startTimerTick();
    }
  } else {
    clearTimerTick();
    isTimerRunning = false;
    timerEndAt = null;
    timerSeconds = typeof state?.remainingSec === "number"
      ? Math.max(0, Math.floor(state.remainingSec))
      : TIMER_DEFAULT_SECONDS;
    setTimerUiPaused();
    if (state?.completed || timerSeconds <= 0) showTimerCompletedVisuals();
    else resetTimerVisuals();
    updateTimerDisplay();
  }

  if (revealWidget && shouldShowTimerWidget(state)) {
    els.restTimerWidget?.classList.remove("hidden");
  } else if (revealWidget) {
    els.restTimerWidget?.classList.add("hidden");
  }
}

function restoreTimerFromStorage() {
    if (!els.timerDisplay || !els.timerPlayPauseBtn) return;
    try {
        const raw = localStorage.getItem(TIMER_STORAGE_KEY);
        if (!raw) {
          applyTimerStateSnapshot({ running: false, remainingSec: TIMER_DEFAULT_SECONDS, completed: false });
          return;
        }
        applyTimerStateSnapshot(JSON.parse(raw), { playAlarmIfExpired: false, revealWidget: true });
    } catch (_) {
      applyTimerStateSnapshot({ running: false, remainingSec: TIMER_DEFAULT_SECONDS, completed: false });
    }
}

restoreTimerFromStorage();

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (timerAudioContext?.state === "suspended") {
        timerAudioContext.resume().catch(() => {});
      }
      recalcAfterForeground();
    }
});
window.addEventListener("pageshow", () => {
  if (timerAudioContext?.state === "suspended") {
    timerAudioContext.resume().catch(() => {});
  }
  recalcAfterForeground();
  recheckWorkoutDateAfterReturn().catch((error) => console.warn("Workout date recheck failed", error));
});
window.addEventListener("pagehide", () => {
    syncSecondsFromEndTime();
    persistTimerState();
});
window.addEventListener("focus", () => {
    if (timerAudioContext?.state === "suspended") {
      timerAudioContext.resume().catch(() => {});
    }
    recalcAfterForeground();
    recheckWorkoutDateAfterReturn().catch((error) => console.warn("Workout date recheck failed", error));
});
window.addEventListener("blur", () => {
    syncSecondsFromEndTime();
    persistTimerState();
});
window.addEventListener("storage", (event) => {
  if (event.key === APP_THEME_STORAGE_KEY) {
    applyThemeColor(event.newValue || DEFAULT_APP_THEME_COLOR);
    updateThemeSettingsUi();
    return;
  }
  if (event.key !== TIMER_STORAGE_KEY) return;
  if (!event.newValue) {
    applyTimerStateSnapshot({ running: false, remainingSec: TIMER_DEFAULT_SECONDS, completed: false });
    return;
  }
  try {
    applyTimerStateSnapshot(JSON.parse(event.newValue), { playAlarmIfExpired: false, revealWidget: true });
  } catch (_) {
    // Ignore malformed timer state from another tab.
  }
});

els.toggleTimerBtn?.addEventListener("click", () => {
  primeTimerAudio().catch(() => {});
  els.restTimerWidget?.classList.toggle("hidden");
  if (!els.restTimerWidget?.classList.contains("hidden") && timerSeconds <= 0) {
    timerSeconds = TIMER_DEFAULT_SECONDS;
    timerEndAt = null;
    resetTimerVisuals();
    updateTimerDisplay();
  }
  persistTimerState();
});
els.timerPlayPauseBtn?.addEventListener("click", () => {
    primeTimerAudio().catch(() => {});
    if (isTimerRunning) {
        syncSecondsFromEndTime();
        timerEndAt = null;
        clearTimerTick();
        isTimerRunning = false;
        setTimerUiPaused();
        persistTimerState();
    } else {
        if (timerSeconds <= 0) { timerSeconds = TIMER_DEFAULT_SECONDS; resetTimerVisuals(); }
        timerEndAt = Date.now() + timerSeconds * 1000;
        isTimerRunning = true;
        setTimerUiRunning();
        startTimerTick();
        persistTimerState();
    }
});
els.timerAddBtn?.addEventListener("click", () => {
    primeTimerAudio().catch(() => {});
    if (isTimerRunning && timerEndAt != null) {
        timerEndAt += 15000;
        syncSecondsFromEndTime();
    } else {
        timerSeconds += 15;
    }
    resetTimerVisuals();
    updateTimerDisplay();
    persistTimerState();
});
els.timerStopBtn?.addEventListener("click", () => {
    primeTimerAudio().catch(() => {});
    clearTimerTick();
    isTimerRunning = false;
    timerEndAt = null;
    timerSeconds = TIMER_DEFAULT_SECONDS;
    setTimerUiPaused();
    resetTimerVisuals();
    updateTimerDisplay();
    persistTimerState();
});
els.timerCloseBtn?.addEventListener("click", () => {
  primeTimerAudio().catch(() => {});
  els.restTimerWidget?.classList.add("hidden");
  persistTimerState();
});

// ==================== PROGRESS PAGE ====================
// Strength, consistency and muscle balance over a period, against the period before (js/progressStats.js).
const PROGRESS_GROUP_COLORS = { Legs: "#3b82f6", Chest: "#f97316", Back: "#10b981", Shoulders: "#a855f7", Arms: "#ec4899", Core: "#eab308", Other: "#71717a" };
const PROGRESS_PERIODS = { 4: "4 weeks", 12: "12 weeks", 26: "6 months", all: "all time" };
let progressState = null;
const progressCharts = { weekly: null, exercise: null };

async function loadProgressPage() {
  const box = document.getElementById("progressPage");
  if (!currentUser || !box) return;
  if (!progressState) box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Loading your progress…</div>`;
  try {
    const snap = await getDocs(query(
      collection(db, "users", currentUser.uid, "workouts"),
      where("status", "==", "final"),
      orderBy("updatedAtMs", "desc"),
      limit(2000)
    ));
    const workouts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const today = localCalendarDateKey();
    const records = buildPrRecords(workouts, { completedSets: completedExerciseSetRows, today });
    progressState = { workouts, records, today, period: progressState?.period || "12", exerciseId: progressState?.exerciseId || "", showAllLifts: false };
    renderProgressPage();
  } catch (e) {
    console.error("Progress page load failed", e);
    box.innerHTML = `<div class="rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-6 text-center text-sm text-red-300">Couldn't load your workouts. Check your connection and reload the page.</div>`;
  }
}

function renderProgressSignedOut() {
  const box = document.getElementById("progressPage");
  if (box) box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Log in to see your progress.</div>`;
}

const progressFmt = (n, digits = 0) => (Number(n) || 0).toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
const progressPct = (change) => {
  const pct = Math.round(change * 100);
  return pct === 0 ? "0%" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`;
};

// "+16% vs before" in green, or "−8% vs before" in amber, comparing two per-week numbers.
function progressDelta(now, before, { unit = "", digits = 0 } = {}) {
  if (before == null) return "";
  if (!before) return now ? `<span class="text-emerald-400">new</span>` : "";
  const change = (now - before) / before;
  const cls = change >= 0.03 ? "text-emerald-400" : change <= -0.03 ? "text-amber-300" : "text-zinc-400";
  const arrow = change >= 0.03 ? "fa-arrow-up" : change <= -0.03 ? "fa-arrow-down" : "fa-equals";
  return `<span class="${cls}"><i class="fa-solid ${arrow} mr-1"></i>${progressPct(change)}</span> <span class="text-zinc-500">(was ${progressFmt(before, digits)}${unit})</span>`;
}

function renderProgressPage() {
  const box = document.getElementById("progressPage");
  if (!box || !progressState) return;
  document.querySelectorAll("#progressPeriod [data-period]").forEach((b) => {
    const active = b.getAttribute("data-period") === progressState.period;
    b.setAttribute("aria-pressed", String(active));
    b.className = `rounded-lg px-3 py-1.5 font-semibold transition ${active ? "bg-emerald-500/15 text-emerald-300" : "text-zinc-400 hover:text-zinc-200"}`;
  });
  const weeks = progressState.period === "all" ? null : Number(progressState.period);
  const p = buildProgress(progressState.workouts, progressState.records, { today: progressState.today, weeks, completedSets: completedExerciseSetRows });
  progressState.stats = p;
  if (!p) {
    box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">No finished workouts yet. Your progress shows up here once you've logged a few.</div>`;
    return;
  }
  const since = prShortDate(p.range.start);
  const prev = p.previous;
  const s = p.strength;
  const tile = (label, value, sub) => `<div class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4"><div class="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">${label}</div><div class="mt-1 text-2xl font-black text-white">${value}</div><div class="mt-1 space-y-0.5 text-xs leading-snug text-zinc-400">${sub}</div></div>`;
  const strengthCls = s.change == null ? "text-white" : s.change >= 0.01 ? "text-emerald-400" : s.change <= -0.01 ? "text-amber-300" : "text-white";
  const tiles = [
    tile("Strength", `<span class="${strengthCls}">${s.change == null ? "—" : progressPct(s.change)}</span>`,
      s.lifts ? `<div>typical change across ${s.lifts} lifts since ${since}</div><div><span class="text-emerald-400">${s.up} up</span> · <span class="${s.down ? "text-amber-300" : ""}">${s.down} down</span> · ${s.lifts - s.up - s.down} level</div>` : `<div>needs a few sessions of the same lifts</div>`),
    tile("Workouts a week", progressFmt(p.current.perWeek, 1),
      `<div>${p.current.workouts} since ${since}${p.current.averageMinutes ? ` · about ${p.current.averageMinutes} min each` : ""}</div>${prev ? `<div>${progressDelta(p.current.perWeek, prev.perWeek, { digits: 1 })}</div>` : ""}<div>${p.streak.weeks ? `<i class="fa-solid fa-fire mr-1 text-orange-400"></i>${p.streak.weeks} week${p.streak.weeks === 1 ? "" : "s"} in a row with ${p.streak.minWorkouts}+` : `No current streak of ${p.streak.minWorkouts}+ a week`}</div>`),
    tile("Sets a week", progressFmt(p.current.setsPerWeek),
      `<div>${progressFmt(p.current.setsPerWorkout, 1)} per workout</div>${prev ? `<div>${progressDelta(p.current.setsPerWeek, prev.setsPerWeek)}</div>` : ""}`),
    tile("Lifted a week", `${progressFmt(p.current.volumePerWeek / 1000, 1)}k <span class="text-base font-semibold text-zinc-500">lb</span>`,
      `<div>weight × reps, all sets</div>${prev ? `<div>${progressDelta(p.current.volumePerWeek / 1000, prev.volumePerWeek / 1000, { unit: "k", digits: 1 })}</div>` : ""}`),
  ].join("");
  const compareNote = prev
    ? `Compared with the ${progressFmt(p.range.previousWeeks)} weeks before (from ${prShortDate(p.range.previousStart)}).`
    : weeks ? "Not enough history before this period to compare with." : "";

  box.innerHTML = `
    <div class="mb-3 text-xs text-zinc-500">${prShortDate(p.range.start)} – ${prShortDate(p.range.end)}. ${compareNote}</div>
    <section class="grid grid-cols-2 gap-3 lg:grid-cols-4">${tiles}</section>
    <section class="mt-8">
      <div class="mb-1 flex items-baseline justify-between gap-3"><h2 class="text-lg font-bold text-zinc-100">Your lifts</h2><a href="prs.html" class="text-xs font-semibold text-emerald-400 hover:text-emerald-300">Records <i class="fa-solid fa-arrow-right ml-1"></i></a></div>
      <p class="mb-3 text-xs leading-relaxed text-zinc-500">Where each lift is now against where it was when this period began. "Level" is your best estimated 1-rep max over the last 3 sessions (most reps for bodyweight moves), so one off day doesn't count.</p>
      <div id="progressLifts"></div>
    </section>
    <section class="mt-8">
      <h2 class="text-lg font-bold text-zinc-100">Sets each week</h2>
      <p class="mb-3 text-xs text-zinc-500">Coloured by muscle group. Tap a bar for that week's workouts and weight lifted.</p>
      <div class="relative h-64 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3"><canvas id="progressWeeklyChart"></canvas></div>
    </section>
    <section class="mt-8">
      <h2 class="text-lg font-bold text-zinc-100">Muscle balance</h2>
      <p class="mb-3 text-xs leading-relaxed text-zinc-500">Average sets a week for each muscle group. Only direct work counts: a bench press counts for Chest, not for triceps. A common guide for growth is about 10–20 hard sets per muscle a week (the green band).</p>
      <div id="progressGroups" class="space-y-2"></div>
    </section>
    <section class="mt-8">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 class="text-lg font-bold text-zinc-100">One exercise over time</h2>
        <select id="progressExerciseSelect" aria-label="Exercise" class="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-200 focus:border-emerald-500 focus:outline-none sm:w-80"></select>
      </div>
      <div id="progressExerciseSummary" class="mb-2 text-xs text-zinc-400"></div>
      <div class="relative h-72 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-3"><canvas id="progressExerciseChart"></canvas><div id="progressExerciseEmpty" class="absolute inset-0 hidden items-center justify-center p-6 text-center text-sm text-zinc-500"></div></div>
    </section>`;
  renderProgressLifts();
  renderProgressGroups();
  renderProgressWeeklyChart();
  renderProgressExerciseSelect();
  renderProgressExerciseChart();
}

function renderProgressLifts() {
  const listBox = document.getElementById("progressLifts");
  const p = progressState?.stats;
  if (!listBox || !p) return;
  if (!p.lifts.length) {
    listBox.innerHTML = `<div class="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">No lifts in this period.</div>`;
    return;
  }
  const shown = progressState.showAllLifts ? p.lifts : p.lifts.slice(0, 10);
  const level = (l, v) => (l.bodyweight ? `${Math.round(v)} reps` : `${Math.round(v)} ${l.unit}`);
  const rows = shown.map((l) => {
    const change = l.change == null
      ? `<span class="rounded-full border border-zinc-700 px-2 py-0.5 text-[11px] font-semibold text-zinc-400">${l.sessions < 5 && !l.from ? "Too new" : "New"}</span>`
      : `<span class="rounded-full border px-2 py-0.5 text-xs font-bold ${l.change >= 0.01 ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : l.change <= -0.01 ? "border-amber-400/30 bg-amber-400/10 text-amber-300" : "border-zinc-700 text-zinc-300"}">${progressPct(l.change)}</span>`;
    const color = l.change == null ? "#71717a" : l.change >= 0.01 ? "#34d399" : l.change <= -0.01 ? "#fbbf24" : "#a1a1aa";
    const fromTo = l.from ? `${level(l, l.from)} <i class="fa-solid fa-arrow-right mx-1 text-[10px] text-zinc-600"></i> <b class="text-zinc-100">${level(l, l.now)}</b>` : `<b class="text-zinc-100">${level(l, l.now)}</b>`;
    return `
      <a href="prs.html#ex=${encodeURIComponent(l.id)}" class="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 transition hover:border-zinc-600 sm:flex-row sm:items-center sm:gap-4">
        <div class="flex min-w-0 flex-1 items-start justify-between gap-3">
          <div class="min-w-0"><div class="font-semibold leading-snug text-zinc-100 sm:truncate">${escapeHtml(l.name)}</div><div class="text-xs text-zinc-500"><span style="color:${PROGRESS_GROUP_COLORS[l.group]}">●</span> ${l.group} · ${l.sessions} session${l.sessions === 1 ? "" : "s"}${l.prs ? ` · ${l.prs} PR${l.prs === 1 ? "" : "s"}` : ""}</div></div>
          <div class="sm:hidden">${change}</div>
        </div>
        <div class="flex items-center justify-between gap-4">
          <div class="text-sm text-zinc-400 sm:w-48 sm:text-right">${fromTo}</div>
          ${prSparkline(l.trend, color, 80, 24)}
          <div class="hidden w-16 justify-end sm:flex">${change}</div>
        </div>
      </a>`;
  }).join("");
  const more = p.lifts.length > 10
    ? `<button type="button" data-progress-all-lifts class="mt-3 w-full rounded-xl border border-zinc-800 py-2.5 text-sm font-semibold text-zinc-400 transition hover:border-zinc-600 hover:text-white">${progressState.showAllLifts ? "Show the top 10" : `Show all ${p.lifts.length} lifts`}</button>`
    : "";
  listBox.innerHTML = `<div class="space-y-2">${rows}</div>${more}`;
}

function renderProgressGroups() {
  const listBox = document.getElementById("progressGroups");
  const p = progressState?.stats;
  if (!listBox || !p) return;
  const scale = Math.max(30, ...p.groups.map((g) => g.setsPerWeek)) * 1.05;
  listBox.innerHTML = p.groups.map((g) => {
    const v = g.setsPerWeek;
    const guided = g.group !== "Core" && g.group !== "Other";
    const tag = !guided ? "" : v < 10
      ? `<span class="text-amber-300">below 10</span>`
      : v > 20 ? `<span class="text-sky-300">above 20</span>` : `<span class="text-emerald-400">in range</span>`;
    const band = guided ? `<div class="absolute inset-y-0 rounded bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/20" style="left:${(10 / scale) * 100}%;width:${(10 / scale) * 100}%"></div>` : "";
    const was = g.previousSetsPerWeek == null ? "" : ` · was ${progressFmt(g.previousSetsPerWeek, 1)}`;
    const last = g.daysSince == null ? "" : g.daysSince === 0 ? "trained today" : g.daysSince === 1 ? "trained yesterday" : `trained ${g.daysSince} days ago`;
    return `
      <div class="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3">
        <div class="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <span class="font-semibold text-zinc-100"><span style="color:${PROGRESS_GROUP_COLORS[g.group]}">●</span> ${g.group}</span>
          <span class="text-xs text-zinc-400"><b class="text-sm text-zinc-100">${progressFmt(v, 1)}</b> sets a week${tag ? ` · ${tag}` : ""}${was}</span>
        </div>
        <div class="relative h-2.5 overflow-hidden rounded bg-zinc-800">${band}<div class="absolute inset-y-0 left-0 rounded" style="width:${Math.min(100, (v / scale) * 100)}%;background:${PROGRESS_GROUP_COLORS[g.group]};opacity:.85"></div></div>
        <div class="mt-1.5 text-[11px] ${g.daysSince != null && g.daysSince > 10 ? "text-amber-300" : "text-zinc-500"}">${last}</div>
      </div>`;
  }).join("");
}

function progressChartReady() {
  return typeof Chart !== "undefined";
}

function renderProgressWeeklyChart() {
  const canvas = document.getElementById("progressWeeklyChart");
  const p = progressState?.stats;
  if (!canvas || !p) return;
  if (progressCharts.weekly) progressCharts.weekly.destroy();
  progressCharts.weekly = null;
  if (!progressChartReady()) return;
  const groups = PR_GROUPS.filter((g) => p.weekly.some((w) => w.byGroup[g]));
  progressCharts.weekly = new Chart(canvas.getContext("2d"), {
    type: "bar",
    data: {
      labels: p.weekly.map((w) => prShortDate(w.week)),
      datasets: groups.map((g) => ({ label: g, data: p.weekly.map((w) => w.byGroup[g] || 0), backgroundColor: PROGRESS_GROUP_COLORS[g], borderRadius: 3, stack: "sets" })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "bottom", labels: { color: "#a1a1aa", boxWidth: 10, boxHeight: 10, font: { size: 11 } } },
        tooltip: {
          filter: (item) => item.raw > 0,
          callbacks: {
            title: (items) => `Week of ${items[0].label}`,
            footer: (items) => {
              const w = p.weekly[items[0].dataIndex];
              return `${w.workouts} workout${w.workouts === 1 ? "" : "s"} · ${w.sets} sets · ${progressFmt(w.volume / 1000, 1)}k lb`;
            },
          },
        },
      },
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { color: "#71717a", maxRotation: 0, autoSkip: true, maxTicksLimit: 8 } },
        y: { stacked: true, grid: { color: "#27272a" }, ticks: { color: "#71717a", precision: 0 }, title: { display: true, text: "Sets", color: "#71717a" } },
      },
    },
  });
}

function renderProgressExerciseSelect() {
  const select = document.getElementById("progressExerciseSelect");
  const p = progressState?.stats;
  if (!select || !p) return;
  const inPeriod = new Map(p.lifts.map((l) => [l.id, l.sessions]));
  const options = progressState.records.exercises
    .filter((ex) => ex.sessionCount > 1)
    .sort((a, b) => (inPeriod.get(b.id) || 0) - (inPeriod.get(a.id) || 0) || b.sessionCount - a.sessionCount || a.name.localeCompare(b.name));
  if (!options.some((ex) => ex.id === progressState.exerciseId)) progressState.exerciseId = options[0]?.id || "";
  select.innerHTML = PR_GROUPS.map((g) => {
    const items = options.filter((ex) => ex.group === g);
    return items.length ? `<optgroup label="${g}">${items.map((ex) => `<option value="${escapeHtml(ex.id)}">${escapeHtml(ex.name)} (${inPeriod.get(ex.id) || 0} in period)</option>`).join("")}</optgroup>` : "";
  }).join("");
  select.value = progressState.exerciseId;
}

function renderProgressExerciseChart() {
  const canvas = document.getElementById("progressExerciseChart");
  const empty = document.getElementById("progressExerciseEmpty");
  const summary = document.getElementById("progressExerciseSummary");
  const p = progressState?.stats;
  if (!canvas || !p) return;
  if (progressCharts.exercise) progressCharts.exercise.destroy();
  progressCharts.exercise = null;
  const ex = progressState.records.exercises.find((e) => e.id === progressState.exerciseId);
  const sessions = ex ? ex.sessions.filter((s) => s.date >= p.range.start && s.date <= p.range.end) : [];
  const showEmpty = (message) => {
    if (!empty) return;
    empty.textContent = message;
    empty.classList.toggle("hidden", !message);
    empty.classList.toggle("flex", Boolean(message));
  };
  if (!ex) return showEmpty("Pick an exercise.");
  const lift = p.lifts.find((l) => l.id === ex.id);
  if (summary) {
    summary.innerHTML = lift
      ? `${escapeHtml(ex.name)}: ${lift.sessions} session${lift.sessions === 1 ? "" : "s"} in this period${lift.change != null ? `, ${progressPct(lift.change)} since it began` : ""}${lift.prs ? `, ${lift.prs} PR${lift.prs === 1 ? "" : "s"}` : ""}. <a class="font-semibold text-emerald-400 hover:text-emerald-300" href="prs.html#ex=${encodeURIComponent(ex.id)}">Records</a>`
      : `${escapeHtml(ex.name)} wasn't done in this period. Last time: ${prShortDate(ex.lastDate)}.`;
  }
  if (sessions.length < 2) return showEmpty(sessions.length ? "Only one session in this period. Pick a longer period to see a trend." : "Not done in this period. Pick a longer period.");
  showEmpty("");
  if (!progressChartReady()) return;
  const top = (s) => Math.max(...s.sets.map((set) => Number(set.weight) || 0));
  const datasets = [{
    label: ex.bodyweight ? "Most reps" : "Est. 1-rep max",
    data: sessions.map((s) => s.score),
    borderColor: "#34d399",
    backgroundColor: "rgba(52, 211, 153, 0.08)",
    fill: true,
    tension: 0.25,
    borderWidth: 2.5,
    pointRadius: sessions.map((s) => (s.pr ? 5 : 2.5)),
    pointBackgroundColor: sessions.map((s) => (s.pr ? "#fbbf24" : "#34d399")),
    pointBorderColor: sessions.map((s) => (s.pr ? "#111" : "#34d399")),
  }];
  if (!ex.bodyweight) {
    datasets.push({ label: "Heaviest set", data: sessions.map(top), borderColor: "#a1a1aa", borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0, tension: 0.25, fill: false });
  }
  progressCharts.exercise = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: { labels: sessions.map((s) => prShortDate(s.date)), datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { position: "bottom", labels: { color: "#a1a1aa", boxWidth: 10, boxHeight: 10, font: { size: 11 } } },
        tooltip: {
          callbacks: {
            label: (item) => `${item.dataset.label}: ${Math.round(item.raw)}${ex.bodyweight ? " reps" : ` ${ex.unit}`}`,
            footer: (items) => {
              const s = sessions[items[0].dataIndex];
              return [`Sets: ${s.sets.map(prSetText).join(", ")}`, ...(s.pr ? [`PR: ${PR_KINDS[s.pr]?.label || "PR"}`] : [])];
            },
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#71717a", maxRotation: 0, autoSkip: true, maxTicksLimit: 7 } },
        y: { grid: { color: "#27272a" }, ticks: { color: "#71717a" }, title: { display: true, text: ex.bodyweight ? "Reps" : ex.unit, color: "#71717a" } },
      },
    },
  });
}

document.getElementById("progressPeriod")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-period]");
  if (!button || !progressState) return;
  progressState.period = button.getAttribute("data-period");
  progressState.showAllLifts = false;
  renderProgressPage();
});
document.getElementById("progressPage")?.addEventListener("click", (event) => {
  if (!progressState || !event.target.closest("[data-progress-all-lifts]")) return;
  progressState.showAllLifts = !progressState.showAllLifts;
  renderProgressLifts();
});
document.getElementById("progressPage")?.addEventListener("change", (event) => {
  if (!progressState || event.target.id !== "progressExerciseSelect") return;
  progressState.exerciseId = event.target.value;
  renderProgressExerciseChart();
});

// ==================== AI COACH PAGE ====================
// Ask the coach (functions: analyzeWorkout) about a finished workout or the last 4 weeks: it reads the sets, the heart
// rate on each exercise, the rest and timing, and the days between workouts. Each analysis is kept in
// users/{uid}/coachReports. coach.html#workout=ID picks that workout; the "Ask the coach" button in a workout's details
// adds &go=1 to start right away.
let coachState = null; // { workouts, reports, scope, workoutId, question, busy, error, shownId }

function coachMs(value) {
  if (value == null || value === "") return 0;
  if (typeof value.toMillis === "function") return value.toMillis();
  if (typeof value === "object" && Number.isFinite(Number(value.seconds))) return Number(value.seconds) * 1000;
  const n = Number(value);
  if (Number.isFinite(n) && n > 0) return n;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
}
const coachStartMs = (w) => coachMs(w?.startedAt) || coachMs(w?.date) || coachMs(w?.dateKey);

function coachWorkoutLabel(w) {
  const start = coachStartMs(w);
  const end = coachMs(w?.finishedAt);
  const day = start ? new Date(start).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : "Undated";
  const mins = start && end > start ? ` · ${Math.round((end - start) / 60000)} min` : "";
  return `${day} · ${w?.routineName || "Custom Workout"}${mins}`;
}

function coachScopeLabel(r) {
  if (r?.scope === "recent") return r.period ? `Last 4 weeks · ${r.period.from} to ${r.period.to}` : "Last 4 weeks";
  return `${r?.routineName || "Workout"}${r?.workoutDate ? ` · ${r.workoutDate}` : ""}`;
}

async function loadCoachPage() {
  const box = document.getElementById("coachPage");
  if (!currentUser || !box) return;
  try {
    const [workoutSnap, reportSnap] = await Promise.all([
      getDocs(query(collection(db, "users", currentUser.uid, "workouts"), where("status", "==", "final"), orderBy("updatedAtMs", "desc"), limit(120))),
      getDocs(query(collection(db, "users", currentUser.uid, "coachReports"), orderBy("createdAtMs", "desc"), limit(20))),
    ]);
    const workouts = workoutSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => coachStartMs(b) - coachStartMs(a));
    const reports = reportSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const hash = new URLSearchParams(location.hash.slice(1));
    const askedFor = hash.get("workout") || "";
    const known = askedFor && workouts.some((w) => w.id === askedFor);
    coachState = {
      workouts,
      reports,
      scope: hash.get("scope") === "recent" ? "recent" : "workout",
      workoutId: known ? askedFor : workouts[0]?.id || "",
      question: "",
      busy: false,
      error: "",
      shownId: reports[0]?.id || null,
    };
    renderCoachPage();
    if (known && hash.get("go") === "1") {
      // Started from a workout's details: analyze it now, and don't start again on a reload.
      history.replaceState(null, "", `${location.pathname}#workout=${encodeURIComponent(askedFor)}`);
      runCoachAnalysis();
    }
  } catch (e) {
    console.error("Coach page load failed", e);
    box.innerHTML = `<div class="rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-6 text-center text-sm text-red-300">Couldn't load your workouts. Check your connection and reload the page.</div>`;
  }
}

function renderCoachSignedOut() {
  coachState = null;
  const box = document.getElementById("coachPage");
  if (box) box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Log in to ask the coach.</div>`;
}

const coachParagraph = (text) => `<p class="text-sm leading-relaxed text-zinc-300 whitespace-pre-line">${escapeHtml(text)}</p>`;

function coachSection(icon, color, title, body) {
  if (!body) return "";
  return `<section class="mt-5"><h3 class="mb-2 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-zinc-400"><i class="fa-solid ${icon} ${color}"></i> ${title}</h3>${body}</section>`;
}

function renderCoachReport(r) {
  const rep = r?.report || {};
  const when = r?.createdAtMs ? new Date(r.createdAtMs).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const rating = Number.isFinite(Number(rep.rating)) && rep.rating != null
    ? `<div class="shrink-0 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-center"><div class="text-2xl font-black text-emerald-400">${Number(rep.rating)}<span class="text-sm font-bold text-zinc-500">/10</span></div><div class="text-[10px] font-bold uppercase tracking-wide text-zinc-500">${r.scope === "recent" ? "Training" : "Session"}</div></div>`
    : "";
  const list = (items, icon, color) => `<ul class="space-y-2">${items.map((item) => `<li class="flex gap-2 text-sm leading-relaxed text-zinc-300"><i class="fa-solid ${icon} ${color} mt-1 shrink-0"></i><span>${item}</span></li>`).join("")}</ul>`;
  const strengths = (rep.strengths || []).length ? list(rep.strengths.map(escapeHtml), "fa-circle-check", "text-emerald-400") : "";
  const critique = (rep.critique || []).length
    ? list(rep.critique.map((c) => `${c.area ? `<span class="font-semibold text-zinc-100">${escapeHtml(c.area)}:</span> ` : ""}${escapeHtml(c.detail)}`), "fa-triangle-exclamation", "text-amber-400")
    : "";
  const recommendations = (rep.recommendations || []).length
    ? `<ol class="space-y-2">${rep.recommendations.map((rec, i) => `<li class="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-400">${i + 1}</span><div class="text-sm leading-relaxed">${rec.title ? `<div class="font-semibold text-zinc-100">${escapeHtml(rec.title)}</div>` : ""}<div class="text-zinc-300">${escapeHtml(rec.detail)}</div></div></li>`).join("")}</ol>`
    : "";
  return `<article class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="text-xs font-bold uppercase tracking-wide text-emerald-400">${escapeHtml(coachScopeLabel(r))}</div>
        <h2 class="mt-1 text-xl font-bold leading-snug text-white">${escapeHtml(rep.headline || "Coach's analysis")}</h2>
        ${r.question ? `<p class="mt-2 text-sm text-zinc-400"><i class="fa-regular fa-comment mr-1"></i>You asked: “${escapeHtml(r.question)}”</p>` : ""}
      </div>
      ${rating}
    </div>
    ${rep.summary ? `<div class="mt-4">${coachParagraph(rep.summary)}</div>` : ""}
    ${coachSection("fa-thumbs-up", "text-emerald-400", "What's working", strengths)}
    ${coachSection("fa-wrench", "text-amber-400", "What to fix", critique)}
    ${coachSection("fa-heart-pulse", "text-rose-400", "Heart rate &amp; effort", rep.heartRate ? coachParagraph(rep.heartRate) : "")}
    ${coachSection("fa-stopwatch", "text-sky-400", "Rest &amp; pacing", rep.pacing ? coachParagraph(rep.pacing) : "")}
    ${coachSection("fa-bed", "text-indigo-400", "Recovery between workouts", rep.recovery ? coachParagraph(rep.recovery) : "")}
    ${coachSection("fa-list-check", "text-emerald-400", "Recommendations", recommendations)}
    ${rep.nextSession ? `<section class="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3"><h3 class="mb-1 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-emerald-300"><i class="fa-solid fa-bullseye"></i> Next session</h3>${coachParagraph(rep.nextSession)}${coachRoutineHtml(r)}</section>` : ""}
    <div class="mt-5 text-xs text-zinc-600">${escapeHtml(when)}${r.model ? ` · ${escapeHtml(r.model)}` : ""}</div>
  </article>`;
}

// "Make it a routine": the next-session plan as a routine you can start next time (coachNextSessionRoutine turns the
// paragraph into exercises with a target per set; it's saved in your routines with those targets).
function coachRoutineHtml(r) {
  const rt = coachState?.routine?.reportId === r.id ? coachState.routine : null;
  const btn = (attrs, label, primary = true) => `<button type="button" ${attrs} class="rounded-lg ${primary ? "bg-emerald-600 text-white hover:bg-emerald-500" : "border border-zinc-700 text-zinc-300 hover:bg-zinc-800"} px-4 py-2 text-sm font-bold disabled:opacity-60" ${rt?.saving ? "disabled" : ""}>${label}</button>`;
  const error = rt?.error ? `<div class="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200" role="alert">${escapeHtml(rt.error)}</div>` : "";
  if (!rt) return `<div class="mt-3">${btn(`data-coach-routine="${escapeHtml(r.id)}"`, `<i class="fa-solid fa-list-check mr-2"></i>Make it a routine`)}</div>`;
  if (rt.loading) return `<p class="mt-3 text-sm text-zinc-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Turning the plan into a routine…</p>`;
  if (rt.savedName) return `<div class="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200"><i class="fa-solid fa-circle-check mr-2"></i>Saved as “${escapeHtml(rt.savedName)}”. Start it from <a href="index.html#routines" class="font-semibold underline">Routines</a> next time: each set shows the coach's target.</div>`;
  if (!rt.plan) return `${error}<div class="mt-3">${btn(`data-coach-routine="${escapeHtml(r.id)}"`, "Try again")}</div>`;
  const rows = rt.plan.exercises.map((e) => `<li class="flex justify-between gap-3 py-2 text-sm"><span class="min-w-0 text-zinc-100">${escapeHtml(e.name)}${e.exerciseId ? "" : ` <span class="text-xs text-amber-300">(new to you: added as your own exercise)</span>`}${e.note ? `<span class="block text-xs text-zinc-500">${escapeHtml(e.note)}</span>` : ""}</span><span class="shrink-0 text-right text-zinc-300">${escapeHtml(targetsLine(e.sets))}</span></li>`).join("");
  return `<div class="mt-3 rounded-xl border border-zinc-700 bg-zinc-950/70 p-3">
    <label class="block"><span class="mb-1 block text-xs font-bold uppercase text-zinc-500">Routine name</span><input id="coachRoutineName" maxlength="80" value="${escapeHtml(rt.name)}" class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"></label>
    <ul class="mt-2 divide-y divide-zinc-800">${rows}</ul>
    ${rt.plan.note ? `<p class="mt-2 text-xs text-zinc-400">${escapeHtml(rt.plan.note)}</p>` : ""}
    ${error}
    <div class="mt-3 flex flex-wrap gap-2">${btn("data-coach-routine-save", rt.saving ? `<i class="fa-solid fa-spinner fa-spin mr-2"></i>Saving…` : `<i class="fa-solid fa-floppy-disk mr-2"></i>Save to my routines`)}${btn("data-coach-routine-cancel", "Cancel", false)}</div>
  </div>`;
}

async function makeCoachRoutine(reportId) {
  const st = coachState;
  if (!st || !currentUser) return;
  const report = st.reports.find((x) => x.id === reportId);
  st.routine = { reportId, loading: true };
  renderCoachPage();
  try {
    let plan = report?.report?.nextSessionPlan?.exercises?.length ? report.report.nextSessionPlan : null;
    if (!plan) {
      const { data } = await httpsCallable(functions, "coachNextSessionRoutine", { timeout: 130000 })({ reportId });
      if (!data?.ok) throw Object.assign(new Error(data?.error || "Couldn't make the routine. Please try again."), { shown: true });
      plan = data.plan;
      if (report) report.report = { ...(report.report || {}), nextSessionPlan: plan };
    }
    st.routine = { reportId, plan, name: plan.name || "Coach plan" };
  } catch (e) {
    console.error("Coach routine failed", e);
    const fromServer = e?.shown || (e?.code && e.code !== "functions/internal" && e.code !== "functions/unavailable");
    st.routine = { reportId, error: fromServer ? e.message : "Couldn't reach the coach. Check your connection and try again." };
  }
  renderCoachPage();
}

async function saveCoachRoutine() {
  const rt = coachState?.routine;
  if (!rt?.plan || rt.saving || !currentUser) return;
  const name = String(rt.name || "").trim().slice(0, 80) || rt.plan.name || "Coach plan";
  rt.saving = true;
  rt.error = "";
  renderCoachPage();
  try {
    const exercises = [];
    for (const ex of rt.plan.exercises) {
      let id = ex.exerciseId;
      let exName = ex.name;
      if (!id) {
        // Not one you've logged: it becomes your own exercise (or the one you already made with that name).
        const made = await saveCustomExerciseByName(ex.name, { addToActiveWorkout: false });
        if (!made) continue;
        id = made.id;
        exName = made.name || ex.name;
      }
      exercises.push({ exerciseId: id, name: exName, targets: ex.sets.map((t) => ({ weight: t.weight || "", reps: t.reps || "" })), ...(ex.note ? { targetNote: ex.note } : {}) });
    }
    if (!exercises.length) throw new Error("no exercises");
    await addDoc(collection(db, "users", currentUser.uid, "templates"), { name, exercises, createdAt: serverTimestamp(), coach: { reportId: rt.reportId, note: rt.plan.note || "" } });
    Object.assign(rt, { saving: false, savedName: name });
    loadTemplates();
  } catch (e) {
    console.error("Saving the coach routine failed", e);
    Object.assign(rt, { saving: false, error: "Couldn't save the routine. Check your connection and try again." });
  }
  renderCoachPage();
}

function renderCoachPage() {
  const box = document.getElementById("coachPage");
  if (!box || !coachState) return;
  const st = coachState;
  const scopeBtn = (scope, label) => `<button type="button" data-coach-scope="${scope}" class="flex-1 rounded-lg px-3 py-2 font-semibold ${st.scope === scope ? "bg-white/10 text-white" : "text-zinc-400 hover:text-zinc-200"}" ${st.busy ? "disabled" : ""}>${label}</button>`;
  const picker = st.scope === "workout"
    ? (st.workouts.length
      ? `<label class="mb-3 block"><span class="mb-1 block text-xs font-bold uppercase text-zinc-500">Workout</span><select id="coachWorkout" class="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-3 text-white focus:border-emerald-500 focus:outline-none" ${st.busy ? "disabled" : ""}>${st.workouts.map((w) => `<option value="${escapeHtml(w.id)}" ${w.id === st.workoutId ? "selected" : ""}>${escapeHtml(coachWorkoutLabel(w))}</option>`).join("")}</select></label>`
      : `<p class="mb-3 text-sm text-zinc-500">Finish a workout first, then ask the coach about it.</p>`)
    : `<p class="mb-3 text-sm text-zinc-400">Every workout in the last 4 weeks: the days between them, how often you trained, and how each lift moved.</p>`;
  const canRun = st.scope === "recent" || !!st.workoutId;
  const shown = st.reports.find((r) => r.id === st.shownId);
  box.innerHTML = `
    <section class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
      <div role="group" aria-label="What to analyze" class="mb-4 flex rounded-xl border border-zinc-800 bg-zinc-950 p-1 text-sm">${scopeBtn("workout", "A workout")}${scopeBtn("recent", "Last 4 weeks")}</div>
      ${picker}
      <label class="mb-4 block"><span class="mb-1 block text-xs font-bold uppercase text-zinc-500">Anything specific? <span class="font-normal normal-case text-zinc-600">(optional)</span></span><textarea id="coachQuestion" rows="2" maxlength="500" class="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-3 text-white placeholder-zinc-600 focus:border-emerald-500 focus:outline-none" placeholder="e.g. Is my rest too long? Why is my bench stuck?" ${st.busy ? "disabled" : ""}>${escapeHtml(st.question)}</textarea></label>
      ${st.error ? `<div class="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200" role="alert">${escapeHtml(st.error)}</div>` : ""}
      <button type="button" id="coachAnalyzeBtn" class="w-full rounded-xl bg-emerald-600 py-3 text-lg font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-60" ${st.busy || !canRun ? "disabled" : ""}>${st.busy ? `<i class="fa-solid fa-spinner fa-spin mr-2"></i>The coach is reviewing…` : `<i class="fa-solid fa-person-chalkboard mr-2"></i>Analyze`}</button>
      ${st.busy ? `<p class="mt-2 text-center text-xs text-zinc-500">The coach thinks it through first: this can take up to a minute.</p>` : ""}
    </section>
    <div id="coachReport" class="mt-6 scroll-mt-24">${shown ? renderCoachReport(shown) : `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Your coach's analysis will appear here.</div>`}</div>
    ${st.reports.length > 1 ? `<section class="mt-8"><h2 class="mb-2 text-lg font-bold text-zinc-100">Past analyses</h2><div class="space-y-2">${st.reports.map((r) => `<button type="button" data-coach-report="${escapeHtml(r.id)}" class="w-full rounded-xl border ${r.id === st.shownId ? "border-emerald-500/50 bg-emerald-500/5" : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-600"} px-4 py-3 text-left transition"><div class="text-xs text-zinc-500">${escapeHtml(r.createdAtMs ? new Date(r.createdAtMs).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "")} · ${escapeHtml(coachScopeLabel(r))}</div><div class="truncate text-sm font-semibold text-zinc-200">${escapeHtml(r.report?.headline || "Analysis")}</div></button>`).join("")}</div></section>` : ""}`;
}

async function runCoachAnalysis() {
  const st = coachState;
  if (!st || st.busy || !currentUser) return;
  st.busy = true;
  st.error = "";
  renderCoachPage();
  let done = false;
  try {
    const payload = { scope: st.scope, question: st.question.trim() };
    if (st.scope === "workout" && st.workoutId) payload.workoutId = st.workoutId;
    const { data } = await httpsCallable(functions, "analyzeWorkout", { timeout: 310000 })(payload);
    if (!data?.ok) {
      st.error = data?.error || "The coach couldn't analyze that. Please try again.";
    } else {
      const { ok, ...saved } = data;
      st.reports = [saved, ...st.reports.filter((r) => r.id !== saved.id)];
      st.shownId = saved.id;
      st.question = "";
      done = true;
    }
  } catch (e) {
    console.error("Coach analysis failed", e);
    // The server's own messages (wait 20s, hourly limit, not signed in) are worth showing; "internal" isn't.
    const fromServer = e?.code && e.code !== "functions/internal" && e.code !== "functions/unavailable" && e?.message;
    st.error = fromServer || "Could not reach the coach. Check your connection and try again.";
  } finally {
    st.busy = false;
    renderCoachPage();
    if (done) document.getElementById("coachReport")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

document.getElementById("coachPage")?.addEventListener("click", (event) => {
  if (!coachState) return;
  const scopeBtn = event.target.closest("[data-coach-scope]");
  if (scopeBtn) {
    coachState.scope = scopeBtn.dataset.coachScope === "recent" ? "recent" : "workout";
    coachState.error = "";
    renderCoachPage();
    return;
  }
  if (event.target.closest("#coachAnalyzeBtn")) {
    runCoachAnalysis();
    return;
  }
  const routineBtn = event.target.closest("[data-coach-routine]");
  if (routineBtn) {
    makeCoachRoutine(routineBtn.dataset.coachRoutine);
    return;
  }
  if (event.target.closest("[data-coach-routine-save]")) {
    saveCoachRoutine();
    return;
  }
  if (event.target.closest("[data-coach-routine-cancel]")) {
    coachState.routine = null;
    renderCoachPage();
    return;
  }
  const reportBtn = event.target.closest("[data-coach-report]");
  if (reportBtn) {
    coachState.shownId = reportBtn.dataset.coachReport;
    renderCoachPage();
    document.getElementById("coachReport")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});
document.getElementById("coachPage")?.addEventListener("change", (event) => {
  if (coachState && event.target.id === "coachWorkout") coachState.workoutId = event.target.value;
});
document.getElementById("coachPage")?.addEventListener("input", (event) => {
  if (coachState && event.target.id === "coachQuestion") coachState.question = event.target.value;
  if (coachState?.routine && event.target.id === "coachRoutineName") coachState.routine.name = event.target.value;
});

// ==================== EXERCISE CARD & MACHINE PHOTOS ====================
// Tap an exercise's name (in a workout, a workout's details, or its records) to see your photo of its
// machine and, when it is linked to ExerciseDB, how the movement is done. Nothing shows until you tap.
// Machine photos are uploaded and tagged on machines.html; ExerciseDB comes from data/exercisedb-index.json
// (search) and the `exercisedb` collection (details).
const STORAGE_SDK_URL = "https://www.gstatic.com/firebasejs/10.12.5/firebase-storage.js";
const EXDB_INDEX_URL = "/data/exercisedb-index.json";
const MACHINE_PHOTO_MAX_PX = 1600;
const MACHINE_UPLOADS_AT_ONCE = 3;
let storageApiPromise = null;
let exdbIndexPromise = null;
let exerciseLinksPromise = null;
// ExerciseDB lists some exercises twice, and one copy has no animation: that copy points at its twin
// (`sameAs` in the index) so a link or workout made with it still shows the animation.
let exdbSameAs = new Map();
const canonicalExdbId = (id) => exdbSameAs.get(id) || id;

function storageApi() {
  if (!storageApiPromise) {
    storageApiPromise = import(STORAGE_SDK_URL).then((m) => {
      const storage = m.getStorage(app);
      if (USE_EMULATORS) m.connectStorageEmulator(storage, "127.0.0.1", 9199);
      return { ...m, storage };
    });
  }
  return storageApiPromise;
}

/**
 * ExerciseDB's exercises for search and pickers: [{ id: "exdb_…", name, equipment, target, bodyParts, noGif? }]
 * (noGif: ExerciseDB has no animation for it). Copies that point at a twin are left out.
 */
function loadExdbIndex() {
  if (!exdbIndexPromise) {
    exdbIndexPromise = fetch(EXDB_INDEX_URL)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((all) => {
        exdbSameAs = new Map(all.filter((e) => e.sameAs).map((e) => [e.id, e.sameAs]));
        return all.filter((e) => !e.sameAs);
      });
  }
  return exdbIndexPromise;
}

/** Your exercises linked to ExerciseDB: Map exerciseId -> { name, exdbId, exdbName }. */
function loadExerciseLinks() {
  if (!currentUser) return Promise.resolve(new Map());
  if (!exerciseLinksPromise) {
    exerciseLinksPromise = Promise.all([getDocs(collection(db, "users", currentUser.uid, "exercise_links")), loadExdbIndex()])
      .then(([snap]) => new Map(snap.docs.map((d) => {
        const link = d.data();
        return [d.id, link.exdbId ? { ...link, exdbId: canonicalExdbId(link.exdbId) } : link];
      })))
      .catch(() => new Map());
  }
  return exerciseLinksPromise;
}

/** An exercise name you can tap for its card (looks like plain text - no icon). */
function exerciseNameButton(id, name, className = "") {
  return `<button type="button" class="exercise-name-btn text-left ${className}" data-exercise-card="${escapeHtml(id)}" data-exercise-name="${escapeHtml(name)}">${escapeHtml(name)}</button>`;
}

function exerciseCardDialog() {
  let dialog = document.getElementById("exerciseCardDialog");
  if (dialog) return dialog;
  dialog = document.createElement("dialog");
  dialog.id = "exerciseCardDialog";
  dialog.className = "m-auto w-[calc(100%-1.5rem)] max-w-md rounded-3xl border border-zinc-700 bg-[#111] p-0 text-zinc-100 shadow-2xl backdrop:bg-black/80";
  dialog.innerHTML = `<div id="exerciseCardContent" class="max-h-[85vh] overflow-y-auto p-5"></div>`;
  // Tap away (the backdrop) or the ✕ closes it.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-card-close]")) dialog.close();
  });
  document.body.appendChild(dialog);
  return dialog;
}

const titleCase = (s) => String(s || "").replace(/\b([a-z])/g, (c) => c.toUpperCase());

async function openExerciseCard(exerciseId, name) {
  if (!currentUser || !exerciseId) return;
  const dialog = exerciseCardDialog();
  const content = dialog.querySelector("#exerciseCardContent");
  const head = `<div class="mb-3 flex items-start justify-between gap-3"><h3 class="min-w-0 text-lg font-bold text-white">${escapeHtml(name)}</h3><button type="button" data-card-close class="-mr-1 rounded-lg p-2 text-zinc-500 outline-none transition hover:bg-zinc-800 hover:text-white focus-visible:ring-2 focus-visible:ring-zinc-500" aria-label="Close"><i class="fa-solid fa-xmark text-lg"></i></button></div>`;
  content.innerHTML = `${head}<div class="py-6 text-center text-sm text-zinc-500">Loading…</div>`;
  if (!dialog.open) dialog.showModal();
  const [photos, links] = await Promise.all([
    getDocs(query(collection(db, "users", currentUser.uid, "machine_photos"), where("exerciseId", "==", exerciseId)))
      .then((snap) => snap.docs.map((d) => d.data()))
      .catch(() => []),
    loadExerciseLinks(),
  ]);
  const exdbId = exerciseId.startsWith("exdb_") ? canonicalExdbId(exerciseId) : links.get(exerciseId)?.exdbId || null;
  const exdb = exdbId ? await getDoc(doc(db, "exercisedb", exdbId)).then((s) => (s.exists() ? s.data() : null)).catch(() => null) : null;
  const photo = photos.sort((a, b) => (b.taggedAt?.toMillis?.() || 0) - (a.taggedAt?.toMillis?.() || 0))[0];
  const parts = [];
  if (photo) {
    parts.push(`<img src="${escapeHtml(photo.url)}" alt="The machine for ${escapeHtml(name)}" class="w-full rounded-2xl border border-zinc-800 object-contain" style="max-height:60vh">`);
  }
  if (exdb) {
    const muscles = [...(exdb.targetMuscles || []), ...(exdb.secondaryMuscles || [])].map(titleCase).join(", ");
    parts.push(`<div class="${photo ? "mt-5 border-t border-zinc-800 pt-4" : ""}">
      <div class="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-500">How it's done${exdb.name && titleCase(exdb.name) !== name ? ` · ${escapeHtml(titleCase(exdb.name))}` : ""}</div>
      ${exdb.gifUrl ? `<img src="${escapeHtml(exdb.gifUrl)}" alt="How to do ${escapeHtml(exdb.name || name)}" loading="lazy" onerror="this.remove()" class="mx-auto w-full max-w-[280px] rounded-xl bg-white">` : ""}
      ${muscles ? `<div class="mt-3 text-sm text-zinc-300"><span class="text-zinc-500">Works:</span> ${escapeHtml(muscles)}</div>` : ""}
      ${(exdb.equipments || []).length ? `<div class="mt-1 text-sm text-zinc-300"><span class="text-zinc-500">Equipment:</span> ${escapeHtml(exdb.equipments.map(titleCase).join(", "))}</div>` : ""}
      ${(exdb.instructions || []).length ? `<details class="mt-3"><summary class="cursor-pointer select-none text-sm font-semibold text-emerald-400">Step by step</summary><ol class="mt-2 list-decimal space-y-1 pl-5 text-sm text-zinc-300">${exdb.instructions.map((step) => `<li>${escapeHtml(String(step).replace(/^Step:\d+\s*/, ""))}</li>`).join("")}</ol></details>` : ""}
      <div class="mt-3 text-[11px] text-zinc-600">Animation and steps: ExerciseDB</div>
    </div>`);
  }
  if (!photo) {
    parts.push(`<div class="${exdb ? "mt-4" : ""} rounded-xl border border-dashed border-zinc-800 px-4 py-4 text-center text-sm text-zinc-500">No photo of this machine yet. <a href="machines.html" class="font-semibold text-emerald-400 hover:text-emerald-300">Add one</a></div>`);
  }
  if (!exerciseId.startsWith("exdb_")) {
    parts.push(`<div class="mt-3 text-right text-xs"><a href="exercise-links.html#ex=${encodeURIComponent(exerciseId)}" class="text-zinc-500 hover:text-zinc-300">${exdb ? "Wrong animation? Change the match" : "Link it to ExerciseDB"}</a></div>`);
  }
  content.innerHTML = head + parts.join("");
}

document.addEventListener("click", (event) => {
  const el = event.target.closest && event.target.closest("[data-exercise-card]");
  if (!el) return;
  event.preventDefault();
  event.stopPropagation();
  openExerciseCard(el.getAttribute("data-exercise-card"), el.getAttribute("data-exercise-name") || el.textContent.trim());
});

// ---- machines.html: upload a batch, tag each photo with its exercise, untagged ones wait ----
let machinePage = null;

/** A phone photo shrunk to at most 1600 px as a JPEG, upright. Returns { blob, width, height }. */
async function shrinkMachinePhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => createImageBitmap(file));
  const scale = Math.min(1, MACHINE_PHOTO_MAX_PX / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
  if (bitmap.close) bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return { blob, width, height };
}

/** The exercises a photo can be tagged with: yours first (history and custom), then ExerciseDB. */
async function machineExerciseChoices() {
  const [links, customSnap, exdb] = await Promise.all([
    loadExerciseLinks(),
    getDocs(query(collection(db, "users", currentUser.uid, "custom_exercises"), limit(CUSTOM_EXERCISE_CAP))).catch(() => null),
    loadExdbIndex(),
  ]);
  const byLabel = new Map();
  const add = (label, id, name) => { if (label && !byLabel.has(label.toLowerCase())) byLabel.set(label.toLowerCase(), { label, id, name }); };
  for (const [id, link] of links) add(link.name, id, link.name);
  if (customSnap) customSnap.forEach((d) => add(d.data().name, d.id, d.data().name));
  const linkedExdb = new Set([...links.values()].map((l) => l.exdbId).filter(Boolean));
  for (const ex of exdb) if (!linkedExdb.has(ex.id)) add(`${ex.name} · ExerciseDB`, ex.id, ex.name);
  return byLabel;
}

async function loadMachinePhotosPage() {
  const box = document.getElementById("machinePhotosPage");
  if (!box || !currentUser) return;
  if (machinePage?.unsub) machinePage.unsub();
  machinePage = { photos: [], uploads: [], drafts: new Map(), choices: new Map(), unsub: null };
  machineExerciseChoices().then((choices) => { machinePage.choices = choices; renderMachineChoices(); });
  machinePage.unsub = onSnapshot(
    collection(db, "users", currentUser.uid, "machine_photos"),
    (snap) => {
      machinePage.photos = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || Date.now()) - (a.createdAt?.toMillis?.() || Date.now()));
      renderMachinePhotosPage();
    },
    (err) => { box.innerHTML = `<div class="rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-6 text-center text-sm text-red-300">Couldn't load your photos: ${escapeHtml(err.message || err)}</div>`; }
  );
}

function renderMachineChoices() {
  let list = document.getElementById("machineExerciseChoices");
  if (!list) {
    list = document.createElement("datalist");
    list.id = "machineExerciseChoices";
    document.body.appendChild(list);
  }
  list.innerHTML = [...machinePage.choices.values()].map((c) => `<option value="${escapeHtml(c.label)}"></option>`).join("");
}

function renderMachinePhotosPage() {
  const box = document.getElementById("machinePhotosPage");
  if (!box || !machinePage) return;
  // Keep what you have typed in the untagged rows across redraws.
  box.querySelectorAll("[data-photo-input]").forEach((input) => machinePage.drafts.set(input.getAttribute("data-photo-input"), input.value));
  const untagged = machinePage.photos.filter((p) => p.status !== "tagged");
  const tagged = machinePage.photos.filter((p) => p.status === "tagged").sort((a, b) => String(a.exerciseName).localeCompare(String(b.exerciseName)));
  const untaggedHtml = untagged.length
    ? `<div class="grid gap-3 sm:grid-cols-2">${untagged.map((p) => `
        <div class="flex gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3">
          <img src="${escapeHtml(p.url)}" alt="" class="h-24 w-24 shrink-0 rounded-xl object-cover" loading="lazy">
          <div class="min-w-0 flex-1">
            <input data-photo-input="${escapeHtml(p.id)}" list="machineExerciseChoices" value="${escapeHtml(machinePage.drafts.get(p.id) || "")}" placeholder="Which exercise?" class="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none">
            <div class="mt-2 flex gap-2">
              <button type="button" data-photo-save="${escapeHtml(p.id)}" class="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500">Save</button>
              <button type="button" data-photo-delete="${escapeHtml(p.id)}" class="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 hover:text-red-300">Delete</button>
            </div>
          </div>
        </div>`).join("")}</div>
        <button type="button" data-photo-save-all class="mt-3 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20">Save all filled in</button>`
    : `<div class="rounded-xl border border-dashed border-zinc-800 px-4 py-5 text-center text-sm text-zinc-500">Nothing waiting. Every photo has its exercise.</div>`;
  const taggedHtml = tagged.length
    ? `<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">${tagged.map((p) => `
        <div class="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-2">
          <button type="button" class="block w-full" data-exercise-card="${escapeHtml(p.exerciseId)}" data-exercise-name="${escapeHtml(p.exerciseName || "")}"><img src="${escapeHtml(p.url)}" alt="" class="aspect-square w-full rounded-xl object-cover" loading="lazy"></button>
          <div class="mt-2 truncate text-sm font-semibold text-zinc-100" title="${escapeHtml(p.exerciseName || "")}">${escapeHtml(p.exerciseName || "")}</div>
          <div class="mt-1 flex gap-3 text-xs"><button type="button" data-photo-untag="${escapeHtml(p.id)}" class="text-zinc-400 hover:text-white">Change</button><button type="button" data-photo-delete="${escapeHtml(p.id)}" class="text-zinc-500 hover:text-red-300">Delete</button></div>
        </div>`).join("")}</div>`
    : `<div class="text-sm text-zinc-500">None yet.</div>`;
  box.innerHTML = `
    <section>
      <h2 class="mb-1 text-lg font-bold text-zinc-100">Untagged <span class="text-sm font-semibold text-zinc-500">${untagged.length}</span></h2>
      <p class="mb-3 text-xs text-zinc-500">Pick or type the exercise next to each photo. A name that isn't an exercise yet becomes one of your custom exercises.</p>
      ${untaggedHtml}
    </section>
    <section class="mt-8">
      <h2 class="mb-3 text-lg font-bold text-zinc-100">Tagged <span class="text-sm font-semibold text-zinc-500">${tagged.length}</span></h2>
      ${taggedHtml}
    </section>`;
}

// The uploads in progress, under the Add photos button (kept out of the photo list, which redraws).
function renderMachineUploads() {
  const box = document.getElementById("machineUploads");
  if (!box || !machinePage) return;
  const shown = machinePage.uploads.filter((u) => !u.done);
  box.innerHTML = shown.map((u) => `<div>${escapeHtml(u.name)}: ${u.error ? `<span class="text-red-300">${escapeHtml(u.error)}</span>` : u.progress >= 1 ? "saving…" : `${Math.round(u.progress * 100)}%`}</div>`).join("");
}

async function uploadMachinePhotos(files) {
  const api = await storageApi();
  const queue = [...files].filter((f) => /^image\//.test(f.type || "") || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name || ""));
  const jobs = queue.map((file) => ({ file, name: file.name || "photo", progress: 0, done: false, error: "" }));
  machinePage.uploads.push(...jobs);
  renderMachineUploads();
  const runOne = async (job) => {
    try {
      const { blob, width, height } = await shrinkMachinePhoto(job.file);
      const photoRef = doc(collection(db, "users", currentUser.uid, "machine_photos"));
      const storagePath = `users/${currentUser.uid}/machine-photos/${photoRef.id}.jpg`;
      const task = api.uploadBytesResumable(api.ref(api.storage, storagePath), blob, { contentType: "image/jpeg" });
      await new Promise((resolve, reject) => task.on("state_changed", (s) => {
        job.progress = s.totalBytes ? s.bytesTransferred / s.totalBytes : 0;
        renderMachineUploads();
      }, reject, resolve));
      // The photo is saved only once its upload has finished, so a saved photo always has its file.
      const url = await api.getDownloadURL(task.snapshot.ref);
      await setDoc(photoRef, { url, storagePath, status: "untagged", exerciseId: null, exerciseName: null, createdAt: serverTimestamp(), width, height, originalName: String(job.name).slice(0, 200) });
      job.done = true;
    } catch (err) {
      job.error = (err && err.message) || "Upload failed";
    }
    renderMachineUploads();
  };
  const pending = [...jobs];
  await Promise.all(Array.from({ length: Math.min(MACHINE_UPLOADS_AT_ONCE, pending.length) }, async () => {
    while (pending.length) await runOne(pending.shift());
  }));
  const failed = jobs.filter((j) => j.error).length;
  setStatus(failed ? `${jobs.length - failed} uploaded, ${failed} failed.` : `${jobs.length} photo${jobs.length === 1 ? "" : "s"} uploaded. Tag them below.`, failed ? "error" : "info");
}

/** The exercise a typed or picked name means: one of the choices, or (after asking) a new custom exercise. */
async function resolveMachineExercise(text) {
  const label = String(text || "").trim();
  if (!label) return null;
  const hit = machinePage.choices.get(label.toLowerCase());
  if (hit) return { id: hit.id, name: hit.name };
  if (!confirm(`"${label}" isn't one of your exercises. Create it as a custom exercise?`)) return null;
  const created = await saveCustomExerciseByName(label, { addToActiveWorkout: false });
  if (!created) return null;
  machinePage.choices.set(label.toLowerCase(), { label, id: created.id, name: created.name || label });
  renderMachineChoices();
  return { id: created.id, name: created.name || label };
}

async function tagMachinePhoto(photoId, text) {
  const exercise = await resolveMachineExercise(text);
  if (!exercise) return false;
  await updateDoc(doc(db, "users", currentUser.uid, "machine_photos", photoId), { status: "tagged", exerciseId: exercise.id, exerciseName: exercise.name, taggedAt: serverTimestamp() });
  machinePage.drafts.delete(photoId);
  return true;
}

async function deleteMachinePhoto(photoId) {
  const photo = machinePage.photos.find((p) => p.id === photoId);
  if (!photo || !confirm("Delete this photo?")) return;
  try {
    const api = await storageApi();
    await api.deleteObject(api.ref(api.storage, photo.storagePath)).catch(() => {});
    await deleteDoc(doc(db, "users", currentUser.uid, "machine_photos", photoId));
  } catch (err) {
    setStatus("Couldn't delete the photo.", "error");
  }
}

document.getElementById("machinePhotoFiles")?.addEventListener("change", (event) => {
  if (!machinePage || !event.target.files?.length) return;
  const files = [...event.target.files];
  event.target.value = "";
  uploadMachinePhotos(files).catch((err) => setStatus(`Upload failed: ${err.message || err}`, "error"));
});
document.getElementById("machinePhotosPage")?.addEventListener("click", async (event) => {
  if (!machinePage) return;
  const save = event.target.closest("[data-photo-save]");
  if (save) {
    const id = save.getAttribute("data-photo-save");
    const input = document.querySelector(`[data-photo-input="${CSS.escape(id)}"]`);
    if (await tagMachinePhoto(id, input?.value)) setStatus("Saved.", "info");
    return;
  }
  if (event.target.closest("[data-photo-save-all]")) {
    let saved = 0;
    for (const input of [...document.querySelectorAll("[data-photo-input]")].filter((i) => i.value.trim())) {
      if (await tagMachinePhoto(input.getAttribute("data-photo-input"), input.value)) saved += 1;
    }
    setStatus(saved ? `Saved ${saved} photo${saved === 1 ? "" : "s"}.` : "Type or pick an exercise next to a photo first.", saved ? "info" : "error");
    return;
  }
  const untag = event.target.closest("[data-photo-untag]");
  if (untag) {
    await updateDoc(doc(db, "users", currentUser.uid, "machine_photos", untag.getAttribute("data-photo-untag")), { status: "untagged", exerciseId: null, exerciseName: null });
    return;
  }
  const del = event.target.closest("[data-photo-delete]");
  if (del) await deleteMachinePhoto(del.getAttribute("data-photo-delete"));
});
document.getElementById("machinePhotosPage")?.addEventListener("keydown", async (event) => {
  const input = event.target.closest && event.target.closest("[data-photo-input]");
  if (!input || event.key !== "Enter") return;
  event.preventDefault();
  if (await tagMachinePhoto(input.getAttribute("data-photo-input"), input.value)) setStatus("Saved.", "info");
});

function renderMachinePhotosSignedOut() {
  const box = document.getElementById("machinePhotosPage");
  if (box) box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Log in to see your machine photos.</div>`;
}

// ---- exercise-links.html: check or change each of your exercises' ExerciseDB match ----
// Claude's first guess is already saved for every exercise (matchedBy "match", "close" or "none"); here you
// confirm it ("Looks right"), pick another ExerciseDB exercise, or say there is no match. A change only
// touches the link: the exercise's id, name, history and records stay as they are.
let linksPage = null;
const LINK_STATUS = {
  you: { label: "Checked", cls: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300", order: 3 },
  match: { label: "My guess", cls: "border-zinc-700 bg-zinc-800/60 text-zinc-300", order: 2 },
  close: { label: "Closest - check", cls: "border-amber-400/30 bg-amber-400/10 text-amber-300", order: 0 },
  none: { label: "No match found", cls: "border-zinc-700 bg-zinc-800/60 text-zinc-400", order: 1 },
  unlinked: { label: "Not linked yet", cls: "border-zinc-700 bg-zinc-800/60 text-zinc-400", order: 1 },
};

/** The animation for an ExerciseDB id (exdb_XXXX), on ExerciseDB's own server. */
const exdbGifUrl = (exdbId) => `https://static.exercisedb.dev/media/${encodeURIComponent(String(exdbId || "").replace(/^exdb_/, ""))}.gif`;

async function loadExerciseLinksPage() {
  const box = document.getElementById("exerciseLinksPage");
  if (!box || !currentUser) return;
  try {
    const [snap, customSnap, exdb] = await Promise.all([
      getDocs(collection(db, "users", currentUser.uid, "exercise_links")),
      getDocs(query(collection(db, "users", currentUser.uid, "custom_exercises"), limit(CUSTOM_EXERCISE_CAP))),
      loadExdbIndex(),
    ]);
    const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    for (const row of rows) if (row.exdbId) row.exdbId = canonicalExdbId(row.exdbId);
    // Custom exercises made since the first linking, not linked yet.
    customSnap.forEach((d) => {
      if (!rows.some((r) => r.id === d.id)) rows.push({ id: d.id, name: d.data().name, exdbId: null, exdbName: null, matchedBy: "unlinked", sessions: 0 });
    });
    const opened = location.hash.match(/^#ex=(.+)$/);
    // saved: rows changed on this visit -> their status before, so they stay where they were (marked Saved).
    linksPage = { rows, exdb, byId: new Map(exdb.map((e) => [e.id, e])), filter: "all", search: "", saved: new Map() };
    resetLinkPicker(opened ? decodeURIComponent(opened[1]) : null);
    renderExerciseLinksPage();
    if (linksPage.openRow) document.querySelector(`[data-link-row="${CSS.escape(linksPage.openRow)}"]`)?.scrollIntoView({ block: "center" });
  } catch (err) {
    box.innerHTML = `<div class="rounded-2xl border border-red-500/30 bg-red-500/5 px-4 py-6 text-center text-sm text-red-300">Couldn't load your exercises: ${escapeHtml(err.message || err)}</div>`;
  }
}

// The picker on an open row: search all of ExerciseDB, narrow it by body part and equipment, and page
// through every match. `query` null means untouched (it starts as the exercise's own name); "" lists all.
const LINK_PICKER_PAGE = 20;

function resetLinkPicker(openRow) {
  Object.assign(linksPage, { openRow, query: null, part: "", equip: "", shown: LINK_PICKER_PAGE });
}

/** Every ExerciseDB exercise that fits the picker's search and filters, best first; one per name. */
function linkPickerResults(row) {
  const q = linksPage.query == null ? row.name : linksPage.query;
  const fits = linksPage.exdb.filter((ex) => (!linksPage.part || (ex.bodyParts || []).includes(linksPage.part)) && (!linksPage.equip || (ex.equipment || []).includes(linksPage.equip)));
  const expanded = expandQueryWithAliases(normalizeSearchText(q));
  const split = (text) => normalizeSearchText(text).split(/[\s-]+/).filter(Boolean);
  const tokens = [...new Set(split(expanded))];
  let list;
  if (!tokens.length) list = [...fits].sort((a, b) => a.name.localeCompare(b.name));
  else {
    // Exercises with any of the words - a word starts with it ("ext" finds Extension, "rows" finds Row) - in
    // the name, equipment or muscles. Most words first, then words in the name, then the later words (the
    // movement: "extension" in "single leg extension"). A word no exercise has is matched by near spellings
    // ("extnsion").
    const found = (t, w) => w.startsWith(t) || (w.length >= 3 && t.startsWith(w) && t.length - w.length <= 2);
    const near = (t, w) => t.length >= 4 && Math.abs(t.length - w.length) <= 2 && levenshtein(t, w) <= (t.length >= 7 ? 2 : 1);
    const phrase = normalizeSearchText(q);
    const prepared = fits.map((ex) => {
      const nameWords = split(ex.name);
      return { ex, nameWords, words: [...nameWords, ...[...(ex.equipment || []), ...(ex.target || []), ...(ex.bodyParts || [])].flatMap(split)] };
    });
    const matchers = tokens.map((t) => (prepared.some((x) => x.words.some((w) => found(t, w))) ? found : near));
    const matches = prepared.map(({ ex, nameWords, words }) => {
      let hits = 0;
      let rank = 0;
      tokens.forEach((t, i) => {
        // A word under 3 letters ("up") only counts in the name, not in "upper legs".
        if (!(t.length < 3 ? nameWords : words).some((w) => matchers[i](t, w))) return;
        hits += 1;
        if (nameWords.some((w) => matchers[i](t, w))) rank += 10 + (3 * (i + 1)) / tokens.length;
      });
      return { ex, hits, rank: hits * 100 + rank + (normalizeSearchText(ex.name).includes(phrase) ? 5 : 0) - ex.name.length * 0.01 };
    }).filter((x) => x.hits);
    list = matches.sort((a, b) => b.rank - a.rank).map((x) => x.ex);
  }
  // The current match comes first while the search is untouched or cleared, so it is easy to keep.
  const current = row.exdbId && !linksPage.query ? fits.find((e) => e.id === row.exdbId) : null;
  if (current) list = [current, ...list.filter((e) => e !== current)];
  // ExerciseDB has a few exercises twice under the same name: show each name once.
  const seen = new Set();
  return list.filter((ex) => !seen.has(ex.name.toLowerCase()) && seen.add(ex.name.toLowerCase()));
}

function linkPickerOptions(field, chosen, allLabel) {
  const counts = new Map();
  for (const ex of linksPage.exdb) for (const v of ex[field] || []) counts.set(v, (counts.get(v) || 0) + 1);
  return `<option value="">${allLabel}</option>` + [...counts.keys()].sort((a, b) => a.localeCompare(b))
    .map((v) => `<option value="${escapeHtml(v)}"${v === chosen ? " selected" : ""}>${escapeHtml(titleCase(v))} (${counts.get(v)})</option>`).join("");
}

/** An ExerciseDB animation thumbnail, or a box saying there is none. */
function exdbThumb(exdbId, size, emptyText) {
  const ex = exdbId ? linksPage.byId.get(exdbId) : null;
  if (!exdbId || ex?.noGif) {
    return `<div class="flex ${size} shrink-0 items-center justify-center rounded-xl border border-dashed border-zinc-700 p-1 text-center text-[11px] leading-tight text-zinc-500">${exdbId ? "No animation" : emptyText}</div>`;
  }
  return `<img src="${escapeHtml(exdbGifUrl(exdbId))}" alt="" loading="lazy" onerror="this.style.visibility='hidden'" class="${size} shrink-0 rounded-xl bg-white object-contain">`;
}

function linkRowHtml(row) {
  const status = LINK_STATUS[row.matchedBy] || LINK_STATUS.match;
  const open = linksPage.openRow === row.id;
  const thumb = exdbThumb(row.exdbId, "h-20 w-20", "No match");
  const picker = open ? (() => {
    const q = linksPage.query == null ? row.name : linksPage.query;
    const results = linkPickerResults(row);
    const hits = results.slice(0, linksPage.shown);
    const left = results.length - hits.length;
    const select = "min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none";
    return `<div class="mt-3 rounded-xl border border-zinc-700 bg-zinc-950 p-3">
      <div class="flex gap-2">
        <input data-link-query="${escapeHtml(row.id)}" value="${escapeHtml(q)}" placeholder="Search all ${linksPage.exdb.length.toLocaleString()} exercises" class="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none">
        ${q ? `<button type="button" data-link-clear="${escapeHtml(row.id)}" class="shrink-0 rounded-lg border border-zinc-700 px-3 text-xs font-semibold text-zinc-300 hover:border-zinc-500">Clear</button>` : ""}
      </div>
      <div class="mt-2 flex gap-2">
        <select data-link-part="${escapeHtml(row.id)}" aria-label="Body part" class="${select}">${linkPickerOptions("bodyParts", linksPage.part, "All body parts")}</select>
        <select data-link-equip="${escapeHtml(row.id)}" aria-label="Equipment" class="${select}">${linkPickerOptions("equipment", linksPage.equip, "All equipment")}</select>
      </div>
      <div class="mt-2 text-xs text-zinc-500">${results.length.toLocaleString()} exercise${results.length === 1 ? "" : "s"}${q ? "" : linksPage.part || linksPage.equip ? "" : " - all of ExerciseDB"}. Tap the animation to use for ${escapeHtml(row.name)}; its name stays ${escapeHtml(row.name)}.</div>
      <div class="mt-2 space-y-1.5">${hits.length ? hits.map((ex) => {
        const isCurrent = ex.id === row.exdbId;
        return `
        <button type="button" data-link-pick="${escapeHtml(row.id)}" data-exdb="${escapeHtml(ex.id)}" class="flex w-full items-center gap-3 rounded-xl border px-2 py-2 text-left transition ${isCurrent ? "border-emerald-500/40 bg-emerald-500/10" : "border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900"}">
          ${exdbThumb(ex.id, "h-14 w-14", "")}
          <span class="min-w-0 flex-1"><span class="block text-sm font-semibold text-zinc-100">${escapeHtml(ex.name)}</span><span class="block text-xs text-zinc-500">${escapeHtml([...(ex.equipment || []), ...(ex.target || [])].map(titleCase).join(" · "))}</span></span>
          <span class="shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${isCurrent ? "border border-emerald-500/40 text-emerald-300" : "bg-emerald-600 text-white"}">${isCurrent ? "Current" : "Use this"}</span>
        </button>`;
      }).join("") : `<div class="px-2 py-2 text-sm text-zinc-500">Nothing found. Try other words, or Clear to see everything${linksPage.part || linksPage.equip ? " for this body part and equipment" : ""}.</div>`}</div>
      ${left > 0 ? `<button type="button" data-link-more="${escapeHtml(row.id)}" class="mt-2 w-full rounded-xl border border-zinc-700 px-3 py-2.5 text-sm font-semibold text-zinc-200 hover:border-zinc-500">Show ${Math.min(left, LINK_PICKER_PAGE)} more <span class="font-normal text-zinc-500">(${left.toLocaleString()} left)</span></button>` : ""}
      <div class="mt-2 flex flex-wrap gap-3 text-sm"><button type="button" data-link-none="${escapeHtml(row.id)}" class="text-zinc-400 hover:text-white">No match in ExerciseDB</button><button type="button" data-link-close-picker class="text-zinc-500 hover:text-white">Cancel</button></div>
    </div>`;
  })() : "";
  return `
    <div data-link-row="${escapeHtml(row.id)}" class="rounded-2xl border ${open ? "border-emerald-500/40" : "border-zinc-800"} bg-zinc-900/60 p-3">
      <div class="flex gap-3">
        ${thumb}
        <div class="min-w-0 flex-1">
          <div class="font-semibold leading-snug text-zinc-100">${escapeHtml(row.name)} <span class="text-xs font-normal text-zinc-500">· ${Number(row.sessions) || 0} session${Number(row.sessions) === 1 ? "" : "s"}</span></div>
          <div class="mt-0.5 text-sm text-zinc-300">${row.exdbId ? `<span class="text-zinc-500">Animation from:</span> ${escapeHtml(titleCase(row.exdbName || ""))}` : `<span class="text-zinc-500">No animation linked</span>`}</div>
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <span class="rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.cls}">${status.label}</span>
            ${linksPage.saved.has(row.id) ? `<span class="text-xs font-semibold text-emerald-400"><i class="fa-solid fa-check mr-1"></i>Saved</span>` : ""}
            ${row.matchedBy !== "you" ? `<button type="button" data-link-ok="${escapeHtml(row.id)}" class="rounded-lg border border-emerald-500/40 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10">Looks right</button>` : ""}
            <button type="button" data-link-change="${escapeHtml(row.id)}" class="rounded-lg border border-zinc-700 px-2.5 py-1 text-xs font-semibold text-zinc-200 hover:border-zinc-500">${open ? "Close" : "Change"}</button>
            ${row.exdbId ? `<button type="button" class="text-xs text-zinc-500 hover:text-zinc-300" data-exercise-card="${escapeHtml(row.id)}" data-exercise-name="${escapeHtml(row.name)}">Steps</button>` : ""}
          </div>
        </div>
      </div>
      ${picker}
    </div>`;
}

function renderExerciseLinksPage() {
  const box = document.getElementById("exerciseLinksPage");
  if (!box || !linksPage) return;
  const typing = document.activeElement && document.activeElement.matches && document.activeElement.matches("[data-link-query], #linksSearch");
  const focusKey = typing ? (document.activeElement.getAttribute("data-link-query") || "linksSearch") : null;
  const caret = typing ? document.activeElement.selectionStart : null;
  const toCheck = (r) => ["close", "none", "unlinked"].includes(r.matchedBy);
  const counts = { all: linksPage.rows.length, check: linksPage.rows.filter(toCheck).length, you: linksPage.rows.filter((r) => r.matchedBy === "you").length };
  const term = linksPage.search.trim().toLowerCase();
  const rows = linksPage.rows
    // A row you have just saved stays in view (marked Saved) until you switch lists.
    .filter((r) => linksPage.saved.has(r.id) || (linksPage.filter === "check" ? toCheck(r) : linksPage.filter === "you" ? r.matchedBy === "you" : true))
    .filter((r) => !term || r.name.toLowerCase().includes(term) || String(r.exdbName || "").toLowerCase().includes(term))
    .sort((a, b) => {
      const order = (r) => LINK_STATUS[linksPage.saved.has(r.id) ? linksPage.saved.get(r.id) : r.matchedBy]?.order ?? 2;
      return order(a) - order(b) || (Number(b.sessions) || 0) - (Number(a.sessions) || 0) || a.name.localeCompare(b.name);
    });
  const chip = (key, label) => `<button type="button" data-links-filter="${key}" class="rounded-full border px-3 py-1.5 text-xs font-semibold ${linksPage.filter === key ? "border-emerald-500 bg-emerald-500/15 text-emerald-300" : "border-zinc-700 text-zinc-400 hover:text-zinc-200"}">${label} <span class="opacity-60">${counts[key]}</span></button>`;
  box.innerHTML = `
    <div class="mb-4 flex flex-wrap items-center gap-2">
      ${chip("all", "All")}${chip("check", "To check")}${chip("you", "Checked")}
      <input id="linksSearch" type="search" value="${escapeHtml(linksPage.search)}" placeholder="Find an exercise" class="ml-auto w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none sm:w-56">
    </div>
    <div class="space-y-2">${rows.map(linkRowHtml).join("") || `<div class="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">Nothing here.</div>`}</div>
    <p class="mt-4 text-xs text-zinc-600">Exercise animations and instructions: ExerciseDB (exercisedb.dev).</p>`;
  if (focusKey) {
    const el = focusKey === "linksSearch" ? document.getElementById("linksSearch") : document.querySelector(`[data-link-query="${CSS.escape(focusKey)}"]`);
    if (el) { el.focus(); if (caret != null) el.setSelectionRange(caret, caret); }
  }
}

async function saveExerciseLink(rowId, exdbId) {
  const row = linksPage.rows.find((r) => r.id === rowId);
  if (!row) return;
  const ex = exdbId ? linksPage.byId.get(exdbId) : null;
  const next = { name: row.name, exdbId: ex ? ex.id : null, exdbName: ex ? ex.name.toLowerCase() : null, matchedBy: "you", sessions: Number(row.sessions) || 0, updatedAt: serverTimestamp() };
  try {
    await setDoc(doc(db, "users", currentUser.uid, "exercise_links", rowId), next);
    if (!linksPage.saved.has(rowId)) linksPage.saved.set(rowId, row.matchedBy);
    Object.assign(row, next);
    exerciseLinksPromise = null; // search and the exercise card pick up the new link
    if (linksPage.openRow === rowId) {
      // Close this row's picker - but not one you have opened on another row meanwhile.
      resetLinkPicker(null);
    }
    renderExerciseLinksPage();
    setStatus(ex ? `${row.name} → ${ex.name}` : `${row.name}: no match`, "info");
  } catch (err) {
    setStatus(`Couldn't save: ${err.message || err}`, "error");
  }
}

document.getElementById("exerciseLinksPage")?.addEventListener("click", (event) => {
  if (!linksPage) return;
  const t = event.target.closest("[data-links-filter],[data-link-ok],[data-link-change],[data-link-pick],[data-link-none],[data-link-close-picker],[data-link-more],[data-link-clear]");
  if (!t) return;
  if (t.hasAttribute("data-links-filter")) { linksPage.filter = t.getAttribute("data-links-filter"); linksPage.saved.clear(); renderExerciseLinksPage(); return; }
  if (t.hasAttribute("data-link-ok")) { const row = linksPage.rows.find((r) => r.id === t.getAttribute("data-link-ok")); if (row) saveExerciseLink(row.id, row.exdbId); return; }
  if (t.hasAttribute("data-link-change")) {
    const id = t.getAttribute("data-link-change");
    resetLinkPicker(linksPage.openRow === id ? null : id);
    renderExerciseLinksPage();
    return;
  }
  if (t.hasAttribute("data-link-pick")) { saveExerciseLink(t.getAttribute("data-link-pick"), t.getAttribute("data-exdb")); return; }
  if (t.hasAttribute("data-link-none")) { saveExerciseLink(t.getAttribute("data-link-none"), null); return; }
  if (t.hasAttribute("data-link-close-picker")) { resetLinkPicker(null); renderExerciseLinksPage(); return; }
  if (t.hasAttribute("data-link-more")) { linksPage.shown += LINK_PICKER_PAGE; redrawLinkRow(t.getAttribute("data-link-more")); return; }
  if (t.hasAttribute("data-link-clear")) { linksPage.query = ""; linksPage.shown = LINK_PICKER_PAGE; redrawLinkRow(t.getAttribute("data-link-clear")); }
});
document.getElementById("exerciseLinksPage")?.addEventListener("input", (event) => {
  if (!linksPage) return;
  if (event.target.id === "linksSearch") { linksPage.search = event.target.value; renderExerciseLinksPage(); return; }
  if (event.target.hasAttribute("data-link-query")) {
    linksPage.query = event.target.value;
    linksPage.shown = LINK_PICKER_PAGE;
    redrawLinkRow(event.target.getAttribute("data-link-query"), true, event.target.selectionStart);
  }
});
document.getElementById("exerciseLinksPage")?.addEventListener("change", (event) => {
  if (!linksPage) return;
  const id = event.target.getAttribute("data-link-part") || event.target.getAttribute("data-link-equip");
  if (!id) return;
  linksPage[event.target.hasAttribute("data-link-part") ? "part" : "equip"] = event.target.value;
  linksPage.shown = LINK_PICKER_PAGE;
  redrawLinkRow(id);
});

/** Redraws one row in place (the rest of the page and the scroll position stay), focusing its search if asked. */
function redrawLinkRow(id, focusSearch = false, caret = null) {
  const row = linksPage.rows.find((r) => r.id === id);
  const el = document.querySelector(`[data-link-row="${CSS.escape(id)}"]`);
  if (!row || !el) return;
  el.outerHTML = linkRowHtml(row);
  const input = focusSearch && document.querySelector(`[data-link-query="${CSS.escape(id)}"]`);
  if (input) {
    input.focus();
    const at = caret == null ? input.value.length : caret;
    input.setSelectionRange(at, at);
  }
}

function renderExerciseLinksSignedOut() {
  const box = document.getElementById("exerciseLinksPage");
  if (box) box.innerHTML = `<div class="rounded-2xl border border-dashed border-zinc-800 px-4 py-10 text-center text-sm text-zinc-500">Log in to link your exercises.</div>`;
}

els.mobileMenuBtn?.addEventListener("click", () => {
  if (!els.mobileNavPanel) return;
  els.mobileNavPanel.classList.toggle("hidden");
  const open = !els.mobileNavPanel.classList.contains("hidden");
  els.mobileMenuBtn?.setAttribute("aria-expanded", open ? "true" : "false");
});
document.querySelectorAll("[data-mobile-nav-link]").forEach((link) => {
  link.addEventListener("click", () => {
    els.mobileNavPanel?.classList.add("hidden");
    els.mobileMenuBtn?.setAttribute("aria-expanded", "false");
  });
});

initThemeSettingsPage();
