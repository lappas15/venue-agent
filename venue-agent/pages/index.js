import { useState } from "react";
import Head from "next/head";

const REQUIREMENTS = {
  Budget: "Up to £1,500 hire (bar deal considered)",
  Capacity: "80–120 people",
  Vibe: "Upmarket, not a club",
  Location: "Zone 1–2 London",
  Nights: "Thursday, Friday or Saturday",
  Needs: "Clearable space, live band OK, good acoustics",
};

const SEED_VENUES = [
  { name: "Rich Mix", area: "Shoreditch", zone: "Zone 1", type: "Arts centre", notes: "Flexible spaces, cultural programming, not a club. Well-known for live music events." },
  { name: "EartH Hackney", area: "Hackney", zone: "Zone 2", type: "Arts venue", notes: "Beautiful interiors, multiple room sizes. Bar deal possible on quieter nights." },
  { name: "The Pickle Factory", area: "Bethnal Green", zone: "Zone 2", type: "Event space", notes: "Intimate and upmarket. Works regularly with independent promoters." },
  { name: "Colour Factory", area: "Hackney Wick", zone: "Zone 2", type: "Event space", notes: "Multiple rooms, flexible hire terms, independent promoter friendly." },
  { name: "Corsica Studios", area: "Elephant & Castle", zone: "Zone 1", type: "Arts/Event", notes: "Bar deal model, arts-adjacent. Not purely club-coded." },
  { name: "Oranj", area: "Elephant & Castle", zone: "Zone 1", type: "Bar/Event", notes: "On wishlist. Dance-forward venue with bar-revenue model." },
  { name: "NT's Loft", area: "Central London", zone: "Zone 1–2", type: "Private hire", notes: "On wishlist. Upmarket private event space with contact form." },
  { name: "Mele e Pere", area: "Soho", zone: "Zone 1", type: "Restaurant-bar", notes: "Basement space. Could negotiate private hire with bar take." },
  { name: "Oval Space", area: "Bethnal Green", zone: "Zone 2", type: "Event space", notes: "Warehouse aesthetic. Bar deal possible for off-peak nights." },
  { name: "The Laundry", area: "Hackney", zone: "Zone 2", type: "Bar/Event", notes: "Upmarket bar with clearable space. Strong arts community links." },
  { name: "Netil360", area: "London Fields", zone: "Zone 2", type: "Rooftop/Event", notes: "Distinctive indoor/outdoor options. Bar-revenue model." },
  { name: "Studio Voltaire", area: "Clapham", zone: "Zone 2", type: "Arts space", notes: "Gallery plus event space. Good acoustics, community-facing." },
];

const EMAIL_TEMPLATE = (venueName, contactName) => `Subject: Venue Enquiry – Live Music & Dance Event (Thu/Fri/Sat, ~100 guests)

Hi ${contactName || "there"},

I hope this finds you well. I'm reaching out about potentially hosting a live music and dance event at ${venueName} later this year.

A quick overview of what we have in mind:

• Event type: Live band dance night — upmarket, not a club night. Think sophisticated social dancing with a live Afrobeats/Latin/soul band and a well-dressed crowd
• Expected attendance: 80–120 guests (ticketed)
• Date: Thursday, Friday, or Saturday — flexible on exact date, targeting Autumn 2026
• Duration: approximately 5–6 hours including setup
• Band: 3 x 40-minute live sets

We're a small independent team organising this for the first time, with a dedicated community of dancers and music lovers across London. The event will be ticketed at £15–20, fully organised on our side, and we'll bring a crowd who will be buying drinks throughout the evening.

We're ideally looking for a flat hire arrangement up to £1,500, or — if it works better for you — a bar-revenue model where you retain bar takings in lieu of a hire fee.

Would ${venueName} be available for this kind of event, and what do your typical terms look like? We'd love to jump on a quick call if easier.

Many thanks,
[Your name]
[Phone number]`;

const STATUS_OPTIONS = ["Not contacted", "Enquiry sent", "Responded", "Follow up needed", "Not suitable"];

const STATUS_STYLES = {
  "Not contacted":    { bg: "#f0ede8", color: "#999" },
  "Enquiry sent":     { bg: "#fef9ec", color: "#92660a" },
  "Responded":        { bg: "#f0f7f1", color: "#2d6a3f" },
  "Follow up needed": { bg: "#eef3fb", color: "#2d4fa0" },
  "Not suitable":     { bg: "#fdf0f0", color: "#a02d2d" },
};

