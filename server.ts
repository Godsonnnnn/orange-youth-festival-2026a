import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Path for persistent data storage
const DATA_FILE = path.join(process.cwd(), "data-store.json");

// System state caches
let profiles: any[] = [];
let connections: any[] = [];
let messages: any[] = [];
let announcements: any[] = [];
let labDiscussions: any[] = [];
let labPolls: any[] = [];
let exhibitors: any[] = [];
let scheduledSessions: any[] = [];

// Initialize Google Gen AI
let aiClient: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY") {
  try {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    console.log("Gemini API Client initialized successfully.");
  } catch (err) {
    console.error("Failed to initialize Gemini Client:", err);
  }
} else {
  console.log("GEMINI_API_KEY is not defined, using mock fallback response engines.");
}

// Default Seed Data
const DEFAULT_PROFILES = [
  {
    id: "spk-1",
    email: "aya@yaouth.org",
    fullName: "Aya Chebbi",
    country: "Tunisia",
    organization: "African Union",
    position: "Former AU Envoy on Youth",
    profession: "Diplomat & African Youth Leaders Activist",
    bio: "Aya Chebbi is a multi-award-winning African Youth Leaders strategist and diplomat. She served as the first Envoy on Youth at the African Union, introducing innovative youth engagements across the continent.",
    skills: ["Diplomacy", "Policy Advocacy", "Governance", "Agenda 2063"],
    interests: ["Youth Empowerment", "Youth Network", "Inclusive Development"],
    linkedInUrl: "https://linkedin.com/in/ayachebbi",
    website: "https://ayachebbi.com",
    profilePhoto: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=250",
    qrCodeValue: "OYF2026-SPK1-AYACHEBBI",
    connectionCount: 142,
    networkingScore: 920,
    badges: ["Connector", "Influencer", "Ambassador"],
    userType: "Speaker",
    collaborationInterests: ["Policy Mentorship", "Youth Coalition Building"],
    createdAt: new Date().toISOString()
  },
  {
    id: "spk-2",
    email: "kwame.a@techghana.com",
    fullName: "Dr. Kwame Anani",
    country: "Ghana",
    organization: "Accra Digital Ventures",
    position: "Managing Partner",
    profession: "Venture Capitalist & Tech Investor",
    bio: "KWAME is a pioneering high-tech venture capital expert looking to back youth-led initiatives solving local challenges using tech in Africa. Active speaker and mentor in West Africa.",
    skills: ["Venture Capital", "Business Strategy", "Scaleups", "Tech Advisory"],
    interests: ["Fintech", "AgriTech", "Investment Strategy", "Youth Startups"],
    linkedInUrl: "https://linkedin.com/in/kwame-anani",
    website: "https://accradigital.vc",
    profilePhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250",
    qrCodeValue: "OYF2026-SPK2-KWAMEANANI",
    connectionCount: 310,
    networkingScore: 1250,
    badges: ["Connector", "Innovator", "Collaborator", "Influencer"],
    userType: "Investor",
    collaborationInterests: ["Pitch Mentoring", "Startup Seed Funding"],
    createdAt: new Date().toISOString()
  },
  {
    id: "del-1",
    email: "fatou.faye@gambiafinance.org",
    fullName: "Fatou Faye",
    country: "Gambia",
    organization: "Youth for Sustainable Africa",
    position: "Regional Coordinator",
    profession: "Development practitioner",
    bio: "Passionate about regional integration and economic growth. Advocating for Aspiration 1 (A Prosperous Africa) by deploying vocational training hubs for young entrepreneurs in West Africa.",
    skills: ["Project Management", "Vocational Education", "Public Speaking"],
    interests: ["Regional Integration", "Unemployment Alleviation", "Social Impact"],
    linkedInUrl: "https://linkedin.com/in/fatou-faye",
    profilePhoto: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&q=80&w=250",
    qrCodeValue: "OYF2026-DEL1-FATOUFAYE",
    connectionCount: 12,
    networkingScore: 210,
    badges: ["Connector"],
    userType: "Delegate",
    collaborationInterests: ["International Youth Network Partnerships", "Skill Sharing Systems"],
    createdAt: new Date().toISOString()
  },
  {
    id: "del-2",
    email: "chidi.okafor@nigeriatech.io",
    fullName: "Chidi Okafor",
    country: "Nigeria",
    organization: "Naija Harvest Labs",
    position: "Founder & CTO",
    profession: "AgriTech Developer",
    bio: "Developing low-cost IoT soil monitors for smallholder maize farmers in Enugu. Participating in the Innovation Expo to connect with OYF Community partners and sub-saharan seed investors.",
    skills: ["Embedded Systems", "React Native", "Agronomy AI", "TypeScript"],
    interests: ["AgriTech", "Renewable Energy", "Hardware Prototyping"],
    linkedInUrl: "https://linkedin.com/in/chidi-okafor",
    website: "https://naijaharvest.io",
    profilePhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=250",
    qrCodeValue: "OYF2026-DEL2-CHIDIOKAFOR",
    connectionCount: 45,
    networkingScore: 350,
    badges: ["Innovator", "Collaborator"],
    userType: "Exhibitor",
    collaborationInterests: ["West-African Expansion", "Agritech Trials"],
    createdAt: new Date().toISOString()
  },
  {
    id: "del-3",
    email: "fiona.m@kenyapolicylab.go.ke",
    fullName: "Fiona Mwangi",
    country: "Kenya",
    organization: "Council of Youth Leaders",
    position: "Policy Analyst",
    profession: "Public Policy Specialist",
    bio: "Fiona is a public policy designer representing Kenya. She is highly passionate about Policy Lab 3 (Good Governance & Rule of Law) and building robust digital civic technologies for youth parliament processes.",
    skills: ["Policy Design", "Civic Tech", "Constitutional Law", "Governance"],
    interests: ["Governance", "Civic Engagement", "Human Rights", "Policy Labs"],
    linkedInUrl: "https://linkedin.com/in/fiona-mwangi",
    profilePhoto: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=250",
    qrCodeValue: "OYF2026-DEL3-FIONAMWANGI",
    connectionCount: 52,
    networkingScore: 480,
    badges: ["Collaborator", "Influencer"],
    userType: "Delegate",
    collaborationInterests: ["Comparative Constitution Reviews", "Youth Parliaments"],
    createdAt: new Date().toISOString()
  }
];

