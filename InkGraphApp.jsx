import React, {
  useState, useEffect, useRef, useCallback, useMemo,
} from "react";
import {
  FileText, PenLine, SearchCheck, UserCheck, CheckCircle2,
  RotateCcw, Play, Clock, Stamp, Sparkles, Download, Plus,
  Loader2, X, AlertCircle, BookOpen, Wifi, WifiOff, LogOut, Trash2,
  Menu,
} from "lucide-react";
import { supabase } from "./supabase";
import AuthScreen from "./AuthScreen";

/* ─────────────────────────────────────────────────────────────────────────
   FONTS
───────────────────────────────────────────────────────────────────────── */
const FONT_LINK_ID = "inkgraph-fonts";
function useTypewriterFonts() {
  useEffect(() => {
    if (document.getElementById(FONT_LINK_ID)) return;
    const link = document.createElement("link");
    link.id = FONT_LINK_ID;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Special+Elite&family=Courier+Prime:wght@400;700&family=Inter:wght@400;500;600&display=swap";
    document.head.appendChild(link);
  }, []);
}

/* ─────────────────────────────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────────────────────────────── */
const STAGES = [
  { key: "planner",       label: "Planner Agent",   sub: "drafting outline",                   icon: FileText    },
  { key: "search",        label: "Search Agent",    sub: "fetching web data",                  icon: Sparkles    },
  { key: "writer",        label: "Writer Agent",    sub: "generating draft",                   icon: PenLine     },
  { key: "fact_checker",  label: "Fact Checker",    sub: "verifying claims",                   icon: SearchCheck },
  { key: "reviewer",      label: "Reviewer Agent",  sub: "grammar · clarity · completeness",   icon: SearchCheck },
  { key: "tone_optimizer",label: "Tone Optimizer",  sub: "style · voice · polish",             icon: Sparkles    },
  { key: "human",         label: "Human Review",    sub: "your final call",                    icon: UserCheck   },
  { key: "final",         label: "Final Document",  sub: "ready to export",                    icon: CheckCircle2},
];

const SAMPLE_PROMPTS = [
  "Write a one-page product brief for a home composting kit aimed at apartment dwellers.",
  "Create a technical overview document for a real-time collaborative editing system.",
  "Draft a business proposal for a sustainable urban farming initiative.",
  "Write an executive summary for a mobile app that connects local farmers to consumers.",
];

const PRODUCTION_API_BASE = "https://inkgraph-backend.onrender.com";
const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? PRODUCTION_API_BASE : "");
const IS_API_MODE = Boolean(API_BASE);

/* ─────────────────────────────────────────────────────────────────────────
   AUTH HELPERS
───────────────────────────────────────────────────────────────────────── */
// Reads the current Supabase session, if any
async function getInitialSession() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session || null;
}

