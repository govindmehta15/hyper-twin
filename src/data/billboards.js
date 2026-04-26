/**
 * Indian city billboard data.
 * CURATED: real landmark positions, real brands.
 * GENERATED: dense grids around each city center — use generateCityGrid() at runtime.
 */

// ── Curated landmark billboards ───────────────────────────────────────────────
export const BILLBOARD_DATA = [

  // MUMBAI
  { id:'mum-01', lat:19.0651, lng:72.8677, type:'hologram',   headline:'TATA NEXON EV',         subline:'CHARGE THE FUTURE · 500KM',      color:'#00e5ff', accent:'#ff6d00', brand:'TATA MOTORS',   tech:true  },
  { id:'mum-02', lat:18.9256, lng:72.8242, type:'ad',         headline:'JIO 6G INDIA',           subline:'10 GBPS · NETWORK OF TOMORROW',  color:'#0033ff', accent:'#00e5ff', brand:'RELIANCE JIO',  tech:true  },
  { id:'mum-03', lat:19.0417, lng:72.8540, type:'technical',  headline:'GRID NODE MH-07',        subline:'POWER: 98.4% · UPTIME: 99.97%',  color:'#39ff14', accent:'#fff',    brand:'ADANI POWER',   tech:true  },
  { id:'mum-04', lat:19.0176, lng:72.8155, type:'ticker',     headline:'SENSEX: 82,451 ▲ +1.2%', subline:'NIFTY: 25,132 · LIVE NSE DATA',  color:'#ffff00', accent:'#ff4400', brand:'BSE INDIA',     tech:false },
  { id:'mum-05', lat:19.0048, lng:72.8309, type:'ad',         headline:'INFOSYS HYPER CLOUD',    subline:'AI · ML · QUANTUM COMPUTE',      color:'#7c3aed', accent:'#00e5ff', brand:'INFOSYS',       tech:true  },
  { id:'mum-06', lat:19.0760, lng:72.8777, type:'wanted',     headline:'SWIGGY INSTAMART',       subline:'10 MIN DELIVERY · 800 CITIES',   color:'#ff5722', accent:'#fff',    brand:'SWIGGY',        tech:false },
  { id:'mum-07', lat:18.9400, lng:72.8347, type:'hologram',   headline:'MAHINDRA XEV 9E',        subline:'RANGE: 656KM · ADAS LEVEL 3',    color:'#e91e63', accent:'#fff',    brand:'MAHINDRA',      tech:true  },
  { id:'mum-08', lat:19.0550, lng:72.8405, type:'technical',  headline:'5G CELL MUM-BKC-3',      subline:'BAND: N78 · USERS: 4,211 LIVE',  color:'#00bcd4', accent:'#fff',    brand:'AIRTEL 5G',     tech:true  },
  { id:'mum-09', lat:19.0330, lng:72.8656, type:'ad',         headline:'HDFC SMART HOME LOAN',   subline:'@6.5% · INSTANT SANCTION',       color:'#1565c0', accent:'#ffeb3b', brand:'HDFC BANK',     tech:false },
  { id:'mum-10', lat:18.9988, lng:72.8479, type:'ticker',     headline:'MUMBAI PORT · 22 SHIPS DOCKED', subline:'CARGO: 48MT THIS MONTH',  color:'#607d8b', accent:'#ffeb3b', brand:'MUMBAI PORT',   tech:false },

  // DELHI
  { id:'del-01', lat:28.6315, lng:77.2167, type:'hologram',   headline:'BHARAT SPACE MISSION',   subline:'ISRO · NEXT LAUNCH: 47 DAYS',    color:'#ff9900', accent:'#fff',    brand:'ISRO',          tech:true  },
  { id:'del-02', lat:28.4950, lng:77.0880, type:'technical',  headline:'DATA CENTER DL-04',      subline:'LATENCY: 0.3ms · NODES: 48,000', color:'#00e5ff', accent:'#39ff14', brand:'GOOGLE INDIA',  tech:true  },
  { id:'del-03', lat:28.6129, lng:77.2295, type:'ad',         headline:'MAKE IN INDIA 2035',     subline:'SEMICONDUCTOR · DEFENCE · AI',   color:'#ff6600', accent:'#fff',    brand:'GOVT. INDIA',   tech:false },
  { id:'del-04', lat:28.5562, lng:77.1210, type:'ticker',     headline:'AI-301 DEL→NYC · ON TIME', subline:'T3 · GATE D42 · BOARDING',    color:'#3b82f6', accent:'#fff',    brand:'AIR INDIA',     tech:false },
  { id:'del-05', lat:28.5247, lng:77.1580, type:'hologram',   headline:'HYUNDAI IONIQ 9',        subline:'0–100 IN 3.4s · 650 KM RANGE',  color:'#00bcd4', accent:'#ff5252', brand:'HYUNDAI INDIA', tech:true  },
  { id:'del-06', lat:28.6448, lng:77.2167, type:'ad',         headline:'SAMSUNG GALAXY AI',      subline:'ON-DEVICE AI · FOLD 7',          color:'#1428a0', accent:'#00e5ff', brand:'SAMSUNG',       tech:true  },
  { id:'del-07', lat:28.6280, lng:77.3649, type:'technical',  headline:'METRO NODE DL-PINK',     subline:'TRAINS: 24 ACTIVE · 99.2% OT',   color:'#e91e63', accent:'#fff',    brand:'DMRC',          tech:false },
  { id:'del-08', lat:28.5672, lng:77.3210, type:'wanted',     headline:'ZEPTO HYPER',            subline:'GROCERY IN 10 MIN · NOW IN DL',  color:'#7c3aed', accent:'#fff',    brand:'ZEPTO',         tech:false },
  { id:'del-09', lat:28.4890, lng:77.0826, type:'hologram',   headline:'DLF CYBER HUB 2.0',      subline:'50 RESTAURANTS · AR MENU',       color:'#ff9800', accent:'#212121', brand:'DLF',           tech:true  },
  { id:'del-10', lat:28.6350, lng:77.2250, type:'tower',      headline:'HYPERTWIN NODE DEL',     subline:'SYNC: ACTIVE · USERS ONLINE: 2M',color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN',     tech:true  },

  // BANGALORE
  { id:'blr-01', lat:12.9352, lng:77.6245, type:'hologram',   headline:'FLIPKART QUANTUM',       subline:'DELIVERY IN 30 MIN · DRONE',     color:'#ff9800', accent:'#212121', brand:'FLIPKART',      tech:true  },
  { id:'blr-02', lat:12.8399, lng:77.6770, type:'technical',  headline:'INFOSYS CAMPUS NODE',    subline:'ACTIVE DEVS: 42,318 · CI: ✓',   color:'#00e676', accent:'#fff',    brand:'INFOSYS',       tech:true  },
  { id:'blr-03', lat:12.9758, lng:77.6096, type:'ad',         headline:'AMAZON AWS AP-SOUTH-1',  subline:'3 AZs · 200+ SERVICES LIVE',     color:'#ff9900', accent:'#232f3e', brand:'AMAZON AWS',    tech:true  },
  { id:'blr-04', lat:12.9698, lng:77.7500, type:'tower',      headline:'HYPERTWIN NODE BLR',     subline:'SYNC: 2ms · UPLINK: ACTIVE',     color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN',     tech:true  },
  { id:'blr-05', lat:12.9784, lng:77.6408, type:'wanted',     headline:'ZOMATO HYPURR',          subline:'10 MIN DELIVERY · 500+ CITIES',  color:'#f44336', accent:'#fff',    brand:'ZOMATO',        tech:false },
  { id:'blr-06', lat:13.0359, lng:77.5970, type:'ad',         headline:'MICROSOFT AZURE AI',     subline:'BUILD · DEPLOY · SCALE INDIA',   color:'#0078d4', accent:'#50e6ff', brand:'MICROSOFT',     tech:true  },
  { id:'blr-07', lat:12.9716, lng:77.5946, type:'technical',  headline:'TRAFFIC NODE BLR-7',     subline:'FLOW: MODERATE · ETD: +8 MIN',   color:'#ff5722', accent:'#fff',    brand:'BMTC SMART',    tech:false },
  { id:'blr-08', lat:12.9550, lng:77.7090, type:'hologram',   headline:'TESLA INDIA SHOWROOM',   subline:'MODEL Y · CYBERTRUCK LAUNCH',    color:'#cc0000', accent:'#fff',    brand:'TESLA',         tech:true  },
  { id:'blr-09', lat:12.9050, lng:77.6550, type:'ad',         headline:'BYJU\'S ALPHA',          subline:'AI TUTOR · 150M STUDENTS',       color:'#6200ea', accent:'#fff',    brand:'BYJU\'S',       tech:true  },
  { id:'blr-10', lat:13.0100, lng:77.5550, type:'ticker',     headline:'NAMMA METRO: PURPLE · GREEN ON TIME', subline:'NEXT: KR PURAM 3 MIN', color:'#9c27b0', accent:'#fff', brand:'BMRCL',        tech:false },

  // HYDERABAD
  { id:'hyd-01', lat:17.4435, lng:78.3772, type:'hologram',   headline:'MICROSOFT AI INDIA',     subline:'AZURE OPENAI · GPT-5 LIVE',      color:'#0078d4', accent:'#50e6ff', brand:'MICROSOFT',     tech:true  },
  { id:'hyd-02', lat:17.4400, lng:78.3489, type:'technical',  headline:'TCS QUANTUM LAB',        subline:'QUBITS: 1024 · COHERENCE: 99.1%',color:'#00e5ff', accent:'#ff9900', brand:'TCS',           tech:true  },
  { id:'hyd-03', lat:17.3616, lng:78.4747, type:'ad',         headline:'TELANGANA SMART CITY',   subline:'5G COVERAGE: 98% · 2025',        color:'#ff5722', accent:'#fff',    brand:'TS GOVT.',      tech:false },
  { id:'hyd-04', lat:17.4239, lng:78.4738, type:'hologram',   headline:'AMAZON INDIA HQ2',       subline:'15,000 ENGINEERS · HYDERABAD',   color:'#ff9900', accent:'#232f3e', brand:'AMAZON',        tech:true  },
  { id:'hyd-05', lat:17.4126, lng:78.2615, type:'ad',         headline:'CYBERABAD METRO EXT.',   subline:'PHASE 3 · 2026 · 58 NEW STATIONS',color:'#e91e63', accent:'#fff',   brand:'HMRL',          tech:false },
  { id:'hyd-06', lat:17.4947, lng:78.3996, type:'technical',  headline:'PHARMA NODE HYD-02',     subline:'EXPORTS: $4.2B · 25 ACTIVE PLANTS',color:'#00e676', accent:'#fff',  brand:'BULK DRUGS',    tech:false },
  { id:'hyd-07', lat:17.3850, lng:78.4867, type:'wanted',     headline:'SWIGGY BOLT',            subline:'10 MIN · NOW IN HYDERABAD',      color:'#ff5722', accent:'#fff',    brand:'SWIGGY',        tech:false },

  // CHENNAI
  { id:'chn-01', lat:13.0858, lng:80.2101, type:'ad',         headline:'CHENNAI METRO PHASE 3',  subline:'107 KM NETWORK · 2026 COMPLETE', color:'#0d47a1', accent:'#ffeb3b', brand:'CMRL',          tech:false },
  { id:'chn-02', lat:12.9165, lng:80.2284, type:'technical',  headline:'WIPRO NEURAL HUB',       subline:'ACTIVE MODELS: 2,847 · TPS: 1.2M',color:'#8bc34a', accent:'#212121',brand:'WIPRO',         tech:true  },
  { id:'chn-03', lat:13.0674, lng:80.2376, type:'hologram',   headline:'RENAULT KIGER EV',       subline:'INDIA MADE · 450KM RANGE',       color:'#ffcc00', accent:'#000',    brand:'RENAULT',       tech:true  },
  { id:'chn-04', lat:13.0100, lng:80.2600, type:'ad',         headline:'TN SEMICONDUCTOR PARK',  subline:'FOXCONN · VEDANTA · 2025 LIVE',  color:'#ff9800', accent:'#fff',    brand:'TN GOVT.',      tech:true  },
  { id:'chn-05', lat:13.0500, lng:80.2780, type:'ticker',     headline:'CHENNAI PORT · CARGO 92MT', subline:'SHIPS: 31 DOCKED · LIVE',     color:'#607d8b', accent:'#ffeb3b', brand:'CHPT',          tech:false },

  // KOLKATA
  { id:'kol-01', lat:22.5764, lng:88.4342, type:'hologram',   headline:'KOLKATA FINTECH HUB',    subline:'TRANSACTIONS: 18B/DAY',          color:'#e91e63', accent:'#fff',    brand:'RBI INDIA',     tech:true  },
  { id:'kol-02', lat:22.5852, lng:88.3468, type:'ticker',     headline:'KOL PORT · CARGO: 72MT · 14 SHIPS', subline:'SHIPPING LANES ACTIVE', color:'#607d8b', accent:'#ffeb3b', brand:'KPT',        tech:false },
  { id:'kol-03', lat:22.5726, lng:88.3639, type:'ad',         headline:'KOLKATA METRO PURPLE',   subline:'PHASE 2 · JOKA TO ESPLANADE',    color:'#9c27b0', accent:'#fff',    brand:'KMRC',          tech:false },
  { id:'kol-04', lat:22.5958, lng:88.4085, type:'technical',  headline:'EAST INDIA DATA HUB',    subline:'LATENCY: 0.8ms · NODES: 12,400', color:'#00bcd4', accent:'#fff',    brand:'TATA COMM.',    tech:true  },
  { id:'kol-05', lat:22.5500, lng:88.3700, type:'hologram',   headline:'HOWRAH SMART BRIDGE',    subline:'SENSORS: 2048 · LOAD: NOMINAL',  color:'#ff9800', accent:'#fff',    brand:'KOLKATA SMART', tech:true  },

  // PUNE
  { id:'pun-01', lat:18.5912, lng:73.7389, type:'technical',  headline:'PERSISTENT SYSTEMS',     subline:'CLOUD NODES: 84 · PUNE-1',       color:'#ff6f00', accent:'#fff',    brand:'PERSISTENT',    tech:true  },
  { id:'pun-02', lat:18.5362, lng:73.8935, type:'ad',         headline:'BAJAJ CHETAK EV GEN3',   subline:'RANGE: 150KM · CHARGE: 45MIN',   color:'#2196f3', accent:'#fff',    brand:'BAJAJ AUTO',    tech:true  },
  { id:'pun-03', lat:18.5204, lng:73.8567, type:'hologram',   headline:'PUNE METRO LINE 2',      subline:'32.1 KM · 2025 OPERATIONAL',     color:'#e91e63', accent:'#fff',    brand:'PMRDA',         tech:false },
  { id:'pun-04', lat:18.5679, lng:73.9143, type:'wanted',     headline:'BLINKIT EXPRESS',        subline:'GROCERY · 10 MIN · PUNE',        color:'#ffcc00', accent:'#000',    brand:'BLINKIT',       tech:false },

  // AHMEDABAD
  { id:'ahm-01', lat:23.1584, lng:72.6786, type:'hologram',   headline:'INDIA INTL. FINTECH',    subline:'GIFT CITY · IFSC · 400+ FIRMS',  color:'#00bcd4', accent:'#ff9800', brand:'IFSCA',         tech:true  },
  { id:'ahm-02', lat:23.0225, lng:72.5071, type:'technical',  headline:'SOLAR GRID GJ-12',       subline:'OUTPUT: 2.4GW · CO₂ SAVED: 8MT', color:'#ffeb3b', accent:'#ff6f00', brand:'ADANI GREEN',   tech:true  },
  { id:'ahm-03', lat:23.0300, lng:72.5870, type:'ad',         headline:'AMUL DAIRY 2.0',         subline:'IoT FARMS · BLOCKCHAIN MILK',    color:'#ff9800', accent:'#fff',    brand:'AMUL',          tech:true  },
  { id:'ahm-04', lat:23.0469, lng:72.6536, type:'ticker',     headline:'AHM RING ROAD · TRAFFIC CLEAR', subline:'BRTS: ON SCHEDULE',       color:'#4caf50', accent:'#fff',    brand:'AMTS',          tech:false },

  // JAIPUR
  { id:'jai-01', lat:26.9124, lng:75.7873, type:'ad',         headline:'RAJASTHAN SOLAR BELT',   subline:'WORLD LARGEST SOLAR PARK · 50GW',color:'#ff9800', accent:'#fff',    brand:'RRECL',         tech:false },
  { id:'jai-02', lat:26.8955, lng:75.8089, type:'hologram',   headline:'JAIPUR METRO PHASE 2',   subline:'23 NEW STATIONS · 2026',         color:'#e91e63', accent:'#fff',    brand:'JMRC',          tech:false },
  { id:'jai-03', lat:26.9260, lng:75.8235, type:'technical',  headline:'RAJCOMP DATA NODE',      subline:'e-GOV SERVICES: 1,200 ACTIVE',   color:'#00bcd4', accent:'#fff',    brand:'RAJCOMP',       tech:true  },

  // LUCKNOW
  { id:'lko-01', lat:26.8467, lng:80.9462, type:'ad',         headline:'UTTAR PRADESH EXPRESSWAY',subline:'AGRA-LUCKNOW 302KM · 100 KMPH', color:'#4caf50', accent:'#fff',    brand:'UPEIDA',        tech:false },
  { id:'lko-02', lat:26.8681, lng:80.9915, type:'hologram',   headline:'LUCKNOW METRO RED',      subline:'CHARBAGH ↔ MUNSHIPULIA',         color:'#f44336', accent:'#fff',    brand:'LMRC',          tech:false },
  { id:'lko-03', lat:26.8104, lng:80.9491, type:'wanted',     headline:'MEESHO ULTRA',           subline:'100M SELLERS · FASHION LIVE',    color:'#9c27b0', accent:'#fff',    brand:'MEESHO',        tech:false },

  // SURAT
  { id:'srt-01', lat:21.1702, lng:72.8311, type:'technical',  headline:'SURAT DIAMOND BOURSE',   subline:'TRADES: $24B/YR · LIVE PRICES',  color:'#e5d011', accent:'#000',    brand:'SDB',           tech:true  },
  { id:'srt-02', lat:21.1957, lng:72.7946, type:'ad',         headline:'SURAT TEXTILE HUB',      subline:'18B METRES/YR · EXPORTS LIVE',   color:'#ff9800', accent:'#fff',    brand:'SGCCI',         tech:false },

  // HYPERTWIN NETWORK NODES
  { id:'ht-blr',  lat:12.9716, lng:77.5946, type:'tower', headline:'HYPERTWIN BLR-α',  subline:'SYNC: 2ms · USERS: 48K',  color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN', tech:true },
  { id:'ht-del',  lat:28.6315, lng:77.2167, type:'tower', headline:'HYPERTWIN DEL-α',  subline:'SYNC: 1ms · USERS: 120K', color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN', tech:true },
  { id:'ht-mum',  lat:19.0760, lng:72.8777, type:'tower', headline:'HYPERTWIN MUM-α',  subline:'SYNC: 1ms · USERS: 200K', color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN', tech:true },
  { id:'ht-hyd',  lat:17.4435, lng:78.3772, type:'tower', headline:'HYPERTWIN HYD-α',  subline:'SYNC: 3ms · USERS: 65K',  color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN', tech:true },
  { id:'ht-chn',  lat:13.0674, lng:80.2376, type:'tower', headline:'HYPERTWIN CHN-α',  subline:'SYNC: 2ms · USERS: 55K',  color:'#7c3aed', accent:'#00e5ff', brand:'HYPERTWIN', tech:true },
]

// ── Dense procedural grid generator ──────────────────────────────────────────
// Generates a tight grid of billboards around a city centre.
// Called at runtime so we don't bloat the static array.

export const PROC_POOL = [
  // brands cycling array
  { type:'ad',        headline:'AIRTEL 5G MAX',       subline:'1 GBPS IN YOUR POCKET',         color:'#e53935', accent:'#fff',    brand:'AIRTEL',       tech:true  },
  { type:'ad',        headline:'VI 5G ULTRA',         subline:'NETWORK RE-IMAGINED',           color:'#7b1fa2', accent:'#fff',    brand:'VI INDIA',     tech:true  },
  { type:'ad',        headline:'PAYTM SOUNDBOX 3',    subline:'UPI · INSTANT SETTLE',          color:'#1565c0', accent:'#00e5ff', brand:'PAYTM',        tech:false },
  { type:'ad',        headline:'PHONEPE PULSE',       subline:'500M USERS · LIVE PAYMENTS',    color:'#4527a0', accent:'#fff',    brand:'PHONEPE',      tech:false },
  { type:'ad',        headline:'OLAS ELECTRIC S1',    subline:'0–60 IN 2.9s · 150KM RANGE',   color:'#ff6f00', accent:'#fff',    brand:'OLA ELECTRIC', tech:true  },
  { type:'ad',        headline:'HERO VIDA V2',        subline:'AI-ASSISTED RIDE · INDIA EV',   color:'#e53935', accent:'#ffeb3b', brand:'HERO MOTOCORP', tech:true },
  { type:'ad',        headline:'MARUTI SUZUKI eVX',   subline:'SUZUKI INDIA · 550KM RANGE',    color:'#0d47a1', accent:'#fff',    brand:'MARUTI SUZUKI', tech:true },
  { type:'ad',        headline:'GOOGLE PIXEL 10',     subline:'AI CAMERA · MADE FOR INDIA',    color:'#4285f4', accent:'#fff',    brand:'GOOGLE',       tech:true  },
  { type:'ad',        headline:'ONEPLUS 14 PRO',      subline:'HASSELBLAD · 100W CHARGE',      color:'#e53935', accent:'#fff',    brand:'ONEPLUS',      tech:true  },
  { type:'wanted',    headline:'BIGBASKET NOW',        subline:'FRESH GROCERIES · 10 MIN',      color:'#4caf50', accent:'#fff',    brand:'BIGBASKET',    tech:false },
  { type:'wanted',    headline:'MEESHO FASHION',      subline:'LOWEST PRICE GUARANTEE',        color:'#f06292', accent:'#fff',    brand:'MEESHO',       tech:false },
  { type:'wanted',    headline:'NYKAA ULTRA',         subline:'BEAUTY · WELLNESS · FAST',      color:'#e91e63', accent:'#fff',    brand:'NYKAA',        tech:false },
  { type:'wanted',    headline:'BOAT AIRDOPES 500',   subline:'50HR BATTERY · ANC PRO',        color:'#212121', accent:'#00e5ff', brand:'BOAT',         tech:true  },
  { type:'ticker',    headline:'CRUDE OIL: $82.4/BBL ▲', subline:'BRENT LIVE · MCX INDIA',   color:'#ff8f00', accent:'#fff',    brand:'MCX',          tech:false },
  { type:'ticker',    headline:'GOLD: ₹73,240/10g ▲', subline:'MCX SPOT · LIVE RATE',         color:'#ffd600', accent:'#000',    brand:'MCX GOLD',     tech:false },
  { type:'ticker',    headline:'USD/INR: 83.42 · STABLE', subline:'RBI REFERENCE RATE',       color:'#1565c0', accent:'#ffeb3b', brand:'RBI FX',       tech:false },
  { type:'hologram',  headline:'BHARAT NET 2.0',      subline:'250K VILLAGES · FIBRE LIVE',    color:'#ff9800', accent:'#fff',    brand:'BharatNet',    tech:true  },
  { type:'hologram',  headline:'PM GATI SHAKTI',      subline:'INFRA NETWORK · ₹100T PLAN',    color:'#ff6600', accent:'#fff',    brand:'GOVT. INDIA',  tech:false },
  { type:'hologram',  headline:'NVIDIA DGX INDIA',    subline:'AI SUPERCOMPUTER · 10,000 GPU', color:'#76b900', accent:'#fff',    brand:'NVIDIA',       tech:true  },
  { type:'technical', headline:'SMART POLE SP-112',   subline:'AIR AQI: 78 · TEMP: 32°C',     color:'#00bcd4', accent:'#fff',    brand:'SMART CITY',   tech:true  },
  { type:'technical', headline:'CCTV NODE CC-447',    subline:'STATUS: ONLINE · 4K HDR',       color:'#78909c', accent:'#fff',    brand:'SAFE CITY',    tech:true  },
  { type:'technical', headline:'EV CHARGER EC-22',    subline:'AVAILABLE: 3/4 · 50KW DC',      color:'#00e676', accent:'#fff',    brand:'TATA POWER EV',tech:true  },
  { type:'technical', headline:'WIFI NODE WN-88',     subline:'SPEED: 200MBPS · USERS: 312',   color:'#29b6f6', accent:'#fff',    brand:'PMWANI',       tech:true  },
  { type:'ad',        headline:'LIC JEEVAN PRAGATI',  subline:'SECURE YOUR FUTURE · ENROLL',   color:'#1565c0', accent:'#ffeb3b', brand:'LIC INDIA',    tech:false },
  { type:'ad',        headline:'AXIS BANK DIGITAL',   subline:'ZERO FEE ACCOUNT · OPEN NOW',   color:'#b71c1c', accent:'#fff',    brand:'AXIS BANK',    tech:false },
  { type:'ad',        headline:'ICICI iMOBILE PAY',   subline:'BANKING AT FINGERTIPS',         color:'#f57f17', accent:'#fff',    brand:'ICICI BANK',   tech:false },
  { type:'hologram',  headline:'CHANDRAYAAN-5',       subline:'ISRO LUNAR MISSION 2028',       color:'#ff9900', accent:'#fff',    brand:'ISRO',         tech:true  },
  { type:'hologram',  headline:'INDIA STACK 3.0',     subline:'DPI · UPI · AADHAAR · ONDC',    color:'#00e5ff', accent:'#ff9800', brand:'MEITY',        tech:true  },
  { type:'ad',        headline:'TVS iQUBE STORM',     subline:'CONNECTED · FAST · SMART',      color:'#e53935', accent:'#fff',    brand:'TVS MOTOR',    tech:true  },
  { type:'ad',        headline:'LENSKART AIR',        subline:'AR TRY-ON · DELIVERED IN 4HR',  color:'#ff6f00', accent:'#fff',    brand:'LENSKART',     tech:true  },
]

// City centres with grid config
const CITY_GRIDS = [
  { city:'Mumbai',    lat:19.0760, lng:72.8777, rows:6, cols:6, spacingM:180 },
  { city:'Delhi',     lat:28.6315, lng:77.2167, rows:6, cols:6, spacingM:180 },
  { city:'Bangalore', lat:12.9716, lng:77.5946, rows:6, cols:6, spacingM:180 },
  { city:'Hyderabad', lat:17.4435, lng:78.3772, rows:5, cols:5, spacingM:180 },
  { city:'Chennai',   lat:13.0674, lng:80.2376, rows:5, cols:5, spacingM:180 },
  { city:'Kolkata',   lat:22.5726, lng:88.3639, rows:5, cols:5, spacingM:180 },
  { city:'Pune',      lat:18.5204, lng:73.8567, rows:4, cols:4, spacingM:200 },
  { city:'Ahmedabad', lat:23.0300, lng:72.5870, rows:4, cols:4, spacingM:200 },
  { city:'Jaipur',    lat:26.9124, lng:75.7873, rows:4, cols:4, spacingM:200 },
  { city:'Lucknow',   lat:26.8467, lng:80.9462, rows:4, cols:4, spacingM:200 },
  { city:'Surat',     lat:21.1702, lng:72.8311, rows:3, cols:3, spacingM:220 },
]

// Metres to degrees (approximate at given lat)
function mToDeg(metres, lat, axis) {
  if (axis === 'lat') return metres / 111320
  return metres / (111320 * Math.cos(lat * Math.PI / 180))
}

// Seeded pseudo-random (deterministic per grid cell so hot-reloads are stable)
function seededRand(seed) {
  const x = Math.sin(seed + 1) * 43758.5453123
  return x - Math.floor(x)
}

export function generateDenseBillboards() {
  const out = []
  let globalIdx = 0

  for (const g of CITY_GRIDS) {
    const halfR = (g.rows - 1) / 2
    const halfC = (g.cols - 1) / 2

    for (let r = 0; r < g.rows; r++) {
      for (let c = 0; c < g.cols; c++) {
        const seed = globalIdx * 137.3 + r * 31.1 + c * 17.7
        // Jitter so billboards don't form a perfect grid
        const jitterLat = (seededRand(seed)     - 0.5) * mToDeg(g.spacingM * 0.45, g.lat, 'lat')
        const jitterLng = (seededRand(seed + 1) - 0.5) * mToDeg(g.spacingM * 0.45, g.lat, 'lng')

        const lat = g.lat + (r - halfR) * mToDeg(g.spacingM, g.lat, 'lat') + jitterLat
        const lng = g.lng + (c - halfC) * mToDeg(g.spacingM, g.lat, 'lng') + jitterLng

        const poolIdx = Math.floor(seededRand(seed + 2) * PROC_POOL.length)
        const tmpl = PROC_POOL[poolIdx]

        out.push({
          ...tmpl,
          id: `proc-${g.city.toLowerCase().slice(0,3)}-${r}-${c}`,
          lat, lng,
        })

        globalIdx++
      }
    }
  }

  return out
}

// Full merged list (curated + generated)
export function getAllBillboards() {
  return [...BILLBOARD_DATA, ...generateDenseBillboards()]
}
