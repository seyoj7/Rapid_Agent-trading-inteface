export function initAgent(options) {
  const byId = options.byId;
  const bindClick = options.bindClick;
  const showToast = options.showToast;

  const topbarChatPanel = byId("topbarChatPanel");
  const topbarChatToggle = byId("topbar-chat-toggle");
  const topbarChatMessages = byId("topbarChatMessages");
  const topbarChatInput = byId("topbarChatInput");
  const CHAT_API_ENDPOINT = "http://localhost:8000/api/chat";
  const topbarChatHistory = [];
  let topbarChatBusy = false;

  function appendTopbarMessage(text, role) {
    if (!topbarChatMessages) return;
    const msg = document.createElement("div");
    msg.className = "topbar-msg " + (role === "user" ? "topbar-msg-user" : "topbar-msg-agent");
    msg.textContent = text;
    topbarChatMessages.appendChild(msg);
    topbarChatMessages.scrollTop = topbarChatMessages.scrollHeight;
    return msg;
  }

  function setTopbarInputBusyState(isBusy) {
    if (!topbarChatInput) return;
    topbarChatInput.disabled = isBusy;
    topbarChatInput.placeholder = isBusy ? "Assistant is thinking..." : "Type your message...";
  }

  function resizeTopbarInput() {
    if (!topbarChatInput) return;
    topbarChatInput.style.height = "auto";
    topbarChatInput.style.height = Math.min(topbarChatInput.scrollHeight, 120) + "px";
  }

  function ensureTopbarGreeting() {
    if (!topbarChatMessages || topbarChatMessages.childElementCount > 0) return;
    appendTopbarMessage("Hello. Ask for chart setup, strategy tweaks, or a risk check.", "agent");
  }

  function openTopbarChat() {
    if (!topbarChatPanel) return;
    topbarChatPanel.classList.add("topbar-chat-open");
    topbarChatPanel.setAttribute("aria-hidden", "false");
    if (topbarChatToggle) topbarChatToggle.setAttribute("aria-expanded", "true");
    ensureTopbarGreeting();
    resizeTopbarInput();
    if (topbarChatInput) topbarChatInput.focus();
  }

  function closeTopbarChat() {
    if (!topbarChatPanel) return;
    topbarChatPanel.classList.remove("topbar-chat-open");
    topbarChatPanel.setAttribute("aria-hidden", "true");
    if (topbarChatToggle) topbarChatToggle.setAttribute("aria-expanded", "false");
  }

  function clearTopbarChat() {
    if (!topbarChatMessages) return;
    topbarChatMessages.innerHTML = "";
    topbarChatHistory.length = 0;
    topbarChatBusy = false;
    setTopbarInputBusyState(false);
    ensureTopbarGreeting();
  }

  async function sendTopbarMessage() {
    if (!topbarChatInput) return;
    if (topbarChatBusy) {
      showToast("Please wait for the current reply", "error");
      return;
    }

    const text = topbarChatInput.value.trim();
    if (!text) return;

    appendTopbarMessage(text, "user");
    topbarChatHistory.push({ role: "user", content: text });

    topbarChatInput.value = "";
    resizeTopbarInput();

    if (topbarChatHistory.length > 12) {
      topbarChatHistory.splice(0, topbarChatHistory.length - 12);
    }

    topbarChatBusy = true;
    setTopbarInputBusyState(true);
    const pendingMsg = appendTopbarMessage("Thinking...", "agent");

    try {
      const response = await fetch(CHAT_API_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: topbarChatHistory,
          temperature: 0.4,
          max_tokens: 512
        })
      });

      let data = null;
      try {
        data = await response.json();
      } catch (_) {
        data = null;
      }

      if (!response.ok) {
        const errorMessage = data && data.detail ? data.detail : "Unable to get response from assistant.";
        throw new Error(errorMessage);
      }

      const reply = data && typeof data.reply === "string" ? data.reply.trim() : "";
      if (!reply) {
        throw new Error("Assistant returned an empty response.");
      }

      if (pendingMsg) pendingMsg.textContent = reply;
      topbarChatHistory.push({ role: "assistant", content: reply });
    } catch (err) {
      const message = err && err.message ? err.message : "Chat request failed.";
      if (pendingMsg) pendingMsg.textContent = "Error: " + message;
      showToast("Chat error", "error");
    } finally {
      topbarChatBusy = false;
      setTopbarInputBusyState(false);
      if (topbarChatInput) topbarChatInput.focus();
    }
  }

  function handleTopbarChatKeydown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendTopbarMessage();
    }
  }

  if (topbarChatToggle) {
    topbarChatToggle.addEventListener("click", function () {
      if (topbarChatPanel && topbarChatPanel.classList.contains("topbar-chat-open")) {
        closeTopbarChat();
      } else {
        openTopbarChat();
      }
    });
  }

  if (topbarChatInput) {
    topbarChatInput.addEventListener("input", resizeTopbarInput);
  }

  document.addEventListener("click", function (event) {
    if (!topbarChatPanel || !topbarChatToggle) return;
    if (!topbarChatPanel.classList.contains("topbar-chat-open")) return;
    const insidePanel = topbarChatPanel.contains(event.target);
    const clickedToggle = topbarChatToggle.contains(event.target);
    if (!insidePanel && !clickedToggle) closeTopbarChat();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && topbarChatPanel && topbarChatPanel.classList.contains("topbar-chat-open")) {
      closeTopbarChat();
    }
  });

  window.openTopbarChat = openTopbarChat;
  window.closeTopbarChat = closeTopbarChat;
  window.clearTopbarChat = clearTopbarChat;
  window.sendTopbarMessage = sendTopbarMessage;
  window.handleTopbarChatKeydown = handleTopbarChatKeydown;

  const strategySelect = byId("strategy-select");
  const strategySelectTrigger = byId("strategy-select-trigger");

  function openStrategyPicker() {
    if (!strategySelect) return;
    strategySelect.focus();
    if (typeof strategySelect.showPicker === "function") {
      strategySelect.showPicker();
    }
  }

  if (strategySelect) {
    strategySelect.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        openStrategyPicker();
      }
    });
  }

  if (strategySelectTrigger) {
    strategySelectTrigger.addEventListener("click", openStrategyPicker);
  }

  const configSettingsToggle = byId("agent-config-settings-toggle");
  const configSettingsPanel = byId("agent-config-settings-panel");
  let marginMode = "cross";

  if (configSettingsToggle && configSettingsPanel) {
    configSettingsToggle.addEventListener("click", function () {
      const nextOpen = configSettingsPanel.classList.contains("hidden");
      configSettingsPanel.classList.toggle("hidden", !nextOpen);
      configSettingsToggle.classList.toggle("is-open", nextOpen);
    });

    document.addEventListener("click", function (event) {
      const clickedInsidePanel = configSettingsPanel.contains(event.target);
      const clickedToggle = configSettingsToggle.contains(event.target);
      if (!clickedInsidePanel && !clickedToggle && !configSettingsPanel.classList.contains("hidden")) {
        configSettingsPanel.classList.add("hidden");
        configSettingsToggle.classList.remove("is-open");
      }
    });
  }

  bindClick("update-config-button", function () {
    const strategy = strategySelect ? strategySelect.value : "Strategy";
    showToast(strategy + " / " + (marginMode === "cross" ? "Cross" : "Isolated") + " updated", "success");
  });
  bindClick("risk-update-button", function () {
    showToast("Risk settings updated", "success");
  });

  const statusText = byId("agent-status-text");
  const statusDot = byId("agent-status-dot");
  const statusCon = byId("agent-status");

  function setAgentState(state) {
    if (!statusCon || !statusDot || !statusText) return;
    statusCon.classList.remove("text-primary", "text-tertiary", "text-error");
    statusDot.classList.remove("bg-primary", "bg-tertiary", "bg-error", "animate-pulse");
    if (state === "PAUSED") {
      statusCon.classList.add("text-tertiary");
      statusDot.classList.add("bg-tertiary");
    } else if (state === "STOPPED") {
      statusCon.classList.add("text-error");
      statusDot.classList.add("bg-error");
    } else {
      statusCon.classList.add("text-primary");
      statusDot.classList.add("bg-primary", "animate-pulse");
    }
    statusText.textContent = state;
  }

  bindClick("agent-start-button", function () { setAgentState("LIVE"); });
  bindClick("agent-pause-button", function () { setAgentState("PAUSED"); });
  bindClick("agent-stop-button", function () { setAgentState("STOPPED"); });

  document.querySelectorAll(".close-position-button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const row = btn.closest("tr");
      if (row) row.remove();
    });
  });

  const crossBtn = byId("margin-cross-btn");
  const isolatedBtn = byId("margin-isolated-btn");
  const modeHint = byId("margin-mode-hint");
  if (crossBtn && isolatedBtn && modeHint) {
    const ACTIVE = ["bg-primary", "text-on-primary"];
    const INACTIVE = ["text-on-surface-variant", "hover:text-on-surface", "hover:bg-surface-variant/30"];

    function setMarginMode(mode) {
      marginMode = mode;
      if (mode === "cross") {
        crossBtn.classList.add.apply(crossBtn.classList, ACTIVE);
        crossBtn.classList.remove.apply(crossBtn.classList, INACTIVE);
        isolatedBtn.classList.remove.apply(isolatedBtn.classList, ACTIVE);
        isolatedBtn.classList.add.apply(isolatedBtn.classList, INACTIVE);
        modeHint.textContent = "Shared balance across all positions";
      } else {
        isolatedBtn.classList.add.apply(isolatedBtn.classList, ACTIVE);
        isolatedBtn.classList.remove.apply(isolatedBtn.classList, INACTIVE);
        crossBtn.classList.remove.apply(crossBtn.classList, ACTIVE);
        crossBtn.classList.add.apply(crossBtn.classList, INACTIVE);
        modeHint.textContent = "Margin locked per position - limits losses to that trade";
      }
    }

    crossBtn.addEventListener("click", function () { setMarginMode("cross"); });
    isolatedBtn.addEventListener("click", function () { setMarginMode("isolated"); });
    setMarginMode("cross");
  }

  const levSlider = byId("leverage-slider");
  const levValue = byId("leverage-value");

  function updateLeverage() {
    if (!levSlider || !levValue) return;
    const value = Number(levSlider.value || 1);
    levValue.textContent = value + "x";
    const pct = ((value - 1) / 49 * 100).toFixed(1) + "%";
    levSlider.style.setProperty("--lev-pct", pct);
  }

  if (levSlider) {
    levSlider.addEventListener("input", updateLeverage);
    updateLeverage();
  }

  // Generic binding for configuration sliders that declare a `data-output`
  function bindConfigSliders() {
    document.querySelectorAll('input[type="range"][data-output]').forEach(function (slider) {
      const outSelector = slider.getAttribute("data-output");
      const outputEl = outSelector ? document.querySelector(outSelector) : null;
      const format = slider.getAttribute("data-format") || "";

      function formatValue(val) {
        if (format === "percent2") return Number(val).toFixed(2) + "%";
        if (format === "percent1") return Number(val).toFixed(1) + "%";
        if (format === "integer") return Math.round(Number(val)).toString();
        return String(val);
      }

      function update() {
        if (outputEl) outputEl.textContent = formatValue(slider.value);
      }

      slider.addEventListener("input", update);
      update();
    });
  }

  bindConfigSliders();

  const headerDashboard = document.getElementById("header-dashboard-link");
  const headerPortfolio = document.getElementById("header-portfolio-link");

  function showSubpanel(id) {
    document.querySelectorAll("#agent-panel .subpanel").forEach(function (subpanel) {
      subpanel.classList.add("hidden");
    });

    const el = document.getElementById(id);
    if (el) el.classList.remove("hidden");

    [headerDashboard, headerPortfolio].forEach(function (headerLink) {
      if (headerLink) headerLink.classList.remove("text-primary", "border-b-2", "border-primary", "pb-1", "font-bold");
    });

    const active = document.querySelector('[data-subpanel="' + id + '"]');
    if (active) active.classList.add("text-primary", "border-b-2", "border-primary", "pb-1", "font-bold");
  }

  if (headerDashboard) {
    headerDashboard.addEventListener("click", function (event) {
      event.preventDefault();
      const agentNav = document.querySelector('.nav-link[data-panel="agent-panel"]');
      if (agentNav) agentNav.click();
      showSubpanel("dashboard-subpanel");
    });
  }

  if (headerPortfolio) {
    headerPortfolio.addEventListener("click", function (event) {
      event.preventDefault();
      const agentNav = document.querySelector('.nav-link[data-panel="agent-panel"]');
      if (agentNav) agentNav.click();
      showSubpanel("portfolio-subpanel");
    });
  }

  document.querySelectorAll(".nav-link").forEach(function (link) {
    link.addEventListener("click", function () {
      const target = link.dataset.panel;
      if (target !== "agent-panel") {
        document.querySelectorAll("#agent-panel .subpanel").forEach(function (subpanel) {
          subpanel.classList.add("hidden");
        });
        [headerDashboard, headerPortfolio].forEach(function (headerLink) {
          if (headerLink) headerLink.classList.remove("text-primary", "border-b-2", "border-primary", "pb-1", "font-bold");
        });
      } else if (document.querySelectorAll("#agent-panel .subpanel:not(.hidden)").length === 0) {
        showSubpanel("dashboard-subpanel");
      }
    });
  });

  // Expose this so the shell module can enforce the default subpanel on load.
  window.rtShowAgentSubpanel = showSubpanel;
}