const DEFAULT_SCHEDULE = [
  // Day 1: 19th Aug 2026
  {
    id: "sess-1",
    title: "OYF 2026 Opening Ceremony & Accreditation",
    description: "Welcome address by YAO officials, accreditation and badge pickup at the Valley View University Grand Auditorium, alongside cultural performances and delegate orientations.",
    venue: "Main Hall, VVU Grand Auditorium",
    speakerIds: ["spk-1"],
    speakerNames: ["Aya Chebbi", "Youth Arise Executive Committee"],
    category: "Accreditation & Welcome",
    dayIndex: 1,
    time: "09:00 AM",
    duration: "4 hours"
  },
  {
    id: "sess-2",
    title: "Opening Plenary - Youth Sovereignty & Agenda 2063",
    description: "Setting the scene for our general symposium theme 'Innovating for Sovereignty: African Youth as Architects of Agenda 2063'. Contextualizing African Youth Community resource self-reliance.",
    venue: "Main Hall, VVU Grand Auditorium",
    speakerIds: ["spk-1"],
    speakerNames: ["Aya Chebbi"],
    category: "Plenary Forum",
    dayIndex: 1,
    time: "02:00 PM",
    duration: "2 hours"
  },
  // Day 2: 20th Aug 2026
  {
    id: "sess-3",
    title: "Co-Designing Policy Labs Unboxing",
    description: "The official launch of 7 critical Aspiration Labs where delegates are assigned to aspiration groups to debate, craft, and codify formal resolutions for the African Union Youth Division.",
    venue: "Policy Complex, Pavilion A",
    speakerIds: ["spk-1"],
    speakerNames: ["Aya Chebbi"],
    category: "Policy Labs",
    dayIndex: 2,
    time: "09:00 AM",
    duration: "3 hours"
  },
  {
    id: "sess-4",
    title: "Venture Financing and African Growth Seeds",
    description: "Interactive session examining venture capital flow in sub-Saharan ecosystems. Learn how seed programs connect active investors with tech innovators directly.",
    venue: "Expo Room B",
    speakerIds: ["spk-2"],
    speakerNames: ["Dr. Kwame Anani"],
    category: "Investor Roundtable",
    dayIndex: 2,
    time: "02:00 PM",
    duration: "1.5 hours"
  },
  {
    id: "sess-5",
    title: "Grand Innovation Expo Opening Night",
    description: "Official walkthrough of the interactive exhibition hall featuring 100+ youth-led startups showcasing prototypes in AgriTech, Clean Energy, Web3, and Health.",
    venue: "Multi-Purpose Sports Complex",
    speakerIds: ["spk-2", "del-2"],
    speakerNames: ["Dr. Kwame Anani", "Chidi Okafor"],
    category: "Innovation Showcase",
    dayIndex: 2,
    time: "04:30 PM",
    duration: "2.5 hours"
  },
  // Day 3: 21st Aug 2026
  {
    id: "sess-6",
    title: "Decentralized AgriTech for Food Sovereignty",
    description: "Chidi Okafor shares insights about developing local hardware soil trackers, and how internet connectivity constraints shape hardware optimization across remote regions.",
    venue: "Workshop Lab C",
    speakerIds: ["del-2"],
    speakerNames: ["Chidi Okafor"],
    category: "Innovation Talk",
    dayIndex: 3,
    time: "10:30 AM",
    duration: "1 hour"
  },
  {
    id: "sess-7",
    title: "Democracy, Civic-Tech, and African Union Initiatives",
    description: "Exploring state-of-the-art technological infrastructures enabling continuous civic consulting with African youth on policy reforms.",
    venue: "Policy Pavilion Room 4",
    speakerIds: ["spk-1", "del-3"],
    speakerNames: ["Aya Chebbi", "Fiona Mwangi"],
    category: "Policy Labs",
    dayIndex: 3,
    time: "02:00 PM",
    duration: "2 hours"
  },
  // Day 4: 22nd Aug 2026
  {
    id: "sess-8",
    title: "Drafting the Accra Youth Accord for Agenda 2063",
    description: "Aggregation of policy resolutions from all 7 aspiration labs. Group leaders present drafts for final voting. Unifying the voice of African youth delegates.",
    venue: "Grand Convention Foyer",
    speakerIds: ["spk-1", "del-3"],
    speakerNames: ["Aya Chebbi", "Fiona Mwangi"],
    category: "Policy Labs",
    dayIndex: 4,
    time: "09:30 AM",
    duration: "4 hours"
  },
  {
    id: "sess-9",
    title: "OYF gala Dinner, Talent Showcase & Tech Awards",
    description: "A glamorous celebration of youth creativity, artistic presentations, award presentations for top innovators, most active connectors, and culminating with African music performances.",
    venue: "VVU Grand Gardens",
    speakerIds: [],
    speakerNames: ["Youth Arise Performing Artists"],
    category: "Gala & Culture",
    dayIndex: 4,
    time: "07:00 PM",
    duration: "4 hours"
  },
  // Day 5: 23rd Aug 2026
  {
    id: "sess-10",
    title: "OYF Alumni Network Induction & Closing Council",
    description: "Transitioning the physical orange youth momentum into a permanent ecosystem. Induction into the YAO Youth Accelerator and final departure protocols.",
    venue: "Main Hall, VVU Grand Auditorium",
    speakerIds: ["spk-1", "spk-2"],
    speakerNames: ["Aya Chebbi", "Dr. Kwame Anani"],
    category: "Closing Ceremony",
    dayIndex: 5,
    time: "09:30 AM",
    duration: "3 hours"
  }
];

const DEFAULT_EXHIBITORS = [
  {
    id: "exh-1",
    startupName: "Naija Harvest Labs",
    country: "Nigeria",
    founder: "Chidi Okafor",
    description: "Building solar-powered, automated soil analytical trackers helping small farm cooperatives maximize crop yields by 60% with edge sensor diagnostics.",
    logo: "https://images.unsplash.com/photo-1444653303784-d954a82d7107?auto=format&fit=crop&q=80&w=150",
    photos: [
      "https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&q=80&w=600",
      "https://images.unsplash.com/photo-1628352081506-83c43123ed6d?auto=format&fit=crop&q=80&w=600"
    ],
    demoVideo: "https://www.w3schools.com/html/mov_bbb.mp4",
    website: "https://naijaharvest.io",
    pitchDeck: "https://link-to-accra-pitch-deck.pdf",
    reviews: [
      { userId: "spk-2", userName: "Dr. Kwame Anani", rating: 5, comment: "Incredible hardware engineering. One of the few companies actually focusing on off-grid African agricultural sovereignty in concrete fields.", timestamp: new Date().toISOString() },
      { userId: "del-1", userName: "Fatou Faye", rating: 4, comment: "I saw their hardware demonstration in the Expo Hall. Highly applicable for local farmers.", timestamp: new Date().toISOString() }
    ],
    meetingRequests: [
      { id: "mr-1", requesterId: "spk-2", targetId: "exh-1", slot: "Aug 20, 03:00 PM", status: "accepted", title: "Dr. Kwame Anani & Naija Harvest Labs Seed Review", createdAt: new Date().toISOString() }
    ],
    rating: 4.5
  },
  {
    id: "exh-2",
    startupName: "Kigali Clean Grid",
    country: "Rwanda",
    founder: "Jean-Paul Habimana",
    description: "Providing localized solid-waste mini pyrolysis systems converting organic waste directly into dry biofuels and biochar fertilizers for urban housing developments.",
    logo: "https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&q=80&w=150",
    photos: [
      "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&q=80&w=600"
    ],
    demoVideo: "https://www.w3schools.com/html/mov_bbb.mp4",
    website: "https://kigalicleangrid.rw",
    reviews: [
      { userId: "spk-1", userName: "Aya Chebbi", rating: 5, comment: "Exceptional concept aligned directly with AU Agenda 2063 carbon indicators. Demonstrates localized sovereignty perfectly.", timestamp: new Date().toISOString() }
    ],
    meetingRequests: [],
    rating: 5.0
  },
  {
    id: "exh-3",
    startupName: "Sika Wallet",
    country: "Ghana",
    founder: "Elorm Kofia",
    description: "Developing cross-border decentralized barter finance ledger facilitating direct product barter rates without systemic dollar dependencies for West African cooperatives.",
    logo: "https://images.unsplash.com/photo-1621416894569-0f39ed31d247?auto=format&fit=crop&q=80&w=150",
    photos: [
      "https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&q=80&w=600"
    ],
    reviews: [],
    meetingRequests: [],
    rating: 4.0
  }
];

