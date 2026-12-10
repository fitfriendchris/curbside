/* CurbSide — waste service payment portal v3 */
"use strict";

const LS = "curbside_db_v3";
const DAY = 864e5;
const CIRCUMFERENCE = 439.823;

const PLANS = [
  { id:"annual",  name:"Annual",    price:120, sub:"12 months — best value", months:12, best:true },
  { id:"quarter", name:"Quarterly", price:38,  sub:"3 months", months:3 },
  { id:"monthly", name:"Monthly",   price:14,  sub:"Cancel anytime", months:1 },
];
const TAG_TYPES = {
  sticker:{ label:"QR sticker kit", short:"QR sticker", icon:"i-tag",
    desc:"Heavy-duty UV sticker for the lid. Scans with any phone." },
  rfid:{    label:"RFID/NFC chip kit", short:"RFID chip",  icon:"i-chip",
    desc:"Small chip for inside the lid. Driver taps reader." },
};

/* ---------- data ---------- */
function seed(){
  return {
    accounts:[
      { id:1, code:"102477", addr:"214 Maple St, Austin TX", name:"M. Alvarez", phone:"5125550142",
        tag:"sticker", expires:+new Date("2026-12-20"), autopay:false, plan:null,
        card:{brand:"Visa", last:"4242"}, emails:true },
      { id:2, code:"103881", addr:"87 Cedar Ct, Austin TX", name:"J. Chen", phone:"5125550177",
        tag:"rfid", expires:Date.now()+340*DAY, autopay:true, plan:"annual",
        card:{brand:"Mastercard", last:"8156"}, emails:true },
      { id:3, code:"104512", addr:"410 Dogwood Ave, Austin TX", name:"T. Nguyen", phone:"5125550108",
        tag:"sticker", expires:Date.now()-9*DAY, autopay:false, plan:null,
        card:{brand:"Visa", last:"1111"}, emails:true },
    ],
    transactions:[
      { t:Date.now()-14*DAY, acct:2, plan:"annual", amount:120, status:"Autopay" },
      { t:Date.now()-60*DAY, acct:1, plan:"quarter", amount:38, status:"Manual" },
      { t:Date.now()-110*DAY, acct:1, plan:"monthly", amount:14, status:"Manual" },
      { t:Date.now()-380*DAY, acct:2, plan:"annual", amount:120, status:"Manual" },
    ],
    currentId:null,
    session:false,
  };
}
let db;
try{ db = JSON.parse(localStorage.getItem(LS)) || seed(); }catch(e){ db = seed(); }
const save = () => localStorage.setItem(LS, JSON.stringify(db));

/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls)e.className=cls; if(html)e.innerHTML=html; return e; };
const daysLeft = a => Math.ceil((a.expires - Date.now())/DAY);
const money = n => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0}).format(n);
const fmtDate = ts => new Date(ts).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"});
const fmtPhone = s =>{
  const d=s.replace(/\D/g,"");
  if(d.length===10) return `(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`;
  return d;
};

function status(a){
  const d = daysLeft(a);
  if(d < 0) return { key:"bad",  label:"Expired", cls:"st-bad" };
  if(d <= 30) return { key:"warn", label:`${d} days left`, cls:"st-warn" };
  return { key:"ok",   label:"Active", cls:"st-ok" };
}

/* ---------- navigation ---------- */
const Screens = {
  stack:[],
  show(id){
    this.stack.push(id);
    document.querySelectorAll(".screen").forEach(s=>s.classList.remove("active"));
    $("#screen-"+id).classList.add("active");
    document.querySelectorAll(".tb").forEach(b=>b.classList.remove("active"));
    if(id==="dash" || id==="history" || id==="settings"){
      const tab = $(`.tb[onclick*="'${id}'"]`);
      if(tab) tab.classList.add("active");
    }
    window.scrollTo(0,0);
    if(id==="dash") renderDash();
    if(id==="history") renderHistory();
    if(id==="settings") renderSettings();
    if(id==="enroll") renderEnroll();
  },
  back(){ this.stack.pop(); const prev = this.stack[this.stack.length-1] || "welcome"; this.show(prev); }
};
window.Screens = Screens;

/* ---------- splash ---------- */
setTimeout(()=>{
  $("#splash").classList.add("hide");
  setTimeout(()=>{ $("#splash").style.display="none"; }, 500);
  if(db.session && db.currentId) Screens.show("dash"); else Screens.show("welcome");
}, 900);

