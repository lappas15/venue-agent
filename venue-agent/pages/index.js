import { useState } from "react";
import Head from "next/head";

const REQUIREMENTS = {
  budget: "Up to £1,500 venue hire (bar deal also considered)",
  capacity: "80–120 people",
  vibe: "Upmarket, not a club — gallery, arts space, bar with character",
  zones: "Zone 1–2 London",
  nights: "Thursday, Friday, or Saturday",
  needs: "Dance floor or clearable space, live band permitted, good acoustics",
};

const SEED_VENUES = [
  { name: "Rich Mix", area: "Shoreditch", zone: "Zone 1", type: "Arts centre", notes: "Flexible spaces, cultural events, not a club. Known for live music and arts programming." },
  { name: "EartH Hackney", area: "Hackney", zone: "Zone 2", type: "Arts venue", notes: "Multiple room sizes, beautiful interiors, bar deal possible on quieter nights." },
  { name: "The Pickle Factory", area: "Bethnal Green", zone: "Zone 2", type: "Event space", notes: "Intimate, upmarket feel, often works with independent promoters." },
  { name: "Colour Factory", area: "Hackney Wick", zone: "Zone 2", type: "Event space", notes: "Multiple rooms, flexible hire, independent promoter friendly." },
  { name: "Corsica Studios", area: "Elephant & Castle", zone: "Zone 1", type: "Arts/Event", notes: "Bar deal model, arts-adjacent, not purely club-coded." },
  { name: "Oranj", area: "Elephant & Castle", zone: "Zone 1", type: "Bar/Event", notes: "Already on wishlist. Dance-forward, bar-revenue model." },
  { name: "NT's Loft", area: "Central London", zone: "Zone 1–2", type: "Private hire", notes: "On wishlist. Contact form available. Upmarket private event space." },
  { name: "Mele e Pere", area: "Soho", zone: "Zone 1", type: "Restaurant-bar", notes: "Basement space, could negotiate private hire with bar take." },
  { name: "Oval Space", area: "Bethnal Green", zone: "Zone 2", type: "Event space", notes: "Warehouse aesthetic, bar deal possible for off-peak nights." },
  { name: "The Laundry", area: "Hackney", zone: "Zone 2", type: "Bar/Event", notes: "Upmarket bar, clearable space, strong arts community links." },
  { name: "Netil360", area: "London Fields", zone: "Zone 2", type: "Rooftop/Event", notes: "Outdoor and indoor options, distinctive venue, bar-revenue model." },
  { name: "Studio Voltaire", area: "Clapham", zone: "Zone 2", type: "Arts space", notes: "Gallery + event space, good acoustics, community-facing events." },
];

const EMAIL_TEMPLATE = (venueName, contactName) => `Subject: Venue Enquiry – Live Music & Dance Event (Thu/Fri/Sat, ~100 guests)

Hi ${contactName || "there"},

I hope this finds you well. I'm reaching out about potentially hosting a live music and dance event at ${venueName} later this year.

Here's a quick overview:

• Event type: Live band dance night (upmarket, not a club night — think sophisticated social dancing with a live Afrobeats/Latin/soul band)
• Expected attendance: 80–120 guests (ticketed)
• Date: Thursday, Friday, or Saturday — flexible on exact date, targeting Autumn 2026
• Duration: ~5–6 hours (including setup)
• Band: 3 x 40-minute live sets

We're a small independent team organising this for the first time, with a dedicated community of dancers and music lovers in London. The event would be ticketed (£15–20), fully organised on our side, and we'd bring a crowd who will be buying drinks throughout the evening.

We're ideally looking for a flat hire arrangement up to £1,500, or — if it works better for you — a bar-revenue model where you retain bar takings in lieu of hire fees.

Could you let us know if ${venueName} might be available for this kind of event, and what your typical terms look like? We're happy to jump on a quick call too.

Many thanks,
[Your name]
[Phone number]`;

const STATUS_COLORS = {
  "Not contacted": "#555",
  "Enquiry sent": "#b8860b",
  "Responded": "#2e7d32",
  "Not suitable": "#8b0000",
  "Follow up needed": "#1565c0",
};
const STATUS_OPTIONS = Object.keys(STATUS_COLORS);

function scoreVenue(v) {
  let s = 0;
  if (v.zone?.includes("Zone 1") || v.zone?.includes("Zone 2")) s += 2;
  if (["bar", "revenue", "bar deal", "bar-revenue", "bar take"].some(k => v.notes?.toLowerCase().includes(k))) s += 3;
  if (["not a club", "not purely club", "arts", "gallery", "restaurant", "bar/event"].some(k => (v.notes + v.type).toLowerCase().includes(k))) s += 2;
  s += 2;
  s += 1;
  return Math.min(10, Math.round((s / 10) * 10));
}

