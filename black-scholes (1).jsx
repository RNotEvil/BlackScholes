import { useState, useEffect } from "react";

// --- Black-Scholes Math ---
function erf(x) {
  const a1=0.254829592,a2=-0.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const t = 1/(1+p*x);
  const y = 1-(((((a5*t+a4)*t)+a3)*t+a2)*t+a1)*t*Math.exp(-x*x);
  return sign*y;
}

function normCDF(x) {
  return 0.5*(1+erf(x/Math.sqrt(2)));
}

function normPDF(x) {
  return Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI);
}

function blackScholes(S, K, T, r, sigma) {
  if (T <= 0) return { call: Math.max(S-K,0), put: Math.max(K-S,0), d1:0, d2:0, nd1:0, nd2:0 };
  const d1 = (Math.log(S/K) + (r + 0.5*sigma*sigma)*T) / (sigma*Math.sqrt(T));
  const d2 = d1 - sigma*Math.sqrt(T);
  const Nd1 = normCDF(d1), Nd2 = normCDF(d2);
  const call = S*Nd1 - K*Math.exp(-r*T)*Nd2;
  const put  = K*Math.exp(-r*T)*normCDF(-d2) - S*normCDF(-d1);
  // Greeks
  const delta_call = Nd1;
  const delta_put  = Nd1 - 1;
  const gamma = normPDF(d1)/(S*sigma*Math.sqrt(T));
  const theta_call = (-S*normPDF(d1)*sigma/(2*Math.sqrt(T)) - r*K*Math.exp(-r*T)*Nd2)/365;
  const vega = S*normPDF(d1)*Math.sqrt(T)/100;
  return { call, put, d1, d2, nd1: Nd1, nd2: Nd2, delta_call, delta_put, gamma, theta_call, vega };
}

// Payoff diagram data
function getPayoffData(S, K, T, r, sigma, type) {
  const points = [];
  const min = K * 0.5, max = K * 1.5;
  const step = (max - min) / 80;
  for (let s = min; s <= max; s += step) {
    const res = blackScholes(s, K, T, r, sigma);
    const price = type === "call" ? res.call : res.put;
    const intrinsic = type === "call" ? Math.max(s - K, 0) : Math.max(K - s, 0);
    points.push({ s: +s.toFixed(2), price: +price.toFixed(3), intrinsic: +intrinsic.toFixed(3) });
  }
  return points;
}

const fmt = (n, d=2) => typeof n === "number" ? n.toFixed(d) : "-";

