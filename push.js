// اعلان‌های Gap: FCM بومی، اعلان وب، بازکردن مستقیم گفتگو و هماهنگی نوار وضعیت
(() => {
  const P = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.PushNotifications;
  const prefs = () => { try { return JSON.parse(localStorage.gapPrefs || "{}"); } catch { return {}; } };
  const notificationsOn = () => prefs().notifications ?? !!window.FCM;
  const hidden = () => !!prefs().hideText;

  // نسخه وب: درخواست مجوز فقط در تعامل کاربر و در صورت فعال بودن تنظیم اعلان‌ها
  if (!P) {
    const ask = () => {
      try {
        if (prefs().notifications === false) return;
        if (window.Notification?.permission === "default") Notification.requestPermission();
      } catch {}
    };
    document.getElementById("auth")?.addEventListener("submit", ask);
    if (typeof S !== "undefined" && S.token) addEventListener("click", ask, { once: true });
    return;
  }

  let token = "", registering = false, registered = false, pendingDisable = false;
  const sendToken = () => {
    // ارسال توکن فقط پس از احراز هویت و برقراری اتصال WebSocket
    if (!token || !S?.token || !ready) return;
    if (pendingDisable || !notificationsOn()) {
      send({ t: "fcm", token: "", hide: true });
      pendingDisable = false;
      return;
    }
    send({ t: "fcm", token, hide: hidden() });
  };

  P.addListener("registration", result => {
    token = String(result?.value || "");
    registered = !!token;
    registering = false;
    sendToken();
  });
  P.addListener("registrationError", error => {
    console.warn("Gap FCM registration failed", error);
    registering = false;
    registered = false;
  });

  // با بازشدن برنامه اعلان‌های تحویل‌شده پاک و توکن در صورت نیاز همگام می‌شود
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    P.removeAllDeliveredNotifications?.();
    if (token) sendToken();
  });

  // لمس اعلان باید همان گفت‌وگو را باز کند؛ در صورت نیاز حساب درست انتخاب می‌شود
  let wanted = sessionStorage.gapWanted || "", launched = !!sessionStorage.gapLaunched;
  sessionStorage.removeItem("gapWanted");
  const go = () => {
    if (wanted && S?.token) {
      open(wanted);
      wanted = "";
    }
  };
  const take = url => {
    if (!url?.startsWith("gap://chat/")) return;
    const [me, chat] = url.slice(11).split("/");
    if (me !== S.u) {
      sessionStorage.gapWanted = decodeURIComponent(chat || "");
      if (!window.switchAccount?.(me)) sessionStorage.removeItem("gapWanted");
      return;
    }
    wanted = decodeURIComponent(chat || "");
    go();
  };
  const App = window.Capacitor?.Plugins?.App;
  App?.addListener("appUrlOpen", event => take(event?.url));
  App?.getLaunchUrl?.().then(result => {
    if (!launched) {
      launched = true;
      sessionStorage.gapLaunched = "1";
      take(result?.url);
    }
  }).catch(error => console.warn("Gap launch URL", error));

  window.gapPush = {
    update() { sendToken(); },
    async enable() {
      try {
        const result = await P.requestPermissions();
        if (result?.receive !== "granted") return false;
        registering = true;
        await P.register();
        if (token) sendToken();
        return true;
      } catch (error) {
        registering = false;
        console.warn("Gap push enable", error);
        return false;
      }
    },
    disable() {
      token = "";
      registered = false;
      pendingDisable = true;
      if (ready) {
        send({ t: "fcm", token: "", hide: true });
        pendingDisable = false;
      }
    },
    async sync() {
      go();
      P.removeAllDeliveredNotifications?.();
      if (pendingDisable && ready) {
        send({ t: "fcm", token: "", hide: true });
        pendingDisable = false;
      }
      if (!window.FCM || !notificationsOn()) return;
      if (registered && token) return sendToken();
      if (!registering) {
        try {
          registering = true;
          const permission = await P.requestPermissions();
          if (permission?.receive !== "granted") {
            registering = false;
            return;
          }
          await P.register();
        } catch (error) {
          registering = false;
          console.warn("Gap push sync", error);
        }
      }
    }
  };
})();

// نام کاربری و شناسه کانال فقط انگلیسی
for (const id of ["user", "ncHandle"]) document.getElementById(id)?.addEventListener("input", event => {
  const value = event.target.value.toLowerCase().replace(/[^a-z0-9_@]/g, "");
  if (value !== event.target.value) event.target.value = value;
});

// رنگ نوار وضعیت گوشی همرنگ سربرگ برنامه
(() => {
  const bar = window.Capacitor?.Plugins?.StatusBar;
  const head = document.querySelector("header");
  if (!bar || !head) return;
  const paintBar = () => {
    const rgb = getComputedStyle(head).backgroundColor.match(/\d+/g);
    if (!rgb) return;
    bar.setBackgroundColor({ color: "#" + rgb.slice(0, 3).map(number => (+number).toString(16).padStart(2, "0")).join("") });
    bar.setStyle({ style: "DARK" });
  };
  const later = () => setTimeout(paintBar, 400);
  new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", later);
  later();
})();
