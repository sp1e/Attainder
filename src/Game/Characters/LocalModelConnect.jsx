import React, { useCallback, useEffect, useRef, useState } from "react";
import { applyQuickAiSetup, getResolvedFallbackList } from "../AI/providerConfig.js";
import "./characters.css";

const PROVIDERS = [{ id: "codex-cli", label: "Codex", letter: "C" }, { id: "claude-cli", label: "Claude", letter: "✳" }];

// The provider at the top of the fallback list: the model the next model-led turn uses. Read again when the list
// changes (providerConfig.js announces it).
export function useSelectedProvider() {
  const [selected, setSelected] = useState(() => getResolvedFallbackList()[0]?.provider || "");
  useEffect(() => {
    const updateSelected = () => setSelected(getResolvedFallbackList()[0]?.provider || "");
    window.addEventListener("ai:fallback-changed", updateSelected);
    return () => window.removeEventListener("ai:fallback-changed", updateSelected);
  }, []);
  return [selected, setSelected];
}

// The panel header's button. It names the model once Claude or Codex is chosen, so that a chosen model does not
// read as none connected; the name is a product name and is not read through the dictionary.
export function ConnectModelButton({ open, onToggle }) {
  const [selected] = useSelectedProvider();
  const label = PROVIDERS.find((provider) => provider.id === selected)?.label;
  return <button type="button" className="char-button char-connect-model" aria-expanded={open} onClick={onToggle}>{label ? <>Modell: <span data-no-translate>{label}</span></> : "Anslut modell"}</button>;
}

// A provider's status as the player reads it.
const statusLabel = (status, loading) => loading ? "Kontrollerar inloggning" : !status ? "Status saknas" : !status.available ? "Hittades inte på datorn"
  : !status.authenticated ? "Behöver inloggning" : status.outdated ? "Behöver uppdateras" : "Inloggad och tillgänglig";

const RefreshIcon = () => <svg className="atlas-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.3L20 15.5M20 20v-4.5h-4.5" /></svg>;

