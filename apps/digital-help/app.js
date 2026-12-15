const topics = [
  { id: "wifi", icon: "⌁", title: "مشكلة اتصال Wi‑Fi", summary: "الشبكة لا تظهر أو الهاتف لا يتصل أو الإنترنت منقطع.", ready: true },
  { id: "mobile-data", icon: "▥", title: "بيانات الهاتف والإنترنت", summary: "البيانات تعمل لكن المواقع أو التطبيقات لا تفتح.", ready: false },
  { id: "downloads", icon: "↓", title: "تنزيل التطبيقات الرسمية", summary: "اعثر على التطبيق الأصلي وتجنب الملفات المزيفة.", ready: false },
  { id: "updates", icon: "↻", title: "تحديث التطبيقات", summary: "حل مشكلات التحديث والتنزيل من المتجر الرسمي.", ready: false },
  { id: "browser", icon: "◎", title: "المتصفح والبحث والفيديو", summary: "مشكلات فتح المواقع والبحث وتشغيل الفيديو.", ready: false },
  { id: "accounts", icon: "♙", title: "تسجيل الدخول واسترداد الحساب", summary: "خطوات آمنة قبل الرجوع إلى دعم الخدمة الرسمي.", ready: false }
];

const wifiGuide = `
  <h2>حل مشكلات اتصال Wi‑Fi</h2>
  <p>اختر الحالة الأقرب لمشكلتك، ثم جرّب الخطوات الآمنة بالترتيب. تختلف أسماء القوائم حسب نوع الهاتف وإصدار Android.</p>
  <div class="pending-box"><strong>تنبيه مهم:</strong> لا تضغط زر Reset في الراوتر، ولا تغيّر DNS أو Proxy أو IP عشوائيًا. لا تشارك كلمة مرور الشبكة مع أي شخص.</div>
  <h3>١. إذا كانت الشبكة لا تظهر</h3>
  <ol>
    <li>افتح «الإعدادات» ثم «Wi‑Fi» أو «الشبكة والإنترنت» أو «الاتصالات».</li>
    <li>تأكد أن Wi‑Fi يعمل، واقترب من الراوتر وانتظر تحديث قائمة الشبكات.</li>
    <li>إذا لم يظهر اسم الشبكة، اسأل مسؤول الشبكة هل الراوتر يعمل أو أن اسم الشبكة مخفي.</li>
  </ol>
  <div class="expected"><strong>المتوقع:</strong> ظهور اسم الشبكة إذا كانت تعمل وفي نطاق الهاتف.</div>
  <h3>٢. إذا كانت الشبكة ظاهرة لكن الاتصال يفشل</h3>
  <ol>
    <li>تأكد أنك تختار اسم الشبكة الصحيح.</li>
    <li>أدخل كلمة المرور التي أعطاها لك صاحب الشبكة، مع مراعاة الحروف والأرقام.</li>
    <li>أوقف Wi‑Fi من الهاتف ثم شغّله، وإذا استمرت المشكلة أعد تشغيل الهاتف.</li>
  </ol>
  <div class="expected"><strong>المتوقع:</strong> اتصال الهاتف بالشبكة. لا تكتب كلمة المرور في أي رسالة أو بلاغ.</div>
  <h3>٣. إذا كان الهاتف متصلًا لكن الإنترنت لا يعمل</h3>
  <ol>
    <li>جرّب فتح أكثر من موقع أو تطبيق موثوق؛ فقد تكون المشكلة في خدمة واحدة فقط.</li>
    <li>أوقف Wi‑Fi وشغّله مرة أخرى.</li>
    <li>شغّل وضع الطيران لمدة ١٠ ثوانٍ ثم أوقفه، وبعدها جرّب الاتصال.</li>
    <li>إذا استمرت المشكلة، أعد تشغيل الهاتف.</li>
  </ol>
  <h3>٤. حدّد هل المشكلة من الهاتف أم الشبكة</h3>
  <ol>
    <li>جرّب جهازًا آخر على شبكة Wi‑Fi نفسها.</li>
    <li>جرّب هاتفك على شبكة Wi‑Fi أخرى موثوقة.</li>
  </ol>
  <ul>
    <li>إذا لم يعمل الإنترنت على أكثر من جهاز في الشبكة نفسها، تواصل مع صاحب الشبكة أو شركة الإنترنت.</li>
    <li>إذا كانت الأجهزة الأخرى تعمل وهاتفك وحده لا يعمل، فقد تكون المشكلة في الهاتف.</li>
    <li>إذا كان تطبيق واحد فقط لا يعمل، فتحقق من دعم التطبيق بدل تغيير إعدادات الشبكة.</li>
  </ul>
  <h3>٥. إذا كان هاتفك وحده يواجه المشكلة</h3>
  <ol>
    <li>لا تنفذ هذه الخطوة إلا إذا كنت تعرف كلمة مرور الشبكة.</li>
    <li>من إعدادات Wi‑Fi اختر الشبكة المحفوظة ثم «نسيان الشبكة» أو «إزالة».</li>
    <li>اختر الشبكة من جديد وأدخل كلمة المرور.</li>
  </ol>
  <div class="expected"><strong>تنبيه:</strong> ستحتاج إلى كلمة المرور مرة أخرى. لا تنفذ الخطوة إذا لم تكن تعرفها.</div>
  <h3>٦. إذا كانت المشكلة من الراوتر أو الإنترنت المنزلي</h3>
  <ol>
    <li>نفّذ ذلك فقط إذا كان الراوتر ملكك أو لديك إذن من صاحبه.</li>
    <li>راجع دليل الراوتر، ثم افصل قابس الكهرباء وانتظر ٣٠ ثانية.</li>
    <li>أعد توصيل الكهرباء وانتظر حتى تستقر لمبات الجهاز حسب دليله.</li>
    <li>جرّب الإنترنت على أكثر من جهاز.</li>
  </ol>
  <p>إعادة التشغيل قد تعالج تعليقًا مؤقتًا، لكنها لا تصلح انقطاع الخدمة لدى مزود الإنترنت. لا تضغط زر Reset.</p>
  <h3>متى تطلب المساعدة؟</h3>
  <p>تواصل مع شركة الإنترنت إذا لم يعمل الإنترنت على أكثر من جهاز أو ظهرت لمبات عطل مستمرة. وتواصل مع دعم الشركة المصنّعة للهاتف إذا كان هاتفك وحده لا يتصل بعد الخطوات الآمنة.</p>
  <h3>مصادر الدعم الرسمية</h3>
  <ul class="source-list">
    <li><a href="https://support.google.com/android/answer/2651367" target="_blank" rel="noopener noreferrer">مساعدة Android: إصلاح مشكلات الاتصال بالإنترنت</a></li>
    <li><a href="https://support.google.com/android/answer/9075847" target="_blank" rel="noopener noreferrer">مساعدة Android: الاتصال بشبكات Wi‑Fi</a></li>
    <li><a href="https://support.google.com/pixelphone/answer/6183600" target="_blank" rel="noopener noreferrer">مساعدة هواتف Pixel: إصلاح مشكلات Wi‑Fi</a></li>
    <li><a href="https://www.mi.com/global/support/faq/details/KA-492650/" target="_blank" rel="noopener noreferrer">دعم Xiaomi: الهاتف متصل لكن الإنترنت لا يعمل</a></li>
  </ul>
  <p><small>حالة المحتوى: مسودة للمراجعة. تمت مراجعة المصادر الرسمية في ١٥ ديسمبر ٢٠٢٦، لكن يلزم اختبار الخطوات على هاتف وراوتر فعليين قبل اعتماد الدليل للنشر.</small></p>
`;

