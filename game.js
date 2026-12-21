(() => {
  "use strict";

  const SAVE_KEY = "starfall-save-v1";
  const layerData = [
    {
      name: "Foundry", currency: "Sparks", goal: "energy", threshold: 100, roman: "I",
      description: "Forge the first light from raw energy. Ascensions turn every new beginning into lasting momentum.",
      intro: "Shape the raw matter of your universe into its first enduring light.",
      disciplines: [
        ["The Crucible", "Each level adds 25% to automatic energy production.", "♨", "production"],
        ["Hand of Creation", "Each level adds 30% to energy gathered by hand.", "✧", "click"],
        ["Frugal Alchemy", "Each level trims 8% from upgrade prices.", "◉", "discount"],
        ["Bright Harvest", "Each level increases Foundry ascension rewards by 20%.", "✦", "prestige"],
        ["Patient Stars", "Each level strengthens idle and offline production by 15%.", "◷", "offline"]
      ]
    },
    {
      name: "Nebula", currency: "Galaxies", goal: "sparks", threshold: 100, roman: "II",
      description: "Gather constellations from spent sparks. Nebula mastery bends production, upgrades, and time.",
      intro: "Your sparks become starfields; the space between them becomes a source of power.",
      disciplines: [
        ["Star Nursery", "Galaxies feed a growing bonus to automatic energy production.", "☼", "production"],
        ["Orbital Resonance", "Every orbiting galaxy amplifies your energy gathering.", "⟲", "click"],
        ["Dark-Matter Ledger", "Dark matter discounts all Foundry upgrades and discipline costs.", "◌", "discount"],
        ["Constellation Map", "Each mapped constellation improves both ascension yields.", "⌘", "prestige"],
        ["Nebula Drift", "A different clock in every nebula amplifies offline gains.", "◷", "offline"]
      ]
    },
    {
      name: "Singularity", currency: "Cosmic seeds", goal: "galaxies", threshold: 100, roman: "III",
      description: "Plant cosmic seeds at the edge of time. The final horizon rewards mastery of every previous one.",
      intro: "Compress entire galaxies into seeds and plant them beyond the edge of forever.",
      disciplines: [
        ["Event-Horizon Engine", "Seeds intensify automatic production with every level.", "◉", "production"],
        ["Quantum Touch", "A collapsed wavefunction makes every manual gather more potent.", "✣", "click"],
        ["Vacuum Theorem", "Empty space reduces the cost of upgrades and lower disciplines.", "∅", "discount"],
        ["Paradox Orchard", "Harvested paradoxes multiply every prestige reward.", "⌁", "prestige"],
        ["Eternal Recurrence", "Time folds inward, increasing offline yield and idle power.", "∞", "offline"]
      ]
    }
  ];

  const makeDefault = () => ({
    energy: 0, sparks: 0, galaxies: 0, seeds: 0,
    lifetimeEnergy: 0, clicks: 0, ascensions: [0, 0, 0], disciplines: [[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]],
    upgrades: { energy: 0, click: 0 }, totalUpgrades: 0, totalDisciplines: 0, playSeconds: 0,
    earned: [], secrets: [], unlockedLayers: [true, false, false], cheats: false, speed: 1, lastTick: Date.now(),
    stats: { energySpent: 0, exports: 0, layersReset: 0, offlineSeconds: 0 }
  });
  let state = makeDefault();
  let toastTimer;
  const selectedDisciplines = [0, 0, 0];
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => {
    if (!Number.isFinite(n)) return "∞";
    if (n < 1000) return Math.floor(n).toLocaleString();
    const units = ["K","M","B","T","Qa","Qi","Sx","Sp","Oc","No","Dc"];
    let value = n, unit = -1;
    while (value >= 1000 && unit < units.length - 1) { value /= 1000; unit++; }
    return value.toFixed(value >= 100 ? 0 : value >= 10 ? 1 : 2) + units[unit];
  };
  const clampNum = (n, fallback = 0) => Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : fallback;
  function normalize(raw) {
    const base = makeDefault();
    const data = { ...base, ...raw };
    for (const key of ["energy","sparks","galaxies","seeds","lifetimeEnergy","clicks","totalUpgrades","totalDisciplines","playSeconds"]) data[key] = clampNum(data[key]);
    data.upgrades = { ...base.upgrades, ...(raw.upgrades || {}) };
    for (const key of ["energy","click"]) data.upgrades[key] = Math.floor(clampNum(data.upgrades[key]));
    data.ascensions = Array.from({length:3},(_,i)=>Math.floor(clampNum(raw.ascensions?.[i])));
    data.disciplines = Array.from({length:3},(_,i)=>Array.from({length:5},(_,j)=>Math.floor(clampNum(raw.disciplines?.[i]?.[j]))));
    data.unlockedLayers = [true, Boolean(raw.unlockedLayers?.[1]), Boolean(raw.unlockedLayers?.[2])];
    data.earned = Array.isArray(raw.earned) ? [...new Set(raw.earned.filter(x=>typeof x==="string"))] : [];
    data.secrets = Array.isArray(raw.secrets) ? [...new Set(raw.secrets.filter(x=>typeof x==="string"))] : [];
    data.cheats = Boolean(data.cheats); data.speed = [1,2,5,10].includes(Number(data.speed)) ? Number(data.speed) : 1;
    data.stats = { ...base.stats, ...(raw.stats || {}) };
    data.lastTick = clampNum(data.lastTick, Date.now()) || Date.now();
    return data;
  }
  function save() {
    state.lastTick = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); $("save-status").textContent = "Saved just now"; }
    catch (error) { $("save-status").textContent = "Save unavailable"; showToast("Could not save your game in this browser."); }
  }
  function load() {
    try {
      const saved = localStorage.getItem(SAVE_KEY);
      if (saved) state = normalize(JSON.parse(saved));
    } catch (error) { showToast("The saved game could not be read; a fresh universe was created."); state = makeDefault(); }
    const offline = Math.min(86400, Math.max(0, (Date.now() - state.lastTick) / 1000));
    if (offline > 5) {
      const gain = energyRate() * offline * offlineMultiplier();
      state.energy += gain; state.lifetimeEnergy += gain;
      state.stats.offlineSeconds += offline;
      if (gain > 0) showToast(`Welcome back. Your universe gathered ${fmt(gain)} energy while you were away.`);
    }
    state.lastTick = Date.now();
  }
  function showToast(message) {
    const el = $("toast"); el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>el.classList.remove("show"), 2600);
  }
  function multiplier(type) {
    const levels = state.disciplines;
    let m = 1;
    if (type === "production") {
      m *= 1 + levels[0][0] * .25;
      m *= 1 + state.galaxies * .05 + levels[1][0] * .15;
      m *= 1 + state.seeds * .1 + levels[2][0] * .2;
      m *= 1 + Math.min(state.earned.length,300) * .002 + state.secrets.length * .03;
    } else if (type === "click") {
      m *= 1 + levels[0][1] * .3;
      m *= 1 + state.galaxies * .08 + levels[1][1] * .2;
      m *= 1 + state.seeds * .12 + levels[2][1] * .2;
      m *= 1 + state.upgrades.click * .08;
    } else if (type === "discount") {
      m *= Math.max(.25, 1 - levels[0][2] * .08);
      m *= Math.max(.3, 1 - levels[1][2] * .04);
      m *= Math.max(.35, 1 - levels[2][2] * .03);
    } else if (type === "prestige") {
      m *= 1 + levels[0][3] * .2;
      m *= 1 + levels[1][3] * .15;
      m *= 1 + levels[2][3] * .25;
      m *= 1 + state.secrets.length * .03;
    } else if (type === "offline") {
      m *= 1 + levels[0][4] * .15;
      m *= 1 + levels[1][4] * .2;
      m *= 1 + levels[2][4] * .25;
    }
    return m * (state.cheats ? 1 : 1);
  }
  function energyRate() {
    return (1 + state.upgrades.energy * 1.5) * multiplier("production") *
      (1 + state.sparks * .03 + state.galaxies * .2 + state.seeds * .5) * state.speed;
  }
  function clickGain() { return (1 + state.upgrades.click) * multiplier("click"); }
  function offlineMultiplier() { return multiplier("offline"); }
  function costFor(kind) {
    const level = kind === "energy" ? state.upgrades.energy : state.upgrades.click;
    return Math.ceil((kind === "energy" ? 10 : 25) * Math.pow(kind === "energy" ? 1.65 : 1.8, level) * multiplier("discount"));
  }
  function prestigeGain(layer) {
    const amount = layer === 0 ? state.energy : layer === 1 ? state.sparks : state.galaxies;
    const threshold = layerData[layer].threshold;
    return amount < threshold ? 0 : Math.max(1, Math.floor(Math.sqrt(amount / threshold) * multiplier("prestige")));
  }
  function disciplineCost(layer,index) {
    const level = state.disciplines[layer][index];
    return Math.ceil((layer === 0 ? 50 : layer === 1 ? 10 : 5) * Math.pow(3, level) * (1 + index * .35) * multiplier("discount"));
  }
  function layerUnlocked(layer) {
    return state.unlockedLayers[layer];
  }
  function doPrestige(layer) {
    const gain = prestigeGain(layer);
    if (!gain) return;
    if (layer === 0) {
      state.energy = 0; state.sparks += gain; state.ascensions[0]++;
      showToast(`Foundry ascended. +${fmt(gain)} ${layerData[0].currency}.`);
    } else if (layer === 1) {
      state.sparks = 0; state.galaxies += gain; state.ascensions[1]++;
      showToast(`Nebula ascended. +${fmt(gain)} ${layerData[1].currency}.`);
    } else {
      state.galaxies = 0; state.seeds += gain; state.ascensions[2]++;
      showToast(`Singularity ascended. +${fmt(gain)} ${layerData[2].currency}.`);
    }
    state.stats.layersReset++; checkAchievements(); render();
  }
  function buyUpgrade(kind) {
    const cost = costFor(kind);
    if (state.energy < cost) return;
    state.energy -= cost; state.stats.energySpent += cost; state.totalUpgrades++;
    state.upgrades[kind]++;
    if (kind === "energy") secret("first-upgrade");
    checkAchievements(); render();
  }
  function buyDiscipline(layer,index) {
    if (!layerUnlocked(layer)) return;
    const resourceKey = ["energy","sparks","galaxies"][layer];
    const cost = disciplineCost(layer,index);
    if (state[resourceKey] < cost) return;
    state[resourceKey] -= cost; state.stats.energySpent += cost;
    state.disciplines[layer][index]++; state.totalDisciplines++;
    checkAchievements(); render();
  }
  function gather() {
    const gain = clickGain(); state.energy += gain; state.lifetimeEnergy += gain; state.clicks++;
    if (state.clicks === 1) secret("first-touch");
    checkAchievements(); render();
  }

  const regularAchievements = [];
  const categories = [
    {key:"energy",name:"Stellar hoarder",description:"Accumulate {n} lifetime energy.",values:[1,5,10,25,50,100,250,500,1e3,2e3,5e3,1e4,2.5e4,5e4,1e5,2.5e5,5e5,1e6,2.5e6,5e6,1e7,2.5e7,5e7,1e8,2.5e8,5e8,1e9,2.5e9,5e9,1e10,2.5e10,5e10,1e11,2.5e11,5e11,1e12,2.5e12,5e12,1e13,2.5e13,5e13,1e14,2.5e14,5e14,1e15,2.5e15,5e15,1e16,5e16,1e17],metric:s=>s.lifetimeEnergy},
    {key:"clicks",name:"A gentle touch",description:"Gather by hand {n} times.",values:[1,2,5,10,20,35,50,75,100,150,200,300,400,500,750,1e3,1500,2e3,3e3,4e3,5e3,7500,1e4,15e3,2e4,3e4,4e4,5e4,7.5e4,1e5,1.5e5,2e5,3e5,4e5,5e5,7.5e5,1e6,1.5e6,2e6,3e6,4e6,5e6,7.5e6,1e7,1.5e7,2e7,3e7,4e7,5e7,1e8],metric:s=>s.clicks},
    {key:"upgrades",name:"Refined machinery",description:"Purchase {n} permanent upgrades.",values:[1,2,3,4,5,7,10,12,15,20,25,30,40,50,60,75,100,125,150,200,250,300,400,500,600,750,1e3,1250,1500,2e3,2500,3e3,4e3,5e3,6e3,7500,1e4,12500,15e3,2e4,25e3,3e4,4e4,5e4,6e4,75e3,1e5,125e3,150e3,2e5],metric:s=>s.totalUpgrades},
    {key:"ascensions",name:"A new beginning",description:"Ascend a prestige layer {n} times.",values:[1,2,3,4,5,7,10,12,15,20,25,30,40,50,60,75,100,125,150,200,250,300,400,500,600,750,1e3,1250,1500,2e3,2500,3e3,4e3,5e3,6e3,7500,1e4,12500,15e3,2e4,25e3,3e4,4e4,5e4,6e4,75e3,1e5,125e3,150e3,2e5],metric:s=>s.ascensions.reduce((a,b)=>a+b,0)},
    {key:"play",name:"Time well spent",description:"Spend {n} minutes among the stars.",values:[1,2,3,5,7,10,15,20,30,45,60,90,120,180,240,360,480,600,900,1200,1800,2400,3600,4800,6000,9000,12000,18000,24000,36000,48000,60000,90000,120000,180000,240000,360000,480000,600000,900000,1200000,1800000,2400000,3600000,4800000,6000000,9000000,12000000,18000000,24000000],metric:s=>s.playSeconds/60},
    {key:"disciplines",name:"Master of the rules",description:"Raise any sub-prestige discipline to level {n}.",values:[1,2,3,4,5,6,7,8,9,10,12,14,16,18,20,22,24,26,28,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100,110,120,130,140,150,160,170,180,190,200,225,250,275,300,350,400],metric:s=>Math.max(...s.disciplines.flat())}
  ];
  categories.forEach(category => category.values.forEach((value,i) => {
    const id = `${category.key}-${i+1}`;
    regularAchievements.push({id,name:`${category.name} ${String(i+1).padStart(2,"0")}`,description:category.description.replace("{n}",fmt(value)),target:value,metric:category.metric,reward:`+0.2% all production`});
  }));
  const secretAchievements = [
    ["first-touch","The first hello","Gather a little energy by hand.","A small spark starts the cosmos."],
    ["first-upgrade","A brighter bulb","Buy your first pulse amplifier.","The machinery remembers."],
    ["first-ascension","Into the light","Ascend the Foundry for the first time.","+3% prestige yield."],
    ["nebula","A sky full of stars","Unlock the Nebula.","+3% all production."],
    ["singularity","The point of no return","Unlock the Singularity.","+3% all production."],
    ["big-energy","A very big number","Hold one million energy at once.","+3% all production."],
    ["many-clicks","No automation needed","Gather energy 100 times by hand.","+3% all production."],
    ["star-counter","Counting the stars","Accumulate 100 Sparks.","+3% all production."],
    ["all-disciplines","Rule bender","Buy a level in all fifteen disciplines.","+3% all production."],
    ["late-night","After hours","Play for an hour in total.","+3% all production."],
    ["speedster","Quick as light","Reach 10× simulation speed.","+3% all production."],
    ["all-seeds","A garden of universes","Accumulate 100 Cosmic seeds.","+3% all production."],
    ["first-secret","A secret among secrets","Uncover your first hidden constellation.","+3% all production."],
    ["cheated","The rules are suggestions","Enable the cheat console.","+3% all production."],
    ["ascend-ten","A practiced beginning","Ascend the Foundry ten times.","+3% prestige yield."],
    ["one-galaxy","A universe in miniature","Earn your first Galaxy.","+3% all production."],
    ["one-seed","Planting forever","Earn your first Cosmic seed.","+3% all production."],
    ["thousand-clicks","Persistent","Gather energy 1,000 times.","+3% all production."],
    ["upgrades-twenty","Well equipped","Own 20 permanent upgrades.","+3% all production."],
    ["discipline-ten","Dedicated","Raise any discipline to level 10.","+3% all production."],
    ["trillion","A truly stellar sum","Accumulate one trillion lifetime energy.","+3% all production."],
    ["weekend","An old friend","Spend 24 hours in this universe.","+3% all production."],
    ["export","Take it with you","Export a save file.","A keepsake from this universe."],
    ["patient","The long way around","Accumulate a day of offline progress.","+3% idle production."]
  ].map(([id,name,description,reward])=>({id,name,description,reward}));
  function secret(id) {
    if (!state.secrets.includes(id) && secretAchievements.some(a=>a.id===id)) {
      const firstFound = state.secrets.length === 0;
      state.secrets.push(id); showToast(`Hidden constellation found: ${secretAchievements.find(a=>a.id===id).name}`);
      if (firstFound && id !== "first-secret") secret("first-secret");
    }
  }
  function checkAchievements() {
    if (state.sparks >= 5 || state.galaxies > 0) state.unlockedLayers[1] = true;
    if (state.galaxies >= 5 || state.seeds > 0) state.unlockedLayers[2] = true;
    for (const a of regularAchievements) {
      if (!state.earned.includes(a.id) && a.metric(state) >= a.target) state.earned.push(a.id);
    }
    if (state.ascensions[0] > 0) secret("first-ascension");
    if (layerUnlocked(1)) secret("nebula");
    if (layerUnlocked(2)) secret("singularity");
    if (state.energy >= 1e6) secret("big-energy");
    if (state.clicks >= 100) secret("many-clicks");
    if (state.sparks >= 100) secret("star-counter");
    if (state.totalDisciplines >= 15) secret("all-disciplines");
    if (state.playSeconds >= 3600) secret("late-night");
    if (state.speed === 10) secret("speedster");
    if (state.seeds >= 100) secret("all-seeds");
    if (state.galaxies >= 1) secret("one-galaxy");
    if (state.seeds >= 1) secret("one-seed");
    if (state.clicks >= 1000) secret("thousand-clicks");
    if (state.totalUpgrades >= 20) secret("upgrades-twenty");
    if (state.ascensions[0] >= 10) secret("ascend-ten");
    if (Math.max(...state.disciplines.flat()) >= 10) secret("discipline-ten");
    if (state.lifetimeEnergy >= 1e12) secret("trillion");
    if (state.playSeconds >= 86400) secret("weekend");
    if (state.stats.offlineSeconds >= 86400) secret("patient");
  }
  function earnedAchievementCount() { return state.earned.length; }
  function renderResources() {
    const items = [["ENERGY",state.energy,`+${fmt(energyRate())}/s`],["SPARKS",state.sparks,`${state.ascensions[0]} ascensions`],["GALAXIES",state.galaxies,`${state.ascensions[1]} ascensions`],["COSMIC SEEDS",state.seeds,`${state.ascensions[2]} ascensions`]];
    $("resource-rack").innerHTML=items.map(([name,value,rate])=>`<div class="resource"><div class="resource-label">${name}</div><div class="resource-value">${fmt(value)}</div><div class="resource-rate">${rate}</div></div>`).join("");
  }
  function renderJourney() {
    $("energy-display").textContent=fmt(state.energy); $("energy-rate").textContent=fmt(energyRate());
    $("lifetime-energy").textContent=fmt(state.lifetimeEnergy); $("foundry-ascensions").textContent=fmt(state.ascensions[0]);
    $("run-time").textContent=`${fmt(state.playSeconds)} seconds played`;
    const eCost=costFor("energy"), cCost=costFor("click");
    $("energy-cost").textContent=fmt(eCost); $("click-cost").textContent=fmt(cCost);
    $("buy-energy").disabled=state.energy<eCost; $("buy-click").disabled=state.energy<cCost;
    const gain=prestigeGain(0), quick=$("quick-prestige");
    quick.hidden=!gain; quick.textContent=`Ascend the Foundry · +${fmt(gain)} Sparks`;
    const milestones=[
      ["✧","Gather energy","Gather energy to power your first engine.",state.energy>0],
      ["♨","Build an amplifier","Buy a pulse amplifier to generate energy automatically.",state.upgrades.energy>0],
      ["◈","Forge a Spark","Reach 100 energy and ascend the Foundry.",state.sparks>0],
      ["☼","Open the Nebula","Accumulate 5 Sparks to discover the next horizon.",layerUnlocked(1)],
      ["∞","Reach the Singularity","Accumulate 5 Galaxies to unlock the final horizon.",layerUnlocked(2)]
    ];
    $("milestone-list").innerHTML=milestones.map(([icon,title,desc,done])=>`<div class="milestone ${done?"done":""}"><span class="milestone-icon">${done?"✓":icon}</span><span>${title}<small style="display:block;color:#7d8ba0;font-size:8px;margin-top:3px">${desc}</small></span></div>`).join("");
    $("discipline-preview").innerHTML=layerData[0].disciplines.map((d,i)=>disciplineCard(0,i,true)).join("");
  }
  function disciplineCard(layer,index,preview=false) {
    const [name,description,icon,type]=layerData[layer].disciplines[index], level=state.disciplines[layer][index];
    const unlocked=layerUnlocked(layer), key=["energy","sparks","galaxies"][layer], cost=disciplineCost(layer,index);
    const amount=state[key], labels={production:"Production",click:"Gather",discount:"Discount",prestige:"Ascension",offline:"Offline"};
    return `<article class="discipline-card ${unlocked?"":"locked"}"><div class="discipline-icon">${icon}</div><h3>${name}</h3><p>${description}</p><div class="discipline-footer"><span>Level <b class="level">${level}</b> · ${labels[type]}</span>${preview?`<button class="text-button" data-open-discipline="${layer},${index}">Details →</button>`:`<button class="buy-button" data-discipline="${layer},${index}" ${!unlocked||amount<cost?"disabled":""}>${unlocked?`Upgrade · ${fmt(cost)} ${layerData[layer].currency}`:"Locked"}</button>`}</div></article>`;
  }
  function renderPrestige() {
    const currencies=["sparks","galaxies","seeds"];
    layerData.forEach((layer,i)=>{
      const currency=currencies[i], gain=prestigeGain(i);
      $(`layer-status-${i}`).textContent=layerUnlocked(i)?fmt(state[currency]):"LOCKED";
      $(`layer-intro-${i}`).innerHTML=`<div><h3>${layer.name} · Horizon ${layer.roman}</h3><p>${layer.intro}</p></div><div class="layer-total">${fmt(state[currency])}<br>${layer.currency} · ${state.ascensions[i]} ascensions</div>`;
      $(`prestige-banner-${i}`).innerHTML=`<div><strong>${layerUnlocked(i)?`Ascend the ${layer.name}`:`${layer.name} horizon locked`}</strong><p>${layerUnlocked(i)?`Requires ${fmt(layer.threshold)} ${layer.goal}. Your ${layer.currency} and sub-prestige levels persist; ${layer.goal} resets.`:"Reach the previous horizon and accumulate its prestige currency to unlock this layer."}</p></div><button class="primary-button" data-prestige="${i}" ${gain===0?"disabled":""}>${gain?`Ascend · +${fmt(gain)} ${layer.currency}`:`Need ${fmt(layer.threshold)} ${layer.goal}`}</button>`;
      const selected=selectedDisciplines[i];
      $(`discipline-tabs-${i}`).innerHTML=layer.disciplines.map(([name],j)=>`<button class="sub-tab ${j===selected?"active":""}" id="discipline-tab-${i}-${j}" role="tab" aria-selected="${j===selected}" aria-controls="discipline-grid-${i}" tabindex="${j===selected?0:-1}" data-discipline-tab="${i},${j}"><span>${name}</span><b>${state.disciplines[i][j]}</b></button>`).join("");
      const [name,description,icon,type]=layer.disciplines[selected], resourceKey=["energy","sparks","galaxies"][i], cost=disciplineCost(i,selected), amount=state[resourceKey];
      const labels={production:"Production",click:"Gather",discount:"Discount",prestige:"Ascension",offline:"Offline"};
      $(`discipline-grid-${i}`).setAttribute("aria-labelledby",`discipline-tab-${i}-${selected}`);
      $(`discipline-grid-${i}`).innerHTML=`<article class="discipline-card ${layerUnlocked(i)?"":"locked"}"><div class="discipline-icon">${icon}</div><div class="sub-layer-details"><div><p class="eyebrow">${labels[type]} SPECIALIZATION</p><h3>${name}</h3></div><span class="sub-layer-level">LEVEL ${state.disciplines[i][selected]}</span></div><p>${description}</p><div class="sub-layer-footer"><span>${layerUnlocked(i)?`Available ${layer.currency}: <strong>${fmt(amount)}</strong>`:"Unlock this prestige layer to purchase upgrades."}</span><button class="primary-button" data-discipline="${i},${selected}" ${!layerUnlocked(i)||amount<cost?"disabled":""}>${layerUnlocked(i)?`Upgrade · ${fmt(cost)} ${layer.currency}`:"Locked"}</button></div></article>`;
    });
  }
  function renderAchievements() {
    $("achievement-count").textContent=earnedAchievementCount(); $("achievement-progress").textContent=`${earnedAchievementCount()} / ${regularAchievements.length}`;
    const q=$("achievement-search").value.toLowerCase(), filter=$("achievement-filter").value;
    const list=regularAchievements.filter(a=>(a.name+" "+a.description).toLowerCase().includes(q)&&(filter==="all"||(filter==="earned")===state.earned.includes(a.id)));
    $("achievement-grid").innerHTML=list.map(a=>{const earned=state.earned.includes(a.id);return `<article class="achievement ${earned?"earned":""}"><span class="achievement-icon">${earned?"✦":"◇"}</span><div><strong>${a.name}</strong><p>${a.description}</p><span class="reward">${earned?"✓ Discovered · ":""}${a.reward}</span></div></article>`}).join("")||'<p class="muted">No achievements match your search.</p>';
  }
  function renderSecrets() {
    $("secret-count").textContent=state.secrets.length; $("secret-progress").textContent=`${state.secrets.length} / ${secretAchievements.length}`;
    $("secret-grid").innerHTML=secretAchievements.map(a=>{const earned=state.secrets.includes(a.id);return `<article class="achievement secret-achievement ${earned?"earned":""}"><span class="achievement-icon">${earned?"⌁":"?"}</span><div><strong>${earned?a.name:"Unknown constellation"}</strong><p>${earned?a.description:"The universe is keeping this one to itself…"} </p><span class="reward">${earned?`✓ Uncovered · ${a.reward}`:"Hidden reward"}</span></div></article>`}).join("");
  }
  function renderCheats() {
    $("cheats-enabled").checked=state.cheats;
    for(const [id,key] of [["cheat-energy","energy"],["cheat-stardust","sparks"],["cheat-galaxies","galaxies"],["cheat-seeds","seeds"]]) $(id).value=Math.floor(state[key]);
    $("cheat-speed").value=String(state.speed);
  }
  function render() {
    renderResources();renderJourney();renderPrestige();renderAchievements();renderSecrets();renderCheats();
    const activeTab=document.querySelector(".view.active")?.id.replace("view-","");
    document.querySelectorAll(".tab").forEach(button=>button.classList.toggle("active",button.dataset.tab===activeTab));
  }
  function openTab(name) {
    document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));
    document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${name}`));
  }
  function setResource(key,value) { state[key]=clampNum(value); }
  function runCheat(action) {
    if (!state.cheats) { showToast("Enable the cheat console first."); return; }
    if(action==="resources"){
      setResource("energy",$("cheat-energy").value);setResource("sparks",$("cheat-stardust").value);setResource("galaxies",$("cheat-galaxies").value);setResource("seeds",$("cheat-seeds").value);
    }else if(action==="unlock"){
      const tier=Number($("cheat-layer").value);
      if(tier>=1)state.unlockedLayers[1]=true;
      if(tier>=2)state.unlockedLayers[2]=true;
    }else if(action==="prestige"){
      const amount=clampNum($("cheat-grant").value);
      state.sparks+=amount;state.galaxies+=amount;state.seeds+=amount;
    }else if(action==="all-disciplines"){
      state.disciplines=state.disciplines.map(row=>row.map(()=>10));state.totalDisciplines=Math.max(state.totalDisciplines,150);
    }else if(action==="achievements"){
      state.earned=regularAchievements.map(a=>a.id);
    }else if(action==="secrets"){
      state.secrets=secretAchievements.map(a=>a.id);
    }else if(action==="offline"){
      const gain=energyRate()*86400*offlineMultiplier();state.energy+=gain;state.lifetimeEnergy+=gain;state.stats.offlineSeconds+=86400;secret("patient");
    }else if(action==="autos"){
      state.upgrades.energy+=100;state.upgrades.click+=100;state.totalUpgrades+=200;
    }
    checkAchievements();render();save();showToast("Cheat applied to this universe.");
  }
  document.addEventListener("click",event=>{
    const target=event.target.closest("button");if(!target)return;
    if(target.classList.contains("tab"))openTab(target.dataset.tab);
    if(target.dataset.openDiscipline){
      const [layer,index]=target.dataset.openDiscipline.split(",").map(Number);
      selectedDisciplines[layer]=index;renderPrestige();openTab(["foundry","nebula","singularity"][layer]);
    }
    if(target.dataset.disciplineTab){
      const [layer,index]=target.dataset.disciplineTab.split(",").map(Number);
      selectedDisciplines[layer]=index;renderPrestige();$(`discipline-tab-${layer}-${index}`).focus();
    }
    if(target.id==="gather-button")gather();
    if(target.id==="buy-energy")buyUpgrade("energy");
    if(target.id==="buy-click")buyUpgrade("click");
    if(target.id==="quick-prestige")doPrestige(0);
    if(target.dataset.prestige!==undefined)doPrestige(Number(target.dataset.prestige));
    if(target.dataset.discipline){const [l,i]=target.dataset.discipline.split(",").map(Number);buyDiscipline(l,i);}
    if(target.id==="save-button"){save();showToast("Universe saved.");}
    if(target.id==="export-button"){
      try{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="starfall-save.json";a.click();URL.revokeObjectURL(url);state.stats.exports++;secret("export");save();showToast("Save exported.");}
      catch(error){showToast("Could not export the save file.");}
    }
    if(target.id==="import-button")$("import-file").click();
    if(target.dataset.cheat)runCheat(target.dataset.cheat);
    if(target.id==="reset-save"){
      if(confirm("Erase this universe and begin again? This cannot be undone.")){state=makeDefault();save();render();showToast("A new universe is born.");}
    }
  });
  $("import-file").addEventListener("change",async event=>{
    const file=event.target.files?.[0];if(!file)return;
    try{const parsed=JSON.parse(await file.text());if(!parsed||typeof parsed!=="object")throw new Error("Invalid save");state=normalize(parsed);state.lastTick=Date.now();checkAchievements();save();render();showToast("Universe imported.");}
    catch(error){showToast("That file is not a valid Starfall save.");}
    event.target.value="";
  });
  $("cheats-enabled").addEventListener("change",event=>{
    state.cheats=event.target.checked;if(state.cheats)secret("cheated");render();save();
    showToast(state.cheats?"Cheat console enabled.":"Cheat console disabled.");
  });
  $("cheat-speed").addEventListener("change",event=>{state.speed=Number(event.target.value)||1;checkAchievements();render();save();});
  $("achievement-search").addEventListener("input",renderAchievements);
  $("achievement-filter").addEventListener("change",renderAchievements);
  document.addEventListener("keydown",event=>{
    const target=event.target.closest("[data-discipline-tab]");if(!target)return;
    const [layer,index]=target.dataset.disciplineTab.split(",").map(Number),last=layerData[layer].disciplines.length-1;
    const next=event.key==="ArrowRight"?(index===last?0:index+1):event.key==="ArrowLeft"?(index===0?last:index-1):event.key==="Home"?0:event.key==="End"?last:null;
    if(next===null)return;
    event.preventDefault();selectedDisciplines[layer]=next;renderPrestige();$(`discipline-tab-${layer}-${next}`).focus();
  });
  document.addEventListener("keydown",event=>{if(event.code==="Space"&&!event.repeat&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){event.preventDefault();gather();}});
  load();checkAchievements();render();
  let previous=Date.now(),tickCount=0;
  setInterval(()=>{
    const now=Date.now(),elapsed=Math.min(5,(now-previous)/1000);previous=now;
    const gain=energyRate()*elapsed;
    if(gain>0){state.energy+=gain;state.lifetimeEnergy+=gain;}
    state.playSeconds+=elapsed;checkAchievements();render();
    if(++tickCount%5===0)save();
  },1000);
  window.addEventListener("beforeunload",save);
})();
