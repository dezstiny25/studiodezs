(() => {
  const DEFAULT_PROJECTS = [
  {
    title: "Azi's Birthday",
    category: "Event Photography",
    description:
      "A birthday celebration captured in candid moments and details.",
    image:
      "assets/images/Azi's Birthday/596393418_793650917039280_2767820390191879595_n.jpg",
    images: [
      "assets/images/Azi's Birthday/596388834_793646750373030_6090968412503785676_n.jpg",
      "assets/images/Azi's Birthday/596393418_793650917039280_2767820390191879595_n.jpg",
      "assets/images/Azi's Birthday/596402145_793645380373167_6739730801952336259_n.jpg",
      "assets/images/Azi's Birthday/596701082_793646297039742_8254700285846210740_n.jpg",
      "assets/images/Azi's Birthday/597069876_793647973706241_1949009556662058817_n.jpg",
      "assets/images/Azi's Birthday/597284681_793649863706052_7884140259408476688_n.jpg",
      "assets/images/Azi's Birthday/597452432_793650503705988_7748306306122959406_n.jpg",
      "assets/images/Azi's Birthday/597555269_793648260372879_6457228716462837517_n.jpg",
      "assets/images/Azi's Birthday/597560935_793651063705932_5358568706510346140_n.jpg",
      "assets/images/Azi's Birthday/597598498_793649987039373_7746563329316327887_n.jpg",
      "assets/images/Azi's Birthday/597600205_793647917039580_2763215108987838596_n.jpg",
      "assets/images/Azi's Birthday/599505867_793644360373269_6422326981274196163_n.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "Concerts",
    category: "Event Photography",
    description:
      "Live performances and the energy of the crowd, photographed on stage and off.",
    image: "assets/images/Concerts/00eb0c25_original.jpg",
    images: [
      "assets/images/Concerts/00eb0c25_original.jpg",
      "assets/images/Concerts/4378a590_original.jpg",
      "assets/images/Concerts/846165fd_original.jpg",
      "assets/images/Concerts/8ddd7d89_original.jpg",
      "assets/images/Concerts/92828ce9_original.jpg",
      "assets/images/Concerts/d52f965f_original.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "NU Baliwag's Dance Alliance Studio Shoot",
    category: "Corporate Photography",
    description: "A studio photography collection for Dance Alliance.",
    image: "assets/images/Dance Alliance Studio Shoot/b8962e27_original.jpg",
    images: [
      "assets/images/Dance Alliance Studio Shoot/b8962e27_original.jpg",
      "assets/images/Dance Alliance Studio Shoot/c5ba7ca3_original.jpg",
      "assets/images/Dance Alliance Studio Shoot/d3548dac_original.jpg",
      "assets/images/Dance Alliance Studio Shoot/ea65f050_original.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "Holy Week",
    category: "Event Photography",
    description:
      "Photographs documenting Holy Week gatherings and community traditions.",
    image:
      "assets/images/Holy week/502151869_18510055012044552_104869269266572668_n.jpg",
    images: [
      "assets/images/Holy week/502151869_18510055012044552_104869269266572668_n.jpg",
      "assets/images/Holy week/502154954_18510054994044552_4631066106343195631_n.jpg",
      "assets/images/Holy week/502337905_18510055003044552_5843453250197383830_n.jpg",
      "assets/images/Holy week/502370004_18510054967044552_6290385289386232066_n.jpg",
      "assets/images/Holy week/502992465_18510054976044552_1599398793314058283_n.jpg",
      "assets/images/Holy week/513073573_9987478924681645_1007829952817807203_n.jpg",
      "assets/images/Holy week/513383396_9987478884681649_3378248646153235898_n.jpg",
      "assets/images/Holy week/513402713_9987478948014976_8616391900530941703_n.jpg",
      "assets/images/Holy week/514282979_9987478964681641_4133097967415890248_n.jpg",
      "assets/images/Holy week/514297200_9987478921348312_6030464208777642068_n.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "Jao's Year End Party",
    category: "Event Photography",
    description:
      "A year-end gathering captured through its people, atmosphere, and shared moments.",
    image:
      "assets/images/Jao's Year End Party/586685249_18550187995044552_4574935248111720750_n.jpg",
    images: [
      "assets/images/Jao's Year End Party/586685249_18550187995044552_4574935248111720750_n.jpg",
      "assets/images/Jao's Year End Party/586697525_18550188025044552_1164826068406089926_n.jpg",
      "assets/images/Jao's Year End Party/586709489_18550187986044552_3589263994789188454_n.jpg",
      "assets/images/Jao's Year End Party/588446881_18550188058044552_212837537112740873_n.jpg",
      "assets/images/Jao's Year End Party/588974671_18550188034044552_2603359003559181638_n.jpg",
      "assets/images/Jao's Year End Party/589823312_18550187953044552_2020455690060089849_n.jpg",
      "assets/images/Jao's Year End Party/590833990_18550188070044552_1011234780780528456_n.jpg",
      "assets/images/Jao's Year End Party/590908376_18550188007044552_1499872997518837284_n.jpg",
    ],
    youtubeUrl: "",
    featured: false,
  },
  {
    title: "Kneeling Carabao Festival",
    category: "Event Photography",
    description:
      "A collection of moments from the Kneeling Carabao Festival album.",
    image:
      "assets/images/KCF/489791401_9380492002047010_2906469307005366803_n.jpg",
    images: [
      "assets/images/KCF/488922203_9380491908713686_7950962472144778216_n.jpg",
      "assets/images/KCF/489791401_9380492002047010_2906469307005366803_n.jpg",
      "assets/images/KCF/493073058_9504664552963087_6088870391831094323_n.jpg",
      "assets/images/KCF/493399828_9504664536296422_6391540407734916289_n.jpg",
      "assets/images/KCF/493930871_9504664422963100_1032076168229198117_n.jpg",
      "assets/images/KCF/494078687_9504665549629654_8268448507454296444_n.jpg",
      "assets/images/KCF/494179413_9504665579629651_6872075007519535270_n.jpg",
    ],
    youtubeUrl: "",
    featured: false,
  },
  {
    title: "DevFest 2023",
    category: "Graphic Design",
    description: "Graphic design work created for the DevFest 2023 collection.",
    image: "assets/graphics/devfest/5e4247c1_original.jpg",
    images: [
      "assets/graphics/devfest/5e4247c1_original.jpg",
      "assets/graphics/devfest/e3d554b2_original.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "NU Baliwag",
    category: "Graphic Design",
    description: "Graphic design work created for the NU Baliwag collection.",
    image: "assets/graphics/NUB/2290aaa3_original.jpg",
    images: [
      "assets/graphics/NUB/2290aaa3_original.jpg",
      "assets/graphics/NUB/5e3d9639_original.jpg",
      "assets/graphics/NUB/734d8b8d_original.jpg",
      "assets/graphics/NUB/87b6e102_original.jpg",
      "assets/graphics/NUB/9b4854ae_original.jpg",
      "assets/graphics/NUB/e8da89f8_original.jpg",
      "assets/graphics/NUB/eeca85bb_original.jpg",
      "assets/graphics/NUB/fafd4145_original.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "Yam's",
    category: "Graphic Design",
    description: "Graphic design work created for the Yam's collection.",
    image: "assets/graphics/Yam's/1d7898f5_original.jpg",
    images: [
      "assets/graphics/Yam's/1d7898f5_original.jpg",
      "assets/graphics/Yam's/252a906b_original.jpg",
      "assets/graphics/Yam's/96696782_original.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "Yum! Burgers",
    category: "Graphic Design",
    description: "Graphic design work created for the Yum! Burgers collection.",
    image: "assets/graphics/Yum/8e7b6603_original.jpg",
    images: [
      "assets/graphics/Yum/8e7b6603_original.jpg",
      "assets/graphics/Yum/a979ee22_original.jpg",
      "assets/graphics/Yum/c064044e_original.jpg",
    ],
    youtubeUrl: "",
    featured: true,
  },
  {
    title: "Beyond Milestones 2026 | Microsource Inc.",
    category: "Event Videography",
    description: "Corporate milestone film for Microsource Inc.",
    image: "https://img.youtube.com/vi/VMarbZV_V7c/hqdefault.jpg",
    images: [],
    date: "2026",
    client: "Microsource Inc.",
    youtubeUrl: "https://youtu.be/VMarbZV_V7c",
    featured: true,
  },
  {
    title: "Aaliyah Kale's 7th Birthday",
    category: "Same Day Edit / Video Highlights",
    description: "Birthday film celebrating Aaliyah Kale's seventh birthday.",
    image: "https://img.youtube.com/vi/JCNBFMekvUI/hqdefault.jpg",
    images: [],
    youtubeUrl: "https://youtu.be/JCNBFMekvUI",
    featured: true,
  },
  {
    title: "Amory Heart's Christening & Intimate Celebration",
    category: "Same Day Edit / Video Highlights",
    description:
      "Film coverage of Amory Heart's christening and intimate celebration.",
    image: "https://img.youtube.com/vi/ZUkmowXnv0E/hqdefault.jpg",
    images: [],
    youtubeUrl: "https://youtu.be/ZUkmowXnv0E",
    featured: true,
  },
  {
    title: "Eliryah's 7th Birthday",
    category: "Same Day Edit / Video Highlights",
    description: "Birthday film celebrating Eliryah's seventh birthday.",
    image: "https://img.youtube.com/vi/M02LnBIs4A4/hqdefault.jpg",
    images: [],
    youtubeUrl: "https://youtu.be/M02LnBIs4A4",
    featured: true,
  },
  {
    title: "Buntal Multimedia's Recruitment Video",
    category: "Event Videography",
    description: "Recruitment video for Buntal Multimedia.",
    image: "https://img.youtube.com/vi/e88qAkW1K3s/hqdefault.jpg",
    images: [],
    youtubeUrl: "https://youtu.be/e88qAkW1K3s",
    client: "Buntal Multimedia",
    featured: true,
  },
];
  const DEFAULT_CONTACTS = {
    facebook: "https://www.facebook.com/profile.php?id=61586734825955",
    email: "destinymosqueda25@gmail.com",
    phone: "+63-975-596-5032",
  };
  const KEYS = {
    projects: "studiodezsProjects",
    contacts: "studiodezsContacts",
    inquiries: "studiodezsInquiries",
    rsvp: "studiodezsRsvpStates",
  };
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const idFor = (value) => String(value || "project").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "project";
  function readArray(key, fallback, label) {
    const stored = localStorage.getItem(key);
    if (!stored) return clone(fallback);
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error("Saved " + label + " data is not in the expected format.");
    return parsed;
  }
  function readProjects() {
    return readArray(KEYS.projects, DEFAULT_PROJECTS, "project").map((project) => ({
      ...project,
      id: project.id || idFor(project.title),
      images: Array.isArray(project.images) ? project.images : [],
      featured: project.featured !== false,
    }));
  }
  function saveProjects(projects) {
    if (!Array.isArray(projects)) throw new Error("Project data must be a list.");
    localStorage.setItem(KEYS.projects, JSON.stringify(projects));
  }
  function readContacts() {
    const stored = localStorage.getItem(KEYS.contacts);
    return stored ? { ...DEFAULT_CONTACTS, ...JSON.parse(stored) } : { ...DEFAULT_CONTACTS };
  }
  function saveContacts(contacts) {
    localStorage.setItem(KEYS.contacts, JSON.stringify({ ...DEFAULT_CONTACTS, ...contacts }));
  }
  function readInquiries() {
    return readArray(KEYS.inquiries, [], "inquiry");
  }
  function saveInquiries(inquiries) {
    if (!Array.isArray(inquiries)) throw new Error("Inquiry data must be a list.");
    localStorage.setItem(KEYS.inquiries, JSON.stringify(inquiries));
  }
  function getRsvpOpen(id, fallback = true) {
    const stored = localStorage.getItem(KEYS.rsvp);
    if (!stored) return fallback;
    const states = JSON.parse(stored);
    return Object.prototype.hasOwnProperty.call(states, id) ? Boolean(states[id]) : fallback;
  }
  function setRsvpOpen(id, isOpen) {
    const stored = localStorage.getItem(KEYS.rsvp);
    const states = stored ? JSON.parse(stored) : {};
    states[id] = Boolean(isOpen);
    localStorage.setItem(KEYS.rsvp, JSON.stringify(states));
  }
  window.StudioDezsSiteData = {
    keys: KEYS,
    defaultProjects: clone(DEFAULT_PROJECTS),
    defaultContacts: { ...DEFAULT_CONTACTS },
    readProjects, saveProjects, readContacts, saveContacts,
    readInquiries, saveInquiries, getRsvpOpen, setRsvpOpen,
  };
})();