export default function App() {
  const [S, setS] = useState(100);
  const [K, setK] = useState(100);
  const [T, setT] = useState(0.5);
  const [r, setR] = useState(0.05);
  const [sigma, setSigma] = useState(0.2);
  const [type, setType] = useState("call");

  const res = blackScholes(S, K, T, r, sigma);
  const payoff = getPayoffData(S, K, T, r, sigma, type);

  // SVG chart
  const chartW = 500, chartH = 180;
  const prices = payoff.map(p => p.price);
  const maxP = Math.max(...prices, ...payoff.map(p => p.intrinsic)) * 1.1 || 1;
  const minP = 0;
  const sMin = payoff[0]?.s || K*0.5;
  const sMax = payoff[payoff.length-1]?.s || K*1.5;

  const px = s => ((s - sMin)/(sMax - sMin)) * (chartW - 60) + 30;
  const py = v => chartH - 30 - ((v - minP)/(maxP - minP)) * (chartH - 40);

  const pricePath = payoff.map((p,i) => `${i===0?"M":"L"}${px(p.s)},${py(p.price)}`).join(" ");
  const intrinsicPath = payoff.map((p,i) => `${i===0?"M":"L"}${px(p.s)},${py(p.intrinsic)}`).join(" ");

  const sliders = [
    { label:"Stock Price (S)", val:S, set:setS, min:50, max:200, step:1, format:`$${S}` },
    { label:"Strike Price (K)", val:K, set:setK, min:50, max:200, step:1, format:`$${K}` },
    { label:"Time to Expiry (T)", val:T, set:setT, min:0.01, max:2, step:0.01, format:`${(T*12).toFixed(1)} mo` },
    { label:"Risk-free Rate (r)", val:r, set:setR, min:0, max:0.15, step:0.001, format:`${(r*100).toFixed(1)}%` },
    { label:"Volatility (σ)", val:sigma, set:setSigma, min:0.01, max:1, step:0.01, format:`${(sigma*100).toFixed(0)}%` },
  ];

  const itm = type === "call" ? S > K : S < K;
  const otm = type === "call" ? S < K : S > K;
  const moneyness = itm ? "In the Money" : otm ? "Out of the Money" : "At the Money";
  const mColor = itm ? "#22c55e" : otm ? "#f87171" : "#facc15";

  return (
    <div style={{
      fontFamily:"'IBM Plex Mono', monospace",
      background:"#0a0a0f",
      minHeight:"100vh",
      color:"#e2e8f0",
      padding:"32px 24px",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500;600&family=IBM+Plex+Sans:wght@300;400;600&display=swap');
        input[type=range]{-webkit-appearance:none;width:100%;height:2px;background:#2a2a3a;outline:none;border-radius:2px}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:#7c3aed;cursor:pointer;border:2px solid #a78bfa}
        .pill{display:inline-block;padding:2px 10px;border-radius:99px;font-size:11px;font-weight:600;letter-spacing:.05em}
        .greek{background:#13131f;border:1px solid #1e1e30;border-radius:8px;padding:12px 16px;flex:1;min-width:110px}
      `}</style>

      {/* Header */}
      <div style={{marginBottom:28}}>
        <div style={{fontSize:11,letterSpacing:".2em",color:"#7c3aed",marginBottom:6,textTransform:"uppercase"}}>Options Pricing Model</div>
        <div style={{fontSize:28,fontWeight:600,letterSpacing:"-.02em",fontFamily:"'IBM Plex Sans',sans-serif"}}>Black-Scholes Calculator</div>
        <div style={{fontSize:12,color:"#64748b",marginTop:4}}>Fair value = EV of payoff under risk-neutral measure, discounted to today</div>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:24,maxWidth:900}}>
        {/* Left: inputs */}
        <div>
          {/* Option type toggle */}
          <div style={{display:"flex",gap:8,marginBottom:24}}>
            {["call","put"].map(t => (
              <button key={t} onClick={()=>setType(t)} style={{
                padding:"8px 24px",border:"1px solid",borderRadius:6,cursor:"pointer",fontSize:13,fontFamily:"inherit",fontWeight:600,letterSpacing:".05em",textTransform:"uppercase",
                background:type===t?"#7c3aed":"transparent",
                borderColor:type===t?"#7c3aed":"#2a2a3a",
                color:type===t?"white":"#64748b",
                transition:"all .15s"
              }}>{t}</button>
            ))}
          </div>

          {/* Sliders */}
          <div style={{display:"flex",flexDirection:"column",gap:18}}>
            {sliders.map(({label,val,set,min,max,step,format})=>(
              <div key={label}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                  <span style={{fontSize:11,color:"#94a3b8",letterSpacing:".05em"}}>{label}</span>
                  <span style={{fontSize:13,color:"#a78bfa",fontWeight:600}}>{format}</span>
                </div>
                <input type="range" min={min} max={max} step={step} value={val}
                  onChange={e=>set(+e.target.value)} />
              </div>
            ))}
          </div>

          {/* Moneyness badge */}
          <div style={{marginTop:20,display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:11,color:"#64748b"}}>Status:</span>
            <span className="pill" style={{background:mColor+"22",color:mColor,border:`1px solid ${mColor}44`}}>{moneyness}</span>
          </div>
        </div>

        {/* Right: outputs */}
        <div style={{display:"flex",flexDirection:"column",gap:16}}>
          {/* Main price */}
          <div style={{background:"#13131f",border:"1px solid #7c3aed44",borderRadius:10,padding:20}}>
            <div style={{fontSize:11,color:"#7c3aed",letterSpacing:".1em",marginBottom:8,textTransform:"uppercase"}}>Option Price</div>
            <div style={{display:"flex",gap:24}}>
              <div>
                <div style={{fontSize:11,color:"#64748b",marginBottom:4}}>CALL</div>
                <div style={{fontSize:32,fontWeight:600,color: type==="call"?"#a78bfa":"#475569"}}>${fmt(res.call)}</div>
              </div>
              <div style={{width:1,background:"#1e1e30"}}/>
              <div>
                <div style={{fontSize:11,color:"#64748b",marginBottom:4}}>PUT</div>
                <div style={{fontSize:32,fontWeight:600,color:type==="put"?"#f472b6":"#475569"}}>${fmt(res.put)}</div>
              </div>
            </div>
            <div style={{marginTop:14,paddingTop:14,borderTop:"1px solid #1e1e30",display:"flex",gap:16,fontSize:11,color:"#64748b"}}>
              <span>d₁ = <span style={{color:"#94a3b8"}}>{fmt(res.d1,4)}</span></span>
              <span>d₂ = <span style={{color:"#94a3b8"}}>{fmt(res.d2,4)}</span></span>
              <span>N(d₂) = <span style={{color:"#94a3b8"}}>{fmt(res.nd2*100,1)}%</span></span>
            </div>
            <div style={{marginTop:8,fontSize:10,color:"#475569"}}>
              N(d₂) = risk-neutral probability of finishing in the money
            </div>
          </div>

          {/* Greeks */}
          <div>
            <div style={{fontSize:11,color:"#64748b",letterSpacing:".1em",marginBottom:10,textTransform:"uppercase"}}>The Greeks</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
              {[
                {name:"Δ Delta", val: type==="call" ? fmt(res.delta_call,4) : fmt(res.delta_put,4), desc:"Price sensitivity to S"},
                {name:"Γ Gamma", val:fmt(res.gamma,4), desc:"Delta's rate of change"},
                {name:"Θ Theta", val:`$${fmt(res.theta_call,4)}`, desc:"Time decay per day"},
                {name:"ν Vega",  val:`$${fmt(res.vega,4)}`, desc:"Per 1% vol change"},
              ].map(g=>(
                <div key={g.name} className="greek">
                  <div style={{fontSize:11,color:"#64748b",marginBottom:4}}>{g.name}</div>
                  <div style={{fontSize:16,fontWeight:600,color:"#e2e8f0"}}>{g.val}</div>
                  <div style={{fontSize:10,color:"#475569",marginTop:4}}>{g.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Payoff Chart */}
      <div style={{marginTop:28,maxWidth:900}}>
        <div style={{fontSize:11,color:"#64748b",letterSpacing:".1em",marginBottom:12,textTransform:"uppercase"}}>
          Payoff Diagram — {type.toUpperCase()} at Expiry vs. Today
        </div>
        <div style={{background:"#13131f",border:"1px solid #1e1e30",borderRadius:10,padding:"16px 8px 8px"}}>
          <svg width="100%" viewBox={`0 0 ${chartW} ${chartH}`} preserveAspectRatio="xMidYMid meet">
            {/* Grid lines */}
            {[0.25,0.5,0.75,1].map(f=>(
              <line key={f} x1={30} y1={py(maxP*f)} x2={chartW-30} y2={py(maxP*f)} stroke="#1e1e30" strokeWidth="1"/>
            ))}
            {/* Strike line */}
            <line x1={px(K)} y1={30} x2={px(K)} y2={chartH-25} stroke="#facc1566" strokeWidth="1" strokeDasharray="4,4"/>
            <text x={px(K)} y={22} textAnchor="middle" fill="#facc15" fontSize="10">Strike ${K}</text>
            {/* Current price line */}
            <line x1={px(S)} y1={30} x2={px(S)} y2={chartH-25} stroke="#7c3aed66" strokeWidth="1" strokeDasharray="4,4"/>
            <text x={px(S)} y={chartH-12} textAnchor="middle" fill="#a78bfa" fontSize="10">S=${S}</text>
            {/* Intrinsic value */}
            <path d={intrinsicPath} fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="5,3"/>
            {/* Model price */}
            <path d={pricePath} fill="none" stroke={type==="call"?"#7c3aed":"#f472b6"} strokeWidth="2.5"/>
            {/* Legend */}
            <g transform={`translate(${chartW-160}, 35)`}>
              <line x1="0" y1="0" x2="18" y2="0" stroke={type==="call"?"#7c3aed":"#f472b6"} strokeWidth="2.5"/>
              <text x="22" y="4" fill="#94a3b8" fontSize="10">Model price (today)</text>
              <line x1="0" y1="16" x2="18" y2="16" stroke="#475569" strokeWidth="1.5" strokeDasharray="5,3"/>
              <text x="22" y="20" fill="#64748b" fontSize="10">Intrinsic (at expiry)</text>
            </g>
          </svg>
        </div>
        <div style={{marginTop:10,fontSize:11,color:"#475569",lineHeight:1.6}}>
          The gap between the curves is <span style={{color:"#94a3b8"}}>time value</span> — extra premium you pay for the chance the stock moves in your favor before expiry. It shrinks as T→0.
        </div>
      </div>
    </div>
  );
}