export default function VenueAgent() {
  const [venues, setVenues] = useState(() =>
    SEED_VENUES.map(v => ({ ...v, score: scoreVenue(v), status: "Not contacted", userNotes: "", emailCopied: false }))
      .sort((a, b) => b.score - a.score)
  );
  const [searching, setSearching] = useState(false);
  const [searchLog, setSearchLog] = useState([]);
  const [activeEmail, setActiveEmail] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All");
  const [emailView, setEmailView] = useState(false);
  const [templateVenue, setTemplateVenue] = useState("");
  const [templateContact, setTemplateContact] = useState("");
  const [templateCopied, setTemplateCopied] = useState(false);

  const log = (msg) => setSearchLog(prev => [...prev, { msg, time: new Date().toLocaleTimeString() }]);

  const runSearch = async () => {
    setSearching(true);
    setSearchLog([]);
    log("Initialising venue search agent…");

    const queries = [
      "event space hire London Zone 1 2 live music dance bar deal",
      "arts venue private hire London Zone 1 Zone 2 band acoustic upmarket",
      "upmarket bar basement event space London Shoreditch Hackney Brixton private hire",
      "independent promoter venue London affordable hire live band",
    ];

    const existingNames = venues.map(v => v.name);

    for (const q of queries) {
      log(`Searching: "${q}"`);
      try {
        const res = await fetch("/api/claude", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 1000,
            tools: [{ type: "web_search_20250305", name: "web_search" }],
            system: `You are a venue researcher for a live music dance event in London.
Find event spaces in Zone 1-2 London that: are NOT clubs, are upmarket/arts/bar spaces, allow live bands, capacity 80-120, and might offer bar-deal arrangements (no flat hire fee or low hire up to £1,500).
Return ONLY a JSON array of new venues not already in this list: ${existingNames.join(", ")}.
Each object: {name, area, zone, type, notes, website}. Max 3 venues. No preamble, no markdown fences, only raw JSON array.`,
            messages: [{ role: "user", content: q }],
          }),
        });

        const data = await res.json();
        const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");

        try {
          const clean = text.replace(/```json|```/g, "").trim();
          const found = JSON.parse(clean);
          if (Array.isArray(found) && found.length > 0) {
            setVenues(prev => {
              const existing = new Set(prev.map(v => v.name.toLowerCase()));
              const newOnes = found
                .filter(v => v.name && !existing.has(v.name.toLowerCase()))
                .map(v => ({ ...v, score: scoreVenue(v), status: "Not contacted", userNotes: "", emailCopied: false, isNew: true }));
              if (newOnes.length > 0) {
                log(`Found ${newOnes.length} new venue(s): ${newOnes.map(v => v.name).join(", ")}`);
                return [...prev, ...newOnes].sort((a, b) => b.score - a.score);
              }
              return prev;
            });
          }
        } catch {
          log("No new venues extracted from this pass.");
        }

        await new Promise(r => setTimeout(r, 700));
      } catch (err) {
        log(`Error: ${err.message}`);
      }
    }

    log("Search complete ✓");
    setSearching(false);
  };

  const updateVenue = (name, field, value) => {
    setVenues(prev => prev.map(v => v.name === name ? { ...v, [field]: value } : v));
  };

  const copyEmail = (venue) => {
    navigator.clipboard.writeText(EMAIL_TEMPLATE(venue.name, ""));
    updateVenue(venue.name, "emailCopied", true);
    setTimeout(() => updateVenue(venue.name, "emailCopied", false), 2000);
  };

  const filtered = filterStatus === "All" ? venues : venues.filter(v => v.status === filterStatus);
  const stats = {
    total: venues.length,
    contacted: venues.filter(v => v.status === "Enquiry sent").length,
    responded: venues.filter(v => v.status === "Responded").length,
  };

  return (
    <>
      <Head>
        <title>Venue Agent · Aliyah Dance Event</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div style={{ minHeight: "100vh", background: "#0a0a0a" }}>
        {/* Header */}
        <div style={{ borderBottom: "1px solid #1a1a1a", padding: "24px 28px 18px", position: "sticky", top: 0, background: "#0a0a0a", zIndex: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
            <div>
              <div style={{ fontSize: 10, letterSpacing: "0.2em", color: "#555", textTransform: "uppercase", marginBottom: 5 }}>Aliyah Dance Event · 2026</div>
              <h1 style={{ margin: 0, fontSize: 22, fontWeight: 400, color: "#f5efe8", letterSpacing: "-0.02em" }}>🏛 Venue Outreach Agent</h1>
            </div>
            <div style={{ display: "flex", gap: 0 }}>
              {[["Venues", stats.total, "#c8a96e"], ["Contacted", stats.contacted, "#b8860b"], ["Responded", stats.responded, "#2e7d32"]].map(([label, val, color]) => (
                <div key={label} style={{ textAlign: "center", padding: "0 14px", borderLeft: "1px solid #1e1e1e" }}>
                  <div style={{ fontSize: 20, fontWeight: 400, color, lineHeight: 1 }}>{val}</div>
                  <div style={{ fontSize: 9, color: "#555", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 14, display: "flex", gap: 6, flexWrap: "wrap" }}>
            {Object.entries(REQUIREMENTS).map(([k, v]) => (
              <span key={k} style={{ fontSize: 10, padding: "3px 9px", border: "1px solid #1e1e1e", borderRadius: 2, color: "#666", background: "#0d0d0d" }}>
                <span style={{ color: "#444", marginRight: 4 }}>{k}:</span>{v}
              </span>
            ))}
          </div>
        </div>

        {/* Controls */}
        <div style={{ padding: "14px 28px", display: "flex", gap: 10, alignItems: "center", borderBottom: "1px solid #141414", flexWrap: "wrap" }}>
          <button onClick={runSearch} disabled={searching} style={{
            background: searching ? "#141414" : "#c8a96e", color: searching ? "#444" : "#0a0a0a",
            border: "none", padding: "8px 18px", fontFamily: "Georgia, serif", fontSize: 12,
            cursor: searching ? "not-allowed" : "pointer", borderRadius: 2, fontWeight: 700, letterSpacing: "0.04em",
          }}>
            {searching ? "⟳  Searching…" : "⚡  Run AI Search"}
          </button>

          <div style={{ display: "flex", gap: 3 }}>
            {["All", ...STATUS_OPTIONS].map(s => (
              <button key={s} onClick={() => setFilterStatus(s)} style={{
                background: filterStatus === s ? "#181818" : "transparent",
                color: filterStatus === s ? "#e8e0d4" : "#444",
                border: filterStatus === s ? "1px solid #2a2a2a" : "1px solid transparent",
                padding: "4px 10px", fontFamily: "Georgia, serif", fontSize: 10,
                cursor: "pointer", borderRadius: 2, letterSpacing: "0.04em",
              }}>{s}</button>
            ))}
          </div>

          <button onClick={() => setEmailView(v => !v)} style={{
            marginLeft: "auto", background: "transparent", color: "#555",
            border: "1px solid #1e1e1e", padding: "4px 12px", fontFamily: "Georgia, serif",
            fontSize: 10, cursor: "pointer", borderRadius: 2,
          }}>
            {emailView ? "← Board" : "📧 Email Template"}
          </button>
        </div>

        {/* Log */}
        {searchLog.length > 0 && (
          <div style={{ margin: "12px 28px", background: "#0d0d0d", border: "1px solid #181818", borderRadius: 3, padding: "10px 14px", maxHeight: 100, overflowY: "auto" }}>
            {searchLog.map((l, i) => (
              <div key={i} style={{ fontSize: 10, fontFamily: "monospace", lineHeight: 1.9, color: i === searchLog.length - 1 ? "#c8a96e" : "#444" }}>
                <span style={{ color: "#2a2a2a", marginRight: 8 }}>{l.time}</span>{l.msg}
              </div>
            ))}
          </div>
        )}

        {/* Content */}
        <div style={{ padding: "18px 28px" }}>
          {emailView ? (
            <div style={{ maxWidth: 660 }}>
              <h2 style={{ fontSize: 14, fontWeight: 400, color: "#c8a96e", marginBottom: 14 }}>Email Template Editor</h2>
              <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
                {[["Venue name", templateVenue, setTemplateVenue], ["Contact name (optional)", templateContact, setTemplateContact]].map(([ph, val, set]) => (
                  <input key={ph} value={val} onChange={e => set(e.target.value)} placeholder={ph} style={{
                    flex: 1, background: "#0d0d0d", border: "1px solid #1e1e1e", color: "#e8e0d4",
                    padding: "7px 10px", fontFamily: "Georgia, serif", fontSize: 11, borderRadius: 2,
                  }} />
                ))}
              </div>
              <div style={{ background: "#0d0d0d", border: "1px solid #1a1a1a", borderRadius: 3, padding: 18, marginBottom: 10 }}>
                <pre style={{ fontFamily: "Georgia, serif", fontSize: 11, lineHeight: 1.9, color: "#bbb", whiteSpace: "pre-wrap", margin: 0 }}>
                  {EMAIL_TEMPLATE(templateVenue || "the venue", templateContact)}
                </pre>
              </div>
              <button onClick={() => {
                navigator.clipboard.writeText(EMAIL_TEMPLATE(templateVenue || "the venue", templateContact));
                setTemplateCopied(true);
                setTimeout(() => setTemplateCopied(false), 2000);
              }} style={{
                background: templateCopied ? "#1a2a1a" : "#c8a96e", color: templateCopied ? "#2e7d32" : "#0a0a0a",
                border: "none", padding: "8px 20px", fontFamily: "Georgia, serif", fontSize: 12,
                cursor: "pointer", borderRadius: 2, fontWeight: 700, transition: "all 0.2s",
              }}>
                {templateCopied ? "✓ Copied!" : "Copy Email"}
              </button>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 10 }}>
              {filtered.map(venue => (
                <div key={venue.name} style={{
                  background: "#0d0d0d", border: `1px solid ${venue.isNew ? "#c8a96e22" : "#161616"}`,
                  borderRadius: 3, padding: "14px 16px", position: "relative",
                }}>
                  {venue.isNew && (
                    <span style={{ position: "absolute", top: 10, right: 10, fontSize: 8, letterSpacing: "0.15em", color: "#c8a96e", background: "#c8a96e15", padding: "2px 6px", borderRadius: 1, textTransform: "uppercase" }}>New</span>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 14, color: "#f0e8dc", marginBottom: 2 }}>{venue.name}</div>
                      <div style={{ fontSize: 10, color: "#444" }}>{venue.area} · {venue.zone} · {venue.type}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 17, fontWeight: 700, color: venue.score >= 8 ? "#2e7d32" : venue.score >= 6 ? "#b8860b" : "#555", lineHeight: 1 }}>{venue.score}</div>
                      <div style={{ fontSize: 8, color: "#333" }}>/10</div>
                    </div>
                  </div>

                  <div style={{ fontSize: 11, color: "#666", lineHeight: 1.6, marginBottom: 10 }}>{venue.notes}</div>

                  <select value={venue.status} onChange={e => updateVenue(venue.name, "status", e.target.value)} style={{
                    width: "100%", background: "#0a0a0a", color: STATUS_COLORS[venue.status] || "#888",
                    border: "1px solid #1e1e1e", padding: "4px 7px", fontSize: 10,
                    fontFamily: "Georgia, serif", borderRadius: 2, cursor: "pointer", marginBottom: 8,
                  }}>
                    {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>

                  <textarea value={venue.userNotes} onChange={e => updateVenue(venue.name, "userNotes", e.target.value)}
                    placeholder="Contact name, price quote, notes…"
                    style={{
                      width: "100%", background: "#080808", border: "1px solid #161616", color: "#777",
                      fontSize: 10, fontFamily: "Georgia, serif", padding: "5px 7px",
                      borderRadius: 2, resize: "vertical", minHeight: 38, boxSizing: "border-box",
                      lineHeight: 1.6, marginBottom: 8,
                    }}
                  />

                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => setActiveEmail(venue)} style={{
                      flex: 1, background: "transparent", border: "1px solid #1e1e1e",
                      color: "#777", padding: "5px", fontSize: 10, fontFamily: "Georgia, serif", cursor: "pointer", borderRadius: 2,
                    }}>Preview Email</button>
                    <button onClick={() => copyEmail(venue)} style={{
                      flex: 1, background: venue.emailCopied ? "#0f1f0f" : "#141414",
                      border: `1px solid ${venue.emailCopied ? "#2e7d32" : "#1e1e1e"}`,
                      color: venue.emailCopied ? "#2e7d32" : "#c8a96e",
                      padding: "5px", fontSize: 10, fontFamily: "Georgia, serif", cursor: "pointer", borderRadius: 2, transition: "all 0.2s",
                    }}>{venue.emailCopied ? "✓ Copied!" : "Copy Email"}</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Email modal */}
      {activeEmail && (
        <div onClick={() => setActiveEmail(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", zIndex: 100,
          display: "flex", alignItems: "center", justifyContent: "center", padding: 28,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: "#0d0d0d", border: "1px solid #222", borderRadius: 4,
            padding: 24, maxWidth: 620, width: "100%", maxHeight: "80vh", overflowY: "auto",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 13, fontWeight: 400, color: "#c8a96e" }}>Enquiry — {activeEmail.name}</h3>
              <button onClick={() => setActiveEmail(null)} style={{ background: "none", border: "none", color: "#444", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>
            </div>
            <pre style={{ fontFamily: "Georgia, serif", fontSize: 11, lineHeight: 1.9, color: "#bbb", whiteSpace: "pre-wrap", margin: 0 }}>
              {EMAIL_TEMPLATE(activeEmail.name, "")}
            </pre>
            <button onClick={() => { navigator.clipboard.writeText(EMAIL_TEMPLATE(activeEmail.name, "")); setActiveEmail(null); }} style={{
              marginTop: 14, background: "#c8a96e", color: "#0a0a0a", border: "none",
              padding: "7px 18px", fontFamily: "Georgia, serif", fontSize: 11, cursor: "pointer", borderRadius: 2, fontWeight: 700,
            }}>Copy & Close</button>
          </div>
        </div>
      )}
    </>
  );
}