const DEFAULT_ANNOUNCEMENTS = [
  {
    id: "ann-1",
    title: "General OYF 2026 Platform Live!",
    content: "We welcome all 1,000+ Global Youth Community delegates, ministers, sponsors, innovative tech founders and YAO community leaders. Create your profile fully to enable the AI Smart Match engine to recommend your connections today!",
    type: "priority",
    pinned: true,
    timestamp: new Date().toISOString(),
    senderName: "YAO Secretariat"
  },
  {
    id: "ann-2",
    title: "Accreditation and Room Allocation",
    content: "Registration and badge print queues are actively processing delegates at the VVU Student Foyer. Please make sure to download your Digital QR Badge on your mobile device for rapid verification.",
    type: "normal",
    pinned: false,
    timestamp: new Date().toISOString(),
    senderName: "Logistics Team"
  }
];

const DEFAULT_POLLS = [
  {
    id: "poll-1",
    labId: "lab1", // Prosperous Africa
    question: "Which sovereign resource should Africa optimize first of all for industrial funding?",
    options: ["Agricultural Produce", "Rare Earth Minerals", "Blue Ocean Economies", "Renewable Energy grids"],
    votes: {
      "spk-1": 1,
      "del-1": 1,
      "del-2": 0
    },
    active: true
  },
  {
    id: "poll-2",
    labId: "lab3", // Good Governance
    question: "Do you believe civic tech can successfully decentralize national policy drafting processes?",
    options: ["Absolutely, civic tech is key", "Yes, but with hybrid physical oversight", "No, state policy requires traditional assemblies"],
    votes: {
      "del-3": 0,
      "spk-1": 1
    },
    active: true
  }
];

const DEFAULT_LABS = [
  { id: "lab1", title: "Lab 1: Wealth & Progress", aspiration: "Aspiration 1", overview: "Focusing on a prosperous Africa based on inclusive growth. Exploring youth-led strategies on agricultural industrialization and vocational economies.", resources: [{ name: "AU Agenda 2063 Framework Paper", url: "https://au.int/agenda2063", type: "PDF" }] },
  { id: "lab2", title: "Lab 2: Continental Unity", aspiration: "Aspiration 2", overview: "An integrated continent, politically united and based on ideals of youth unity and the Vision of Africa's Renaissance.", resources: [{ name: "ACFTA Implementation Guidelines", url: "https://au-afcfta.org", type: "Docs" }] },
  { id: "lab3", title: "Lab 3: Civic Tech & Law", aspiration: "Aspiration 3", overview: "An Africa of good governance, democracy, respect for human rights, justice, and the rule of law. Designing mobile digital citizen modules.", resources: [] },
  { id: "lab4", title: "Lab 4: Sovereign Peace", aspiration: "Aspiration 4", overview: "A peaceful and secure Africa. Harnessing dialogue tools and community intervention strategies to address regional insecurity.", resources: [] },
  { id: "lab5", title: "Lab 5: Cultural Identity", aspiration: "Aspiration 5", overview: "An Africa with a strong cultural identity, common heritage, shared values and ethics. Boosting indigenous knowledge and media exports globally.", resources: [] },
  { id: "lab6", title: "Lab 6: People-Driven Development", aspiration: "Aspiration 6", overview: "Development relying on the full potential of African youth and women. Building mentorship academies, business incubation networks, and direct micro-grants.", resources: [] },
  { id: "lab7", title: "Lab 7: Global Leadership", aspiration: "Aspiration 7", overview: "Africa as a strong, united, and influential global partner. Challenging multilateral structures and reforming sovereign credit metrics.", resources: [] }
];

// Load from backup JSON file if exists
function loadDatabase() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
      profiles = data.profiles || [];
      connections = data.connections || [];
      messages = data.messages || [];
      announcements = data.announcements || [];
      labDiscussions = data.labDiscussions || [];
      labPolls = data.labPolls || [];
      exhibitors = data.exhibitors || [];
      scheduledSessions = data.scheduledSessions || [];
      console.log("Database successfully reconstructed from storage.");
    } catch (err) {
      console.error("Failed to read DATA_FILE, seeding fallback defaults:", err);
      seedDatabase();
    }
  } else {
    seedDatabase();
  }
}

