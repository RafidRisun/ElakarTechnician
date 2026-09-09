export const categories = [
  {
    name: 'Electrician',
    labelBn: 'ইলেকট্রিশিয়ান',
    image: require('@/assets/generated/technicians/electrical-technician-white.png'),
    description: 'Wiring, switches and electrical repairs',
    descriptionBn: 'ওয়্যারিং, সুইচ ও বৈদ্যুতিক মেরামত',
  },
  {
    name: 'Fridge Mechanic',
    labelBn: 'ফ্রিজ মেকানিক',
    image: require('@/assets/generated/technicians/fridge-technician-rear-service-white.png'),
    description: 'Cooling and refrigerator repair',
    descriptionBn: 'কুলিং ও ফ্রিজ মেরামত',
  },
  {
    name: 'TV Mechanic',
    labelBn: 'টিভি মেকানিক',
    image: require('@/assets/generated/technicians/tv-technician-white.png'),
    description: 'TV diagnosis and display repair',
    descriptionBn: 'টিভির সমস্যা নির্ণয় ও ডিসপ্লে মেরামত',
  },
  {
    name: 'AC Mechanic',
    labelBn: 'এসি মেকানিক',
    image: require('@/assets/generated/technicians/ac-technician-white.png'),
    description: 'AC service, cleaning and repair',
    descriptionBn: 'এসি সার্ভিস, পরিষ্কার ও মেরামত',
  },
] as const;

export type ServiceCategory = (typeof categories)[number]['name'];
export type BadgeType = 'fundamental' | 'safety';

export type Mechanic = {
  name: string;
  nameBn: string;
  location: string;
  locationBn: string;
  phone: string;
  rating: number;
  jobs: number;
  photo: number;
  badges: BadgeType[];
};

const people = [
  {
    name: 'Rafiq Hasan',
    nameBn: 'রফিক হাসান',
    location: 'Mirpur 10, Dhaka',
    locationBn: 'মিরপুর ১০, ঢাকা',
    phone: '01712-345678',
    rating: 4.9,
    jobs: 86,
    photo: require('@/assets/images/mechanics/rafiq.png'),
  },
  {
    name: 'Kamal Hossain',
    nameBn: 'কামাল হোসেন',
    location: 'Mohammadpur, Dhaka',
    locationBn: 'মোহাম্মদপুর, ঢাকা',
    phone: '01819-246810',
    rating: 4.7,
    jobs: 64,
    photo: require('@/assets/images/mechanics/kamal.png'),
  },
  {
    name: 'Jamal Uddin',
    nameBn: 'জামাল উদ্দিন',
    location: 'Badda, Dhaka',
    locationBn: 'বাড্ডা, ঢাকা',
    phone: '01915-135791',
    rating: 4.6,
    jobs: 49,
    photo: require('@/assets/images/mechanics/jamal.png'),
  },
];

export const mechanicsByCategory: Record<ServiceCategory, Mechanic[]> = Object.fromEntries(
  categories.map((category, categoryIndex) => [
    category.name,
    people.map((person, personIndex) => ({
      ...person,
      name:
        categoryIndex === 0
          ? person.name
          : [
            ['Sohel Rana', 'Masud Karim', 'Arif Rahman'],
            ['Naim Ahmed', 'Selim Mia', 'Iqbal Kabir'],
            ['Bashir Alam', 'Shahin Reza', 'Mizanur Ali'],
          ][categoryIndex - 1][personIndex],
      nameBn:
        categoryIndex === 0
          ? person.nameBn
          : [
            ['সোহেল রানা', 'মাসুদ করিম', 'আরিফ রহমান'],
            ['নাঈম আহমেদ', 'সেলিম মিয়া', 'ইকবাল কবির'],
            ['বশির আলম', 'শাহিন রেজা', 'মিজানুর আলী'],
          ][categoryIndex - 1][personIndex],
      phone: `01${7 + ((categoryIndex + personIndex) % 3)}${12 + categoryIndex}${345678 + personIndex}`,
      badges: personIndex === 0 ? ['fundamental', 'safety'] : ['fundamental'],
    })),
  ]),
) as Record<ServiceCategory, Mechanic[]>;

export const badgeDetails: Record<
  BadgeType,
  {
    title: string;
    titleBn: string;
    label: string;
    labelBn: string;
    skills: string[];
    skillsBn: string[];
    description: string;
    descriptionBn: string;
  }