/* ─────────────────────────────────────────────────────────────────────────
   API CLIENT
───────────────────────────────────────────────────────────────────────── */
function buildAuthHeaders(token) {
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const api = {
  async createDocument(token, title, prompt, wordLimit, writingStyle) {
    const res = await fetch(`${API_BASE}/documents`, {
      method: "POST",
      headers: buildAuthHeaders(token),
      body: JSON.stringify({
        title,
        prompt,
        word_limit: wordLimit,
        writing_style: writingStyle,
      }),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async getDocument(token, id) {
    const res = await fetch(`${API_BASE}/documents/${id}`, {
      headers: buildAuthHeaders(token),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async getRevisions(token, id) {
    const res = await fetch(`${API_BASE}/documents/${id}/revisions`, {
      headers: buildAuthHeaders(token),
    });
    if (!res.ok) return [];
    return res.json();
  },
  async listDocuments(token) {
    const res = await fetch(`${API_BASE}/documents`, {
      headers: buildAuthHeaders(token),
    });
    if (!res.ok) return [];
    return res.json();
  },
  async submitDecision(token, id, decision, note) {
    const res = await fetch(`${API_BASE}/documents/${id}/decision`, {
      method: "POST",
      headers: buildAuthHeaders(token),
      body: JSON.stringify({ decision, note }),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  async deleteDocument(token, id) {
    const res = await fetch(`${API_BASE}/documents/${id}`, {
      method: "DELETE",
      headers: buildAuthHeaders(token),
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  },
  exportPdfUrl(token, id) {
    // Bearer token can't be sent via URL; open via fetch+blob instead
    return { url: `${API_BASE}/documents/${id}/export/pdf`, token };
  },
};

/* ─────────────────────────────────────────────────────────────────────────
   MOCK SIMULATION DATA
───────────────────────────────────────────────────────────────────────── */
const MOCK_OUTLINE = {
  title: "Hearth & Heap Compost Kit — Product Brief",
  sections: [
    { heading: "Overview",      key_points: ["Countertop composting for apartment dwellers", "No yard required"] },
    { heading: "Target Audience", key_points: ["Urban renters aged 25–40", "Eco-conscious early adopters"] },
    { heading: "Key Features",  key_points: ["Sealed ventilation lid", "Activated-charcoal filter", "Countertop footprint under 1 sq ft"] },
    { heading: "Next Steps",    key_points: ["Pilot with 200 households", "Portland and Austin markets first"] },
  ],
};

const MOCK_DRAFT = `# Hearth & Heap Compost Kit — Product Brief

## Overview
A countertop composting kit built for apartment dwellers without yard access. Turns food scraps into usable soil in under three weeks, with no odor and minimal maintenance.

## Target Audience
Renters and small-space owners, aged 25–40, who already sort recycling and are looking for their next sustainable habit.

## Key Features
- **Sealed ventilation lid** with activated-charcoal filter — eliminates odor
- **Compact footprint** under one square foot — fits any countertop

## Next Steps
Pilot with 200 households in Portland and Austin before national rollout.`;

const MOCK_OPTIMIZED_DRAFT = `# Hearth & Heap Compost Kit — Product Brief

## Overview
Hearth & Heap is the countertop composting kit designed for apartment dwellers who want to close the loop on food waste — no yard, no odor, no hassle.

## Target Audience
Urban renters aged 25–40 who already sort their recycling and are ready for their next sustainable step. They value both environmental impact and aesthetic design.

## Key Features
- **Zero-odor sealed system** — activated-charcoal filtration keeps things fresh
- **One square foot footprint** — fits seamlessly on any countertop

## Next Steps
Launch a 200-household pilot across Portland and Austin. Track 30-day activation rates and Net Promoter Score before the national rollout decision.`;

const MOCK_REVIEW_NOTES = [
  "[Score: 7/10] The overview is strong, but the features list would benefit from one more differentiating point.",
  "[Score: 9/10] Excellent revision. Copy is tight, the audience section now speaks directly to the reader's identity.",
];

/* ─────────────────────────────────────────────────────────────────────────
   TYPEWRITER HOOK
───────────────────────────────────────────────────────────────────────── */
function useTypedText(text, speed = 8, active = true) {
  const [shown, setShown] = useState("");
  const prevText = useRef("");
  useEffect(() => {
    if (!active || !text) return;
    if (text === prevText.current) return;
    prevText.current = text;
    setShown("");
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setShown(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, speed);
    return () => clearInterval(id);
  }, [text, speed, active]);
  return shown;
}

/* ─────────────────────────────────────────────────────────────────────────
   MOCK RUNNER
───────────────────────────────────────────────────────────────────────── */
function useMockRunner() {
  const [mockDoc, setMockDoc] = useState(null);
  const [mockRevisions, setMockRevisions] = useState([]);
  const timers = useRef([]);

  const clearAll = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  const start = useCallback((title, prompt, wordLimit, writingStyle) => {
    clearAll();
    const id = `mock-${Date.now()}`;
    const now = new Date().toISOString();

    const base = { id, title, prompt, status: "planning", current_content: null, outline: null, created_at: now };
    setMockDoc(base);
    setMockRevisions([]);

    const push = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };

    // Planner
    push(1200, () => {
      setMockDoc(d => ({ ...d, status: "writing", outline: MOCK_OUTLINE }));
      setMockRevisions(r => [...r, { id: `r1-${id}`, stage: "planner", note: "Outline created by Planner Agent.", created_at: new Date().toISOString() }]);
    });

    // Search
    push(2200, () => {
      setMockRevisions(r => [...r, { id: `r-search-${id}`, stage: "system", note: "Information fetched from internet.", created_at: new Date().toISOString() }]);
    });

    // Writer
    push(3500, () => {
      const limitText = wordLimit ? ` (enforcing ${wordLimit}-word limit)` : "";
      const styleText = writingStyle !== "general" ? ` in ${writingStyle} style` : "";
      setMockDoc(d => ({ ...d, status: "reviewing", current_content: MOCK_DRAFT }));
      setMockRevisions(r => [...r, { id: `r2-${id}`, stage: "writer", note: `Initial draft generated by Writer Agent${styleText}${limitText}.`, content: MOCK_DRAFT, created_at: new Date().toISOString() }]);
    });

    // Fact Checker
    push(4800, () => {
      setMockRevisions(r => [...r, { id: `r-fc-${id}`, stage: "reviewer", note: "[Fact Checker] No factual errors detected. Claims match search results.", created_at: new Date().toISOString() }]);
    });

    // Reviewer — needs revision
    push(6000, () => {
      setMockRevisions(r => [...r, { id: `r3-${id}`, stage: "reviewer", note: MOCK_REVIEW_NOTES[0], created_at: new Date().toISOString() }]);
    });

    // Writer revision
    push(7200, () => {
      setMockDoc(d => ({ ...d, current_content: MOCK_OPTIMIZED_DRAFT }));
      setMockRevisions(r => [...r, { id: `r4-${id}`, stage: "writer", note: "Draft revised (cycle 1) per reviewer feedback.", content: MOCK_OPTIMIZED_DRAFT, created_at: new Date().toISOString() }]);
    });

    // Reviewer — passes
    push(8500, () => {
      setMockRevisions(r => [...r, { id: `r5-${id}`, stage: "reviewer", note: MOCK_REVIEW_NOTES[1], created_at: new Date().toISOString() }]);
    });

    // Tone optimizer
    push(9800, () => {
      setMockRevisions(r => [...r, { id: `r6-${id}`, stage: "system", note: "Tone & style optimized. Awaiting human review.", created_at: new Date().toISOString() }]);
    });

    // Human gate
    push(10800, () => {
      setMockDoc(d => ({ ...d, status: "awaiting_human" }));
    });

    return id;
  }, []);

  const decide = useCallback((decision, note) => {
    if (decision === "approved") {
      setMockDoc(d => ({ ...d, status: "approved" }));
      setMockRevisions(r => [...r, { id: `rh-${Date.now()}`, stage: "human", note: note || "Approved as final.", created_at: new Date().toISOString() }]);
    } else {
      setMockDoc(d => ({ ...d, status: "revising" }));
      setMockRevisions(r => [...r, { id: `rh-${Date.now()}`, stage: "human", note: note || "Changes requested — routing back to Writer.", created_at: new Date().toISOString() }]);
      const push = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };
      push(1500, () => {
        setMockDoc(d => ({ ...d, status: "reviewing" }));
        setMockRevisions(r => [...r, { id: `rw2-${Date.now()}`, stage: "writer", note: "Revised per human feedback.", created_at: new Date().toISOString() }]);
      });
      push(3000, () => {
        setMockRevisions(r => [...r, { id: `rrv2-${Date.now()}`, stage: "reviewer", note: "[Score: 9/10] Excellent final version. Ready for approval.", created_at: new Date().toISOString() }]);
      });
      push(4500, () => {
        setMockRevisions(r => [...r, { id: `rto2-${Date.now()}`, stage: "system", note: "Tone re-optimized. Awaiting human review.", created_at: new Date().toISOString() }]);
        setMockDoc(d => ({ ...d, status: "awaiting_human" }));
      });
    }
  }, []);

  return { mockDoc, mockRevisions, start, decide, clearAll };
}

/* ─────────────────────────────────────────────────────────────────────────
   GLOBAL STYLES
───────────────────────────────────────────────────────────────────────── */
const GLOBAL_CSS = `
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
    --olive-light: #7A8F62;
    --cream: #F5F0E8;
    --sidebar-w: 240px;
  }

  html, body, #root { height: 100%; }
  body { background: var(--desk-dark); }

  .ig-display { font-family: 'Special Elite', 'Courier Prime', monospace; }
  .ig-mono    { font-family: 'Courier Prime', monospace; }
  .ig-ui      { font-family: 'Inter', system-ui, sans-serif; }

  .ig-blink { animation: ig-blink 1s steps(1) infinite; }
  @keyframes ig-blink { 50% { opacity: 0; } }

  .ig-spin { animation: ig-spin 0.8s linear infinite; }
  @keyframes ig-spin { to { transform: rotate(360deg); } }

  .ig-fade-in { animation: ig-fade-in 0.4s ease; }
  @keyframes ig-fade-in { from { opacity: 0; transform: translateY(6px); } }

  .ig-card {
    background: var(--paper);
    box-shadow: 0 1px 0 var(--paper-shadow), 0 12px 32px rgba(0,0,0,0.35);
    border-radius: 3px;
  }

  .ig-key {
    border: none;
    cursor: pointer;
    font-family: 'Special Elite', monospace;
    border-radius: 6px;
    padding: 10px 20px;
    font-size: 12px;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    box-shadow: 0 4px 0 rgba(0,0,0,0.4), 0 6px 12px rgba(0,0,0,0.3);
    transition: transform 0.07s ease, box-shadow 0.07s ease, opacity 0.2s;
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .ig-key:hover:not(:disabled) { filter: brightness(1.08); }
  .ig-key:active:not(:disabled),
  .ig-key.pressed {
    transform: translateY(4px);
    box-shadow: 0 0 0 rgba(0,0,0,0.4), 0 2px 4px rgba(0,0,0,0.25);
  }
  .ig-key:disabled { opacity: 0.4; cursor: not-allowed; }

  .ig-stage-line { position: relative; }
  .ig-stage-line::before {
    content: "";
    position: absolute;
    left: 19px; top: 40px; bottom: -12px;
    width: 2px;
    background: repeating-linear-gradient(
      to bottom,
      var(--paper-shadow) 0 5px, transparent 5px 10px
    );
  }
  .ig-stage-line:last-child::before { display: none; }

  .ig-doc-item {
    padding: 10px 14px;
    border-radius: 4px;
    cursor: pointer;
    transition: background 0.15s;
    border-left: 3px solid transparent;
  }
  .ig-doc-item:hover { background: rgba(255,255,255,0.06); }
  .ig-doc-item.active {
    background: rgba(166,61,52,0.15);
    border-left-color: var(--ribbon);
  }

  .ig-delete-btn:hover {
    color: var(--ribbon) !important;
    background: rgba(255, 255, 255, 0.08);
  }

  .ig-pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-family: 'Inter', sans-serif;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 3px; }

  .ig-overlay {
    position: fixed; inset: 0;
    background: rgba(20,16,14,0.75);
    backdrop-filter: blur(4px);
    display: flex; align-items: center; justify-content: center;
    z-index: 100;
    animation: ig-fade-in 0.2s ease;
  }

  .ig-textarea {
    width: 100%;
    background: var(--cream);
    border: 1.5px solid var(--paper-shadow);
    border-radius: 4px;
    padding: 10px 12px;
    font-family: 'Courier Prime', monospace;
    font-size: 13px;
    color: var(--ink);
    resize: vertical;
    outline: none;
    transition: border-color 0.2s;
  }
  .ig-textarea:focus { border-color: var(--brass); }

  .ig-input {
    width: 100%;
    background: var(--cream);
    border: 1.5px solid var(--paper-shadow);
    border-radius: 4px;
    padding: 9px 12px;
    font-family: 'Courier Prime', monospace;
    font-size: 13px;
    color: var(--ink);
    outline: none;
    transition: border-color 0.2s;
  }
  .ig-input:focus { border-color: var(--brass); }

  /* ── Hamburger button (hidden on desktop) ─── */
  .ig-hamburger {
    display: none;
    position: fixed;
    top: 12px;
    left: 12px;
    z-index: 210;
    background: var(--desk-dark);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 8px;
    padding: 8px;
    color: var(--paper);
    cursor: pointer;
    box-shadow: 0 2px 12px rgba(0,0,0,0.4);
    transition: background 0.2s;
    -webkit-tap-highlight-color: transparent;
  }
  .ig-hamburger:active { background: var(--desk-mid); }

  /* ── Sidebar mobile overlay backdrop ─── */
  .ig-sidebar-backdrop {
    display: none;
    position: fixed;
    inset: 0;
    background: rgba(20,16,14,0.6);
    backdrop-filter: blur(3px);
    z-index: 190;
    animation: ig-fade-in 0.2s ease;
  }

  /* ── Sidebar itself ─── */
  .ig-sidebar {
    width: var(--sidebar-w);
    flex-shrink: 0;
    background: var(--desk-dark);
    border-right: 1px solid rgba(255,255,255,0.06);
    display: flex;
    flex-direction: column;
    height: 100vh;
    position: sticky;
    top: 0;
    overflow-y: auto;
    transition: transform 0.3s cubic-bezier(0.22,1,0.36,1);
  }

  /* ── Mobile layout ───────────────────────────────── */
  @media (max-width: 768px) {
    .ig-hamburger {
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .ig-sidebar {
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      z-index: 200;
      transform: translateX(-100%);
      box-shadow: 4px 0 24px rgba(0,0,0,0.5);
      width: min(280px, 85vw);
    }
    .ig-sidebar.open {
      transform: translateX(0);
    }

    .ig-sidebar-backdrop.visible {
      display: block;
    }

    /* Push top bar content right to make room for hamburger */
    .ig-topbar {
      padding-left: 54px !important;
    }

    /* Stack the document grid on mobile */
    .ig-doc-grid {
      grid-template-columns: 1fr !important;
    }

    /* Wider modal on mobile */
    .ig-modal-card {
      width: 96vw !important;
      padding: 20px 16px !important;
    }

    /* Stack form grid on mobile */
    .ig-form-grid {
      grid-template-columns: 1fr !important;
    }

    /* Welcome screen padding */
    .ig-welcome-outer {
      padding: 20px !important;
    }
    .ig-welcome-card {
      padding: 28px 20px !important;
    }
    .ig-welcome-card h2 {
      font-size: 22px !important;
    }

    /* Pipeline panel full-width on mobile */
    .ig-pipeline-card {
      min-width: unset !important;
    }

    /* Draft panel tighter padding */
    .ig-draft-card {
      padding: 16px 14px !important;
    }

    /* Decision buttons stack on small screens */
    .ig-decision-row {
      flex-direction: column !important;
    }
  }

  /* ── Small phone tweaks ───────────────────────── */
  @media (max-width: 400px) {
    .ig-key {
      padding: 8px 14px;
      font-size: 11px;
    }
    .ig-pill {
      font-size: 9px;
      padding: 2px 6px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ig-blink, .ig-spin, .ig-fade-in { animation: none !important; }
    .ig-sidebar { transition: none !important; }
  }
`;

/* ─────────────────────────────────────────────────────────────────────────
   STATUS → VISUAL
───────────────────────────────────────────────────────────────────────── */
function statusPill(status) {
  const map = {
    planning:       { bg: "#8C7A4B22", color: "#8C7A4B", label: "Planning" },
    writing:        { bg: "#A63D3422", color: "#A63D34", label: "Writing" },
    reviewing:      { bg: "#A63D3422", color: "#A63D34", label: "Reviewing" },
    awaiting_human: { bg: "#5C6B4722", color: "#5C6B47", label: "Awaiting You" },
    revising:       { bg: "#A63D3422", color: "#A63D34", label: "Revising" },
    approved:       { bg: "#5C6B4722", color: "#5C6B47", label: "Approved" },
    archived:       { bg: "#8B847822", color: "#8B8478", label: "Archived" },
  };
  const s = map[status] || { bg: "#8B847822", color: "#8B8478", label: status };
  return (
    <span className="ig-pill" style={{ background: s.bg, color: s.color }}>
      {s.label}
    </span>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   SIDEBAR
───────────────────────────────────────────────────────────────────────── */
function Sidebar({ documents, activeDocId, onSelect, onNew, isApiMode, isOnline, userEmail, onLogout, onDeleteDoc, isOpen, onClose }) {
  return (
    <>
      {/* Backdrop overlay for mobile */}
      <div
        className={`ig-sidebar-backdrop ${isOpen ? "visible" : ""}`}
        onClick={onClose}
      />

      <aside className={`ig-sidebar ${isOpen ? "open" : ""}`}>
        {/* Logo */}
        <div style={{ padding: "22px 16px 16px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <h1 className="ig-display" style={{ color: "var(--paper)", fontSize: 20, letterSpacing: "0.1em" }}>
            INKGRAPH
          </h1>
          <div style={{ fontSize: 10, color: "var(--pencil)", marginTop: 4, fontFamily: "Inter, sans-serif", letterSpacing: "0.05em" }}>
            MULTI-AGENT WRITING DESK
          </div>
          <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 5 }}>
            {isApiMode ? (
              isOnline
                ? <><Wifi size={10} color="#5C6B47" /><span style={{ fontSize: 9, color: "#5C6B47", fontFamily: "Inter, sans-serif" }}>LIVE API</span></>
                : <><WifiOff size={10} color="#A63D34" /><span style={{ fontSize: 9, color: "#A63D34", fontFamily: "Inter, sans-serif" }}>API OFFLINE</span></>
            ) : (
              <><Sparkles size={10} color="#8C7A4B" /><span style={{ fontSize: 9, color: "#8C7A4B", fontFamily: "Inter, sans-serif" }}>DEMO MODE</span></>
            )}
          </div>
        </div>

        {/* New doc button */}
        <div style={{ padding: "12px 14px" }}>
          <button
            className="ig-key"
            onClick={() => { onNew(); onClose(); }}
            style={{ background: "var(--ribbon)", color: "var(--paper)", width: "100%", justifyContent: "center" }}
          >
            <Plus size={13} /> New Document
          </button>
        </div>

        {/* Document list */}
        <div style={{ flex: 1, padding: "0 8px 16px", overflowY: "auto" }}>
          <div style={{ fontSize: 10, color: "var(--pencil)", fontFamily: "Inter, sans-serif",
            letterSpacing: "0.08em", textTransform: "uppercase", padding: "8px 8px 6px" }}>
            Documents
          </div>
          {documents.length === 0 ? (
            <div style={{ fontSize: 11, color: "var(--pencil)", padding: "8px 8px", fontFamily: "Inter, sans-serif" }}>
              No documents yet. Create your first one!
            </div>
          ) : (
            documents.map(doc => (
              <div
                key={doc.id}
                className={`ig-doc-item ${doc.id === activeDocId ? "active" : ""}`}
                onClick={() => { onSelect(doc.id); onClose(); }}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <div style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                  <div style={{ fontSize: 12, color: "var(--paper)", fontFamily: "Courier Prime, monospace",
                    whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 4 }}>
                    {doc.title}
                  </div>
                  {statusPill(doc.status)}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm("Are you sure you want to delete this document and its entire history?")) {
                      onDeleteDoc(doc.id);
                    }
                  }}
                  className="ig-delete-btn"
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--pencil)",
                    padding: "4px 6px",
                    borderRadius: "3px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transition: "color 0.2s, background 0.2s",
                  }}
                  title="Delete document"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* User footer — only shown in API mode when logged in */}
        {isApiMode && userEmail && (
          <div style={{
            padding: "12px 14px",
            borderTop: "1px solid rgba(255,255,255,0.06)",
            flexShrink: 0,
          }}>
            <div style={{ fontSize: 10, color: "var(--pencil)", fontFamily: "Inter, sans-serif",
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 8 }}>
              {userEmail}
            </div>
            <button
              className="ig-key"
              onClick={onLogout}
              style={{ background: "rgba(166,61,52,0.2)", color: "var(--ribbon)",
                width: "100%", justifyContent: "center", fontSize: 11 }}
            >
              <LogOut size={12} /> Log Out
            </button>
          </div>
        )}
      </aside>
    </>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   NEW DOCUMENT MODAL
───────────────────────────────────────────────────────────────────────── */
function NewDocModal({ onClose, onCreate, isLoading }) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [wordLimit, setWordLimit] = useState("");
  const [writingStyle, setWritingStyle] = useState("general");
  const [error, setError] = useState("");
  const randomPrompt = SAMPLE_PROMPTS[Math.floor(Math.random() * SAMPLE_PROMPTS.length)];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim()) { setError("Title and prompt are required."); return; }
    try {
      const parsedLimit = wordLimit ? parseInt(wordLimit, 10) : null;
      await onCreate(title.trim(), prompt.trim(), parsedLimit, writingStyle);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to create document.");
    }
  };

  return (
    <div className="ig-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="ig-card ig-fade-in ig-modal-card" style={{ width: "min(560px, 92vw)", padding: "28px 30px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <span className="ig-display" style={{ fontSize: 16, color: "var(--ink)" }}>NEW DOCUMENT</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--pencil)" }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label className="ig-display" style={{ display: "block", fontSize: 11, color: "var(--pencil)", marginBottom: 6 }}>
              DOCUMENT TITLE
            </label>
            <input
              className="ig-input"
              placeholder="e.g. Product Brief — Hearth & Heap"
              value={title}
              onChange={e => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          <div className="ig-form-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 14 }}>
            <div>
              <label className="ig-display" style={{ display: "block", fontSize: 11, color: "var(--pencil)", marginBottom: 6 }}>
                WRITING STYLE
              </label>
              <select
                className="ig-input"
                value={writingStyle}
                onChange={e => setWritingStyle(e.target.value)}
                style={{ appearance: "none", backgroundImage: "none" }}
              >
                <option value="general">General Style</option>
                <option value="explanatory">Explanatory Style</option>
                <option value="concise">Concise Style</option>
                <option value="technical">Technical Style</option>
                <option value="academic">Academic Style</option>
              </select>
            </div>

            <div>
              <label className="ig-display" style={{ display: "block", fontSize: 11, color: "var(--pencil)", marginBottom: 6 }}>
                WORD LIMIT
              </label>
              <input
                type="number"
                className="ig-input"
                placeholder="No limit (e.g. 500)"
                value={wordLimit}
                onChange={e => setWordLimit(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginBottom: 6 }}>
            <label className="ig-display" style={{ display: "block", fontSize: 11, color: "var(--pencil)", marginBottom: 6 }}>
              WRITING PROMPT
            </label>
            <textarea
              className="ig-textarea"
              rows={5}
              placeholder={randomPrompt}
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={() => setPrompt(randomPrompt)}
            style={{ background: "none", border: "none", cursor: "pointer",
              fontSize: 11, color: "var(--brass)", fontFamily: "Inter, sans-serif",
              marginBottom: 18, textDecoration: "underline" }}
          >
            Use sample prompt
          </button>

          {error && (
            <div style={{ display: "flex", gap: 6, alignItems: "center",
              background: "#A63D3415", borderRadius: 4, padding: "8px 12px", marginBottom: 14 }}>
              <AlertCircle size={13} color="var(--ribbon)" />
              <span style={{ fontSize: 12, color: "var(--ribbon)", fontFamily: "Inter, sans-serif" }}>{error}</span>
            </div>
          )}

          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button type="button" className="ig-key" onClick={onClose}
              style={{ background: "transparent", color: "var(--ink)", border: "2px solid var(--paper-shadow)" }}>
              Cancel
            </button>
            <button type="submit" className="ig-key"
              style={{ background: "var(--ribbon)", color: "var(--paper)" }}
              disabled={isLoading}>
              {isLoading
                ? <><Loader2 size={13} className="ig-spin" /> Running…</>
                : <><Play size={13} /> Start Pipeline</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   PIPELINE PANEL
───────────────────────────────────────────────────────────────────────── */
function PipelinePanel({ doc, revisions = [], awaitingHuman, onDecision }) {
  const [decisionNote, setDecisionNote] = useState("");
  const [pressed, setPressed] = useState(null);
  const decision = doc?.status === "approved" ? "approved" : null;

  const stageIdx = useMemo(() => {
    if (!doc) return -1;
    if (doc.status === "approved") return 7; // Final Document (index 7)
    if (doc.status === "awaiting_human") return 6; // Human Review (index 6)
    if (doc.status === "planning") {
      const hasPlanner = revisions.some(r => r.stage === "planner");
      return hasPlanner ? 1 : 0; // 0 = Planner, 1 = Search
    }
    if (doc.status === "writing") return 2; // Writer
    if (doc.status === "reviewing") {
      const hasFactChecker = revisions.some(r => r.stage === "reviewer" && r.note?.includes("[Fact Checker]"));
      return hasFactChecker ? 4 : 3; // 3 = Fact Checker, 4 = Reviewer
    }
    return -1;
  }, [doc, revisions]);

  const handleDecision = (choice) => {
    setPressed(choice);
    setTimeout(() => setPressed(null), 200);
    onDecision(choice, decisionNote);
    setDecisionNote("");
  };

  const stageState = (i) => {
    if (doc?.status === "approved" && i === 7) return "done";
    if (stageIdx > i) return "done";
    if (stageIdx === i) return "active";
    return "pending";
  };

  return (
    <div className="ig-card ig-pipeline-card" style={{ padding: "22px 20px", alignSelf: "start", minWidth: 260 }}>
      <div className="ig-display" style={{ fontSize: 12, letterSpacing: "0.1em", color: "var(--ink)", marginBottom: 18 }}>
        WORKFLOW PIPELINE
      </div>

      {STAGES.map((s, i) => {
        const state = stageState(i);
        const Icon = s.icon;
        return (
          <div key={s.key} className="ig-stage-line" style={{ display: "flex", gap: 14, paddingBottom: 24 }}>
            <div style={{
              width: 40, height: 40, borderRadius: "50%",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
              background: state === "done" ? "var(--olive)" : state === "active" ? "var(--ribbon)" : "transparent",
              border: `2px solid ${state === "pending" ? "var(--paper-shadow)" : "transparent"}`,
              color: state === "pending" ? "var(--pencil)" : "var(--paper)",
              transition: "background 0.4s, border-color: 0.4s",
            }}>
              {state === "active"
                ? <Loader2 size={17} className="ig-spin" />
                : <Icon size={17} />}
            </div>
            <div style={{ paddingTop: 5 }}>
              <div className="ig-display" style={{
                fontSize: 13,
                color: state === "pending" ? "var(--pencil)" : "var(--ink)",
                transition: "color 0.3s",
              }}>
                {s.label}
                {state === "active" && <span className="ig-blink" style={{ marginLeft: 2 }}>_</span>}
              </div>
              <div style={{ fontSize: 11, color: "var(--pencil)", marginTop: 2 }}>{s.sub}</div>
            </div>
          </div>
        );
      })}

      {/* Human gate controls */}
      {awaitingHuman && (
        <div className="ig-fade-in" style={{ marginTop: 4 }}>
          <div className="ig-display" style={{ fontSize: 11, color: "var(--brass)", marginBottom: 8 }}>
            YOUR TURN — Add a note (optional):
          </div>
          <textarea
            className="ig-textarea"
            rows={2}
            placeholder="e.g. Shorten the overview section…"
            value={decisionNote}
            onChange={e => setDecisionNote(e.target.value)}
            style={{ marginBottom: 10, fontSize: 12 }}
          />
          <div className="ig-decision-row" style={{ display: "flex", gap: 10 }}>
            <button
              className={`ig-key ${pressed === "approved" ? "pressed" : ""}`}
              style={{ background: "var(--olive)", color: "var(--paper)", flex: 1, justifyContent: "center" }}
              onClick={() => handleDecision("approved")}
            >
              <Stamp size={13} /> Approve
            </button>
            <button
              className={`ig-key ${pressed === "changes" ? "pressed" : ""}`}
              style={{ background: "transparent", color: "var(--ink)", border: "2px solid var(--brass)", flex: 1, justifyContent: "center" }}
              onClick={() => handleDecision("changes")}
            >
              <RotateCcw size={13} /> Request Changes
            </button>
          </div>
        </div>
      )}

      {/* Approved stamp */}
      {decision === "approved" && (
        <div className="ig-display ig-fade-in" style={{
          display: "inline-flex", alignItems: "center", gap: 6, marginTop: 8,
          color: "var(--olive)", border: "2px solid var(--olive)",
          borderRadius: 6, padding: "6px 12px", fontSize: 12,
          transform: "rotate(-2deg)",
        }}>
          <Stamp size={14} /> APPROVED
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   DRAFT PANEL
───────────────────────────────────────────────────────────────────────── */
function DraftPanel({ doc, token }) {
  const content = doc?.current_content || "";
  const shown = useTypedText(content, 6, Boolean(content));
  const isActive = Boolean(content) && shown.length < content.length;

  const handleExport = async () => {
    if (IS_API_MODE && doc?.id) {
      // Fetch PDF with Authorization header, then download as blob
      try {
        const res = await fetch(`${API_BASE}/documents/${doc.id}/export/pdf`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error("Export failed");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${doc.title || "document"}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        alert("PDF export failed: " + err.message);
      }
    } else {
      const win = window.open("", "_blank");
      win.document.write(`
        <html><head><title>${doc?.title || "InkGraph Document"}</title>
        <style>body{font-family:Georgia,serif;max-width:800px;margin:40px auto;line-height:1.6;color:#1a1a1a}
        h1{font-size:28px;border-bottom:2px solid #8C7A4B;padding-bottom:10px}
        h2{font-size:20px;color:#A63D34;margin-top:24px}
        h3{font-size:16px;color:#8C7A4B}
        </style></head><body>
        <pre style="white-space:pre-wrap;font-family:inherit">${content.replace(/</g,"&lt;")}</pre>
        </body></html>`);
      win.print();
    }
  };

  if (!doc) {
    return (
      <div className="ig-card" style={{ padding: "40px 30px", display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", minHeight: 340, textAlign: "center" }}>
        <BookOpen size={40} style={{ color: "var(--paper-shadow)", marginBottom: 16 }} />
        <div className="ig-display" style={{ fontSize: 16, color: "var(--ink)", marginBottom: 8 }}>
          Select a document or create a new one
        </div>
        <div style={{ fontSize: 12, color: "var(--pencil)", fontFamily: "Inter, sans-serif" }}>
          The AI pipeline will generate your document step by step
        </div>
      </div>
    );
  }

  return (
    <div className="ig-card ig-draft-card" style={{ padding: "24px 26px", minHeight: 340, position: "relative" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <div className="ig-display" style={{ fontSize: 11, color: "var(--pencil)", marginBottom: 4 }}>
            {doc.status === "approved" ? "FINAL DOCUMENT" : "CURRENT DRAFT"}
          </div>
          <div className="ig-display" style={{ fontSize: 15, color: "var(--ink)" }}>
            {doc.title}
          </div>
        </div>
        {content && (
          <button
            className="ig-key"
            onClick={handleExport}
            style={{ background: "var(--brass)", color: "var(--paper)", fontSize: 11 }}
          >
            <Download size={12} /> Export PDF
          </button>
        )}
      </div>

      {/* Separator */}
      <div style={{ borderTop: "1px solid var(--paper-line)", marginBottom: 16 }} />

      {/* Content */}
      {!content ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--pencil)", fontSize: 13 }}>
          <Loader2 size={15} className="ig-spin" />
          <span className="ig-mono">Agents are working…</span>
        </div>
      ) : (
        <>
          <pre style={{
            whiteSpace: "pre-wrap",
            fontFamily: "'Courier Prime', monospace",
            fontSize: 13,
            lineHeight: 1.7,
            margin: 0,
            color: "var(--ink)",
            minHeight: 260,
          }}>
            {shown}
            {isActive && <span className="ig-blink">|</span>}
          </pre>
          <div style={{ position: "absolute", bottom: 12, right: 18,
            fontSize: 10, color: "var(--pencil)", fontFamily: "Inter, sans-serif", letterSpacing: "0.05em" }}>
            {doc.review_cycle > 0 ? `REVISION CYCLE ${doc.review_cycle}` : "INITIAL DRAFT"}
          </div>
        </>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   REVISION HISTORY PANEL
───────────────────────────────────────────────────────────────────────── */
function HistoryPanel({ revisions }) {
  const STAGE_COLORS = {
    planner:  "var(--brass)",
    writer:   "var(--ribbon)",
    reviewer: "var(--olive)",
    human:    "#6B7CB5",
    system:   "var(--pencil)",
  };

  return (
    <div className="ig-card" style={{ padding: "18px 22px" }}>
      <div className="ig-display" style={{ fontSize: 11, color: "var(--pencil)", marginBottom: 12, letterSpacing: "0.08em" }}>
        REVISION HISTORY
      </div>
      {revisions.length === 0 ? (
        <div style={{ fontSize: 12, color: "var(--pencil)", fontFamily: "Inter, sans-serif" }}>
          No entries yet. Start a workflow to see history.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {revisions.map((r, idx) => (
            <div key={r.id || idx} className="ig-fade-in" style={{ display: "flex", gap: 10, fontSize: 12 }}>
              <Clock size={12} style={{ marginTop: 3, color: "var(--brass)", flexShrink: 0 }} />
              <div>
                <span className="ig-display" style={{ color: STAGE_COLORS[r.stage] || "var(--ink)", fontSize: 12 }}>
                  {r.stage?.toUpperCase()}
                </span>
                <span style={{ color: "var(--pencil)", fontFamily: "Inter, sans-serif" }}> — {r.note}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   WELCOME SCREEN (no active doc)
───────────────────────────────────────────────────────────────────────── */
function WelcomeScreen({ onNew }) {
  return (
    <div className="ig-welcome-outer" style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", padding: 40 }}>
      <div className="ig-card ig-fade-in ig-welcome-card" style={{ padding: "48px 52px", maxWidth: 520, textAlign: "center" }}>
        <div className="ig-display" style={{ fontSize: 13, color: "var(--pencil)", letterSpacing: "0.1em", marginBottom: 12 }}>
          MULTI-AGENT WRITING DESK
        </div>
        <h2 className="ig-display" style={{ fontSize: 28, color: "var(--ink)", marginBottom: 16, lineHeight: 1.3 }}>
          AI Agents.<br />Your Approval.
        </h2>
        <p style={{ fontSize: 13, color: "var(--pencil)", lineHeight: 1.7,
          fontFamily: "Courier Prime, monospace", marginBottom: 28 }}>
          InkGraph runs a Planner, Search, Writer, Fact-Checker, Reviewer, and Tone Optimizer
          in sequence — then waits for <em>you</em> to approve or request changes.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap", marginBottom: 32 }}>
          {["Planner", "Search", "Writer", "Fact-Checker", "Reviewer", "Tone", "Human"].map((label, i) => (
            <div key={i} style={{ textAlign: "center" }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%",
                background: i < 6 ? "var(--ink)" : "var(--olive)",
                display: "flex", alignItems: "center", justifyContent: "center",
                margin: "0 auto 6px", color: "var(--paper)", fontSize: 10 }}>
                {i + 1}
              </div>
              <div style={{ fontSize: 9, color: "var(--pencil)", fontFamily: "Inter, sans-serif" }}>{label}</div>
            </div>
          ))}
        </div>
        <button
          className="ig-key"
          onClick={onNew}
          style={{ background: "var(--ribbon)", color: "var(--paper)", padding: "14px 32px", fontSize: 13 }}
        >
          <Play size={14} /> Start Your First Document
        </button>
      </div>
    </div>
  );
}


/* ─────────────────────────────────────────────────────────────────────────
   ROOT APP
───────────────────────────────────────────────────────────────────────── */
export default function InkGraphApp() {
  useTypewriterFonts();

  // ── Auth state ──────────────────────────────────────────────────────────
  // undefined = still loading, null = logged out, object = logged in
  const [session, setSession] = useState(undefined);

  // ── App state — ALL hooks declared unconditionally ─────────────────────
  const mock = useMockRunner();
  const [documents, setDocuments]       = useState([]);
  const [activeDocId, setActiveDocId]   = useState(null);
  const [activeDoc, setActiveDoc]       = useState(null);
  const [revisions, setRevisions]       = useState([]);
  const [isNewDocOpen, setIsNewDocOpen] = useState(false);
  const [isCreating, setIsCreating]     = useState(false);
  const [isOnline, setIsOnline]         = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const pollRef = useRef(null);

  const accessToken = session?.access_token || null;
  const userEmail   = session?.user?.email  || null;

  // ── Auth effect ─────────────────────────────────────────────────────────
  useEffect(() => {
    getInitialSession().then(setSession);
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      if (!sess) {
        setDocuments([]);
        setActiveDocId(null);
        setActiveDoc(null);
        setRevisions([]);
        clearInterval(pollRef.current);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // ── Sync mock doc into document list ────────────────────────────────────
  useEffect(() => {
    if (IS_API_MODE || !mock.mockDoc) return;
    setDocuments(prev => {
      const idx = prev.findIndex(d => d.id === mock.mockDoc.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = mock.mockDoc;
        return next;
      }
      return [mock.mockDoc, ...prev];
    });
    if (mock.mockDoc.id === activeDocId) setActiveDoc(mock.mockDoc);
  }, [mock.mockDoc]);

  // ── Sync mock revisions ─────────────────────────────────────────────────
  useEffect(() => {
    if (IS_API_MODE || !mock.mockDoc || mock.mockDoc.id !== activeDocId) return;
    setRevisions(mock.mockRevisions);
  }, [mock.mockRevisions, activeDocId]);

  // ── Load document list (API mode) ───────────────────────────────────────
  useEffect(() => {
    if (!IS_API_MODE || !accessToken) return;
    api.listDocuments(accessToken).then(setDocuments).catch(() => setIsOnline(false));
  }, [accessToken]);

  // ── Poll active document (API mode) ────────────────────────────────────
  useEffect(() => {
    if (!IS_API_MODE || !activeDocId || !accessToken) return;
    clearInterval(pollRef.current);

    const poll = async () => {
      try {
        const [doc, revs] = await Promise.all([
          api.getDocument(accessToken, activeDocId),
          api.getRevisions(accessToken, activeDocId),
        ]);
        setActiveDoc(doc);
        setRevisions(revs);
        setIsOnline(true);
        setDocuments(prev => prev.map(d => d.id === doc.id ? doc : d));
        if (["approved", "archived"].includes(doc.status)) {
          clearInterval(pollRef.current);
        }
      } catch {
        setIsOnline(false);
      }
    };

    poll();
    pollRef.current = setInterval(poll, 2500);
    return () => clearInterval(pollRef.current);
  }, [activeDocId, accessToken]);

  // ── Handlers ────────────────────────────────────────────────────────────
  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
  };

  const handleSelectDoc = (id) => {
    setActiveDocId(id);
    if (IS_API_MODE) {
      setActiveDoc(null);
      setRevisions([]);
    } else {
      const doc = documents.find(d => d.id === id);
      setActiveDoc(doc || null);
      if (mock.mockDoc?.id === id) setRevisions(mock.mockRevisions);
    }
  };

  const handleDeleteDoc = async (id) => {
    try {
      if (IS_API_MODE) {
        await api.deleteDocument(accessToken, id);
      }
      setDocuments(prev => prev.filter(d => d.id !== id));
      if (activeDocId === id) {
        setActiveDocId(null);
        setActiveDoc(null);
        setRevisions([]);
      }
    } catch (err) {
      alert("Failed to delete document: " + err.message);
    }
  };

  const handleCreateDocument = async (title, prompt, wordLimit, writingStyle) => {
    setIsCreating(true);
    try {
      if (IS_API_MODE) {
        const doc = await api.createDocument(accessToken, title, prompt, wordLimit, writingStyle);
        setDocuments(prev => [doc, ...prev]);
        setActiveDocId(doc.id);
        setActiveDoc(doc);
        setRevisions([]);
      } else {
        const id = mock.start(title, prompt, wordLimit, writingStyle);
        setActiveDocId(id);
      }
    } finally {
      setIsCreating(false);
    }
  };

  const handleDecision = async (decision, note) => {
    if (IS_API_MODE) {
      await api.submitDecision(accessToken, activeDocId, decision, note);
    } else {
      mock.decide(decision, note);
    }
  };

  const awaitingHuman = activeDoc?.status === "awaiting_human";

  // ── Conditional renders — ALWAYS after all hooks ────────────────────────

  // 1. Loading screen while session resolves
  if (session === undefined) {
    return (
      <>
        <style>{GLOBAL_CSS}</style>
        <div style={{ height: "100vh", display: "flex", flexDirection: "column",
          alignItems: "center", justifyContent: "center",
          background: "var(--desk-dark)" }}>
          <div className="ig-display" style={{ color: "var(--brass)", fontSize: 15,
            letterSpacing: "0.15em", marginBottom: 20 }}>INKGRAPH</div>
          <div style={{ width: 30, height: 30, border: "3px solid rgba(140,122,75,0.25)",
            borderTopColor: "var(--brass)", borderRadius: "50%",
            animation: "ig-spin 0.8s linear infinite" }} />
        </div>
      </>
    );
  }

  // 2. Auth screen when logged out (API + Supabase mode)
  if (!session && IS_API_MODE && supabase) {
    return <AuthScreen onAuth={setSession} />;
  }

  // 3. Main writing desk
  return (
    <>
      <style>{GLOBAL_CSS}</style>
      <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>

        {/* Mobile hamburger button */}
        <button
          className="ig-hamburger"
          onClick={() => setIsSidebarOpen(prev => !prev)}
          aria-label="Toggle menu"
        >
          {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <Sidebar
          documents={documents}
          activeDocId={activeDocId}
          onSelect={handleSelectDoc}
          onNew={() => setIsNewDocOpen(true)}
          isApiMode={IS_API_MODE}
          isOnline={isOnline}
          userEmail={userEmail}
          onLogout={handleLogout}
          onDeleteDoc={handleDeleteDoc}
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
        />

        <div style={{ flex: 1, overflowY: "auto", background: "var(--desk)",
          display: "flex", flexDirection: "column" }}>

          {/* Top bar */}
          <div className="ig-topbar" style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            padding: "14px 24px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
            flexShrink: 0,
          }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <span className="ig-display" style={{ color: "var(--brass)", fontSize: 13,
                letterSpacing: "0.1em" }}>
                {activeDoc ? activeDoc.title : "INKGRAPH"}
              </span>
              {activeDoc && statusPill(activeDoc.status)}
            </div>
            <span style={{ fontSize: 10, color: "var(--pencil)", fontFamily: "Inter, sans-serif" }}>
              REV. {String(revisions.length).padStart(2, "0")}
            </span>
          </div>

          {/* Body */}
          {!activeDocId ? (
            <WelcomeScreen onNew={() => setIsNewDocOpen(true)} />
          ) : (
            <div className="ig-doc-grid" style={{
              padding: "20px 24px",
              display: "grid",
              gridTemplateColumns: "280px 1fr",
              gap: 20,
              alignItems: "start",
              flex: 1,
            }}>
              <PipelinePanel
                doc={activeDoc}
                revisions={revisions}
                awaitingHuman={awaitingHuman}
                onDecision={handleDecision}
              />
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <DraftPanel doc={activeDoc} token={accessToken} />
                <HistoryPanel revisions={revisions} />
              </div>
            </div>
          )}
        </div>

        {isNewDocOpen && (
          <NewDocModal
            onClose={() => setIsNewDocOpen(false)}
            onCreate={handleCreateDocument}
            isLoading={isCreating}
          />
        )}
      </div>
    </>
  );
}