function saveDatabase() {
  try {
    const data = {
      profiles,
      connections,
      messages,
      announcements,
      labDiscussions,
      labPolls,
      exhibitors,
      scheduledSessions
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Could not write to persistent store:", err);
  }
}

function seedDatabase() {
  profiles = [...DEFAULT_PROFILES];
  scheduledSessions = [...DEFAULT_SCHEDULE];
  exhibitors = [...DEFAULT_EXHIBITORS];
  announcements = [...DEFAULT_ANNOUNCEMENTS];
  labPolls = [...DEFAULT_POLLS];
  labDiscussions = [
    { id: "disc-1", labId: "lab1", userId: "del-1", userName: "Fatou Faye", userType: "Delegate", content: "To achieve food sovereignty we must eliminate agricultural import dependence. In Gambia we are testing local solar dry structures to preserve products.", timestamp: new Date().toISOString() },
    { id: "disc-2", labId: "lab3", userId: "del-3", userName: "Fiona Mwangi", userType: "Delegate", content: "I am hosting a roundtable draft session in space Pavilion Room 4 to collect inputs on youth digital feedback systems. Join me!", timestamp: new Date().toISOString() }
  ];
  // Seed country group messages for Ghana, South Africa, Nigeria
  messages = [
    { id: "msg-g1", chatType: "group", targetId: "Ghana", senderId: "spk-2", senderName: "Dr. Kwame Anani", senderType: "Investor", content: "Welcome Ghanaian delegates! Looking forward to reviewing Accra investments during the networking mixer tonight.", timestamp: new Date().toISOString(), reactions: [], readReceipts: [] },
    { id: "msg-p1", chatType: "group", targetId: "Delegates", senderId: "spk-1", senderName: "Aya Chebbi", senderType: "Speaker", content: "Greetings team. All delegates please make sure to assign yourselves to at least one Policy Lab (Aspiration 1 - 7).", timestamp: new Date().toISOString(), reactions: [], readReceipts: [] }
  ];
  saveDatabase();
}

loadDatabase();

// --- API ROTUES ---

// Authentication / Session
app.post("/api/auth/register", (req, res) => {
  const { fullName, email, password, phone, country, city, organization, position, profession, bio, skills, interests, linkedIn, linkedInUrl, website, profilePhoto, photoURL, thumbnailURL, userType, collaborationInterests } = req.body;
  if (!fullName || !email) {
    return res.status(400).json({ error: "Full Name and Email are required" });
  }

  // Check if exists
  let user = profiles.find(p => p.email.toLowerCase() === email.toLowerCase());
  if (user) {
    // If user exists, act as a login fallback but check password
    const savedPassword = user.password || "password";
    const checkPass = password || "password";
    if (savedPassword !== checkPass) {
      return res.status(401).json({ error: "Incorrect password coordinate. Email has already been registered." });
    }
    return res.json({ profile: user, message: "User logged in successfully" });
  }

  const cleanSkills = Array.isArray(skills) ? skills : (skills ? skills.split(",").map((s: string) => s.trim()) : []);
  const cleanInterests = Array.isArray(interests) ? interests : (interests ? interests.split(",").map((i: string) => i.trim()) : []);
  const cleanCollaborations = Array.isArray(collaborationInterests) ? collaborationInterests : (collaborationInterests ? collaborationInterests.split(",").map((c: string) => c.trim()) : []);

  const startingPhoto = profilePhoto || photoURL || `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random()*1000000)}?auto=format&fit=crop&q=80&w=250`;

  const newProfile = {
    id: "user-" + Math.random().toString(36).substr(2, 9),
    email,
    password: password || "password",
    fullName,
    phone: phone || "",
    country,
    city: city || "",
    organization: organization || "",
    position: position || "Delegate",
    profession: profession || "Youth Activist",
    bio: bio || "Passionate about direct change in Africa.",
    skills: cleanSkills,
    interests: cleanInterests,
    linkedIn: linkedIn || linkedInUrl || "",
    linkedInUrl: linkedIn || linkedInUrl || "",
    website: website || "",
    profilePhoto: startingPhoto,
    photoURL: startingPhoto,
    thumbnailURL: startingPhoto,
    profileVisibility: "Public",
    profileCompletion: 45, // default initialized completeness
    hideEmail: false,
    hidePhone: false,
    hideOrganization: false,
    blockedUsers: [],
    qrCodeValue: `OYF2026-USER-${fullName.toUpperCase().replace(/\s+/g, "")}`,
    connectionCount: 0,
    networkingScore: 100, // starting points for registration
    badges: ["Connector"], // default badge
    userType: userType || "Delegate",
    collaborationInterests: cleanCollaborations,
    createdAt: new Date().toISOString()
  };

  profiles.push(newProfile);
  saveDatabase();
  res.status(201).json({ profile: newProfile, message: "Profile registered successfully" });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email) return res.status(400).json({ error: "Email is required" });
  const user = profiles.find(p => p.email.toLowerCase() === email.toLowerCase());
  if (!user) {
    return res.status(404).json({ error: "No profile found with that email. Please sign up!" });
  }

  // Password verification
  const savedPassword = user.password || "password";
  const incomingPassword = password || "password";
  if (savedPassword !== incomingPassword) {
    return res.status(401).json({ error: "Invalid password access key." });
  }

  res.json({ profile: user });
});

// Profiles
app.get("/api/profiles", (req, res) => {
  const { search, country, sector, userType, skill, interest, currentUserId } = req.query;
  let filtered = [...profiles];

  const viewerId = currentUserId as string;
  let viewerProfile = viewerId ? profiles.find(p => p.id === viewerId) : null;

  // Filter out users who blocked viewer or whom viewer has blocked
  if (viewerId) {
    filtered = filtered.filter(p => {
      const isBlockedByMe = viewerProfile?.blockedUsers?.includes(p.id);
      const amIBlockedByThem = p.blockedUsers?.includes(viewerId);
      return !isBlockedByMe && !amIBlockedByThem;
    });
  }

  // Filter based on privacy / visibility rules
  filtered = filtered.filter(p => {
    // Viewer always sees themselves
    if (viewerId && p.id === viewerId) return true;

    const visibility = p.profileVisibility || "Public";
    if (visibility === "Public") {
      return true;
    }

    if (visibility === "Delegates Only") {
      // Must be a logged-in viewer to see this
      return !!viewerId;
    }

    if (visibility === "Connections Only") {
      if (!viewerId) return false;
      // Must have an active 'connected' connection between viewerId and p.id
      const isConnected = connections.some(c => 
        c.status === "connected" && 
        ((c.senderId === viewerId && c.receiverId === p.id) || (c.senderId === p.id && c.receiverId === viewerId))
      );
      return isConnected;
    }

    return true;
  });

  if (search) {
    const q = (search as string).toLowerCase();
    filtered = filtered.filter(p =>
      p.fullName.toLowerCase().includes(q) ||
      p.organization.toLowerCase().includes(q) ||
      p.profession.toLowerCase().includes(q) ||
      p.bio.toLowerCase().includes(q)
    );
  }

  if (country) {
    filtered = filtered.filter(p => p.country.toLowerCase() === (country as string).toLowerCase());
  }

  if (userType) {
    filtered = filtered.filter(p => p.userType === userType);
  }

  if (skill) {
    filtered = filtered.filter(p => p.skills.some((s: string) => s.toLowerCase().includes((skill as string).toLowerCase())));
  }

  if (interest) {
    filtered = filtered.filter(p => p.interests.some((i: string) => i.toLowerCase().includes((interest as string).toLowerCase())));
  }

  res.json(filtered);
});

app.get("/api/profiles/:id", (req, res) => {
  const profile = profiles.find(p => p.id === req.params.id);
  if (!profile) return res.status(404).json({ error: "Profile not found" });
  res.json(profile);
});

