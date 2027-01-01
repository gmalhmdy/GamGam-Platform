const list = document.querySelector("#video-list");
const status = document.querySelector("#catalog-status");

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

function renderCatalog(catalog) {
  if (!catalog || catalog.schemaVersion !== 1 || catalog.owner !== "JAMALCO" || !Array.isArray(catalog.videos)) {
    throw new Error("Invalid catalog format");
  }

  // The first release intentionally has no seeded or fabricated video entries.
  // Public rendering is restricted to rights-cleared, approved records.
  const publicVideos = catalog.videos.filter((video) =>
    video &&
    video.status === "approved" &&
    video.visibility === "public" &&
    video.rights?.status === "cleared" &&
    typeof video.rights?.evidenceRef === "string" &&
    video.rights.evidenceRef.trim().length > 0
  );

  status.textContent = publicVideos.length
    ? `${publicVideos.length} فيديو متاح`
    : "لا توجد فيديوهات منشورة";
  if (publicVideos.length === 0) {
    showState("empty-state", "المكتبة لسه بتتجهز", "لا توجد فيديوهات منشورة بحقوق موثقة حتى الآن. لن نعرض محتوى تجريبيًا أو فيديوهات بلا إذن نشر.");
    return;
  }

  // Rendering cards is intentionally deferred until the public metadata contract
  // and self-hosted playback path are implemented and covered by tests.
  showState("empty-state", "الكتالوج يحتوي على سجلات قيد التجهيز", "لن يتم عرض أي سجل قبل اكتمال عقد البيانات ومسار التشغيل الذاتي.");
}

async function start() {
  try {
    const response = await fetch("./catalog.json", { cache: "no-store" });
    if (!response.ok) throw new Error(`Catalog request failed: ${response.status}`);
    renderCatalog(await response.json());
  } catch {
    status.textContent = "تعذر تحميل الكتالوج";
    showState("error-state", "تعذر تحميل المكتبة", "حاول مرة أخرى لاحقًا. لم يتم الاتصال بأي خدمة تخزين أو فيديو خارجية.");
  }
}

start();
