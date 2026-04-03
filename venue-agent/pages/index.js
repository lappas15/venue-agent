import { useState, useRef } from "react";
import Head from "next/head";

const EMAIL_TEMPLATE = (venueName, contactName) => `Subject: Venue Enquiry – Live Music & Dance Event (Thu/Fri/Sat, ~100 guests)

Hi ${contactName || "there"},

I hope this finds you well. I'm reaching out about potentially hosting a live music and dance event at ${venueName} later this year.

A quick overview:

• Event type: Live band dance night — upmarket, not a club. Sophisticated social dancing with a live Afrobeats/Latin/soul band and a well-dressed crowd
• Expected attendance: 80–120 guests (ticketed)
• Date: Thursday, Friday, or Saturday — flexible, targeting Autumn 2026
• Duration: ~5–6 hours including setup
• Band: 3 x 40-minute live sets

We're a small independent team with a dedicated community of dancers and music lovers across London. The event will be ticketed at £15–20, fully organised on our side, with a crowd who will be buying drinks throughout.

We're looking for either a flat hire up to £1,500, or a bar-revenue model where you retain bar takings in lieu of a hire fee.

Would ${venueName} be available for this kind of event, and what do your typical terms look like? Happy to jump on a quick call too.

Many thanks,
[Your name]
[Phone number]`;

const STATUS_OPTIONS = ["Not contacted", "Enquiry sent", "Responded", "Follow up needed", "Not suitable"];

const STATUS_STYLES = {
  "Not contacted":    { bg: "#f5f3f0", color: "#999" },
  "Enquiry sent":     { bg: "#fef9ec", color: "#92660a" },
  "Responded":        { bg: "#f0f7f1", color: "#2d6a3f" },
  "Follow up needed": { bg: "#eef3fb", color: "#2d4fa0" },
  "Not suitable":     { bg: "#fdf0f0", color: "#a02d2d" },
};

const SEARCH_SOURCES = [
  { label: "Tagvenue — London event spaces", type: "fetch", url: "https://www.tagvenue.com/hire-venues/london" },
  { label: "Designmynight — London venue hire", type: "fetch", url: "https://www.designmynight.com/london/venue-hire" },
  { label: "Time Out — Best event spaces London", type: "fetch", url: "https://www.timeout.com/london/things-to-do/best-event-spaces-in-london" },
  { label: "VenueScanner — London event spaces", type: "fetch", url: "https://venuescanner.com/london/event-spaces" },
  { label: "Google — upmarket arts venue hire London Zone 1 2", type: "search", query: "upmarket arts venue private hire London Zone 1 2 live band dance floor evening" },
  { label: "Google — bar with private hire space London live music", type: "search", query: "bar with private hire space London Zone 1 2 live music dance not a club" },
  { label: "Google — gallery event space hire London 100 guests", type: "search", query: "gallery event space hire London Zone 1 2 100 guests evening 2026" },
  { label: "Google — independent promoter venue London Thursday Friday", type: "search", query: "independent promoter event venue London Zone 2 Thursday Friday affordable hire live music" },
  { label: "Google — restaurant basement private hire London dance", type: "search", query: "restaurant basement private hire London Zone 1 2 live band dance evening event" },
  { label: "Google — Hackney Shoreditch event hire venue band", type: "search", query: "event hire venue Hackney Shoreditch Dalston live band evening 100 guests" },
  { label: "Google — Brixton Peckham Clapham venue hire Zone 2", type: "search", query: "private hire event venue Brixton Peckham Clapham Zone 2 London live music evening" },
  { label: "Google — supper club private hire London live band", type: "search", query: "supper club private hire space London Zone 1 live band dance" },
  { label: "Google — warehouse creative event space London affordable", type: "search", query: "warehouse creative event space hire London Zone 2 affordable private hire live music" },
  { label: "Google — members club private hire London evening event", type: "search", query: "members club private hire London Zone 1 2 live band evening event not nightclub" },
  { label: "Google — arts centre event hire London Zone 1 2", type: "search", query: "arts centre event space hire London Zone 1 2 live music evening private hire" },
];