app.post("/api/profiles/:id/update", (req, res) => {
  const idx = profiles.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Profile not found" });

  const current = profiles[idx];
  const { 
    fullName, phone, country, city, organization, position, profession, bio, 
    skills, interests, linkedIn, linkedInUrl, website, profilePhoto, photoURL, thumbnailURL, 
    collaborationInterests, userType, profileVisibility, hideEmail, hidePhone, hideOrganization, password
  } = req.body;

  const resolvedPhoto = photoURL || profilePhoto || current.profilePhoto;
  const resolvedLinkedIn = linkedIn !== undefined ? linkedIn : (linkedInUrl !== undefined ? linkedInUrl : current.linkedIn);

  const cleanSkills = Array.isArray(skills) ? skills : (skills ? skills.split(",").map((s: string) => s.trim()).filter(Boolean) : current.skills);
  const cleanInterests = Array.isArray(interests) ? interests : (interests ? interests.split(",").map((i: string) => i.trim()).filter(Boolean) : current.interests);
  const cleanCollab = Array.isArray(collaborationInterests) ? collaborationInterests : (collaborationInterests ? collaborationInterests.split(",").map((c: string) => c.trim()).filter(Boolean) : current.collaborationInterests);

  // Calculate profile completeness index dynamically
  let score = 0;
  if (fullName) score += 10;
  if (resolvedPhoto && !resolvedPhoto.includes("bottts") && !resolvedPhoto.includes("identicon") && !resolvedPhoto.includes("jdenticon") && !resolvedPhoto.includes("shapes") && !resolvedPhoto.includes("rings")) score += 15; // premium avatar upload
  if (phone) score += 10;
  if (country) score += 5;
  if (city) score += 5;
  if (organization) score += 10;
  if (position && position !== "Delegate") score += 10;
  if (bio && bio.length > 15) score += 15;
  if (cleanSkills && cleanSkills.length > 0) score += 10;
  if (cleanInterests && cleanInterests.length > 0) score += 10;
  
  // ensure minimum score is 35, and max is 100
  const completionPercentage = Math.max(35, Math.min(100, score));

  const updated = {
    ...current,
    fullName: fullName || current.fullName,
    password: password || current.password || "password",
    phone: phone !== undefined ? phone : current.phone,
    country: country || current.country,
    city: city !== undefined ? city : current.city,
    organization: organization !== undefined ? organization : current.organization,
    position: position !== undefined ? position : current.position,
    profession: profession || current.profession,
    bio: bio !== undefined ? bio : current.bio,
    skills: cleanSkills,
    interests: cleanInterests,
    collaborationInterests: cleanCollab,
    linkedIn: resolvedLinkedIn,
    linkedInUrl: resolvedLinkedIn,
    website: website !== undefined ? website : current.website,
    profilePhoto: resolvedPhoto,
    photoURL: resolvedPhoto,
    thumbnailURL: thumbnailURL || resolvedPhoto,
    userType: userType || current.userType,
    profileVisibility: profileVisibility || current.profileVisibility || "Public",
    hideEmail: hideEmail !== undefined ? hideEmail : (current.hideEmail ?? false),
    hidePhone: hidePhone !== undefined ? hidePhone : (current.hidePhone ?? false),
    hideOrganization: hideOrganization !== undefined ? hideOrganization : (current.hideOrganization ?? false),
    profileCompletion: completionPercentage,
    updatedAt: new Date().toISOString()
  };

  profiles[idx] = updated;
  saveDatabase();
  res.json(updated);
});

// Block User Endpoint
app.post("/api/profiles/:id/block", (req, res) => {
  const idx = profiles.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Profile not found" });

  const { targetId } = req.body;
  if (!targetId) return res.status(400).json({ error: "targetId is required to block" });

  if (!profiles[idx].blockedUsers) {
    profiles[idx].blockedUsers = [];
  }
  if (!profiles[idx].blockedUsers.includes(targetId)) {
    profiles[idx].blockedUsers.push(targetId);
  }

  // Force break active connections between them as well
  connections = connections.filter(c => 
    !((c.senderId === req.params.id && c.receiverId === targetId) || (c.senderId === targetId && c.receiverId === req.params.id))
  );

  saveDatabase();
  res.json(profiles[idx]);
});

// Unblock User Endpoint
app.post("/api/profiles/:id/unblock", (req, res) => {
  const idx = profiles.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Profile not found" });

  const { targetId } = req.body;
  if (!targetId) return res.status(400).json({ error: "targetId is required to unblock" });

  if (profiles[idx].blockedUsers) {
    profiles[idx].blockedUsers = profiles[idx].blockedUsers.filter((uid: string) => uid !== targetId);
  }

  saveDatabase();
  res.json(profiles[idx]);
});

// Delete Profile Endpoint
app.delete("/api/profiles/:id", (req, res) => {
  const uid = req.params.id;
  const idx = profiles.findIndex(p => p.id === uid);
  if (idx === -1) return res.status(404).json({ error: "Profile not found" });

  // Delete profile
  profiles.splice(idx, 1);

  // Erase connections related to this profile
  connections = connections.filter(c => c.senderId !== uid && c.receiverId !== uid);

  // Erase direct messages from/to this profile
  messages = messages.filter(m => m.chatType !== "private" || (m.senderId !== uid && m.targetId !== uid));

  saveDatabase();
  res.json({ success: true, message: "Profile successfully expunged from the Orange Assembly registry." });
});

// Gamification Leaderboard
app.get("/api/gamification/leaderboard", (req, res) => {
  const sorted = [...profiles].sort((a, b) => (b.networkingScore || 0) - (a.networkingScore || 0)).slice(0, 10);
  res.json(sorted);
});

// Connections Routing
app.get("/api/connections/:userId", (req, res) => {
  const uid = req.params.userId;
  const userConnections = connections.filter(c => c.senderId === uid || c.receiverId === uid);
  res.json(userConnections);
});

app.post("/api/connections/request", (req, res) => {
  const { senderId, receiverId } = req.body;
  if (!senderId || !receiverId) return res.status(400).json({ error: "Sender and Receiver ID required" });

  // Check if exists
  const exists = connections.find(c => 
    (c.senderId === senderId && c.receiverId === receiverId) ||
    (c.senderId === receiverId && c.receiverId === senderId)
  );

  if (exists) {
    return res.json(exists);
  }

  const newConn = {
    id: "conn-" + Math.random().toString(36).substr(2, 9),
    senderId,
    receiverId,
    status: "pending",
    createdAt: new Date().toISOString()
  };

  connections.push(newConn);

  // Trigger gamification bump to sender for networking attempt (e.g. +10 points)
  const userIdx = profiles.findIndex(p => p.id === senderId);
  if (userIdx !== -1) {
    profiles[userIdx].networkingScore = (profiles[userIdx].networkingScore || 100) + 15;
    if (profiles[userIdx].networkingScore >= 500 && !profiles[userIdx].badges.includes("Ambassador")) {
      profiles[userIdx].badges.push("Ambassador");
    }
  }

  saveDatabase();
  res.json(newConn);
});