/* ---------- sign in ---------- */
$("#signin-form").addEventListener("submit", e=>{
  e.preventDefault();
  db.session = true;
  db.currentId = db.accounts[0].id;
  save();
  toast("Signed in as " + db.accounts[0].name);
  Screens.show("dash");
});

/* ---------- dashboard ---------- */
function renderDash(){
  const a = db.accounts.find(x=>x.id===db.currentId) || db.accounts[0];
  const d = daysLeft(a);
  const s = status(a);
  const pct = Math.max(0, Math.min(1, d/365));
  const offset = CIRCUMFERENCE * (1 - pct);
  const tag = TAG_TYPES[a.tag];
  const planObj = PLANS.find(p=>p.id===a.plan) || PLANS[0];

  let statusHTML = "";
  if(s.key==="ok") statusHTML = `<div class="status-banner st-ok"><svg><use href="#i-check"/></svg>
      <div><b>Active until ${fmtDate(a.expires)}</b><p>Your ${tag.short} is valid and the truck will collect.</p></div></div>`;
  else if(s.key==="warn") statusHTML = `<div class="status-banner st-warn"><svg><use href="#i-alert"/></svg>
      <div><b>${d} days left — renew soon</b><p>Don't risk a missed pickup. Renew in one tap.</p></div></div>`;
  else statusHTML = `<div class="status-banner st-bad"><svg><use href="#i-alert"/></svg>
      <div><b>Service expired</b><p>Your truck has been skipped. Restore pickup now.</p></div></div>`;

  const body = $("#dash-body");
  body.innerHTML = `
    <div class="card cover-module">
      <div class="ring-wrap">
        <svg width="158" height="158" viewBox="0 0 158 158">
          <circle cx="79" cy="79" r="70" class="ring-bg" fill="none" stroke-width="9"/>
          <circle cx="79" cy="79" r="70" class="ring-fg" fill="none" stroke-width="9"
            stroke-dasharray="${CIRCUMFERENCE}" stroke-dashoffset="${offset}"/>
        </svg>
        <div class="ring-center">
          <span class="ring-days" style="color:${d<0?"var(--red)":d<=30?"var(--amber)":"var(--mint)"}">${Math.max(0,d)}</span>
          <span class="ring-caption">Days left</span>
        </div>
      </div>
      <div class="cover-til">${a.addr}</div>
      <div class="cover-sub">Bin tag <b>#${a.code}</b> · ${planObj.name} plan · ${a.autopay?"Autopay ON":"Autopay OFF"}</div>
      ${d>0&&d<=30?'<span class="renew-badge">⏰ Renew before ' + fmtDate(a.expires) + '</span>':""}
    </div>

    ${statusHTML}

    ${d<=30 || d<0 ? `<button class="btn-primary" style="margin-top:14px" onclick="Pay.open()">${d<0?"Restore service":"Renew now"}</button>` : ""}

    <div class="section-label">Account</div>
    <div class="card">
      <div class="lrow" onclick="UI.toggleAutopay()">
        <div class="ic on"><svg><use href="#i-autopay"/></svg></div>
        <div class="flex"><b>Autopay renewal</b><small>${a.autopay?"Never expires again":"Tap to turn on"}</small></div>
        <button class="switch ${a.autopay?'on':''}" id="dash-autopay"></button>
      </div>
      <div class="lrow" onclick="Pay.open()">
        <div class="ic"><svg><use href="#i-card"/></svg></div>
        <div class="flex"><b>Payment method</b><small>${a.card?a.card.brand+" •••• "+a.card.last:"Add a card"}</small></div>
        <svg class="chevron"><use href="#i-chev"/></svg>
      </div>
      <div class="lrow" onclick="Scanner.simulate(a.tag)">
        <div class="ic"><svg><use href="#i-tag"/></svg></div>
        <div class="flex"><b>${tag.label}</b><small>Tag ID #${a.code} · ${tag.short}</small></div>
        <svg class="chevron"><use href="#i-chev"/></svg>
      </div>
    </div>

    <div class="section-label">Support</div>
    <div class="card">
      <div class="lrow" onclick="window.location.href='mailto:help@curbside.example'">
        <div class="ic"><svg><use href="#i-mail"/></svg></div>
        <div class="flex"><b>Message your hauler</b><small>Metro Waste Co.</small></div>
        <svg class="chevron"><use href="#i-chev"/></svg>
      </div>
    </div>`;
}

