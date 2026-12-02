(() => {
  "use strict";
  const measurement = document.currentScript.dataset.measurementId;
  if (!/^G-[A-Z0-9]+$/.test(measurement) ||
      location.protocol !== "https:" || location.hostname !== "life-in-the-uk-test.com") return;

  const key = "liuk-analytics-preference";
  const expiry = 180 * 24 * 60 * 60 * 1000;
  const choice = document.getElementById("analytics-choice");
  const preferences = document.getElementById("analytics-preferences");
  const accept = document.getElementById("analytics-accept");
  const reject = document.getElementById("analytics-reject");
  const disable = "ga-disable-" + measurement;
  const advertisingDenied = {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  };
  let loaded = false;
  window[disable] = true;

  function loadAnalytics() {
    window[disable] = false;
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag("consent", "default", { ...advertisingDenied, analytics_storage: "denied" });
    gtag("consent", "update", { ...advertisingDenied, analytics_storage: "granted" });
    gtag("js", new Date());

    // Keep ordinary campaign tags. Never include other parameters or fragments.
    const current = new URL(location.pathname, location.origin);
    const campaign = new URL(location.href).searchParams;
    for (const field of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
      const value = campaign.get(field);
      if (value && /^[a-zA-Z0-9_-]{1,80}$/.test(value)) current.searchParams.set(field, value);
    }
    const config = {
      page_location: current.href,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_expires: expiry / 1000,
      cookie_flags: "SameSite=Lax;Secure",
    };
    if (document.referrer) {
      const referrer = new URL(document.referrer);
      config.page_referrer = referrer.origin + referrer.pathname;
    }
    gtag("config", measurement, config);
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurement;
    document.head.append(script);
  }

  function removeAnalyticsCookies() {
    for (const cookie of document.cookie.split(";")) {
      const name = cookie.split("=", 1)[0].trim();
      if (!/^_ga(?:_[a-zA-Z0-9]+)?$/.test(name)) continue;
      const clear = name + "=; Max-Age=0; Path=/; Secure; SameSite=Lax";
      document.cookie = clear;
      document.cookie = clear + "; Domain=" + location.hostname;
    }
  }

  function setPreference(allow) {
    try {
      localStorage.setItem(key, JSON.stringify({ allow, until: Date.now() + expiry }));
    } catch {
      // A storage restriction affects persistence only.
    }
    choice.hidden = true;
    preferences.setAttribute("aria-expanded", "false");
    preferences.focus();
    if (allow) {
      loadAnalytics();
    } else {
      window[disable] = true;
      removeAnalyticsCookies();
    }
  }

  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {
    saved = null;
  }
  const known = saved && saved.until > Date.now() && typeof saved.allow === "boolean";
  if (known && saved.allow) loadAnalytics();
  if (!known) removeAnalyticsCookies();
  preferences.hidden = false;
  choice.hidden = Boolean(known);
  preferences.setAttribute("aria-expanded", String(!choice.hidden));
  preferences.onclick = () => {
    choice.hidden = !choice.hidden;
    preferences.setAttribute("aria-expanded", String(!choice.hidden));
    if (!choice.hidden) reject.focus();
  };
  accept.onclick = () => setPreference(true);
  reject.onclick = () => setPreference(false);
})();