> = {
  fundamental: {
    title: 'Service Fundamental Badge',
    titleBn: 'সেবার মৌলিক দক্ষতা ব্যাজ',
    label: 'Fundamental',
    labelBn: 'মৌলিক দক্ষতা',
    description: 'Show clients that you understand the core skills of your selected service.',
    descriptionBn: 'গ্রাহকদের দেখান যে আপনার নির্বাচিত সেবার মৌলিক দক্ষতা আপনার আছে।',
    skills: ['Basic wiring', 'Circuit understanding', 'Tool handling'],
    skillsBn: ['মৌলিক ওয়্যারিং', 'সার্কিট বোঝা', 'যন্ত্রপাতি ব্যবহার'],
  },
  safety: {
    title: 'Common Safety Badge',
    titleBn: 'সাধারণ নিরাপত্তা ব্যাজ',
    label: 'Safety',
    labelBn: 'নিরাপত্তা',
    description: 'Show clients that you follow safe practices in homes and workshops.',
    descriptionBn: 'গ্রাহকদের দেখান যে বাসা ও ওয়ার্কশপে আপনি নিরাপদ পদ্ধতি অনুসরণ করেন।',
    skills: ['Safe handling', 'Protective equipment', 'Emergency response'],
    skillsBn: ['নিরাপদ ব্যবহার', 'সুরক্ষা সরঞ্জাম', 'জরুরি পরিস্থিতিতে করণীয়'],
  },
};

export const lessons = [
  {
    title: 'Know the job before starting',
    titleBn: 'শুরু করার আগে কাজটি বুঝুন',
    body: 'Ask clear questions, inspect the equipment and explain what you will check before touching anything.',
    bodyBn: 'স্পষ্ট প্রশ্ন করুন, যন্ত্রটি পরীক্ষা করুন এবং কোনো কিছু ধরার আগে কী কী দেখবেন তা বুঝিয়ে বলুন।',
    takeaway: 'A careful inspection prevents unsafe assumptions.',
    takeawayBn: 'সতর্কভাবে পরীক্ষা করলে ঝুঁকিপূর্ণ অনুমান এড়ানো যায়।',
  },
  {
    title: 'Use the right tools',
    titleBn: 'সঠিক যন্ত্রপাতি ব্যবহার করুন',
    body: 'Choose tools made for the task. Check handles, wires and moving parts for damage before every job.',
    bodyBn: 'কাজের উপযুক্ত যন্ত্র বেছে নিন। প্রতিটি কাজের আগে হাতল, তার ও চলমান অংশে ক্ষতি আছে কি না দেখুন।',
    takeaway: 'Damaged or unsuitable tools should never be used.',
    takeawayBn: 'ক্ষতিগ্রস্ত বা অনুপযুক্ত যন্ত্র কখনো ব্যবহার করা উচিত নয়।',
  },
  {
    title: 'Protect yourself and the client',
    titleBn: 'নিজেকে ও গ্রাহককে সুরক্ষিত রাখুন',
    body: 'Keep the workspace dry and clear. Use gloves, eye protection and proper footwear when the task needs them.',
    bodyBn: 'কাজের জায়গা শুকনো ও পরিষ্কার রাখুন। প্রয়োজন হলে গ্লাভস, চোখের সুরক্ষা ও উপযুক্ত জুতা ব্যবহার করুন।',
    takeaway: 'A tidy work area is part of professional safety.',
    takeawayBn: 'পরিপাটি কাজের জায়গা পেশাগত নিরাপত্তার অংশ।',
  },
  {
    title: 'Test, repair and test again',
    titleBn: 'পরীক্ষা করুন, মেরামত করুন, আবার পরীক্ষা করুন',
    body: 'Confirm the fault, isolate the source, make the repair and perform a final check before handing work back.',
    bodyBn: 'সমস্যা নিশ্চিত করুন, উৎস বিচ্ছিন্ন করুন, মেরামত করুন এবং কাজ বুঝিয়ে দেওয়ার আগে শেষবার পরীক্ষা করুন।',
    takeaway: 'Never assume a repair is complete without testing.',
    takeawayBn: 'পরীক্ষা ছাড়া কখনো মেরামত সম্পূর্ণ হয়েছে ধরে নেবেন না।',
  },
  {
    title: 'Communicate with confidence',
    titleBn: 'আত্মবিশ্বাসের সঙ্গে কথা বলুন',
    body: 'Tell the client what was repaired, what it cost and what warning signs they should watch for next.',
    bodyBn: 'কী মেরামত হয়েছে, কত খরচ হয়েছে এবং ভবিষ্যতে কোন লক্ষণগুলো খেয়াল করতে হবে তা গ্রাহককে জানান।',
    takeaway: 'Clear communication builds lasting trust.',
    takeawayBn: 'স্পষ্ট যোগাযোগ দীর্ঘস্থায়ী আস্থা তৈরি করে।',
  },
];