app.post("/api/connections/respond", (req, res) => {
  const { connectionId, status, userId } = req.body; // status 'connected' or 'rejected'
  const idx = connections.findIndex(c => c.id === connectionId);
  if (idx === -1) return res.status(404).json({ error: "Connection request not found" });

  connections[idx].status = status;

  if (status === "connected") {
    const conn = connections[idx];
    // increment connection counts and add gamification score for both
    const u1 = profiles.findIndex(p => p.id === conn.senderId);
    const u2 = profiles.findIndex(p => p.id === conn.receiverId);

    if (u1 !== -1) {
      profiles[u1].connectionCount = (profiles[u1].connectionCount || 0) + 1;
      profiles[u1].networkingScore = (profiles[u1].networkingScore || 100) + 50;
      if (profiles[u1].connectionCount >= 5 && !profiles[u1].badges.includes("Connector")) {
        profiles[u1].badges.push("Connector");
      }
      if (profiles[u1].connectionCount >= 15 && !profiles[u1].badges.includes("Collaborator")) {
        profiles[u1].badges.push("Collaborator");
      }
    }

    if (u2 !== -1) {
      profiles[u2].connectionCount = (profiles[u2].connectionCount || 0) + 1;
      profiles[u2].networkingScore = (profiles[u2].networkingScore || 100) + 50;
      if (profiles[u2].connectionCount >= 5 && !profiles[u2].badges.includes("Connector")) {
        profiles[u2].badges.push("Connector");
      }
      if (profiles[u2].connectionCount >= 15 && !profiles[u2].badges.includes("Collaborator")) {
        profiles[u2].badges.push("Collaborator");
      }
    }
  }

  saveDatabase();
  res.json(connections[idx]);
});

// Messages Channels / Group and Private Chats
app.get("/api/messages/:chatType/:targetId", (req, res) => {
  const { chatType, targetId } = req.params; // chatType = private | group
  const { currentUserId } = req.query;

  if (chatType === "group") {
    // Return group messages (targetId is country, policy lab ID or role)
    const groupMsgs = messages.filter(m => m.chatType === "group" && m.targetId === targetId);
    return res.json(groupMsgs);
  } else {
    // Private messages between targetId and currentUserId
    if (!currentUserId) return res.status(400).json({ error: "currentUserId is required for private chat" });
    const pvtMsgs = messages.filter(m => 
      m.chatType === "private" && 
      ((m.senderId === currentUserId && m.targetId === targetId) ||
       (m.senderId === targetId && m.targetId === currentUserId))
    );
    res.json(pvtMsgs);
  }
});

app.post("/api/messages/send", (req, res) => {
  const { chatType, targetId, senderId, senderName, senderType, content, mediaUrl } = req.body;
  if (!senderId || !content) return res.status(400).json({ error: "Sender and Content are required" });

  const senderObj = profiles.find(p => p.id === senderId);

  const newMsg = {
    id: "msg-" + Math.random().toString(36).substr(2, 9),
    chatType,
    targetId,
    senderId,
    senderName: senderName || (senderObj ? senderObj.fullName : "Delegate"),
    senderType: senderType || (senderObj ? senderObj.userType : "Delegate"),
    senderPhoto: senderObj ? senderObj.profilePhoto : undefined,
    content,
    mediaUrl,
    timestamp: new Date().toISOString(),
    reactions: [],
    readReceipts: [senderId]
  };

  messages.push(newMsg);

  // Award gamification bump for active participation
  const userIdx = profiles.findIndex(p => p.id === senderId);
  if (userIdx !== -1) {
    profiles[userIdx].networkingScore = (profiles[userIdx].networkingScore || 100) + 5;
  }

  saveDatabase();
  res.json(newMsg);
});

app.post("/api/messages/:id/react", (req, res) => {
  const { userId, userName, emoji } = req.body;
  const msgIdx = messages.findIndex(m => m.id === req.params.id);
  if (msgIdx === -1) return res.status(404).json({ error: "Message not found" });

  const msg = messages[msgIdx];
  const reactIdx = msg.reactions.findIndex((r: any) => r.userId === userId && r.emoji === emoji);

  if (reactIdx !== -1) {
    // remove reaction if clicked again
    msg.reactions.splice(reactIdx, 1);
  } else {
    msg.reactions.push({ emoji, userId, userName });
  }

  saveDatabase();
  res.json(msg);
});

// Policies / Labs
app.get("/api/labs", (req, res) => {
  res.json(DEFAULT_LABS);
});

app.get("/api/labs/:id", (req, res) => {
  const lab = DEFAULT_LABS.find(l => l.id === req.params.id);
  if (!lab) return res.status(404).json({ error: "Lab not found" });

  // Append context details like active polls and discussions
  const polls = labPolls.filter(p => p.labId === req.params.id);
  const discussions = labDiscussions.filter(d => d.labId === req.params.id).sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  res.json({
    ...lab,
    polls,
    discussions
  });
});

app.post("/api/labs/:id/discussions", (req, res) => {
  const { userId, content } = req.body;
  if (!userId || !content) return res.status(400).json({ error: "User ID and Content are required" });

  const user = profiles.find(p => p.id === userId);
  if (!user) return res.status(404).json({ error: "Profile not found" });

  const newPost = {
    id: "disc-" + Math.random().toString(36).substr(2, 9),
    labId: req.params.id,
    userId,
    userName: user.fullName,
    userType: user.userType,
    userPhoto: user.profilePhoto,
    content,
    timestamp: new Date().toISOString()
  };

  labDiscussions.push(newPost);

  // points for policy lab work
  const userIdx = profiles.findIndex(p => p.id === userId);
  if (userIdx !== -1) {
    profiles[userIdx].networkingScore = (profiles[userIdx].networkingScore || 100) + 20;
    if (profiles[userIdx].networkingScore >= 300 && !profiles[userIdx].badges.includes("Innovator")) {
      profiles[userIdx].badges.push("Innovator");
    }
  }

  saveDatabase();
  res.status(201).json(newPost);
});

app.post("/api/labs/polls/:id/vote", (req, res) => {
  const { userId, optionIndex } = req.body;
  const pollIdx = labPolls.findIndex(p => p.id === req.params.id);
  if (pollIdx === -1) return res.status(404).json({ error: "Poll not found" });

  labPolls[pollIdx].votes[userId] = Number(optionIndex);

  // points for voting
  const userIdx = profiles.findIndex(p => p.id === userId);
  if (userIdx !== -1) {
    profiles[userIdx].networkingScore = (profiles[userIdx].networkingScore || 100) + 10;
  }

  saveDatabase();
  res.json(labPolls[pollIdx]);
});

// Exhibitors Expo Hall
app.get("/api/exhibitors", (req, res) => {
  res.json(exhibitors);
});

app.post("/api/exhibitors/:id/review", (req, res) => {
  const { userId, rating, comment } = req.body;
  const exhIdx = exhibitors.findIndex(e => e.id === req.params.id);
  if (exhIdx === -1) return res.status(404).json({ error: "Exhibitor not found" });

  const user = profiles.find(p => p.id === userId);
  const newRev = {
    userId,
    userName: user ? user.fullName : "Anonymous Delegate",
    rating: Number(rating),
    comment,
    timestamp: new Date().toISOString()
  };

  exhibitors[exhIdx].reviews.push(newRev);

  // Recalculate average rating
  const revs = exhibitors[exhIdx].reviews;
  const total = revs.reduce((sum: number, r: any) => sum + r.rating, 0);
  exhibitors[exhIdx].rating = parseFloat((total / revs.length).toFixed(1));

  // points for active engagement
  const userIdx = profiles.findIndex(p => p.id === userId);
  if (userIdx !== -1) {
    profiles[userIdx].networkingScore = (profiles[userIdx].networkingScore || 100) + 15;
  }

  saveDatabase();
  res.json(exhibitors[exhIdx]);
});