const topicList = document.querySelector("#topic-list");
const guidePanel = document.querySelector("#guide-panel");
const guideContent = document.querySelector("#guide-content");
const guideStatus = document.querySelector("#guide-status");
const backButton = document.querySelector("#back-button");

function openTopic(topic) {
  const item = topics.find((entry) => entry.id === topic);
  if (!item) return;
  topicList.closest(".topics-section").hidden = true;
  guidePanel.hidden = false;
  guideStatus.textContent = item.ready ? "مسودة للمراجعة" : "قيد الإعداد";
  guideStatus.classList.toggle("pending", !item.ready);

  if (item.id === "wifi") {
    guideContent.innerHTML = wifiGuide;
  } else {
    guideContent.innerHTML = `
      <h2>${item.title}</h2>
      <div class="pending-box">
        <strong>هذا الدليل قيد الإعداد.</strong>
        <p>لن ننشر خطوات غير مراجعة أو نطلب منك بيانات حسابك. يمكنك الرجوع لاحقًا بعد مراجعة التعليمات ومصادر الدعم الرسمية.</p>
      </div>
      <h3>إرشاد آمن الآن</h3>
      <p>استخدم إعدادات الهاتف أو المتجر الرسمي أو صفحة الدعم التابعة لمقدم الخدمة. لا تثبّت تطبيقات من روابط مجهولة، ولا تشارك كلمة المرور أو رموز التحقق أو رموز الاسترداد.</p>
    `;
  }
  guidePanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

topics.forEach((topic) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "topic-card";
  button.setAttribute("aria-label", topic.title + (topic.ready ? "، مسودة للمراجعة" : "، قيد الإعداد"));
  button.innerHTML = `<span class="topic-icon" aria-hidden="true">${topic.icon}</span><span class="topic-text"><strong>${topic.title}</strong><small>${topic.summary}</small></span>`;
  button.addEventListener("click", () => openTopic(topic.id));
  topicList.append(button);
});

backButton.addEventListener("click", () => {
  guidePanel.hidden = true;
  topicList.closest(".topics-section").hidden = false;
  topicList.querySelector("button")?.focus();
  document.querySelector(".topics-section").scrollIntoView({ behavior: "smooth", block: "start" });
});