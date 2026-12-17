/* ============================================================
   Lalitha Enquiry Widget  v1.0
   One reusable embeddable widget for all Bhargav's sites.
   Free: no server needed. Leads -> WhatsApp + Google Sheet + (optional) billing API.

   USAGE (paste before </body>):
     <script>
       window.LalithaWidget = {
         business: "Lalitha Event Decors",
         kind: "event",                 // event | hall | store | gift
         brand: "#C0392B",              // one brand colour
         whatsapp: "918686612186",      // country code + number, no +
         sheetUrl: "",                  // Google Apps Script /exec URL (optional)
         apiUrl: ""                     // your billing app API (optional)
       };
     </script>
     <script src="lalitha-widget.js"></script>
   ============================================================ */
(function () {
  "use strict";
  if (window.__lalithaWidgetLoaded) return;
  window.__lalithaWidgetLoaded = true;

  var C = window.LalithaWidget || {};
  var cfg = {
    business: C.business || "Lalitha",
    kind: C.kind || "event",
    brand: C.brand || "#C0392B",
    whatsapp: (C.whatsapp || "918686612186").replace(/[^0-9]/g, ""),
    sheetUrl: C.sheetUrl || "",
    apiUrl: C.apiUrl || "",
    position: C.position || "right"   // right | left
  };

  // ---- per-kind wording + fields --------------------------------
  var KINDS = {
    event: {
      button: "Get a Quote",
      title: "Get a Decoration Quote",
      sub: "Tell us about your event — we'll send a quote on WhatsApp.",
      fields: [
        { k: "event", label: "Event type", type: "select",
          options: ["Wedding", "Haldi", "Sangeet", "Reception", "Birthday", "House Warming", "Corporate", "Other"] },
        { k: "date", label: "Event date", type: "date" },
        { k: "venue", label: "Venue / area", type: "text", ph: "e.g. Radisson Blu, Rushikonda" },
        { k: "budget", label: "Rough budget (optional)", type: "text", ph: "e.g. ₹50,000", req: false }
      ]
    },
    hall: {
      button: "Check Date & Book",
      title: "Check Hall Availability",
      sub: "Pick a date and send an enquiry — we'll confirm on WhatsApp.",
      fields: [
        { k: "date", label: "Function date", type: "date" },
        { k: "func", label: "Function", type: "select",
          options: ["Wedding", "Reception", "Engagement", "Birthday", "Meeting", "Other"] },
        { k: "guests", label: "Approx. guests", type: "number", ph: "e.g. 300" },
        { k: "slot", label: "Slot", type: "select", options: ["Full day", "Morning", "Evening"] }
      ]
    },
    store: {
      button: "Enquire",
      title: "Store Enquiry",
      sub: "Ask about a product or a bulk order — we'll reply on WhatsApp.",
      fields: [
        { k: "product", label: "Product / item", type: "text", ph: "e.g. Cold-pressed oil 5L" },
        { k: "qty", label: "Quantity", type: "text", ph: "e.g. 10 units", req: false },
        { k: "branch", label: "Branch", type: "select", options: ["Gajuwaka (LN-1)", "Kurmannapalem (LN-2)", "Any"] }
      ]
    },
    gift: {
      button: "Enquire",
      title: "Custom Gift Enquiry",
      sub: "Tell us the occasion and we'll suggest something special.",
      fields: [
        { k: "occasion", label: "Occasion", type: "select",
          options: ["Wedding", "Birthday", "Anniversary", "Corporate", "Festival", "Other"] },
        { k: "forwhom", label: "Gift for", type: "text", ph: "e.g. Couple, 10 staff", req: false },
        { k: "budget", label: "Budget per gift (optional)", type: "text", ph: "e.g. ₹500", req: false }
      ]
    }
  };
  var K = KINDS[cfg.kind] || KINDS.event;

  // ---- styles (scoped, self-contained, light/dark aware) --------
  var css =
  ':root{--lw-brand:' + cfg.brand + ';}' +
  '#lw-root,#lw-root *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-tap-highlight-color:transparent;}' +
  '#lw-fab{position:fixed;' + (cfg.position === "left" ? "left" : "right") + ':max(16px,env(safe-area-inset-' + (cfg.position === "left" ? "left" : "right") + '));bottom:max(18px,env(safe-area-inset-bottom));z-index:2147483000;' +
    'display:flex;align-items:center;gap:9px;border:none;cursor:pointer;' +
    'padding:14px 20px;min-height:52px;border-radius:30px;color:#fff;font-size:15px;font-weight:600;letter-spacing:.2px;' +
    'background:linear-gradient(135deg,var(--lw-brand),color-mix(in srgb,var(--lw-brand) 70%,#000));' +
    'box-shadow:0 10px 30px -6px color-mix(in srgb,var(--lw-brand) 55%,transparent),0 2px 8px rgba(0,0,0,.25);' +
    'transition:transform .12s ease,box-shadow .2s ease;}' +
  '#lw-fab:active{transform:scale(.95);}' +
  '#lw-fab .lw-dot{width:9px;height:9px;border-radius:50%;background:#fff;box-shadow:0 0 0 0 rgba(255,255,255,.7);animation:lw-pulse 2s infinite;}' +
  '@keyframes lw-pulse{0%{box-shadow:0 0 0 0 rgba(255,255,255,.6)}70%{box-shadow:0 0 0 10px rgba(255,255,255,0)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}}' +
  '#lw-overlay{position:fixed;inset:0;z-index:2147483001;background:rgba(10,12,20,.55);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .25s ease;}' +
  '#lw-overlay.lw-open{opacity:1;pointer-events:auto;}' +
  '#lw-sheet{position:fixed;left:50%;bottom:0;transform:translate(-50%,100%);z-index:2147483002;width:min(440px,100%);' +
    'background:#0f1626;color:#e8ecf4;border-radius:22px 22px 0 0;box-shadow:0 -20px 60px rgba(0,0,0,.5);' +
    'padding:0 0 max(16px,env(safe-area-inset-bottom));max-height:92vh;overflow-y:auto;transition:transform .32s cubic-bezier(.22,1,.36,1);' +
    'border-top:1px solid rgba(255,255,255,.08);}' +
  '@media(min-width:480px){#lw-sheet{bottom:50%;transform:translate(-50%,120%);border-radius:22px;}#lw-sheet.lw-open{transform:translate(-50%,50%);}}' +
  '#lw-sheet.lw-open{transform:translate(-50%,0);}' +
  '.lw-grip{width:40px;height:4px;border-radius:4px;background:rgba(255,255,255,.22);margin:10px auto 2px;}' +
  '.lw-head{padding:10px 22px 14px;position:relative;}' +
  '.lw-head h3{margin:6px 0 4px;font-size:19px;font-weight:700;}' +
  '.lw-head p{margin:0;font-size:13px;line-height:1.45;color:#9aa6bd;}' +
  '.lw-x{position:absolute;top:8px;right:14px;width:34px;height:34px;border-radius:50%;border:none;cursor:pointer;' +
    'background:rgba(255,255,255,.08);color:#cfd6e6;font-size:20px;line-height:1;display:flex;align-items:center;justify-content:center;}' +
  '.lw-x:active{background:rgba(255,255,255,.16);}' +
  '.lw-body{padding:4px 22px 18px;}' +
  '.lw-field{margin-bottom:13px;}' +
  '.lw-field label{display:block;font-size:12.5px;font-weight:600;color:#aeb8cd;margin:0 0 6px 2px;}' +
  '.lw-field{position:relative;}' +
  '.lw-field input,.lw-field select{width:100%;min-height:48px;padding:12px 14px;font-size:16px;color:#f2f5fb;' +
    'background:#1a2336;border:1.5px solid rgba(255,255,255,.1);border-radius:13px;outline:none;transition:border-color .15s,box-shadow .15s;-webkit-appearance:none;appearance:none;}' +
  '.lw-field.lw-sel::after{content:"";position:absolute;right:16px;top:38px;width:8px;height:8px;border-right:2px solid #9aa6bd;border-bottom:2px solid #9aa6bd;transform:rotate(45deg);pointer-events:none;}' +
  '.lw-field select{padding-right:38px;}' +
  '.lw-field input:focus,.lw-field select:focus{border-color:var(--lw-brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--lw-brand) 25%,transparent);}' +
  '.lw-field.lw-err input,.lw-field.lw-err select{border-color:#e4495b;}' +
  '.lw-errmsg{color:#ff8a98;font-size:11.5px;margin:5px 0 0 2px;display:none;}' +
  '.lw-field.lw-err .lw-errmsg{display:block;}' +
  '.lw-submit{width:100%;min-height:54px;margin-top:6px;border:none;cursor:pointer;border-radius:14px;color:#fff;font-size:16px;font-weight:700;' +
    'background:linear-gradient(135deg,var(--lw-brand),color-mix(in srgb,var(--lw-brand) 72%,#000));' +
    'box-shadow:0 8px 24px -6px color-mix(in srgb,var(--lw-brand) 55%,transparent);transition:transform .1s;}' +
  '.lw-submit:active{transform:scale(.98);}' +
  '.lw-submit[disabled]{opacity:.6;cursor:default;}' +
  '.lw-foot{text-align:center;font-size:11px;color:#6b768c;margin:12px 0 2px;}' +
  '.lw-done{padding:34px 26px 30px;text-align:center;}' +
  '.lw-check{width:64px;height:64px;border-radius:50%;margin:0 auto 16px;background:color-mix(in srgb,var(--lw-brand) 18%,transparent);' +
    'display:flex;align-items:center;justify-content:center;}' +
  '.lw-check svg{width:32px;height:32px;stroke:var(--lw-brand);}' +
  '.lw-done h3{margin:0 0 8px;font-size:20px;}' +
  '.lw-done p{margin:0 0 20px;font-size:14px;color:#9aa6bd;line-height:1.5;}' +
  '@media(prefers-color-scheme:light){#lw-sheet{background:#fff;color:#182233;border-top-color:rgba(0,0,0,.06);}' +
    '.lw-head p,.lw-done p{color:#5a6678;}.lw-field label{color:#5a6678;}' +
    '.lw-field input,.lw-field select{background:#f4f6fb;color:#182233;border-color:rgba(0,0,0,.1);}' +
    '.lw-x{background:rgba(0,0,0,.05);color:#5a6678;}.lw-grip{background:rgba(0,0,0,.15);}}';

  // ---- build DOM ------------------------------------------------
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }

  var style = el("style"); style.textContent = css; document.head.appendChild(style);

  var root = el("div", { id: "lw-root" });
  var fab = el("button", { id: "lw-fab", "aria-label": K.button },
    '<span class="lw-dot"></span><span>' + K.button + '</span>');
  var overlay = el("div", { id: "lw-overlay" });
  var sheet = el("div", { id: "lw-sheet", role: "dialog", "aria-modal": "true" });
  overlay.appendChild(sheet);
  root.appendChild(fab); root.appendChild(overlay);
  document.body.appendChild(root);

  // form markup
  function fieldHTML(f) {
    var inner;
    if (f.type === "select") {
      var opts = '<option value="" disabled selected hidden>Select…</option>';
      f.options.forEach(function (o) { opts += '<option>' + o + '</option>'; });
      inner = '<select data-k="' + f.k + '"' + (f.req === false ? '' : ' data-req="1"') + '>' + opts + '</select>';
    } else {
      inner = '<input data-k="' + f.k + '" type="' + f.type + '"' +
        (f.ph ? ' placeholder="' + f.ph + '"' : '') +
        (f.req === false ? '' : ' data-req="1"') +
        (f.type === "number" ? ' inputmode="numeric"' : '') + '>';
    }
    return '<div class="lw-field' + (f.type === "select" ? " lw-sel" : "") + '"><label>' + f.label + '</label>' + inner +
      '<div class="lw-errmsg">Please fill this</div></div>';
  }

  function renderForm() {
    var h = '<div class="lw-grip"></div>' +
      '<div class="lw-head"><button class="lw-x" aria-label="Close">&times;</button>' +
      '<h3>' + K.title + '</h3><p>' + K.sub + '</p></div>' +
      '<div class="lw-body"><form id="lw-form" novalidate>' +
      '<div class="lw-field"><label>Your name</label><input data-k="name" type="text" data-req="1" placeholder="Full name"><div class="lw-errmsg">Please enter your name</div></div>' +
      '<div class="lw-field"><label>Phone / WhatsApp</label><input data-k="phone" type="tel" inputmode="tel" data-req="1" data-phone="1" placeholder="10-digit mobile"><div class="lw-errmsg">Enter a valid 10-digit number</div></div>';
    K.fields.forEach(function (f) { h += fieldHTML(f); });
    h += '<button type="submit" class="lw-submit">Send Enquiry</button>' +
      '<div class="lw-foot">' + cfg.business + '</div></form></div>';
    sheet.innerHTML = h;
    sheet.querySelector(".lw-x").addEventListener("click", close);
    sheet.querySelector("#lw-form").addEventListener("submit", onSubmit);
  }

  // ---- open / close ---------------------------------------------
  function open() {
    renderForm();
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      overlay.classList.add("lw-open"); sheet.classList.add("lw-open");
    });
  }
  function close() {
    overlay.classList.remove("lw-open"); sheet.classList.remove("lw-open");
    document.body.style.overflow = "";
  }
  fab.addEventListener("click", open);
  overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  // ---- submit ---------------------------------------------------
  function onSubmit(e) {
    e.preventDefault();
    var form = e.target;
    var inputs = form.querySelectorAll("[data-k]");
    var data = {}, ok = true, firstBad = null;

    inputs.forEach(function (inp) {
      var field = inp.closest(".lw-field");
      field.classList.remove("lw-err");
      var v = (inp.value || "").trim();
      data[inp.getAttribute("data-k")] = v;
      if (inp.getAttribute("data-req") && !v) { field.classList.add("lw-err"); ok = false; firstBad = firstBad || inp; }
      if (inp.getAttribute("data-phone") && v) {
        var digits = v.replace(/[^0-9]/g, "");
        if (digits.length < 10) { field.classList.add("lw-err"); ok = false; firstBad = firstBad || inp; }
      }
    });
    if (!ok) { if (firstBad) firstBad.focus(); return; }

    var btn = form.querySelector(".lw-submit");
    btn.setAttribute("disabled", "1"); btn.textContent = "Sending…";

    // enrich
    data.business = cfg.business;
    data.kind = cfg.kind;
    data.page = location.href;
    data.at = new Date().toLocaleString("en-IN");

    // 1) fire-and-forget to Google Sheet + billing API (no-cors, won't block)
    sendBackground(data);

    // 2) the reliable instant lead: open WhatsApp to you
    var waText = buildWhatsApp(data);
    var waUrl = "https://wa.me/" + cfg.whatsapp + "?text=" + encodeURIComponent(waText);

    // give the background posts a moment, then show success + open WA
    setTimeout(function () {
      showDone(waUrl);
    }, 400);
  }

  function sendBackground(data) {
    try {
      if (cfg.sheetUrl) {
        fetch(cfg.sheetUrl, { method: "POST", mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(data) }).catch(function () {});
      }
      if (cfg.apiUrl) {
        fetch(cfg.apiUrl, { method: "POST", mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data) }).catch(function () {});
      }
    } catch (err) {}
  }

  function buildWhatsApp(d) {
    var lines = ["*New enquiry — " + d.business + "*", ""];
    lines.push("Name: " + d.name);
    lines.push("Phone: " + d.phone);
    K.fields.forEach(function (f) {
      if (d[f.k]) lines.push(f.label.replace(" (optional)", "") + ": " + d[f.k]);
    });
    lines.push("");
    lines.push("(sent from " + d.business + " website)");
    return lines.join("\n");
  }

  function showDone(waUrl) {
    sheet.innerHTML =
      '<div class="lw-grip"></div><div class="lw-done">' +
      '<div class="lw-check"><svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>' +
      '<h3>Thank you!</h3>' +
      '<p>Tap below to send your enquiry on WhatsApp so we can reply right away.</p>' +
      '<button class="lw-submit" id="lw-wa">Open WhatsApp</button>' +
      '<div class="lw-foot" style="margin-top:14px;cursor:pointer" id="lw-close2">Close</div></div>';
    var go = function () { window.open(waUrl, "_blank"); };
    sheet.querySelector("#lw-wa").addEventListener("click", go);
    sheet.querySelector("#lw-close2").addEventListener("click", close);
    // auto-open WhatsApp (some mobile browsers allow it right after the gesture)
    go();
  }
})();
