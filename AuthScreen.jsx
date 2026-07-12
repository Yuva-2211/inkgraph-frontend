import { useState, useEffect } from "react";
import { supabase } from "./supabase";

/* ─── Same design tokens as InkGraphApp ─────────────────────────────────── */
const AUTH_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Special+Elite&family=Courier+Prime:wght@400;700&family=Inter:wght@400;500;600&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --paper: #EDE6D6;
    --paper-shadow: #C9BFA8;
    --paper-line: #D9CFBA;
    --desk: #3B342C;
    --desk-dark: #2A2520;
    --desk-mid: #4A4238;
    --ink: #2B2622;
    --ribbon: #A63D34;
    --ribbon-hover: #C4524A;
    --brass: #8C7A4B;
    --brass-light: #A8966A;
    --pencil: #8B8478;
    --olive: #5C6B47;
    --cream: #F5F0E8;
  }

  html, body, #root { height: 100%; }
  body { background: var(--desk-dark); }

  .auth-root {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--desk-dark);
    background-image:
      repeating-linear-gradient(
        0deg,
        transparent,
        transparent 28px,
        rgba(255,255,255,0.015) 28px,
        rgba(255,255,255,0.015) 29px
      ),
      repeating-linear-gradient(
        90deg,
        transparent,
        transparent 28px,
        rgba(255,255,255,0.01) 28px,
        rgba(255,255,255,0.01) 29px
      );
    position: relative;
    overflow: hidden;
    font-family: 'Inter', system-ui, sans-serif;
  }

  /* Desk grain overlay */
  .auth-root::before {
    content: '';
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 50%, rgba(139,100,60,0.06) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(100,70,40,0.04) 0%, transparent 50%);
    pointer-events: none;
  }

  /* Paper card */
  .auth-card {
    position: relative;
    z-index: 1;
    width: min(480px, 92vw);
    background: var(--paper);
    box-shadow:
      0 1px 0 var(--paper-shadow),
      0 2px 0 rgba(0,0,0,0.1),
      0 16px 48px rgba(0,0,0,0.55),
      inset 0 1px 0 rgba(255,255,255,0.6);
    border-radius: 3px;
    padding: 40px 40px 36px;
    animation: card-in 0.45s cubic-bezier(0.22,1,0.36,1) both;
  }
  @keyframes card-in {
    from { opacity: 0; transform: translateY(20px) rotate(-0.5deg); }
    to   { opacity: 1; transform: translateY(0) rotate(0deg); }
  }

  /* Ruled paper lines */
  .auth-card::before {
    content: '';
    position: absolute;
    left: 0; right: 0;
    top: 120px; bottom: 0;
    background: repeating-linear-gradient(
      to bottom,
      transparent 0px,
      transparent 27px,
      var(--paper-line) 27px,
      var(--paper-line) 28px
    );
    border-radius: 0 0 3px 3px;
    pointer-events: none;
    opacity: 0.5;
  }

  /* Red margin line */
  .auth-card::after {
    content: '';
    position: absolute;
    left: 52px; top: 120px; bottom: 0;
    width: 1.5px;
    background: rgba(166,61,52,0.25);
    pointer-events: none;
  }

  .auth-logo {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 28px;
    position: relative;
    z-index: 1;
  }

  /* Typewriter key style logo badge */
  .auth-logo-key {
    width: 36px;
    height: 36px;
    background: var(--ink);
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 0 rgba(0,0,0,0.5), 0 6px 12px rgba(0,0,0,0.3);
    flex-shrink: 0;
  }

  .auth-brand {
    font-family: 'Special Elite', monospace;
    font-size: 1.35rem;
    color: var(--ink);
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .auth-tagline {
    font-family: 'Courier Prime', monospace;
    font-size: 0.75rem;
    color: var(--pencil);
    letter-spacing: 0.05em;
  }

  .auth-divider {
    border: none;
    border-top: 1.5px solid var(--paper-line);
    margin: 0 0 24px;
    position: relative;
    z-index: 1;
  }

  .auth-title {
    font-family: 'Special Elite', monospace;
    font-size: 1.1rem;
    color: var(--ink);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-bottom: 6px;
    position: relative;
    z-index: 1;
  }

  .auth-subtitle {
    font-family: 'Courier Prime', monospace;
    font-size: 0.8rem;
    color: var(--pencil);
    margin-bottom: 24px;
    position: relative;
    z-index: 1;
  }

  .auth-alert {
    border-radius: 3px;
    padding: 9px 12px;
    font-family: 'Courier Prime', monospace;
    font-size: 0.8rem;
    margin-bottom: 18px;
    position: relative;
    z-index: 1;
    animation: alert-in 0.2s ease;
  }
  @keyframes alert-in {
    from { opacity: 0; transform: translateX(-4px); }
    to   { opacity: 1; transform: translateX(0); }
  }
  .auth-alert.error {
    background: rgba(166,61,52,0.1);
    border-left: 3px solid var(--ribbon);
    color: var(--ribbon);
  }
  .auth-alert.success {
    background: rgba(92,107,71,0.12);
    border-left: 3px solid var(--olive);
    color: var(--olive);
  }

  .auth-form { display: flex; flex-direction: column; gap: 16px; position: relative; z-index: 1; }

  .auth-field { display: flex; flex-direction: column; gap: 5px; }

  .auth-field label {
    font-family: 'Special Elite', monospace;
    font-size: 0.7rem;
    color: var(--pencil);
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .auth-field input {
    background: var(--cream);
    border: 1.5px solid var(--paper-shadow);
    border-radius: 3px;
    padding: 10px 13px;
    font-family: 'Courier Prime', monospace;
    font-size: 0.95rem;
    color: var(--ink);
    outline: none;
    transition: border-color 0.18s;
  }
  .auth-field input::placeholder { color: var(--paper-shadow); }
  .auth-field input:focus { border-color: var(--brass); }
  .auth-field input:disabled { opacity: 0.55; cursor: not-allowed; }

  /* Typewriter submit key */
  .auth-submit {
    margin-top: 4px;
    padding: 12px 20px;
    border-radius: 6px;
    border: none;
    background: var(--ribbon);
    color: var(--paper);
    font-family: 'Special Elite', monospace;
    font-size: 0.85rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    cursor: pointer;
    box-shadow: 0 5px 0 rgba(0,0,0,0.4), 0 7px 14px rgba(0,0,0,0.25);
    transition: transform 0.07s ease, box-shadow 0.07s ease, filter 0.15s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 46px;
  }
  .auth-submit:hover:not(:disabled) { filter: brightness(1.1); }
  .auth-submit:active:not(:disabled) {
    transform: translateY(5px);
    box-shadow: 0 0 0 rgba(0,0,0,0.4), 0 2px 6px rgba(0,0,0,0.2);
  }
  .auth-submit:disabled { opacity: 0.45; cursor: not-allowed; }

  .auth-spinner {
    width: 16px; height: 16px;
    border: 2px solid rgba(237,230,214,0.35);
    border-top-color: var(--paper);
    border-radius: 50%;
    animation: ig-spin 0.7s linear infinite;
    display: inline-block;
  }
  @keyframes ig-spin { to { transform: rotate(360deg); } }

  .auth-toggle {
    text-align: center;
    font-family: 'Courier Prime', monospace;
    font-size: 0.8rem;
    color: var(--pencil);
    margin-top: 20px;
    position: relative;
    z-index: 1;
  }
  .auth-toggle button {
    background: none;
    border: none;
    color: var(--brass);
    font-family: 'Courier Prime', monospace;
    font-size: 0.8rem;
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 2px;
    transition: color 0.15s;
    padding: 0;
  }
  .auth-toggle button:hover { color: var(--ribbon); }

  /* Decorative typewriter carriage mark at top of card */
  .auth-carriage {
    position: absolute;
    top: -3px;
    left: 0; right: 0;
    height: 6px;
    background: linear-gradient(90deg, var(--ribbon) 0 60px, transparent 60px);
    border-radius: 3px 3px 0 0;
  }

  /* ── Mobile adjustments ─────────────────── */
  @media (max-width: 480px) {
    .auth-card {
      padding: 28px 20px 24px;
    }
    .auth-brand {
      font-size: 1.15rem;
    }
    .auth-title {
      font-size: 0.95rem;
    }
    .auth-field input {
      padding: 11px 12px;
      font-size: 16px; /* prevents iOS zoom on focus */
    }
    .auth-submit {
      padding: 13px 16px;
      font-size: 0.8rem;
    }
    .auth-card::after {
      left: 36px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .auth-card, .auth-alert { animation: none !important; }
  }
`;

export default function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Inject fonts once
  useEffect(() => {
    const id = "auth-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Special+Elite&family=Courier+Prime:wght@400;700&family=Inter:wght@400;500;600&display=swap";
    document.head.appendChild(link);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        if (data.session) {
          onAuth(data.session);
        } else {
          setMessage("Check your email to confirm, then sign in.");
          setMode("login");
        }
      } else {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onAuth(data.session);
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError("");
    setMessage("");
  };

  return (
    <>
      <style>{AUTH_CSS}</style>
      <div className="auth-root">
        <div className="auth-card">
          <div className="auth-carriage" />

          {/* Logo */}
          <div className="auth-logo">
            <div className="auth-logo-key">
              {/* Typewriter key icon */}
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="5" width="16" height="3" rx="1" fill="#EDE6D6" opacity="0.7" />
                <rect x="3" y="10" width="14" height="2" rx="1" fill="#EDE6D6" opacity="0.5" />
                <rect x="5" y="14" width="10" height="2" rx="1" fill="#A63D34" opacity="0.9" />
              </svg>
            </div>
            <div>
              <div className="auth-brand">InkGraph</div>
              <div className="auth-tagline">Multi-Agent Writing Desk</div>
            </div>
          </div>

          <hr className="auth-divider" />

          <div className="auth-title">
            {mode === "login" ? "Sign In to Your Desk" : "Reserve Your Desk"}
          </div>
          <div className="auth-subtitle">
            {mode === "login"
              ? "Welcome back — your documents await."
              : "Create an account to begin your first document."}
          </div>

          {message && <div className="auth-alert success">{message}</div>}
          {error   && <div className="auth-alert error">{error}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder={mode === "signup" ? "Min. 6 characters" : "••••••••"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            <button type="submit" className="auth-submit" disabled={loading}>
              {loading
                ? <span className="auth-spinner" />
                : mode === "login"
                  ? "↵  Sign In"
                  : "↵  Create Account"}
            </button>
          </form>

          <p className="auth-toggle">
            {mode === "login" ? (
              <>
                No account?{" "}
                <button onClick={() => switchMode("signup")}>
                  Register here
                </button>
              </>
            ) : (
              <>
                Already registered?{" "}
                <button onClick={() => switchMode("login")}>
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </>
  );
}
