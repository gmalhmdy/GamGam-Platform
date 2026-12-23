(() => {
  "use strict";
  const byId = (id) => document.getElementById(id);
  const status = (message) => { byId("status").textContent = message; };
  const apiBase = () => {
    const value = byId("api").value.trim().replace(/\/+$/, "");
    const url = new URL(value);
    if (url.protocol !== "https:") throw new Error("يجب أن يكون عنوان API باستخدام HTTPS.");
    return value;
  };
  const token = () => {
    const value = byId("token").value;
    if (!value) throw new Error("أدخل رمز الإدارة.");
    return value;
  };
  const appId = () => byId("app-id").value.trim();
  const releasePath = () => {
    const version = byId("version").value.trim();
    const platform = byId("platform").value;
    if (!/^[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}$/.test(version)) throw new Error("رقم الإصدار غير صالح.");
    if (!/^[a-z0-9][a-z0-9-]{1,62}$/.test(appId())) throw new Error("معرّف التطبيق غير صالح.");
    return "/admin/apps/" + encodeURIComponent(appId()) + "/releases/" + encodeURIComponent(version) + "/" + platform;
  };
  const call = async (path, options = {}) => {
    const response = await fetch(apiBase() + path, {
      ...options,
      headers: { authorization: "Bearer " + token(), ...(options.headers || {}) }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.code || "HTTP_" + response.status);
    return payload;
  };

  byId("save-app").addEventListener("click", async () => {
    try {
      const id = appId();
      const ownerType = byId("owner-type").value;
      const body = {
        id,
        name: byId("app-name").value.trim(),
        publisher: byId("publisher").value.trim(),
        category: byId("category").value.trim(),
        summary: byId("summary").value.trim(),
        applicationType: byId("app-type").value,
        ownerType,
        provenanceReference: byId("provenance").value.trim(),
        permissionReference: byId("permission").value.trim(),
        status: "draft"
      };
      const result = await call("/admin/apps/" + encodeURIComponent(id), {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
      });
      status("تم حفظ بيانات التطبيق كمسودة: " + result.app.id);
    } catch (error) { status("لم يتم الحفظ: " + error.message); }
  });


  byId("publish-app").addEventListener("click", async () => {
    try {
      if (!appId()) throw new Error("أدخل معرّف التطبيق واحفظ بياناته أولًا.");
      if (!window.confirm("هل تحققت من بيانات الناشر والمصدر وحق التوزيع؟")) return;
      const result = await call("/admin/apps/" + encodeURIComponent(appId()) + "/publish", {
        method: "POST", headers: { "content-type": "application/json" }, body: "{}"
      });
      status("تم نشر بطاقة التطبيق: " + result.app.id + ". لن يظهر زر تنزيل إلا بعد نشر ملف تثبيت موثّق.");
    } catch (error) { status("لم يتم نشر البطاقة: " + error.message); }
  });

  byId("upload").addEventListener("click", async () => {
    try {
      const file = byId("package").files[0];
      if (!file) throw new Error("اختر ملف التثبيت.");
      if (file.size > 100 * 1024 * 1024) throw new Error("حجم الملف أكبر من 100 ميجابايت.");
      const path = releasePath() + "?filename=" + encodeURIComponent(file.name);
      const result = await call(path, {
        method: "PUT",
        headers: { "content-type": "application/octet-stream", "x-file-size": String(file.size) },
        body: file
      });
      status("تم رفع الإصدار كمسودة. SHA-256: " + result.release.sha256 + "\nحالة فحص الفيروسات: لم يُنفّذ. راجع الملف قبل النشر.");
    } catch (error) { status("لم يتم الرفع: " + error.message); }
  });

  byId("publish").addEventListener("click", async () => {
    try {
      const confirmed = window.confirm("هل راجعت ملكية الملف ومصدره وحق إعادة توزيعه؟ لم يُنفّذ فحص فيروسات.");
      if (!confirmed) return;
      const result = await call(releasePath() + "/publish", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      status("تم نشر الإصدار: " + result.release.version + " / " + result.release.platform);
    } catch (error) { status("لم يتم النشر: " + error.message); }
  });
})();