/* ---------- history ---------- */
function renderHistory(){
  const list = db.transactions.slice().sort((a,b)=>b.t-a.t);
  const a = db.accounts.find(x=>x.id===db.currentId) || db.accounts[0];
  const body = $("#history-body");
  if(!list.length){ body.innerHTML=`<div class="card"><p class="lead-sm" style="text-align:center">No payments yet.</p></div>`; return; }
  body.innerHTML = `<div class="card" style="padding:10px 18px">${list.map(tx=>{
      const acc = db.accounts.find(x=>x.id===tx.acct) || a;
      const plan = PLANS.find(p=>p.id===tx.plan) || PLANS[0];
      return `<div class="txn">
        <div class="ic" style="background:var(--mint-deep);color:var(--mint)"><svg><use href="#i-card"/></svg></div>
        <div class="flex"><b>${plan.name} renewal</b><small>${acc.name} · ${fmtDate(tx.t)}${tx.status==="Autopay"?" · Autopay":""}</small></div>
        <div class="amt">${money(tx.amount)}</div>
      </div>`;
    }).join("")}</div>`;
}

/* ---------- settings ---------- */
function renderSettings(){
  const a = db.accounts.find(x=>x.id===db.currentId) || db.accounts[0];
  $("#settings-body").innerHTML = `
    <div class="section-label">Account info</div>
    <div class="card">
      <div class="lrow"><div class="ic on"><svg><use href="#i-home"/></svg></div><div class="flex"><b>${a.addr}</b><small>Service address</small></div></div>
      <div class="lrow"><div class="ic"><svg><use href="#i-lock"/></svg></div><div class="flex"><b>${a.name}</b><small>${fmtPhone(a.phone)}</small></div></div>
      <div class="lrow" onclick="UI.toggleEmails()"><div class="ic"><svg><use href="#i-mail"/></svg></div><div class="flex"><b>Reminder emails</b><small>30 / 7 / 1 day alerts</small></div>
        <button class="switch ${a.emails?'on':''}"></button>
      </div>
    </div>
    <div class="section-label">Bin identity</div>
    <div class="card">
      <div class="lrow"><div class="ic on"><svg><use href="#${TAG_TYPES[a.tag].icon}"/></svg></div><div class="flex"><b>${TAG_TYPES[a.tag].label}</b><small>Tag #${a.code}</small></div></div>
    </div>
    <div class="section-label">Session</div>
    <button class="btn-secondary" onclick="UI.signOut()">Switch account / Sign out</button>
    <p class="micro" style="text-align:center;margin-top:14px">CurbSide demo v3 · built for waste haulers</p>`;
}