const SYSTEM_PROMPT = `You are a venue researcher for a live music dance event in London. Find real, specific venues matching:
- Zone 1 or Zone 2 London only
- NOT a nightclub — upmarket bars, arts spaces, galleries, restaurants with event rooms, creative spaces
- Capacity 80–120 people
- Permits live bands with decent acoustics or clearable space
- Hire up to £1,500 OR open to bar-revenue deal

For each venue return: name, area (neighbourhood), zone (Zone 1/2), type (Bar/Gallery/Arts centre/etc), notes (concise why it fits), url (venue's own website or listing URL — NOT a search engine URL).

Return ONLY a valid raw JSON array. No preamble, no markdown, no explanation. Raw JSON only. Include as many real distinct venues as possible — aim for at least 8 per pass.`;

function scoreVenue(v) {
  let s = 0;
  const combined = ((v.notes || "") + (v.type || "") + (v.area || "")).toLowerCase();
  if ((v.zone || "").includes("Zone 1")) s += 3;
  else if ((v.zone || "").includes("Zone 2")) s += 2;
  if (["bar deal","bar revenue","bar take","bar-revenue","no hire fee"].some(k => combined.includes(k))) s += 3;
  if (["arts","gallery","restaurant","creative","not a club","arts centre"].some(k => combined.includes(k))) s += 2;
  if (["dance","acoustic","clearable","live music","live band"].some(k => combined.includes(k))) s += 2;
  return Math.min(10, s);
}