// `layout="atlas"` draws the same panel in the Atlas start screen's compact form, in its theme: one radio row per
// provider (choosing a row is choosing that model), the refresh beside the help line and the model name folded away.
export default function LocalModelConnect({ onConnected, onAdvanced, compact = false, className = "", layout = "panel" }) {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState("");
  const [error, setError] = useState("");
  const [model, setModel] = useState("");
  const [selected, setSelected] = useSelectedProvider();
  const [notice, setNotice] = useState("");
  const requestRef = useRef(null);
  const refresh = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true); setError("");
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch("/api/local-models/status", { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Det gick inte att kontrollera modellanslutningarna. Starta spelet genom den lokala spelstartaren och försök igen.");
      const result = await response.json();
      if (!Array.isArray(result.providers)) throw new Error("Den lokala anslutningen svarade inte som väntat. Försök igen.");
      if (requestRef.current !== controller) return;
      setProviders(result.providers);
    } catch (reason) {
      if (requestRef.current !== controller) return;
      setError(reason.name === "AbortError" ? "Kontrollen tog för lång tid. Försök igen." : reason.message || "Modellanslutningarna kunde inte kontrolleras.");
    } finally {
      clearTimeout(timeout);
      if (requestRef.current === controller) { setLoading(false); requestRef.current = null; }
    }
  }, []);
  useEffect(() => {
    refresh();
    return () => { requestRef.current?.abort(); requestRef.current = null; };
  }, [refresh]);
  const connect = async (provider) => {
    if (connecting) return;
    setConnecting(provider); setError(""); setNotice("");
    try {
      const connection = applyQuickAiSetup({ provider, endpoint: "/api/local-models", model: model.trim() });
      setSelected(provider);
      setNotice(`${PROVIDERS.find((entry) => entry.id === provider)?.label} är vald. Nästa modellstyrda tur använder din befintliga inloggning.`);
      await onConnected?.({ provider, ...connection });
    } catch (reason) { setError(reason?.message || "Modellen kunde inte väljas."); }
    finally { setConnecting(""); }
  };
  const ready = (status) => Boolean(status?.available && status?.authenticated && !status?.outdated);
  if (layout === "atlas") {
    const chosen = PROVIDERS.find((provider) => provider.id === selected);
    const chosenReady = ready(providers.find((entry) => entry.provider === selected));
    // The arrows only move the focus between the rows; a click, Enter or Space chooses one, since a choice
    // writes the game's model setup. One live region speaks for the whole group.
    const usable = PROVIDERS.filter((provider) => !loading && !connecting && ready(providers.find((entry) => entry.provider === provider.id)));
    const tabId = usable.some((provider) => provider.id === selected) ? selected : usable[0]?.id;
    const onRowsKeyDown = (event) => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key) || usable.length === 0) return;
      event.preventDefault();
      const at = usable.findIndex((provider) => provider.id === event.target?.dataset?.provider);
      const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
      const index = event.key === "Home" ? 0 : event.key === "End" ? usable.length - 1 : (Math.max(at, 0) + (back ? usable.length - 1 : 1)) % usable.length;
      event.currentTarget.querySelector?.(`[data-provider="${usable[index].id}"]`)?.focus();
    };
    const liveText = notice || (loading ? "Kontrollerar inloggning…" : connecting ? `Väljer ${PROVIDERS.find((entry) => entry.id === connecting)?.label}…` : "");
    return <section className={`atlas-model ${className}`.trim()} aria-label="Anslut Claude eller Codex">
      <div className="atlas-model-list" role="radiogroup" aria-label="Berättare" onKeyDown={onRowsKeyDown}>{PROVIDERS.map((provider) => {
        const status = providers.find((entry) => entry.provider === provider.id);
        const available = ready(status);
        return <button key={provider.id} type="button" role="radio" data-provider={provider.id} aria-checked={selected === provider.id}
          tabIndex={provider.id === tabId ? 0 : -1} disabled={loading || !available || Boolean(connecting)} onClick={() => connect(provider.id)}
          className={`atlas-model-row${selected === provider.id ? " is-selected" : ""}${!loading && !available ? " is-unavailable" : ""}`}>
          <span className="atlas-model-radio" aria-hidden="true" />
          <span className="atlas-model-name">{provider.label}</span>
          <span className="atlas-model-status">{loading
            ? <span className="atlas-model-skeleton" aria-hidden="true" />
            : <><span className={`atlas-model-dot${available ? " is-ready" : ""}`} aria-hidden="true" /><span>{connecting === provider.id ? "Väljer…" : statusLabel(status, false)}</span></>}</span>
        </button>;
      })}</div>
      <div className="atlas-model-bar">
        <p>Spelet använder din befintliga inloggning på den här datorn. Modellen formar turens berättelse och förslag; spelreglerna avgör följderna.</p>
        <button type="button" className="atlas-model-refresh" onClick={refresh} disabled={loading || Boolean(connecting)}><RefreshIcon /><span>{loading ? "Kontrollerar…" : "Uppdatera status"}</span></button>
      </div>
      {!loading && providers.some((provider) => provider.outdated) && <p className="atlas-model-help">Din Codex är för gammal. Kör <code>npm install -g @openai/codex@latest</code> i en terminal och välj sedan Uppdatera status.</p>}
      {!loading && providers.some((provider) => provider.available && !provider.authenticated) && <p className="atlas-model-help">Logga in i den aktuella appen på datorn och välj sedan Uppdatera status.</p>}
      <details className="atlas-disclosure"><summary><span>Välj ett särskilt modellnamn</span><svg className="atlas-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" /></svg></summary>
        <div className="atlas-disclosure-body">
          <label className="atlas-field">Modellnamn, valfritt<input type="text" value={model} onChange={(event) => setModel(event.target.value)} placeholder="Använd kontots förval" autoComplete="off" spellCheck={false} /></label>
          <p>Lämna tomt för appens förval. Ett angivet namn måste finnas för ditt konto.</p>
          {chosen && <button type="button" className="atlas-button" onClick={() => connect(chosen.id)} disabled={loading || !chosenReady || Boolean(connecting) || !model.trim()}>{`Välj ${chosen.label}`}</button>}
        </div>
      </details>
      {error && <p className="atlas-model-error" role="alert">{error}</p>}
      <p className={notice ? "atlas-model-notice" : "atlas-vh"} role="status">{liveText}</p>
    </section>;
  }
  return <section className={`char-local-connect${compact ? " char-local-connect--compact" : ""} ${className}`} aria-label="Anslut Claude eller Codex">
    <div className="char-local-heading"><div><span className="char-eyebrow">Välj vem som berättar världen</span><h3>Anslut Claude eller Codex</h3></div><button type="button" className="char-local-refresh" onClick={refresh} disabled={loading || Boolean(connecting)}>{loading ? "Kontrollerar…" : "Uppdatera status"}</button></div>
    <p>Spelet använder din befintliga inloggning på den här datorn. Modellen formar turens berättelse och förslag; spelreglerna avgör följderna.</p>
    <div className="char-local-providers">{PROVIDERS.map((provider) => {
      const status = providers.find((entry) => entry.provider === provider.id);
      const isReady = ready(status);
      const alreadySelected = selected === provider.id && !model.trim();
      return <div className={`char-local-provider${selected === provider.id ? " is-selected" : ""}`} key={provider.id}><span className="char-local-symbol" aria-hidden="true">{provider.letter}</span><div><strong>{provider.label}</strong><span className={`char-local-status${isReady ? " is-ready" : ""}`}>{statusLabel(status, loading)}</span></div><button type="button" onClick={() => connect(provider.id)} disabled={loading || !isReady || Boolean(connecting) || alreadySelected}>{connecting === provider.id ? "Väljer…" : alreadySelected ? "Vald" : `Välj ${provider.label}`}</button></div>;
    })}</div>
    {!loading && providers.some((provider) => provider.outdated) && <p className="char-local-help">Din Codex är för gammal. Kör <code>npm install -g @openai/codex@latest</code> i en terminal och välj sedan Uppdatera status.</p>}
    {!loading && providers.some((provider) => provider.available && !provider.authenticated) && <p className="char-local-help">Logga in i den aktuella appen på datorn och välj sedan Uppdatera status.</p>}
    <details className="char-local-options"><summary>Välj ett särskilt modellnamn</summary><label>Modellnamn, valfritt<input type="text" value={model} onChange={(event) => setModel(event.target.value)} placeholder="Använd kontots förval" autoComplete="off" /></label><p>Lämna tomt för appens förval. Ett angivet namn måste finnas för ditt konto.</p></details>
    {error && <p className="char-local-error" role="alert">{error}</p>}
    {notice && <p className="char-local-notice" role="status">{notice}</p>}
    {onAdvanced && <button type="button" className="char-local-refresh" onClick={onAdvanced}>Andra modeller och anslutningsinställningar →</button>}
  </section>;
}
