// اعلان فایربیس (FCM) در برنامه اندروید
(() => {
  const P = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.PushNotifications;
  if (!P) {
    // نسخه‌ی وب: هنگام ورود اجازه‌ی اعلان خواسته می‌شود (مرورگر به لمس کاربر نیاز دارد)
    const ask = () => {
      try {
        if (JSON.parse(localStorage.gapPrefs || "{}").notifications === false) return;
        if (window.Notification?.permission === "default") Notification.requestPermission();
      } catch {}
    };
    document.getElementById("auth")?.addEventListener("submit", ask);
    if (S.token) addEventListener("click", ask, { once: true });
    return;
  }
  let token = "";
  const on = () => { try { return JSON.parse(localStorage.gapPrefs || "{}").notifications ?? !!window.FCM; } catch { return false; } };
  const hidden = () => { try { return !!JSON.parse(localStorage.gapPrefs || "{}").hideText; } catch { return false; } };
  const sendToken = () => send({ t: "fcm", token, hide: hidden() });
  P.addListener("registration", t => { token = t.value; if (on()) sendToken(); });
  P.addListener("registrationError", e => alert("ثبت اعلان ناموفق بود: " + e.error));
  // با بازشدن برنامه اعلان‌ها پاک و شمارش از نو آغاز می‌شود
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    P.removeAllDeliveredNotifications();
    if (token && on()) sendToken();
  });
  // زدن روی اعلان همان گفتگو را باز می‌کند
  let wanted = sessionStorage.gapWanted || "", launched = !!sessionStorage.gapLaunched;
  sessionStorage.removeItem("gapWanted");
  const go = () => { if (wanted && S.token) { open(wanted); wanted = ""; } };
  const take = url => { if (url?.startsWith("gap://chat/")) { const [me, chat] = url.slice(11).split("/");
    if (me !== S.u) { sessionStorage.gapWanted = decodeURIComponent(chat); if (!window.switchAccount?.(me)) sessionStorage.removeItem("gapWanted"); return; }
    wanted = decodeURIComponent(chat); go(); } };
  const App = window.Capacitor.Plugins.App;
  App?.addListener("appUrlOpen", e => take(e.url));
  App?.getLaunchUrl().then(r => { if (!launched) { launched = true; sessionStorage.gapLaunched = "1"; take(r?.url); } });
  window.gapPush = {
    update() { if (token && on()) sendToken(); },
    async enable() {
      const r = await P.requestPermissions();
      if (r.receive !== "granted") return false;
      await P.register();
      if (token) sendToken();
      return true;
    },
    disable() { send({ t: "fcm", token: "" }); },
    sync() { go(); P.removeAllDeliveredNotifications(); if (on()) this.enable().then(ok => { if (!ok) localStorage.gapPrefs = JSON.stringify({ ...JSON.parse(localStorage.gapPrefs || "{}"), notifications: false }); }); }
  };
})();

// نام کاربری و شناسه کانال فقط انگلیسی
for (const id of ["user", "ncHandle"]) document.getElementById(id)?.addEventListener("input", e => {
  const v = e.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, "");
  if (v !== e.target.value) e.target.value = v;
});

// رنگ نوار وضعیت گوشی همرنگ سربرگ برنامه
(() => {
  const bar = window.Capacitor?.Plugins?.StatusBar, head = document.querySelector("header");
  if (!bar || !head) return;
  const paintBar = () => {
    const rgb = getComputedStyle(head).backgroundColor.match(/\d+/g);
    if (!rgb) return;
    bar.setBackgroundColor({ color: "#" + rgb.slice(0, 3).map(n => (+n).toString(16).padStart(2, "0")).join("") });
    bar.setStyle({ style: "DARK" });
  };
  const later = () => setTimeout(paintBar, 400);
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later);
  later();
})();