app.post("/api/exhibitors/:id/meeting", (req, res) => {
  const { requesterId, slot, title } = req.body;
  const exhIdx = exhibitors.findIndex(e => e.id === req.params.id);
  if (exhIdx === -1) return res.status(404).json({ error: "Exhibitor not found" });

  const newMeeting = {
    id: "mr-" + Math.random().toString(36).substr(2, 9),
    requesterId,
    targetId: req.params.id,
    slot,
    status: "pending",
    title: title || `Meeting with ${exhibitors[exhIdx].startupName}`,
    createdAt: new Date().toISOString()
  };

  exhibitors[exhIdx].meetingRequests.push(newMeeting);
  saveDatabase();
  res.json(newMeeting);
});

// Schedule
app.get("/api/schedule", (req, res) => {
  const { day, category, search } = req.query;
  let items = [...scheduledSessions];

  // Map real-time NOW / NEXT indicators temporarily based on a dummy system clock of OYF days
  // Or simply tag sessions of current timeframe
  if (day) {
    items = items.filter(s => s.dayIndex === Number(day));
  }
  if (category) {
    items = items.filter(s => s.category.toLowerCase().includes((category as string).toLowerCase()));
  }
  if (search) {
    const q = (search as string).toLowerCase();
    items = items.filter(s => 
      s.title.toLowerCase().includes(q) || 
      s.description.toLowerCase().includes(q) ||
      s.venue.toLowerCase().includes(q)
    );
  }

  // Tag two simple ones for immersive "NOW / NEXT" indicators
  items = items.map((s, idx) => ({
    ...s,
    isNow: idx === 0,
    isNext: idx === 1
  }));

  res.json(items);
});

// Announcements
app.get("/api/announcements", (req, res) => {
  res.json(announcements.sort((a,b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
});

app.post("/api/announcements", (req, res) => {
  const { title, content, type, pinned, senderName } = req.body;
  if (!title || !content) return res.status(400).json({ error: "Title and content required" });

  const newAnn = {
    id: "ann-" + Math.random().toString(36).substr(2, 9),
    title,
    content,
    type: type || "normal",
    pinned: pinned || false,
    timestamp: new Date().toISOString(),
    senderName: senderName || "Admin Team"
  };

  announcements.push(newAnn);
  saveDatabase();
  res.status(201).json(newAnn);
});


// --- GEMINI AI ROUTUES ---

// AI Smart Matching
app.post("/api/ai/match", async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: "userId is required" });

  const user = profiles.find(p => p.id === userId);
  if (!user) return res.status(404).json({ error: "User profile not found" });

  // Get other delegates/speakers
  const alternates = profiles.filter(p => p.id !== userId);

  if (alternates.length === 0) {
    return res.json({ matches: [], message: "No other active partners to match yet." });
  }

  // Fallback engine if Gemini is not initialized or fails
  const getMockMatches = () => {
    // matches by overlapping interests/skills, or simple round robin
    return alternates.map(p => {
      const mutualSkills = p.skills.filter((s: string) => user.skills.includes(s));
      const mutualInterests = p.interests.filter((i: string) => user.interests.includes(i));
      let score = 50 + (mutualSkills.length * 15) + (mutualInterests.length * 10);
      if (p.userType === "Speaker" || p.userType === "Investor") score += 20;

      return {
        profile: p,
        score: Math.min(score, 100),
        reason: `Overlapping interests in ${mutualInterests.join(", ") || "continental development"} and high mutual commitment to the Youth Network ecosystem.`
      };
    }).sort((a,b) => b.score - a.score).slice(0, 3);
  };

  if (!aiClient) {
    console.log("No Gemini API connection. Sourcing fallback matching.");
    return res.json({ matches: getMockMatches(), source: "Local Match Engine" });
  }

  try {
    const promptContext = `
      You are the official AI Smart Match Engine for the Orange Youth Festival (OYF) 2026.
      
      Target User:
      - Name: ${user.fullName}
      - Position: ${user.position}, Org: ${user.organization}
      - Bio: ${user.bio}
      - Skills: ${user.skills.join(", ")}
      - Interests: ${user.interests.join(", ")}
      - Collaboration Needs: ${user.collaborationInterests.join(", ")}
      
      Candidates Pool:
      ${alternates.map((p, idx) => `
        Candidate ${idx}:
        - ID: ${p.id}
        - Name: ${p.fullName}
        - UserType: ${p.userType}
        - Skills: ${p.skills.join(", ")}
        - Interests: ${p.interests.join(", ")}
        - Collaboration: ${p.collaborationInterests.join(", ")}
        - Position: ${p.position} at ${p.organization}
        - Bio: ${p.bio}
      `).join("\n")}
      
      Analyze this match request and pick the top 3 candidates that provide maximum synergistic networking value for ${user.fullName}.
      Return a response strictly conforming to the following JSON array structure:
      [
        {
          "candidateId": "Candidate ID from candidates pool",
          "matchScore": 85, // integer score out of 100 matching their synergy
          "matchReason": "A detailed 2-sentence rationale stating specifically why they should meet at OYF 2026, highlighting overlapping skills, collaborative potentials, or AU 2063 aspirations."
        }
      ]
    `;

    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptContext,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              candidateId: { type: Type.STRING },
              matchScore: { type: Type.INTEGER },
              matchReason: { type: Type.STRING }
            },
            required: ["candidateId", "matchScore", "matchReason"]
          }
        }
      }
    });

    const jsonText = response.text || "[]";
    const matchesArray = JSON.parse(jsonText.trim());

    // Map candidates from DB
    const enriched = matchesArray.map((m: any) => {
      const matchProfile = alternates.find(a => a.id === m.candidateId);
      return {
        profile: matchProfile || alternates[0],
        score: m.matchScore || 80,
        reason: m.matchReason || "Aligned with your developmental skills."
      };
    }).filter((m: any) => m.profile);

    res.json({ matches: enriched.length ? enriched : getMockMatches(), source: "Gemini AI Engine" });
  } catch (err) {
    console.error("Gemini Match error, launching graceful mock backup:", err);
    res.json({ matches: getMockMatches(), source: "Local Engine (Backup)" });
  }
});