/* ---------- payment bottom sheet ---------- */
const Pay = {
  open(){
    const a = db.accounts.find(x=>x.id===db.currentId) || db.accounts[0];
    const d = daysLeft(a);
    const selected = a.plan || "annual";
    const overlay=$("#pay-overlay"), inner=$("#pay-inner");
    const subtext = d<0 ? "Restore missed pickups" : d<=30 ? "Extend before lapsing" : "Extend coverage";

    inner.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
        <span class="sheet-title">Renew bin service</span>
        <button class="sheet-close" onclick="Pay.close()" aria-label="Close"><svg><use href="#i-x"/></svg></button>
      </div>
      <p class="lead-sm">${a.addr} · ${subtext}</p>
      ${PLANS.map(p=>`
        <div class="plan ${selected===p.id?'sel':''}" data-plan="${p.id}">
          <div class="radio"></div>
          <div class="flex"><b>${p.name}
            ${p.best?'<span class="best">BEST VALUE</span>':''}
          </b><small>${p.sub}</small></div>
          <span class="price">${money(p.price)}</span>
        </div>`).join("")}
      <div class="autopay-box">
        <div class="ic"><svg style="width:20px;height:20px"><use href="#i-autopay"/></svg></div>
        <div class="flex"><b>Turn on autopay</b><small>Renewed automatically so you never think about it</small></div>
        <button class="switch ${a.autopay?'on':''}" id="pay-autopay-toggle"></button>
      </div>
      <div class="planrow" style="margin-top:14px;border-bottom:1px solid var(--line);padding:14px 0">
        <span class="flex"><b>${a.card?a.card.brand+" •••• "+a.card.last:"Add card"}</b>
        <small>${a.card?"Expires 09/28":"Apple Pay / Google Pay / Card"}</small></span>
        <span style="color:var(--mint);font-weight:600;cursor:pointer;font-size:.8rem">Change</span>
      </div>
      <button class="btn-primary apple-pay" onclick="Pay.charge()">Pay ${money(PLANS.find(p=>p.id===selected).price)}</button>
      <p class="micro" style="text-align:center;margin-top:10px">Payments are secure. The tag number never changes.</p>`;

    inner.querySelectorAll(".plan").forEach(p=>{
      p.onclick=()=>{
        a.plan=p.dataset.plan; save();
        inner.querySelectorAll(".plan").forEach(x=>x.classList.toggle("sel",x===p));
        const price = PLANS.find(pl=>pl.id===a.plan).price;
        inner.querySelector(".apple-pay").textContent = `Pay ${money(price)}`;
      };
    });
    inner.querySelector("#pay-autopay-toggle").onclick = ()=>{
      a.autopay=!a.autopay; save(); renderDash();
      inner.querySelector("#pay-autopay-toggle").classList.toggle("on", a.autopay);
      toast(a.autopay?"Autopay turned on":"Autopay turned off");
    };
    overlay.classList.add("open");
  },
  close(){ $("#pay-overlay").classList.remove("open"); },
  charge(){
    const a = db.accounts.find(x=>x.id===db.currentId) || db.accounts[0];
    const plan = PLANS.find(p=>p.id===(a.plan||"annual"));
    const btn = $("#pay-inner .apple-pay");
    btn.disabled=true; btn.textContent="Confirming…";
    setTimeout(()=>{
      a.expires = Math.max(a.expires, Date.now()) + plan.months*31*DAY;
      a.card = a.card || {brand:"Visa", last:"4242"};
      db.transactions.unshift({ t:Date.now(), acct:a.id, plan:plan.id, amount:plan.price, status: a.autopay?"Autopay":"Manual" });
      save();
      Pay.close();
      toast("Service extended to "+fmtDate(a.expires));
      Screens.show("dash");
    }, 900);
  }
};
window.Pay = Pay;

/* ---------- scanner ---------- */
const Scanner = {
  simulate(type){
    const frame=$("#reticle"); const label=$("#finder-label");
    frame.parentElement.classList.add("scanning");
    label.textContent = type==="rfid"?"Reading NFC chip…":"Reading QR sticker…";
    setTimeout(()=>{
      frame.parentElement.classList.remove("scanning");
      const candidate = db.accounts.find(a=>a.tag===type) || db.accounts[Math.floor(Math.random()*db.accounts.length)];
      db.currentId = candidate.id; db.session=true; save();
      toast("Scanned " + TAG_TYPES[candidate.tag].short + " #" + candidate.code);
      Screens.show("dash");
    }, 1400);
  }
};
window.Scanner = Scanner;

$("#manual-form").addEventListener("submit", e=>{
  e.preventDefault();
  const code = $("#manual-input").value.replace(/\D/g,"").slice(0,6);
  const a = db.accounts.find(x=>x.code===code);
  if(a){ db.currentId=a.id; db.session=true; save(); Screens.show("dash"); }
  else toast("Tag not found. Try 102477, 103881, or 104512.","warn");
});

/* ---------- UI helpers ---------- */
const UI = {
  cycleAcct(){
    const idx = db.accounts.findIndex(x=>x.id===db.currentId);
    db.currentId = db.accounts[(idx+1)%db.accounts.length].id;
    save();
    renderDash();
    toast("Switched to " + db.accounts.find(x=>x.id===db.currentId).name + "'s bin");
  },
  toggleAutopay(){
    const a = db.accounts.find(x=>x.id===db.currentId);
    a.autopay=!a.autopay; save(); renderDash();
    toast(a.autopay?"Autopay on — bin never expires":"Autopay off");
  },
  toggleEmails(){
    const a = db.accounts.find(x=>x.id===db.currentId);
    a.emails=!a.emails; save(); renderSettings();
    toast(a.emails?"Reminder emails on":"Reminder emails off");
  },
  signOut(){ db.session=false; db.currentId=null; save(); Screens.show("welcome"); toast("Signed out"); }
};
window.UI = UI;

function toast(msg, type){
  const t=$("#toast");
  t.className = "toast" + (type==="warn"?" warn":"") + " show";
  t.innerHTML = (type==="warn"?'<svg><use href="#i-alert"/></svg>':'') + msg;
  clearTimeout(window.__toast);
  window.__toast = setTimeout(()=>t.classList.remove("show"), 2600);
}

/* ---------- enrollment ---------- */
let enroll = { step:1, tag:"sticker", plan:"annual", autopay:true, addr:"", name:"", phone:"" };
function renderEnroll(){
  const body = $("#enroll-body");
  if(!body) return;
  document.querySelectorAll(".progress i").forEach((s,i)=>{
    s.classList.toggle("done", i+1 < enroll.step);
  });
  if(enroll.step===1){
    body.innerHTML = `
      <h2 style="margin-bottom:8px">Choose your bin tag</h2>
      <p class="lead-sm">We ship it FREE. Each tag has a unique ID — once it's on the bin, service is verified electronically forever.</p>
      ${Object.entries(TAG_TYPES).map(([k,t])=>`
        <div class="tag-pick ${enroll.tag===k?'sel':''}" data-tag="${k}">
          <div class="ti"><svg><use href="#${t.icon}"/></svg></div>
          <div class="flex"><b>${t.label}</b><small>${t.desc}</small></div>
          <span class="free">FREE</span>
        </div>`).join("")}
      <button class="cta" onclick="Enroll.next()">Continue</button>`;
    body.querySelectorAll("[data-tag]").forEach(p=>p.onclick=()=>{enroll.tag=p.dataset.tag;renderEnroll();});
  }
  else if(enroll.step===2){
    body.innerHTML = `
      <h2 style="margin-bottom:8px">Shipping & account</h2>
      <label class="lbl">Service address</label>
      <input id="en-addr" placeholder="214 Maple St, Austin TX">
      <label class="lbl">Full name</label>
      <input id="en-name" placeholder="Your name">
      <label class="lbl">Phone number</label>
      <input id="en-phone" placeholder="(555) 555-0100" inputmode="tel">
      <button class="cta" onclick="Enroll.next()">Continue</button>`;
  }
  else if(enroll.step===3){
    body.innerHTML = `
      <h2 style="margin-bottom:8px">Pick a plan</h2>
      <p class="lead-sm">Coverage starts when your tag ships. Cancel anytime.</p>
      ${PLANS.map(p=>`
        <div class="plan ${enroll.plan===p.id?'sel':''}" data-plan="${p.id}">
          <div class="radio"></div>
          <div class="flex"><b>${p.name}${p.best?' <span class="best">BEST VALUE</span>':''}</b><small>${p.sub}</small></div>
          <span class="price">${money(p.price)}</span>
        </div>`).join("")}
      <div class="autopay-box ${enroll.autopay?'':''}">
        <div class="ic"><svg style="width:20px;height:20px"><use href="#i-autopay"/></svg></div>
        <div class="flex"><b>Autopay renewal</b><small>Never expires again — renews automatically</small></div>
        <button class="switch ${enroll.autopay?'on':''}" id="en-autopay"></button>
      </div>
      <button class="cta" onclick="Enroll.next()">Review &amp; Pay ${money(PLANS.find(p=>p.id===enroll.plan).price)}</button>`;
    body.querySelectorAll("[data-plan]").forEach(p=>p.onclick=()=>{enroll.plan=p.dataset.plan;renderEnroll();});
    body.querySelector("#en-autopay").onclick=()=>{enroll.autopay=!enroll.autopay;renderEnroll();};
  }
  else Enroll.finish();
}
const Enroll = {
  next(){
    if(enroll.step===2){
      enroll.addr=$("#en-addr").value.trim()||"123 New St";
      enroll.name=$("#en-name").value.trim()||"Neighbor";
      enroll.phone=$("#en-phone").value.replace(/\D/g,"")||"5125550100";
    }
    enroll.step++; renderEnroll();
  },
  finish(){
    const code = String(Math.floor(100000+Math.random()*900000));
    db.accounts.push({ id:Date.now(), code, addr:enroll.addr, name:enroll.name, phone:enroll.phone,
      tag:enroll.tag, expires:Date.now()+370*DAY,
      card:{brand:"Visa", last:"4242"}, autopay:enroll.autopay, plan:enroll.plan, emails:true });
    save();
    toast("Activation complete — tag kit ordered");
    enroll = { step:1, tag:"sticker", plan:"annual", autopay:true, addr:"", name:"", phone:"" };
    renderEnroll();
    db.session=true; db.currentId=db.accounts[db.accounts.length-1].id; save();
    Screens.show("dash");
  }
};
window.Enroll = Enroll;

/* ---------- init ---------- */
renderDash(); renderHistory(); renderSettings();
