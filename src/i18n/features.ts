/**
 * Bilingual feature copy and API error-code messages.
 * Keep keys/codes stable when editing display wording; error message tuples use English first and Bengali second.
 */
export const featureEn = {
  moduleSafety: "SAFETY",
  moduleFundamental: "FUNDAMENTAL",
  moduleUnlockTitle: "UNLOCK {module} BADGE!",
  moduleEarnedTitle: "{module} BADGE EARNED!",
  moduleProgress: "Progress ({percent}%)",
  moduleProgressLabel: "Module progress",
  moduleLessonCount: "{count} Lessons",
  moduleQuizCount: "{count} Quizzes",
  moduleLesson: "Lesson {number}",
  moduleQuiz: "Quiz {number}",
  moduleQuizLessons: "Lessons {range}",
  moduleCompleted: "Completed",
  modulePending: "Pending",
  moduleProgressHelp: "Continue your progress to 100% to unlock the badge!",
  moduleCompleteHelp:
    "All lessons and quizzes complete! Continue to unlock your badge.",
  moduleEarnedHelp:
    "All lessons and quizzes complete. Your badge is on your profile!",
  moduleReviewHelp: "Complete the current lessons and quizzes to reach 100%.",
  moduleAwardUnavailable:
    "Your badge status could not be confirmed. Refresh to try again.",
  moduleStartLesson: "Start Lesson {number}",
  moduleStartQuiz: "Start Quiz {number}",
  moduleDone: "Done",
  modulePayment: "Unlock your badge",
  viewModule: "View module",
  presentAddress: "Present address",
  permanentAddress: "Permanent address",
  optionalWorkshopAddress: "Workshop address (optional)",
  privateDetailsHelp:
    "These details are private. Customers only see your approximate area.",
  birthDateHelp: "Choose your date of birth. Future dates are unavailable.",
  chooseBirthDate: "Choose a date",
  confirmDate: "Confirm date",
  notProvided: "Not provided",
  confirmPassword: "Confirm password",
  signupContinue: "Continue",
  signupProgress: "Step {step} of {total}",
  signupServiceHelp: "Choose the service you want to provide.",
  signupLocationContinue: "Confirm location and continue",
  signupPinSelected:
    "Location selected. Move the pin to adjust your service location.",
  signupAreaLoading: "Finding your area…",
  signupAreaUnavailable:
    "Could not find an area for this location. Try again or choose another pin.",
  signupPhotoTitle: "Add a profile photo",
  signupPhotoHelp:
    "Help nearby customers recognize you. You can skip this and add a photo later.",
  signupPhotoPreview: "Selected profile photo",
  signupPhotoRetry:
    "Your account is created. Retry the photo upload or skip to your profile.",
  signupSkip: "Skip",
  loading: "Loading…",
  retry: "Try again",
  save: "Save changes",
  cancel: "Cancel",
  password: "Password",
  passwordHint: "10–128 characters",
  approximateArea: "Approximate area",
  areaHint: "Neighborhood and city only",
  accountNotice:
    "Your profile is saved. Phone verification and bKash are simulated in this portfolio demo.",
  recoveryExcluded:
    "Password recovery is not available in this demo. Keep your password safe.",
  locationTitle: "Choose a location",
  useGps: "Use my current location",
  searchPlace: "Search a place",
  search: "Search",
  selectLocation: "Select your location",
  searchingPlaces: "Searching places…",
  selectLocationHelp:
    "Search for a place, use your location, or tap the map to place a pin.",
  pinSelected: "Location selected. Move the pin to adjust your search.",
  placeHint: "Enter an area or city",
  confirmLocation: "Confirm this pin",
  locationConfirmed: "Location confirmed",
  locationHelp:
    "Tap the map or drag the pin, then confirm. The circle shows exactly 500 m.",
  gpsUnavailable:
    "GPS is unavailable or permission was denied. Select a location on the map.",
  publicLocationNote:
    "Your exact coordinates are used for nearby search. Customers see your approximate area.",
  noPlaces: "No places found. Try another name or select on the map.",
  nearbyTitle: "Technicians within 500 m",
  nearbyOrder:
    "More earned badges first, then nearest. Providers can be found while offline.",
  noProviders: "No providers found within 500 m",
  noProvidersDetail:
    "Try another service or choose a different search location. The radius stays 500 m.",
  findNearby: "Search Technician",
  findCategory: "Search {category}",
  changeLocation: "Change search location",
  loadMore: "Show more",
  demoVerification: "Simulated phone verification",
  verificationExplanation:
    "This demo does not send an SMS or prove phone ownership. Completing this simulation makes your profile visible nearby.",
  verifyDemo: "Complete demo verification",
  verifiedDemo: "Phone verification simulated",
  profileVisible:
    "Your profile is discoverable within 500 m of your saved location.",
  profileHidden: "Complete simulated verification to appear in nearby search.",
  editProfile: "Edit Profile",
  fullProfileTitle: "Full Profile",
  profilePhotoSaveHelp:
    "Your selected photo is a preview. Save changes to update your profile and photo.",
  profilePhotoPartial:
    "Your profile details were saved, but the photo could not be saved. Try saving again.",
  profileChangeLocation: "Change Location",
  profileLocationContinue: "Use this location",
  addPhoto: "Choose profile photo",
  photoHint: "JPEG or PNG, up to 3 MB.",
  photoPermission: "Allow photo access to choose a profile photo.",
  providerAccount: "Provider account",
  profileSaved: "Profile saved",
  badgeCount: "{count} earned badges",
  noBadges: "No earned badges yet",
  viewFullProfile: "View Full Profile",
  hideFullProfile: "Hide Full Profile",
  selectedService: "Selected Service",
  unlockBadge: "Unlock",
  safetyBadgeBenefit: "Show your knowledge of safe practices",
  fundamentalBadgeBenefit: "Show your skills in your selected service",
  badgeVisibilityBenefit: "Stand out in nearby search",
  contentEmpty: "Course material is coming soon",
  contentEmptyDetail:
    "Lessons and quizzes have not been added yet. Badge earning will be available once the course is published.",
  learningRules:
    "Review lessons in order and pass each lesson group's quiz with at least 80%. After all groups pass, simulate a BDT 200 bKash payment per badge.",
  courseQuizCount: "{groups} quizzes · {questions} questions in total",
  groupQuizContext:
    "Next quiz: {title} · covers {count} lessons. Pass it before continuing.",
  quizReviewRequired:
    "Review this quiz group's lessons in order before starting the quiz.",
  groupFailedDetail:
    "At least 80% is needed. Review this quiz group's lessons before another attempt.",
  continueLearning: "Continue lessons",
  groupPassedDetail:
    "Quiz passed! Return to the module to see your progress and continue.",
  courseCompleted:
    "All course quizzes are passed. Return to your profile to view your badge or complete a pending simulated payment.",
  reloadCourse: "Reload course",
  lessonCount: "{count} lessons",
  reviewLessons: "Review lessons",
  quizFailed: "Review and try again",
  quizFailedDetail:
    "A minimum score of 8/10 is needed. Review every lesson before another attempt.",
  demoUnlock: "Simulate bKash payment · BDT 200",
  demoPaymentNotice:
    "Simulation only. No real payment, bKash account, PIN or OTP is requested.",
  badgeAwarded: "Badge earned",
  badgeAwardedDetail:
    "Your badge is saved on your profile and counts in nearby search.",
  returnProfile: "Back to profile",
  resumePayment: "Complete pending badge",
  quizPass: "You passed!",
  errors: "Please check your details and try again.",
  mapAttribution: "Place search by Nominatim · © OpenStreetMap contributors",
};
export const featureBn: Record<keyof typeof featureEn, string> = {
  moduleSafety: "নিরাপত্তা",
  moduleFundamental: "মৌলিক দক্ষতা",
  moduleUnlockTitle: "{module} ব্যাজ অর্জন করুন!",
  moduleEarnedTitle: "{module} ব্যাজ অর্জিত!",
  moduleProgress: "অগ্রগতি ({percent}%)",
  moduleProgressLabel: "মডিউলের অগ্রগতি",
  moduleLessonCount: "{count}টি পাঠ",
  moduleQuizCount: "{count}টি কুইজ",
  moduleLesson: "পাঠ {number}",
  moduleQuiz: "কুইজ {number}",
  moduleQuizLessons: "পাঠ {range}",
  moduleCompleted: "সম্পন্ন",
  modulePending: "বাকি",
  moduleProgressHelp: "ব্যাজ অর্জন করতে আপনার অগ্রগতি ১০০% পর্যন্ত নিয়ে যান!",
  moduleCompleteHelp: "সব পাঠ ও কুইজ সম্পন্ন! ব্যাজ অর্জন করতে এগিয়ে যান।",
  moduleEarnedHelp: "সব পাঠ ও কুইজ সম্পন্ন। আপনার ব্যাজ প্রোফাইলে দেখা যাচ্ছে!",
  moduleReviewHelp:
    "১০০% অগ্রগতিতে পৌঁছাতে বর্তমান পাঠ ও কুইজগুলো সম্পন্ন করুন।",
  moduleAwardUnavailable:
    "ব্যাজের অবস্থা নিশ্চিত করা যায়নি। আবার লোড করে চেষ্টা করুন।",
  moduleStartLesson: "পাঠ {number} শুরু করুন",
  moduleStartQuiz: "কুইজ {number} শুরু করুন",
  moduleDone: "সম্পন্ন",
  modulePayment: "আপনার ব্যাজ অর্জন করুন",
  viewModule: "মডিউল দেখুন",
  presentAddress: "বর্তমান ঠিকানা",
  permanentAddress: "স্থায়ী ঠিকানা",
  optionalWorkshopAddress: "ওয়ার্কশপের ঠিকানা (ঐচ্ছিক)",
  privateDetailsHelp:
    "এই তথ্য ব্যক্তিগত থাকবে। গ্রাহক শুধু আপনার আনুমানিক এলাকা দেখবেন।",
  birthDateHelp: "আপনার জন্মতারিখ বেছে নিন। ভবিষ্যতের তারিখ বাছাই করা যাবে না।",
  chooseBirthDate: "তারিখ বেছে নিন",
  confirmDate: "তারিখ নিশ্চিত করুন",
  notProvided: "দেওয়া হয়নি",
  confirmPassword: "পাসওয়ার্ড নিশ্চিত করুন",
  signupContinue: "পরবর্তী",
  signupProgress: "ধাপ {step} / {total}",
  signupServiceHelp: "আপনি যে সেবাটি দিতে চান তা বেছে নিন।",
  signupLocationContinue: "অবস্থান নিশ্চিত করে এগিয়ে যান",
  signupPinSelected: "অবস্থান বেছে নেওয়া হয়েছে। সেবার অবস্থান বদলাতে পিন সরান।",
  signupAreaLoading: "আপনার এলাকা খোঁজা হচ্ছে…",
  signupAreaUnavailable:
    "এই অবস্থানের এলাকা পাওয়া যায়নি। আবার চেষ্টা করুন অথবা অন্য জায়গায় পিন বসান।",
  signupPhotoTitle: "প্রোফাইলের ছবি যোগ করুন",
  signupPhotoHelp:
    "কাছাকাছি গ্রাহকদের আপনাকে চিনতে সাহায্য করুন। চাইলে এখন এড়িয়ে গিয়ে পরে ছবি যোগ করতে পারেন।",
  signupPhotoPreview: "প্রোফাইলের জন্য নির্বাচিত ছবি",
  signupPhotoRetry:
    "আপনার অ্যাকাউন্ট তৈরি হয়েছে। ছবি আপলোড আবার চেষ্টা করুন অথবা এড়িয়ে গিয়ে প্রোফাইলে যান।",
  signupSkip: "এড়িয়ে যান",
  loading: "লোড হচ্ছে…",
  retry: "আবার চেষ্টা করুন",
  save: "পরিবর্তন সংরক্ষণ করুন",
  cancel: "বাতিল",
  password: "পাসওয়ার্ড",
  passwordHint: "১০–১২৮ অক্ষর",
  approximateArea: "আনুমানিক এলাকা",
  areaHint: "শুধু মহল্লা ও শহর",
  accountNotice:
    "আপনার প্রোফাইল সংরক্ষিত থাকবে। এই পোর্টফোলিও ডেমোতে ফোন যাচাই ও বিকাশ পেমেন্ট অনুকরণ করা হয়।",
  recoveryExcluded: "এই ডেমোতে পাসওয়ার্ড পুনরুদ্ধার নেই। পাসওয়ার্ড মনে রাখুন।",
  locationTitle: "অবস্থান বেছে নিন",
  useGps: "আমার বর্তমান অবস্থান ব্যবহার করুন",
  searchPlace: "জায়গা খুঁজুন",
  search: "খুঁজুন",
  selectLocation: "আপনার অবস্থান বেছে নিন",
  searchingPlaces: "জায়গা খোঁজা হচ্ছে…",
  selectLocationHelp:
    "জায়গার নাম লিখুন, বর্তমান অবস্থান ব্যবহার করুন অথবা মানচিত্রে পিন বসান।",
  pinSelected: "লোকেশন সিলেক্ট হয়েছে। বদলাতে পিন সরান।",
  placeHint: "এলাকা বা শহরের নাম লিখুন",
  confirmLocation: "এই পিন নিশ্চিত করুন",
  locationConfirmed: "অবস্থান নিশ্চিত হয়েছে",
  locationHelp:
    "মানচিত্রে চাপ দিন বা পিন সরিয়ে নিশ্চিত করুন। বৃত্তটি ঠিক ৫০০ মিটার দেখায়।",
  gpsUnavailable:
    "জিপিএস পাওয়া যায়নি বা অনুমতি দেওয়া হয়নি। মানচিত্রে অবস্থান বেছে নিন।",
  publicLocationNote:
    "কাছাকাছি খোঁজার জন্য সঠিক অবস্থান ব্যবহৃত হয়। গ্রাহক শুধু আনুমানিক এলাকা দেখেন।",
  noPlaces: "জায়গা পাওয়া যায়নি। অন্য নাম লিখুন বা মানচিত্রে বেছে নিন।",
  nearbyTitle: "৫০০ মিটারের মধ্যে টেকনিশিয়ান",
  nearbyOrder:
    "বেশি অর্জিত ব্যাজ আগে, এরপর কাছের জন। অফলাইন থাকলেও প্রোফাইল পাওয়া যায়।",
  noProviders: "৫০০ মিটারের মধ্যে কাউকে পাওয়া যায়নি",
  noProvidersDetail: "অন্য সেবা বা নতুন লোকেশন বেছে নিয়ে আবার চেষ্টা করুন।",
  findNearby: "টেকনিশিয়ান খুঁজুন",
  findCategory: "{category} খুঁজুন",
  changeLocation: "অনুসন্ধানের অবস্থান বদলান",
  loadMore: "আরও দেখুন",
  demoVerification: "ফোন যাচাইয়ের অনুকরণ",
  verificationExplanation:
    "এই ডেমো এসএমএস পাঠায় না বা ফোনের মালিকানা যাচাই করে না। অনুকরণ শেষ করলে কাছাকাছি আপনার প্রোফাইল দেখা যাবে।",
  verifyDemo: "ডেমো যাচাই সম্পন্ন করুন",
  verifiedDemo: "ফোন যাচাই অনুকরণ করা হয়েছে",
  profileVisible:
    "সংরক্ষিত অবস্থানের ৫০০ মিটারের মধ্যে আপনার প্রোফাইল খুঁজে পাওয়া যাবে।",
  profileHidden: "অনুসন্ধানে আসতে ফোন যাচাইয়ের অনুকরণ সম্পন্ন করুন।",
  editProfile: "প্রোফাইল সম্পাদনা",
  fullProfileTitle: "পুরো প্রোফাইল",
  profilePhotoSaveHelp:
    "বেছে নেওয়া ছবিটি শুধু প্রিভিউ। প্রোফাইল ও ছবি আপডেট করতে পরিবর্তন সংরক্ষণ করুন।",
  profilePhotoPartial:
    "প্রোফাইলের তথ্য সংরক্ষিত হয়েছে, কিন্তু ছবিটি সংরক্ষণ করা যায়নি। আবার সংরক্ষণ করার চেষ্টা করুন।",
  profileChangeLocation: "অবস্থান পরিবর্তন করুন",
  profileLocationContinue: "এই অবস্থান ব্যবহার করুন",
  addPhoto: "প্রোফাইলের ছবি বেছে নিন",
  photoHint: "জেপিইজি বা পিএনজি, সর্বোচ্চ ৩ এমবি।",
  photoPermission: "প্রোফাইলের ছবি বাছতে ছবির অনুমতি দিন।",
  providerAccount: "সেবা প্রদানকারীর অ্যাকাউন্ট",
  profileSaved: "প্রোফাইল সংরক্ষিত হয়েছে",
  badgeCount: "{count}টি অর্জিত ব্যাজ",
  noBadges: "এখনো ব্যাজ অর্জিত হয়নি",
  viewFullProfile: "পুরো প্রোফাইল দেখুন",
  hideFullProfile: "প্রোফাইল সংক্ষিপ্ত করুন",
  selectedService: "নির্বাচিত সেবা",
  unlockBadge: "আনলক করুন",
  safetyBadgeBenefit: "নিরাপদ কাজের জ্ঞান তুলে ধরুন",
  fundamentalBadgeBenefit: "নির্বাচিত সেবায় আপনার দক্ষতা দেখান",
  badgeVisibilityBenefit: "কাছাকাছি অনুসন্ধানে এগিয়ে থাকুন",
  contentEmpty: "কোর্সের উপকরণ শিগগির আসছে",
  contentEmptyDetail:
    "পাঠ ও কুইজ এখনো যোগ করা হয়নি। কোর্স প্রকাশ হলে ব্যাজ অর্জন করা যাবে।",
  learningRules:
    "ক্রম অনুযায়ী পাঠ পড়ুন এবং প্রতিটি পাঠগুচ্ছের কুইজে অন্তত ৮০% নম্বর পান। সব কুইজ পাস করার পর প্রতি ব্যাজে ২০০ টাকার বিকাশ পেমেন্টের অনুকরণ সম্পন্ন করুন।",
  courseQuizCount: "{groups}টি কুইজ · মোট {questions}টি প্রশ্ন",
  groupQuizContext:
    "পরের কুইজ: {title} · {count}টি পাঠ নিয়ে। এগোতে এই কুইজ পাস করুন।",
  quizReviewRequired:
    "কুইজ শুরু করার আগে এই পাঠগুচ্ছের পাঠগুলো ক্রম অনুযায়ী পড়ুন।",
  groupFailedDetail:
    "অন্তত ৮০% নম্বর প্রয়োজন। আবার চেষ্টা করার আগে এই কুইজের পাঠগুলো পড়ুন।",
  continueLearning: "পরের পাঠ পড়ুন",
  groupPassedDetail:
    "কুইজে উত্তীর্ণ হয়েছেন! অগ্রগতি দেখতে ও এগিয়ে যেতে মডিউলে ফিরুন।",
  courseCompleted:
    "কোর্সের সব কুইজ পাস করেছেন। ব্যাজ দেখতে বা অসম্পূর্ণ পেমেন্টের অনুকরণ শেষ করতে প্রোফাইলে ফিরুন।",
  reloadCourse: "কোর্স আবার লোড করুন",
  lessonCount: "{count}টি পাঠ",
  reviewLessons: "পাঠ পর্যালোচনা করুন",
  quizFailed: "পর্যালোচনা করে আবার চেষ্টা করুন",
  quizFailedDetail:
    "অন্তত ৮/১০ নম্বর প্রয়োজন। আবার কুইজ দেওয়ার আগে সব পাঠ পর্যালোচনা করুন।",
  demoUnlock: "বিকাশ পেমেন্টের অনুকরণ · ২০০ টাকা",
  demoPaymentNotice:
    "শুধু অনুকরণ। আসল পেমেন্ট, বিকাশ অ্যাকাউন্ট, পিন বা ওটিপি লাগবে না।",
  badgeAwarded: "ব্যাজ অর্জিত হয়েছে",
  badgeAwardedDetail:
    "ব্যাজ প্রোফাইলে সংরক্ষিত হয়েছে এবং কাছাকাছি অনুসন্ধানে গণনা হবে।",
  returnProfile: "প্রোফাইলে ফিরুন",
  resumePayment: "অসম্পূর্ণ ব্যাজ অর্জন শেষ করুন",
  quizPass: "আপনি পাস করেছেন!",
  errors: "তথ্য যাচাই করে আবার চেষ্টা করুন।",
  mapAttribution: "জায়গা অনুসন্ধান: Nominatim · © OpenStreetMap contributors",
};
export const errorMessages: Record<string, [string, string]> = {
  invalid_present_address: [
    "Enter a present address of 2–500 characters.",
    "২–৫০০ অক্ষরে বর্তমান ঠিকানা লিখুন।",
  ],
  invalid_permanent_address: [
    "Enter a permanent address of 2–500 characters.",
    "২–৫০০ অক্ষরে স্থায়ী ঠিকানা লিখুন।",
  ],
  invalid_workshop_address: [
    "Leave workshop address empty or use 2–500 characters.",
    "ওয়ার্কশপের ঠিকানা খালি রাখুন অথবা ২–৫০০ অক্ষরে লিখুন।",
  ],
  invalid_gender: ["Choose your gender.", "আপনার লিঙ্গ বেছে নিন।"],
  invalid_date_of_birth: [
    "Enter a valid date of birth in DD/MM/YYYY that is not in the future.",
    "দিন/মাস/বছর অনুযায়ী সঠিক জন্মতারিখ লিখুন। ভবিষ্যতের তারিখ দেওয়া যাবে না।",
  ],
  photo_permission: [
    "Allow photo access to choose a picture.",
    "ছবি বেছে নিতে ছবির অনুমতি দিন।",
  ],
  call_unavailable: [
    "No calling app is available. Use the phone number shown on the card.",
    "কল করার অ্যাপ পাওয়া যায়নি। কার্ডে দেওয়া ফোন নম্বর ব্যবহার করুন।",
  ],
  network_error: [
    "Cannot connect. Check your connection and try again.",
    "সংযোগ পাওয়া যাচ্ছে না। সংযোগ যাচাই করে আবার চেষ্টা করুন।",
  ],
  service_unavailable: [
    "The service is temporarily unavailable.",
    "সেবাটি আপাতত পাওয়া যাচ্ছে না।",
  ],
  invalid_phone: [
    "Enter a valid Bangladesh mobile number (01XXXXXXXXX).",
    "সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন (01XXXXXXXXX)।",
  ],
  invalid_password: [
    "Use a password of 10–128 characters.",
    "১০–১২৮ অক্ষরের পাসওয়ার্ড দিন।",
  ],
  password_mismatch: ["Passwords do not match.", "পাসওয়ার্ড দুটি মিলছে না।"],
  invalid_credentials: [
    "Phone number or password is incorrect.",
    "ফোন নম্বর বা পাসওয়ার্ড ভুল।",
  ],
  already_exists: [
    "An account with this phone number already exists. Sign in instead.",
    "এই ফোন নম্বরে অ্যাকাউন্ট আছে। সাইন ইন করুন।",
  ],
  invalid_name: [
    "Enter a name of 2–100 characters.",
    "২–১০০ অক্ষরের নাম লিখুন।",
  ],
  invalid_area: [
    "Enter an approximate area of 2–160 characters.",
    "২–১৬০ অক্ষরে আনুমানিক এলাকা লিখুন।",
  ],
  invalid_location: [
    "Select and confirm a map location.",
    "মানচিত্রে অবস্থান বেছে নিশ্চিত করুন।",
  ],
  invalid_service: ["Choose your service.", "আপনার সেবা বেছে নিন।"],
  session_expired: ["Please sign in again.", "আবার সাইন ইন করুন।"],
  review_lessons: [
    "Review the required lessons before taking this quiz.",
    "এই কুইজ দেওয়ার আগে প্রয়োজনীয় পাঠগুলো পড়ুন।",
  ],
  content_changed: [
    "The course has changed. Reload it to continue with the current lessons and questions.",
    "কোর্স পরিবর্তিত হয়েছে। বর্তমান পাঠ ও প্রশ্ন নিয়ে এগোতে কোর্স আবার লোড করুন।",
  ],
  quiz_group_required: [
    "Reload the course to open the next lesson group's quiz.",
    "পরের পাঠগুচ্ছের কুইজ খুলতে কোর্স আবার লোড করুন।",
  ],
  quiz_not_passed: [
    "Pass all required quizzes with at least 80% first.",
    "আগে প্রয়োজনীয় সব কুইজে অন্তত ৮০% পেয়ে পাস করুন।",
  ],
  answer_all: ["Answer every question.", "প্রতিটি প্রশ্নের উত্তর দিন।"],
  rate_limited: [
    "Too many requests. Wait a minute and try again.",
    "অনেক অনুরোধ হয়েছে। এক মিনিট পর চেষ্টা করুন।",
  ],
  geocoding_unavailable: [
    "Place search is unavailable. You can still select on the map.",
    "জায়গা অনুসন্ধান পাওয়া যাচ্ছে না। মানচিত্রে বেছে নিতে পারেন।",
  ],
  invalid_photo: [
    "Choose a JPEG or PNG image up to 3 MB.",
    "সর্বোচ্চ ৩ এমবির জেপিইজি বা পিএনজি ছবি বেছে নিন।",
  ],
  photo_too_large: [
    "Choose a JPEG or PNG image up to 3 MB.",
    "সর্বোচ্চ ৩ এমবির জেপিইজি বা পিএনজি ছবি বেছে নিন।",
  ],
  not_found: ["This item could not be found.", "এটি পাওয়া যায়নি।"],
  invalid_request: [
    "Check the form and try again.",
    "ফর্ম যাচাই করে আবার চেষ্টা করুন।",
  ],
  demo_disabled: [
    "Demo simulations are disabled on this server.",
    "এই সার্ভারে ডেমোর অনুকরণ বন্ধ আছে।",
  ],
};