// AI Concierge Chat Assistant
app.post("/api/ai/concierge", async (req, res) => {
  const { message, userId, history } = req.body;
  if (!message) return res.status(400).json({ error: "Message content required" });

  const activeUser = userId ? profiles.find(p => p.id === userId) : null;
  const dbContext = `
    Orange Youth Festival (OYF) 2026 Details:
    - Theme: 'Innovating for Sovereignty: African Youth as Architects of Agenda 2063'
    - Dates: 19th - 23rd August 2026
    - Venue: Valley View University, Oyibi, Accra, Ghana
    - Organizer: Youth Arise Organisation (YAO)
    - Attendees count: 1,000+ delegates comprising youth leaders, investors, public stakeholders, exhibitors, volunteers.
    
    Exhibitors Hall Highlights:
    - Naija Harvest Labs (AgriTech edge trackers by founder Chidi Okafor)
    - Kigali Clean Grid (Mini biofuels recycling pyrolyzer by founder Jean-Paul Habimana)
    - Sika Wallet (Cross-border direct barter system ledger by founder Elorm Kofia)
    
    Interactive Policy Labs:
    - 7 Labs covering the 7 official aspirations of African Union Agenda 2063 ( inclusive wealth, continental integration, democractic governance, sovereign peace, cultural common heritage, youth-driven development, global partnership).
    
    Symposium Agenda Outline:
    - Day 1 (Aug 19): Accreditation at VVU Grand Auditorium, welcome placements, and Orientation address by Aya Chebbi.
    - Day 2 (Aug 20): Co-Designing Policy Labs kickoff (Pavilion A) and Kwame Anani's Venture Capital roundtable. Exhibition inauguration.
    - Day 3 (Aug 21): Hackathon project test beds, AgriTech decentralized talk (Work Lab C), and Policy Lab Room 4 consensus.
    - Day 4 (Aug 22): Accord drafting presentations at Grand Convention Foyer, followed by the OYF Gala Dinner, Performance Awards in VVU Gardens.
    - Day 5 (Aug 23): General Assembly Alumni Launch and post-festival integration.
  `;

  const fallbackResponse = (msg: string) => {
    const q = msg.toLowerCase();
    if (q.includes("when") || q.includes("date")) {
      return "The Orange Youth Festival (OYF 2026) starts on **19th August** and runs until **23rd August 2026** at Valley View University in Accra, Ghana.";
    }
    if (q.includes("where") || q.includes("venue")) {
      return "The entire OYF 2026 symposium is hosted at the **Valley View University, Oyibi, Accra, Ghana**.";
    }
    if (q.includes("who") || q.includes("speaker") || q.includes("kwame") || q.includes("aya")) {
      return "Our key continental speakers include **Aya Chebbi** (Former AU Youth Envoy) speaking on Policy Labs advocacy, and **Dr. Kwame Anani** representing ACCRA Digital Ventures, discussing venture ecosystems across West Africa.";
    }
    if (q.includes("startup") || q.includes("exhibit") || q.includes("expo") || q.includes("harvest") || q.includes("agriculture")) {
      return "You must definitely check out **Naija Harvest Labs** at Booth 4 in the Multi-Purpose Sports Complex. Founded by Chidi Okafor, they develop amazing low-cost solar-powered agricultural trackers!";
    }
    if (q.includes("lab") || q.includes("policy") || q.includes("aspiration")) {
      return "There are **7 Agenda 2063 Policy Labs** active in the Policy Complex (Pavilion A). They represent the seven aspirations of the AU Agenda 2063. Tap on the Policy Labs section in your app to engage in live polls and debate reports!";
    }
    return "Welcome! I am your YAO AI Concierge. Ask me anything about OYF 2026 - schedule lookups, venue directories, speaker details, or startup recommendations!";
  };

  if (!aiClient) {
    return res.json({ response: fallbackResponse(message), source: "Local static dictionary" });
  }

  try {
    const systemIns = `
      You are the official, highly professional, warm, and inspiring YAO AI Concierge for the Orange Youth Festival (OYF) 2026.
      Your goal is to guide delegates, innovators, and policy actors at the symposium.
      Use the provided contextual database of events, startups, speakers, and venues to answer user queries accurately.
      
      User Profile Context:
      ${activeUser ? `Name: ${activeUser.fullName}, Country: ${activeUser.country}, Bio: ${activeUser.bio}, Profession/Interests: ${activeUser.profession} - ${activeUser.interests.join(", ")}` : "Unregistered Visitor"}

      Festival Database Scope:
      ${dbContext}
      
      Always speak confidently, warmly, and concisely. Emphasize African Youth Community sovereignty as architects of Agenda 2063. Always refer to our network as the OYF Community, the African Youth Community, or the Youth Network, completely avoiding any usage of 'Pan-African', 'Pan African', or 'Pan-Africanism' throughout your responses.
      Do not hallucinate schedule dates outside Aug 19-23. Format helpful responses in smooth clean Markdown (using bullet points and bolding).
    `;

    // Process single generation with session history if possible, or append as message payload
    const contents: any[] = [];
    if (history && Array.isArray(history)) {
      history.forEach((h: any) => {
        contents.push({ role: h.role, parts: [{ text: h.text }] });
      });
    }
    contents.push({ role: "user", parts: [{ text: message }] });

    const response = await aiClient.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemIns,
        temperature: 0.7
      }
    });

    res.json({ response: response.text || fallbackResponse(message), source: "Gemini AI" });
  } catch (err) {
    console.error("Gemini helper error:", err);
    res.json({ response: fallbackResponse(message), source: "Local dictionary (Fallback)" });
  }
});


// System Stats / Admin Dashboard Analytics
app.get("/api/admin/analytics", (req, res) => {
  // calculate robust stats
  const totalDelegates = profiles.length;
  const speakersCount = profiles.filter(p => p.userType === "Speaker").length;
  const activeUsersCount = profiles.filter(p => p.networkingScore > 100).length;
  const connectionsCreated = connections.length;
  const messagesSent = messages.length;
  const reviewsCount = exhibitors.reduce((acc, curr) => acc + curr.reviews.length, 0);

  // country participation helper
  const countriesMap: Record<string, number> = {};
  profiles.forEach(p => {
    countriesMap[p.country] = (countriesMap[p.country] || 0) + 1;
  });
  const countryRatio = Object.keys(countriesMap).map(k => ({
    country: k,
    count: countriesMap[k]
  })).sort((a,b) => b.count - a.count);

  res.json({
    totalDelegates,
    speakersCount,
    activeUsersCount,
    connectionsCreated,
    messagesSent,
    reviewsCount,
    countryParticipation: countryRatio,
    topConnectors: [...profiles].sort((a,b) => b.connectionCount - a.connectionCount).slice(0, 3).map(p => ({ fullName: p.fullName, count: p.connectionCount, score: p.networkingScore, country: p.country })),
    mostActiveGroups: ["Ghana", "Nigeria", "Delegates", "Aspiration 1", "Aspiration 6"]
  });
});

// Start server
async function startServer() {
  // Vite integration for development mode
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware registered.");
  } else {
    // Serve static files from compiled dist in production
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static build routing registered.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`OYF 2026 Application Server online on http://0.0.0.0:${PORT}`);
  });
}

startServer();