export default function VenueAgent() {
  const [venues, setVenues] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchLog, setSearchLog] = useState([]);
  const [progress, setProgress] = useState({ done: 0, total: SEARCH_SOURCES.length });
  const [activeEmail, setActiveEmail] = useState(null);
  const [filterStatus, setFilterStatus] = useState("All");
  const [emailView, setEmailView] = useState(false);
  const [templateVenue, setTemplateVenue] = useState("");
  const [templateContact, setTemplateContact] = useState("");
  const [templateCopied, setTemplateCopied] = useState(false);
  const seenNames = useRef(new Set());

  const log = (msg, type = "info") =>
    setSearchLog(prev => [...prev.slice(-80), { msg, time: new Date().toLocaleTimeString(), type }]);

  const addVenues = (found) => {
    const newOnes = (found || []).filter(v => {
      if (!v?.name) return false;
      const key = v.name.toLowerCase().trim();
      if (seenNames.current.has(key)) return false;
      seenNames.current.add(key);
      return true;
    }).map(v => ({ ...v, score: scoreVenue(v), status: "Not contacted", userNotes: "", emailCopied: false }));
    if (newOnes.length > 0) setVenues(prev => [...prev, ...newOnes].sort((a, b) => b.score - a.score));
    return newOnes.length;
  };

  const callClaude = async (userMessage) => {
    const res = await fetch("/api/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 4000,
        system: SYSTEM_PROMPT,
        tools: [{ type: "web_search_20250305", name: "web_search" }],
        messages: [{ role: "user", content: userMessage }],
      }),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
    return res.json();
  };

  const extractVenues = (text) => {
    try {
      const s = text.indexOf("["), e = text.lastIndexOf("]");
      if (s === -1 || e === -1) return [];
      const parsed = JSON.parse(text.slice(s, e + 1));
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  };

  const runSearch = async () => {
    setSearching(true);
    setVenues([]);
    seenNames.current = new Set();
    setSearchLog([]);
    setProgress({ done: 0, total: SEARCH_SOURCES.length });
    log(`Starting deep search across ${SEARCH_SOURCES.length} sources…`, "start");

    let total = 0;
    for (let i = 0; i < SEARCH_SOURCES.length; i++) {
      const src = SEARCH_SOURCES[i];
      log(`[${i+1}/${SEARCH_SOURCES.length}] ${src.label}`);
      try {
        const msg = src.type === "fetch"
          ? `Fetch and read this page, extract every matching venue. Return JSON array.\nURL: ${src.url}`
          : `Search the web: "${src.query}"\nReturn a JSON array of all matching London venues you find, each with name, area, zone, type, notes, url.`;
        const data = await callClaude(msg);
        const text = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
        const found = extractVenues(text);
        const added = addVenues(found);
        total += added;
        log(`  ${added > 0 ? "✓ " + added + " new venue" + (added !== 1 ? "s" : "") : "– Nothing new"}`, added > 0 ? "success" : "muted");
      } catch (err) {
        log(`  ✗ ${err.message}`, "error");
      }
      setProgress({ done: i + 1, total: SEARCH_SOURCES.length });
      await new Promise(r => setTimeout(r, 400));
    }

    log(`✅ Complete — ${total} venues discovered`, "done");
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
  const stats = { total: venues.length, contacted: venues.filter(v => v.status === "Enquiry sent").length, responded: venues.filter(v => v.status === "Responded").length };
  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <>
      <Head>
        <title>Venue Agent · Aliyah Dance Event</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet" />
        <style>{`
          *{box-sizing:border-box;margin:0;padding:0}
          body{background:#f7f5f2;font-family:'DM Sans',sans-serif;color:#1a1a1a}
          input,textarea,select,button{font-family:'DM Sans',sans-serif}
          textarea{resize:vertical}
          a{color:#c97d4e;text-decoration:none}
          a:hover{text-decoration:underline}
          ::selection{background:#e8d5c4}
          ::-webkit-scrollbar{width:5px}
          ::-webkit-scrollbar-thumb{background:#d4ccc0;border-radius:3px}
        `}</style>
      </Head>

      <div style={{minHeight:"100vh"}}>
        {/* Header */}
        <header style={{background:"#fff",borderBottom:"1px solid #e8e2da",padding:"18px 32px",position:"sticky",top:0,zIndex:20}}>
          <div style={{maxWidth:1280,margin:"0 auto",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:16}}>
            <div>
              <p style={{fontSize:10,letterSpacing:"0.2em",color:"#b8afa4",textTransform:"uppercase",marginBottom:3,fontWeight:500}}>Aliyah Dance Event · 2026</p>
              <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:400,letterSpacing:"-0.01em"}}>Venue Discovery Agent</h1>
            </div>
            <div style={{display:"flex",gap:28}}>
              {[["Venues found",stats.total,"#c97d4e"],["Enquiries sent",stats.contacted,"#92660a"],["Responded",stats.responded,"#2d6a3f"]].map(([label,val,color])=>(
                <div key={label} style={{textAlign:"center"}}>
                  <div style={{fontFamily:"'Playfair Display',serif",fontSize:28,fontWeight:400,color,lineHeight:1}}>{val}</div>
                  <div style={{fontSize:10,color:"#b8afa4",letterSpacing:"0.1em",textTransform:"uppercase",marginTop:3}}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        </header>

        {/* Controls */}
        <div style={{background:"#fff",borderBottom:"1px solid #e8e2da",padding:"10px 32px"}}>
          <div style={{maxWidth:1280,margin:"0 auto",display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <button onClick={runSearch} disabled={searching} style={{background:searching?"#f0ede8":"#c97d4e",color:searching?"#b8afa4":"#fff",border:"none",padding:"9px 22px",borderRadius:7,fontSize:13,fontWeight:500,cursor:searching?"not-allowed":"pointer",whiteSpace:"nowrap"}}>
              {searching ? `⟳  Searching… (${pct}%)` : venues.length > 0 ? "⟳  Search Again" : "⚡  Start Deep Search"}
            </button>
            {searching && (
              <div style={{flex:1,minWidth:100,maxWidth:200,height:4,background:"#f0ede8",borderRadius:2,overflow:"hidden"}}>
                <div style={{width:`${pct}%`,height:"100%",background:"#c97d4e",transition:"width 0.4s ease",borderRadius:2}}/>
              </div>
            )}
            {venues.length > 0 && !searching && (
              <div style={{display:"flex",gap:2,background:"#f5f2ee",borderRadius:7,padding:3}}>
                {["All",...STATUS_OPTIONS].map(s=>(
                  <button key={s} onClick={()=>setFilterStatus(s)} style={{background:filterStatus===s?"#fff":"transparent",color:filterStatus===s?"#1a1a1a":"#999",border:"none",padding:"5px 11px",borderRadius:5,fontSize:11,fontWeight:500,cursor:"pointer",boxShadow:filterStatus===s?"0 1px 3px rgba(0,0,0,0.08)":"none",whiteSpace:"nowrap"}}>{s}</button>
                ))}
              </div>
            )}
            {venues.length > 0 && (
              <button onClick={()=>setEmailView(v=>!v)} style={{marginLeft:"auto",background:"transparent",color:emailView?"#c97d4e":"#999",border:`1px solid ${emailView?"#c97d4e":"#ddd"}`,padding:"7px 16px",borderRadius:7,fontSize:12,fontWeight:500,cursor:"pointer"}}>
                {emailView?"← Board":"📧  Email Template"}
              </button>
            )}
          </div>
        </div>

        {/* Log */}
        {searchLog.length > 0 && (
          <div style={{maxWidth:1280,margin:"12px auto",padding:"0 32px"}}>
            <div style={{background:"#fff",border:"1px solid #e8e2da",borderRadius:8,padding:"10px 16px",maxHeight:120,overflowY:"auto",fontFamily:"monospace"}}>
              {searchLog.map((l,i)=>(
                <div key={i} style={{fontSize:11,lineHeight:2,color:l.type==="success"?"#2d6a3f":l.type==="error"?"#a02d2d":l.type==="done"?"#c97d4e":l.type==="muted"?"#ccc":i===searchLog.length-1?"#555":"#aaa"}}>
                  <span style={{color:"#ddd",marginRight:8}}>{l.time}</span>{l.msg}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Main */}
        <main style={{maxWidth:1280,margin:"0 auto",padding:"20px 32px 60px"}}>
          {venues.length===0 && !searching && (
            <div style={{textAlign:"center",padding:"80px 20px"}}>
              <div style={{fontSize:48,marginBottom:16}}>🏛</div>
              <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:400,color:"#555",marginBottom:10}}>Ready to search</h2>
              <p style={{fontSize:14,color:"#999",maxWidth:420,margin:"0 auto 24px"}}>
                Hits <strong>{SEARCH_SOURCES.length} sources</strong> — Tagvenue, Designmynight, Time Out, VenueScanner and targeted Google searches — to build your shortlist from scratch. No pre-loaded venues. Every result is discovered live.
              </p>
              <button onClick={runSearch} style={{background:"#c97d4e",color:"#fff",border:"none",padding:"12px 28px",borderRadius:8,fontSize:14,fontWeight:500,cursor:"pointer"}}>
                ⚡ Start Deep Search
              </button>
            </div>
          )}

          {searching && venues.length===0 && (
            <div style={{textAlign:"center",padding:"60px 20px",color:"#b8afa4"}}>
              <div style={{fontSize:14,marginBottom:6}}>Searching {SEARCH_SOURCES.length} sources…</div>
              <div style={{fontSize:12}}>Venues appear as they're discovered</div>
            </div>
          )}

          {emailView && venues.length>0 && (
            <EmailTemplateView templateVenue={templateVenue} setTemplateVenue={setTemplateVenue} templateContact={templateContact} setTemplateContact={setTemplateContact} templateCopied={templateCopied} setTemplateCopied={setTemplateCopied}/>
          )}

          {!emailView && venues.length>0 && (
            <>
              <p style={{fontSize:12,color:"#b8afa4",marginBottom:16}}>
                {filtered.length} venue{filtered.length!==1?"s":""}{filterStatus!=="All"?` · "${filterStatus}"`:""}{searching?" — still searching, updating live…":""}
              </p>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill, minmax(300px, 1fr))",gap:12}}>
                {filtered.map(venue=>(
                  <VenueCard key={venue.name} venue={venue} onUpdate={updateVenue} onCopyEmail={copyEmail} onPreviewEmail={()=>setActiveEmail(venue)}/>
                ))}
              </div>
            </>
          )}
        </main>
      </div>

      {activeEmail && (
        <div onClick={()=>setActiveEmail(null)} style={{position:"fixed",inset:0,background:"rgba(26,26,26,0.45)",backdropFilter:"blur(4px)",zIndex:100,display:"flex",alignItems:"center",justifyContent:"center",padding:24}}>
          <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:14,padding:28,maxWidth:640,width:"100%",maxHeight:"85vh",overflowY:"auto",boxShadow:"0 24px 64px rgba(0,0,0,0.14)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <h3 style={{fontFamily:"'Playfair Display',serif",fontSize:17,fontWeight:400}}>Enquiry — {activeEmail.name}</h3>
              <button onClick={()=>setActiveEmail(null)} style={{background:"#f5f2ee",border:"none",borderRadius:"50%",width:30,height:30,cursor:"pointer",fontSize:16,color:"#888"}}>×</button>
            </div>
            {activeEmail.url && <p style={{fontSize:11,color:"#b8afa4",marginBottom:12}}>Venue: <a href={activeEmail.url} target="_blank" rel="noopener noreferrer">{activeEmail.url}</a></p>}
            <pre style={{fontFamily:"'DM Sans',sans-serif",fontSize:12,lineHeight:1.85,color:"#444",whiteSpace:"pre-wrap",background:"#f7f5f2",borderRadius:8,padding:16,margin:0}}>
              {EMAIL_TEMPLATE(activeEmail.name,"")}
            </pre>
            <div style={{display:"flex",gap:8,marginTop:16}}>
              <button onClick={()=>{navigator.clipboard.writeText(EMAIL_TEMPLATE(activeEmail.name,""));setActiveEmail(null);}} style={{background:"#c97d4e",color:"#fff",border:"none",padding:"10px 22px",borderRadius:7,fontSize:13,fontWeight:500,cursor:"pointer"}}>Copy & Close</button>
              {activeEmail.url && <a href={activeEmail.url} target="_blank" rel="noopener noreferrer" style={{background:"#f5f2ee",color:"#555",padding:"10px 18px",borderRadius:7,fontSize:13,fontWeight:500,display:"inline-flex",alignItems:"center"}}>Visit venue ↗</a>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function VenueCard({venue,onUpdate,onCopyEmail,onPreviewEmail}){
  const scoreColor=venue.score>=8?"#2d6a3f":venue.score>=5?"#92660a":"#b8afa4";
  const statusStyle=STATUS_STYLES[venue.status]||{};
  return(
    <div style={{background:"#fff",border:"1px solid #e8e2da",borderRadius:10,padding:"16px 18px",position:"relative",transition:"box-shadow 0.15s",display:"flex",flexDirection:"column",gap:8}} onMouseEnter={e=>e.currentTarget.style.boxShadow="0 4px 18px rgba(0,0,0,0.07)"} onMouseLeave={e=>e.currentTarget.style.boxShadow="none"}>
      <div style={{position:"absolute",top:14,right:16,fontFamily:"'Playfair Display',serif",fontSize:19,fontWeight:400,color:scoreColor,lineHeight:1,textAlign:"right"}}>
        {venue.score}<span style={{fontSize:9,color:"#ccc",display:"block"}}>/10</span>
      </div>
      <div style={{paddingRight:36}}>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:15,color:"#1a1a1a",marginBottom:2}}>{venue.name}</div>
        <div style={{fontSize:11,color:"#b8afa4"}}>{[venue.area,venue.zone,venue.type].filter(Boolean).join(" · ")}</div>
      </div>
      {venue.notes&&<p style={{fontSize:12,color:"#7a6e65",lineHeight:1.6,margin:0}}>{venue.notes}</p>}
      {venue.url&&<a href={venue.url} target="_blank" rel="noopener noreferrer" style={{fontSize:11,color:"#c97d4e",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"100%",display:"block"}}>{venue.url.replace(/^https?:\/\//,"").replace(/\/$/,"")} ↗</a>}
      <select value={venue.status} onChange={e=>onUpdate(venue.name,"status",e.target.value)} style={{width:"100%",padding:"6px 10px",borderRadius:6,border:"1px solid #e8e2da",background:statusStyle.bg||"#f5f2ee",color:statusStyle.color||"#666",fontSize:11,fontWeight:500,cursor:"pointer",appearance:"none",WebkitAppearance:"none"}}>
        {STATUS_OPTIONS.map(s=><option key={s} value={s}>{s}</option>)}
      </select>
      <textarea value={venue.userNotes} onChange={e=>onUpdate(venue.name,"userNotes",e.target.value)} placeholder="Contact name, price quoted, call notes…" rows={2} style={{width:"100%",background:"#f7f5f2",border:"1px solid #e8e2da",color:"#555",fontSize:11,padding:"7px 10px",borderRadius:6,lineHeight:1.6}}/>
      <div style={{display:"flex",gap:6}}>
        <button onClick={onPreviewEmail} style={{flex:1,background:"#f5f2ee",border:"none",color:"#7a6e65",padding:"7px 0",fontSize:11,fontWeight:500,borderRadius:6,cursor:"pointer"}}>Preview Email</button>
        <button onClick={()=>onCopyEmail(venue)} style={{flex:1,background:venue.emailCopied?"#f0f7f1":"#fff",border:`1px solid ${venue.emailCopied?"#2d6a3f":"#e8e2da"}`,color:venue.emailCopied?"#2d6a3f":"#c97d4e",padding:"7px 0",fontSize:11,fontWeight:500,borderRadius:6,cursor:"pointer"}}>{venue.emailCopied?"✓ Copied!":"Copy Email"}</button>
      </div>
    </div>
  );
}

function EmailTemplateView({templateVenue,setTemplateVenue,templateContact,setTemplateContact,templateCopied,setTemplateCopied}){
  const email=EMAIL_TEMPLATE(templateVenue||"the venue",templateContact);
  const inp={background:"#fff",border:"1px solid #e8e2da",color:"#1a1a1a",padding:"9px 12px",borderRadius:7,fontSize:13,flex:1,outline:"none"};
  return(
    <div style={{maxWidth:700}}>
      <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:400,marginBottom:16}}>Email Template</h2>
      <div style={{display:"flex",gap:10,marginBottom:14}}>
        <input value={templateVenue} onChange={e=>setTemplateVenue(e.target.value)} placeholder="Venue name" style={inp}/>
        <input value={templateContact} onChange={e=>setTemplateContact(e.target.value)} placeholder="Contact name (optional)" style={inp}/>
      </div>
      <div style={{background:"#fff",border:"1px solid #e8e2da",borderRadius:10,padding:20,marginBottom:12}}>
        <pre style={{fontFamily:"'DM Sans',sans-serif",fontSize:12,lineHeight:1.85,color:"#555",whiteSpace:"pre-wrap",margin:0}}>{email}</pre>
      </div>
      <button onClick={()=>{navigator.clipboard.writeText(email);setTemplateCopied(true);setTimeout(()=>setTemplateCopied(false),2000);}} style={{background:templateCopied?"#f0f7f1":"#c97d4e",color:templateCopied?"#2d6a3f":"#fff",border:templateCopied?"1px solid #2d6a3f":"none",padding:"10px 26px",borderRadius:7,fontSize:13,fontWeight:500,cursor:"pointer"}}>
        {templateCopied?"✓ Copied!":"Copy Email"}
      </button>
    </div>
  );
}
