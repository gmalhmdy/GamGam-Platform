import { getPublicPlayableVideos } from "./domain/player.mjs";

const list = document.querySelector("#video-list");
const status = document.querySelector("#catalog-status");
const playerPanel = document.querySelector("#player-panel");
let activeHls = null;
let activeVideo = null;

function showState(kind, title, message) {
  list.replaceChildren();
  const section = document.createElement("section");
  section.className = kind;
  const heading = document.createElement("h3");
  heading.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  section.append(heading, paragraph);
  list.append(section);
  list.setAttribute("aria-busy", "false");
}

function stopPlayback() {
  if (activeHls) { activeHls.destroy(); activeHls = null; }
  if (activeVideo) {
    activeVideo.pause();
    activeVideo.removeAttribute("src");
    activeVideo.load();
    activeVideo = null;
  }
}

function addText(parent, tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  parent.append(element);
  return element;
}

function setPlayerMessage(message) {
  const output = playerPanel.querySelector(".player-message");
  if (output) output.textContent = message;
}

async function attachHls(video, path) {
  const nativeHls = video.canPlayType("application/vnd.apple.mpegurl");
  if (nativeHls && "ManagedMediaSource" in window) {
    video.src = path;
    setPlayerMessage("تم تجهيز التشغيل الأصلي لـ HLS في المتصفح.");
    return;
  }
  setPlayerMessage("جارٍ تجهيز مشغل HLS لهذا المتصفح…");
  try {
    // hls.js is player code only; video manifests and segments stay on JAMALCO origin.
    const { default: Hls } = await import("https://cdn.jsdelivr.net/npm/hls.js@1.7.5/+esm");
    if (!Hls || !Hls.isSupported()) {
      setPlayerMessage("هذا المتصفح لا يدعم HLS. جرّب Safari أو متصفحًا يدعم Media Source Extensions.");
      return;
    }
    const engine = new Hls({ enableWorker: true, workerPath: "https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.worker.js", lowLatencyMode: false, backBufferLength: 30 });
    activeHls = engine;
    engine.attachMedia(video);
    engine.on(Hls.Events.MEDIA_ATTACHED, () => engine.loadSource(path));
    engine.on(Hls.Events.MANIFEST_PARSED, () => setPlayerMessage("قائمة HLS جاهزة. اضغط تشغيل."));
    engine.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        setPlayerMessage("تعذر تحميل قائمة HLS أو مقاطع الفيديو من خادم GAMGAM.");
        engine.destroy();
        if (activeHls === engine) activeHls = null;
      } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        setPlayerMessage("حدث خطأ في فك الفيديو؛ جارٍ محاولة الاستعادة.");
        engine.recoverMediaError();
      } else {
        setPlayerMessage("تعذر تشغيل هذا الفيديو. تحقق من ملف HLS وتوافق الترميز.");
        engine.destroy();
        if (activeHls === engine) activeHls = null;
      }
    });
  } catch {
    setPlayerMessage("تعذر تحميل مكتبة مشغل HLS. لم يتم تحويل الفيديو إلى أي خدمة خارجية.");
  }
}

async function openPlayer(video) {
  stopPlayback();
  playerPanel.replaceChildren();
  playerPanel.hidden = false;
  const heading = document.createElement("div");
  heading.className = "player-heading";
  addText(heading, "h2", "", video.title);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "close-player";
  close.textContent = "إغلاق المشغل";
  close.addEventListener("click", () => {
    stopPlayback();
    playerPanel.hidden = true;
    playerPanel.replaceChildren();
  });
  heading.append(close);
  const media = document.createElement("video");
  media.className = "player-video";
  media.controls = true;
  media.playsInline = true;
  media.preload = "metadata";
  media.setAttribute("aria-label", "مشغل الفيديو: " + video.title);
  if (video.posterPath) media.poster = video.posterPath;
  const message = document.createElement("p");
  message.className = "player-message";
  message.setAttribute("role", "status");
  message.setAttribute("aria-live", "polite");
  message.textContent = "جارٍ بدء المشغل…";
  playerPanel.append(heading, media, message);
  activeVideo = media;
  await attachHls(media, video.playback.hlsPath);
  playerPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderCatalog(catalog) {
  if (!catalog || catalog.schemaVersion !== 1 || catalog.owner !== "JAMALCO" || !Array.isArray(catalog.videos)) {
    throw new Error("Invalid catalog format");
  }
  const publicVideos = getPublicPlayableVideos(catalog.videos);
  status.textContent = publicVideos.length ? publicVideos.length + " فيديو متاح" : "لا توجد فيديوهات منشورة";
  if (publicVideos.length === 0) {
    showState("empty-state", "المكتبة لسه بتتجهز", "لا توجد فيديوهات منشورة بحقوق موثقة ومسار HLS ذاتي حتى الآن. لن نعرض محتوى تجريبيًا أو فيديوهات بلا إذن نشر.");
    return;
  }
  list.replaceChildren();
  for (const video of publicVideos) {
    const card = document.createElement("article");
    card.className = "video-card";
    if (video.posterPath) {
      const poster = document.createElement("img");
      poster.className = "video-poster";
      poster.src = video.posterPath;
      poster.alt = "";
      poster.loading = "lazy";
      card.append(poster);
    } else addText(card, "div", "poster-placeholder", "▶");
    const body = document.createElement("div");
    body.className = "video-card-body";
    addText(body, "h3", "", video.title);
    if (video.description) addText(body, "p", "", video.description);
    const meta = [video.category, video.language, video.creatorDisplayName].filter(Boolean).join(" · ");
    if (meta) addText(body, "span", "video-meta", meta);
    const play = document.createElement("button");
    play.type = "button";
    play.className = "play-button";
    play.textContent = "▶ مشاهدة الفيديو";
    play.addEventListener("click", () => openPlayer(video));
    body.append(play);
    card.append(body);
    list.append(card);
  }
  list.setAttribute("aria-busy", "false");
}

async function start() {
  try {
    const response = await fetch("./catalog.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Catalog request failed: " + response.status);
    renderCatalog(await response.json());
  } catch {
    status.textContent = "تعذر تحميل الكتالوج";
    showState("error-state", "تعذر تحميل المكتبة", "حاول مرة أخرى لاحقًا. لم يتم الاتصال بأي خدمة تخزين أو فيديو خارجية.");
  }
}

window.addEventListener("pagehide", stopPlayback, { once: true });
start();