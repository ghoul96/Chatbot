(function () {
  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName("script");
    return scripts[scripts.length - 1];
  })();

  var token = script.getAttribute("data-token");
  var origin = script.src
    ? new URL(script.src).origin
    : window.location.origin;

  var isOpen = false;

  // --- Iframe ---
  var iframe = document.createElement("iframe");
  iframe.src = origin;
  iframe.style.cssText = [
    "position:fixed",
    "bottom:88px",
    "right:24px",
    "width:400px",
    "height:600px",
    "border:none",
    "border-radius:16px",
    "box-shadow:0 8px 32px rgba(0,0,0,0.25)",
    "z-index:2147483646",
    "display:none",
    "transition:opacity 0.2s ease,transform 0.2s ease",
    "opacity:0",
    "transform:translateY(12px)",
  ].join(";");
  iframe.setAttribute("allow", "microphone");

  iframe.addEventListener("load", function () {
    iframe.contentWindow.postMessage({ type: "auth-token", token: token }, origin);
  });

  // --- Toggle button ---
  var btn = document.createElement("button");
  btn.style.cssText = [
    "position:fixed",
    "bottom:24px",
    "right:24px",
    "width:56px",
    "height:56px",
    "border-radius:50%",
    "background:#2563eb",
    "border:none",
    "cursor:pointer",
    "box-shadow:0 4px 16px rgba(37,99,235,0.5)",
    "z-index:2147483647",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "transition:background 0.2s,transform 0.15s",
  ].join(";");
  btn.setAttribute("aria-label", "Open chat");
  btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

  var closeIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  var chatIcon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';

  btn.addEventListener("mouseenter", function () {
    btn.style.transform = "scale(1.08)";
  });
  btn.addEventListener("mouseleave", function () {
    btn.style.transform = "scale(1)";
  });

  btn.addEventListener("click", function () {
    isOpen = !isOpen;
    if (isOpen) {
      iframe.style.display = "block";
      // Force reflow for transition
      iframe.getBoundingClientRect();
      iframe.style.opacity = "1";
      iframe.style.transform = "translateY(0)";
      btn.innerHTML = closeIcon;
      btn.setAttribute("aria-label", "Close chat");
    } else {
      iframe.style.opacity = "0";
      iframe.style.transform = "translateY(12px)";
      btn.innerHTML = chatIcon;
      btn.setAttribute("aria-label", "Open chat");
      setTimeout(function () {
        if (!isOpen) iframe.style.display = "none";
      }, 200);
    }
  });

  document.body.appendChild(iframe);
  document.body.appendChild(btn);
})();