function scoreVenue(v) {
  let s = 0;
  if (v.zone?.includes("Zone 1") || v.zone?.includes("Zone 2")) s += 2;
  if (["bar", "revenue", "bar deal", "bar-revenue", "bar take"].some(k => v.notes?.toLowerCase().includes(k))) s += 3;
  if (["not a club", "not purely club", "arts", "gallery", "restaurant", "bar/event"].some(k => (v.notes + v.type).toLowerCase().includes(k))) s += 2;
  s += 3;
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
    log("Starting venue search…");

    const queries = [
      "event space hire London Zone 1 2 live music dance bar deal",
      "arts venue private hire London Zone 1 Zone 2 band acoustic upmarket",
      "upmarket bar basement event space London Shoreditch Hackney private hire",
      "independent promoter venue London affordable hire live band Zone 2",
      "private hire venue London Thursday Friday live band dance",
      "gallery space event hire London Dalston Peckham Brixton",
      "supper club private dining event space London Zone 1 Zone 2",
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
Find event spaces in Zone 1-2 London that: are NOT clubs, are upmarket/arts/bar spaces, allow live bands, capacity 80-120, hire up to £1,500 or bar-deal.
Return ONLY a JSON array of venues not already in: ${existingNames.join(", ")}.
Each object: {name, area, zone, type, notes}. Max 8 venues. No preamble, no markdown, only raw JSON array.`,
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
                log(`Found ${newOnes.length} new: ${newOnes.map(v => v.name).join(", ")}`);
                return [...prev, ...newOnes].sort((a, b) => b.score - a.score);
              }
              return prev;
            });
          }
        } catch { log("No new venues in this pass."); }

        await new Promise(r => setTimeout(r, 600));
      } catch (err) { log(`Error: ${err.message}`); }
    }

    log("Search complete ✓");
    setSearching(false);
  };

  const updateVenue = (name, field, value) =>
    setVenues(prev => prev.map(v => v.name === name ? { ...v, [field]: value } : v));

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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <style>{`
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { background: #faf8f5; font-family: 'DM Sans', sans-serif; color: #1a1a1a; }
          input, textarea, select { font-family: 'DM Sans', sans-serif; }
          textarea { resize: vertical; }
          ::selection { background: #e8d5c4; }
          ::-webkit-scrollbar { width: 4px; }
          ::-webkit-scrollbar-thumb { background: #d4cdc4; border-radius: 2px; }
        `}</style>
      </Head>

      <div style={{ minHeight: "100vh", background: "#faf8f5" }}>

        {/* Header */}
        <div style={{
          background: "#fff",
          borderBottom: "1px solid #ede8e1",
          padding: "20px 32px",
          position: "sticky", top: 0, zIndex: 10,
        }}>
          <div style={{ maxWidth: 1200, margin: "0 auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
              <div>
                <div style={{ fontSize: 10, letterSpacing: "0.18em", color: "#b0a898", textTransform: "uppercase", marginBottom: 4, fontFamily: "'DM Sans', sans-serif", fontWeight: 500 }}>
                  Aliyah Dance Event · 2026
                </div>
                <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 24, fontWeight: 400, color: "#1a1a1a", letterSpacing: "-0.01em" }}>
                  Venue Outreach
                </h1>
              </div>

              <div style={{ display: "flex", gap: 24 }}>
                {[["Total", stats.total, "#c97d4e"], ["Contacted", stats.contacted, "#92660a"], ["Responded", stats.responded, "#2d6a3f"]].map(([label, val, color]) => (
                  <div key={label} style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 26, fontWeight: 300, color, fontFamily: "'Playfair Display', serif", lineHeight: 1 }}>{val}</div>
                    <div style={{ fontSize: 10, color: "#b0a898", letterSpacing: "0.1em", textTransform: "uppercase", marginTop: 3 }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Requirements pills */}
            <div style={{ marginTop: 14, display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(REQUIREMENTS).map(([k, v]) => (
                <span key={k} style={{
                  fontSize: 11, padding: "4px 10px", borderRadius: 20,
                  background: "#f5f1ec", color: "#6b5e52", border: "1px solid #e8e0d6",
                }}>
                  <span style={{ color: "#b0a898", marginRight: 4 }}>{k}:</span>{v}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Controls bar */}
        <div style={{
          background: "#fff",
          borderBottom: "1px solid #ede8e1",
          padding: "12px 32px",
        }}>
          <div style={{ maxWidth: 1200, margin: "0 auto", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button onClick={runSearch} disabled={searching} style={{
              background: searching ? "#f5f1ec" : "#c97d4e",
              color: searching ? "#b0a898" : "#fff",
              border: "none", padding: "9px 20px", borderRadius: 6,
              fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 500,
              cursor: searching ? "not-allowed" : "pointer",
              transition: "all 0.15s",
            }}>
              {searching ? "⟳  Searching…" : "⚡  Run AI Search"}
            </button>

            <div style={{ display: "flex", gap: 2, background: "#f5f1ec", borderRadius: 6, padding: 3 }}>
              {["All", ...STATUS_OPTIONS].map(s => (
                <button key={s} onClick={() => setFilterStatus(s)} style={{
                  background: filterStatus === s ? "#fff" : "transparent",
                  color: filterStatus === s ? "#1a1a1a" : "#999",
                  border: "none", padding: "5px 12px", borderRadius: 4,
                  fontFamily: "'DM Sans', sans-serif", fontSize: 11, fontWeight: 500,
                  cursor: "pointer",
                  boxShadow: filterStatus === s ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                  transition: "all 0.1s",
                }}>{s}</button>
              ))}
            </div>

            <button onClick={() => setEmailView(v => !v)} style={{
              marginLeft: "auto", background: "transparent",
              color: emailView ? "#c97d4e" : "#999",
              border: `1px solid ${emailView ? "#c97d4e" : "#ddd"}`,
              padding: "7px 16px", borderRadius: 6,
              fontFamily: "'DM Sans', sans-serif", fontSize: 12, fontWeight: 500,
              cursor: "pointer", transition: "all 0.15s",
            }}>
              {emailView ? "← Back to Board" : "📧  Email Template"}
            </button>
          </div>
        </div>

        {/* Search log */}
        {searchLog.length > 0 && (
          <div style={{ maxWidth: 1200, margin: "12px auto", padding: "0 32px" }}>
            <div style={{
              background: "#fff", border: "1px solid #ede8e1", borderRadius: 8,
              padding: "10px 16px", maxHeight: 90, overflowY: "auto",
            }}>
              {searchLog.map((l, i) => (
                <div key={i} style={{ fontSize: 11, lineHeight: 1.9, color: i === searchLog.length - 1 ? "#c97d4e" : "#b0a898" }}>
                  <span style={{ color: "#d4cdc4", marginRight: 8 }}>{l.time}</span>{l.msg}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main content */}
        <div style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 32px 40px" }}>
          {emailView ? (
            <EmailTemplateView
              templateVenue={templateVenue} setTemplateVenue={setTemplateVenue}
              templateContact={templateContact} setTemplateContact={setTemplateContact}
              templateCopied={templateCopied} setTemplateCopied={setTemplateCopied}
            />
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
              {filtered.map(venue => (
                <VenueCard
                  key={venue.name}
                  venue={venue}
                  onUpdate={updateVenue}
                  onCopyEmail={copyEmail}
                  onPreviewEmail={() => setActiveEmail(venue)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Email modal */}
      {activeEmail && (
        <div onClick={() => setActiveEmail(null)} style={{
          position: "fixed", inset: 0, background: "rgba(26,26,26,0.5)",
          backdropFilter: "blur(4px)", zIndex: 100,
          display: "flex", alignItems: "center", justifyContent: "center", padding: 24,
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: "#fff", borderRadius: 12, padding: 28,
            maxWidth: 620, width: "100%", maxHeight: "82vh", overflowY: "auto",
            boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 16, fontWeight: 400, color: "#1a1a1a" }}>
                Enquiry — {activeEmail.name}
              </h3>
              <button onClick={() => setActiveEmail(null)} style={{
                background: "#f5f1ec", border: "none", borderRadius: "50%",
                width: 28, height: 28, cursor: "pointer", fontSize: 14, color: "#666",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>×</button>
            </div>
            <pre style={{
              fontFamily: "'DM Sans', sans-serif", fontSize: 12,
              lineHeight: 1.85, color: "#444", whiteSpace: "pre-wrap", margin: 0,
              background: "#faf8f5", borderRadius: 8, padding: 16,
            }}>
              {EMAIL_TEMPLATE(activeEmail.name, "")}
            </pre>
            <button onClick={() => { navigator.clipboard.writeText(EMAIL_TEMPLATE(activeEmail.name, "")); setActiveEmail(null); }} style={{
              marginTop: 16, background: "#c97d4e", color: "#fff",
              border: "none", padding: "10px 22px", borderRadius: 6,
              fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 500,
              cursor: "pointer",
            }}>Copy & Close</button>
          </div>
        </div>
      )}
    </>
  );
}

function VenueCard({ venue, onUpdate, onCopyEmail, onPreviewEmail }) {
  const scoreColor = venue.score >= 8 ? "#2d6a3f" : venue.score >= 6 ? "#92660a" : "#b0a898";
  const statusStyle = STATUS_STYLES[venue.status] || {};

  return (
    <div style={{
      background: "#fff",
      border: venue.isNew ? "1.5px solid #c97d4e" : "1px solid #ede8e1",
      borderRadius: 10,
      padding: "16px 18px",
      position: "relative",
      transition: "box-shadow 0.15s",
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.07)"}
      onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
    >
      {venue.isNew && (
        <span style={{
          position: "absolute", top: -1, right: 14,
          background: "#c97d4e", color: "#fff",
          fontSize: 9, letterSpacing: "0.12em", textTransform: "uppercase",
          padding: "2px 8px", borderRadius: "0 0 6px 6px", fontWeight: 600,
        }}>New</span>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
        <div style={{ flex: 1, paddingRight: 12 }}>
          <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 15, color: "#1a1a1a", marginBottom: 2 }}>
            {venue.name}
          </div>
          <div style={{ fontSize: 11, color: "#b0a898", fontWeight: 400 }}>
            {venue.area} · {venue.zone} · {venue.type}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 300, color: scoreColor, fontFamily: "'Playfair Display', serif", lineHeight: 1 }}>{venue.score}</div>
          <div style={{ fontSize: 9, color: "#ccc" }}>/10</div>
        </div>
      </div>

      <p style={{ fontSize: 12, color: "#7a6e65", lineHeight: 1.65, marginBottom: 12 }}>{venue.notes}</p>

      {/* Status */}
      <select value={venue.status} onChange={e => onUpdate(venue.name, "status", e.target.value)} style={{
        width: "100%", padding: "6px 10px", borderRadius: 6, marginBottom: 8,
        border: "1px solid #ede8e1",
        background: statusStyle.bg || "#f5f1ec",
        color: statusStyle.color || "#666",
        fontSize: 11, fontWeight: 500, cursor: "pointer",
        appearance: "none", WebkitAppearance: "none",
      }}>
        {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
      </select>

      {/* Notes */}
      <textarea
        value={venue.userNotes}
        onChange={e => onUpdate(venue.name, "userNotes", e.target.value)}
        placeholder="Contact name, price quoted, call notes…"
        style={{
          width: "100%", background: "#faf8f5", border: "1px solid #ede8e1",
          color: "#555", fontSize: 11, padding: "7px 10px",
          borderRadius: 6, minHeight: 44, lineHeight: 1.65, marginBottom: 10,
        }}
      />

      {/* Actions */}
      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={onPreviewEmail} style={{
          flex: 1, background: "#f5f1ec", border: "none",
          color: "#7a6e65", padding: "7px", fontSize: 11, fontWeight: 500,
          borderRadius: 6, cursor: "pointer",
        }}>Preview Email</button>
        <button onClick={() => onCopyEmail(venue)} style={{
          flex: 1,
          background: venue.emailCopied ? "#f0f7f1" : "#fff",
          border: `1px solid ${venue.emailCopied ? "#2d6a3f" : "#ede8e1"}`,
          color: venue.emailCopied ? "#2d6a3f" : "#c97d4e",
          padding: "7px", fontSize: 11, fontWeight: 500,
          borderRadius: 6, cursor: "pointer", transition: "all 0.15s",
        }}>{venue.emailCopied ? "✓ Copied!" : "Copy Email"}</button>
      </div>
    </div>
  );
}

function EmailTemplateView({ templateVenue, setTemplateVenue, templateContact, setTemplateContact, templateCopied, setTemplateCopied }) {
  const email = EMAIL_TEMPLATE(templateVenue || "the venue", templateContact);
  const inputStyle = {
    background: "#fff", border: "1px solid #ede8e1", color: "#1a1a1a",
    padding: "9px 12px", borderRadius: 6, fontSize: 13, flex: 1,
    fontFamily: "'DM Sans', sans-serif",
    outline: "none",
  };

  return (
    <div style={{ maxWidth: 680 }}>
      <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 400, color: "#1a1a1a", marginBottom: 16 }}>
        Email Template
      </h2>
      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <input value={templateVenue} onChange={e => setTemplateVenue(e.target.value)} placeholder="Venue name" style={inputStyle} />
        <input value={templateContact} onChange={e => setTemplateContact(e.target.value)} placeholder="Contact name (optional)" style={inputStyle} />
      </div>
      <div style={{ background: "#fff", border: "1px solid #ede8e1", borderRadius: 10, padding: 20, marginBottom: 12 }}>
        <pre style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 12, lineHeight: 1.85, color: "#555", whiteSpace: "pre-wrap", margin: 0 }}>
          {email}
        </pre>
      </div>
      <button onClick={() => {
        navigator.clipboard.writeText(email);
        setTemplateCopied(true);
        setTimeout(() => setTemplateCopied(false), 2000);
      }} style={{
        background: templateCopied ? "#f0f7f1" : "#c97d4e",
        color: templateCopied ? "#2d6a3f" : "#fff",
        border: templateCopied ? "1px solid #2d6a3f" : "none",
        padding: "10px 24px", borderRadius: 6,
        fontFamily: "'DM Sans', sans-serif", fontSize: 13, fontWeight: 500,
        cursor: "pointer", transition: "all 0.2s",
      }}>
        {templateCopied ? "✓ Copied to clipboard!" : "Copy Email"}
      </button>
    </div>
  );
}