export const quizQuestions = [
  {
    question: 'What should you do first when arriving at a new job?',
    questionBn: 'নতুন কাজে পৌঁছে প্রথমে কী করা উচিত?',
    options: ['Start repairing', 'Inspect and ask questions', 'Give a final price', 'Call another worker'],
    optionsBn: ['মেরামত শুরু করা', 'পরীক্ষা করে প্রশ্ন করা', 'চূড়ান্ত দাম বলা', 'অন্য কর্মীকে ডাকা'],
    answer: 1,
  },
  {
    question: 'What is the safest choice for a damaged tool?',
    questionBn: 'ক্ষতিগ্রস্ত যন্ত্রের ক্ষেত্রে সবচেয়ে নিরাপদ সিদ্ধান্ত কোনটি?',
    options: ['Use it carefully', 'Wrap it with paper', 'Stop using it', 'Let the client hold it'],
    optionsBn: ['সাবধানে ব্যবহার করা', 'কাগজ দিয়ে মোড়ানো', 'ব্যবহার বন্ধ করা', 'গ্রাহককে ধরে রাখতে বলা'],
    answer: 2,
  },
  {
    question: 'Why should the work area stay clear?',
    questionBn: 'কাজের জায়গা পরিষ্কার রাখা উচিত কেন?',
    options: ['It looks expensive', 'It reduces hazards', 'It makes work slower', 'It hides tools'],
    optionsBn: ['দেখতে দামি লাগে', 'ঝুঁকি কমায়', 'কাজ ধীর করে', 'যন্ত্র লুকিয়ে রাখে'],
    answer: 1,
  },
  {
    question: 'When is a repair considered complete?',
    questionBn: 'কখন একটি মেরামত সম্পূর্ণ বলে ধরা হয়?',
    options: ['After the part is changed', 'After final testing', 'After payment', 'After leaving'],
    optionsBn: ['যন্ত্রাংশ বদলানোর পর', 'শেষবার পরীক্ষা করার পর', 'পেমেন্টের পর', 'চলে যাওয়ার পর'],
    answer: 1,
  },
  {
    question: 'Who should understand what was repaired?',
    questionBn: 'কী মেরামত হয়েছে তা কার বোঝা উচিত?',
    options: ['Only the mechanic', 'Only the shop owner', 'The client', 'Nobody'],
    optionsBn: ['শুধু মেকানিকের', 'শুধু দোকান মালিকের', 'গ্রাহকের', 'কারও নয়'],
    answer: 2,
  },
  {
    question: 'When should protective equipment be used?',
    questionBn: 'সুরক্ষা সরঞ্জাম কখন ব্যবহার করা উচিত?',
    options: ['When the task requires it', 'Only in winter', 'Only for large jobs', 'Never indoors'],
    optionsBn: ['কাজে প্রয়োজন হলে', 'শুধু শীতকালে', 'শুধু বড় কাজে', 'ঘরের ভেতরে কখনো নয়'],
    answer: 0,
  },
  {
    question: 'What should happen before touching equipment?',
    questionBn: 'কোনো যন্ত্র ধরার আগে কী করা উচিত?',
    options: ['Take a photo only', 'Isolate the source', 'Ask for a review', 'Remove all labels'],
    optionsBn: ['শুধু ছবি তোলা', 'উৎস বিচ্ছিন্ন করা', 'রিভিউ চাওয়া', 'সব লেবেল সরানো'],
    answer: 1,
  },
  {
    question: 'What builds client trust after a repair?',
    questionBn: 'মেরামতের পর কোনটি গ্রাহকের আস্থা বাড়ায়?',
    options: ['Leaving quickly', 'Clear communication', 'Using more tools', 'Avoiding questions'],
    optionsBn: ['দ্রুত চলে যাওয়া', 'স্পষ্ট যোগাযোগ', 'বেশি যন্ত্র ব্যবহার', 'প্রশ্ন এড়িয়ে যাওয়া'],
    answer: 1,
  },
  {
    question: 'What should be checked before using a tool?',
    questionBn: 'কোনো যন্ত্র ব্যবহারের আগে কী পরীক্ষা করা উচিত?',
    options: ['Its colour', 'Its brand price', 'Signs of damage', 'The client’s phone'],
    optionsBn: ['এর রং', 'ব্র্যান্ডের দাম', 'ক্ষতির চিহ্ন', 'গ্রাহকের ফোন'],
    answer: 2,
  },
  {
    question: 'What is the best professional habit?',
    questionBn: 'সবচেয়ে ভালো পেশাগত অভ্যাস কোনটি?',
    options: ['Guessing the fault', 'Testing after repair', 'Skipping inspection', 'Hiding the cost'],
    optionsBn: ['সমস্যা অনুমান করা', 'মেরামতের পর পরীক্ষা করা', 'পরীক্ষা বাদ দেওয়া', 'খরচ লুকানো'],
    answer: 1,
  },
];
