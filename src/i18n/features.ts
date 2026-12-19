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
  moduleProgressLabel: "Badge progress",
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
  viewModule: "View badge",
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
  otpSignupWithoutPhoto: "Verify and create profile without photo",
  otpDestination: "Request a verification code by SMS for {phone}.",
  otpSend: "Send SMS code",
  otpResend: "Send another code",
  otpResendWait: "Request another code in {seconds}s",
  otpCode: "6-digit SMS code",
  otpSentHelp: "Enter the code from your SMS. It expires in 5 minutes.",
  otpDeliveryUnknown:
    "Delivery is uncertain. If a code arrives, enter it here. Otherwise, wait before requesting another.",
  otpExpiredHelp: "This code has expired. Request another code.",
  otpVerify: "Verify phone number",
  otpVerified: "Phone number verified",
  otpProfileHidden: "Verify your phone number to appear in nearby searches.",
  otpCheckAccountHelp:
    "We could not confirm whether your account was created. Sign in with the details you entered to check.",
  otpCheckAccount: "Sign in to check account",
  loading: "Loading…",
  retry: "Try again",
  save: "Save changes",
  cancel: "Cancel",
  password: "Password",
  passwordHint: "10–128 characters",
  approximateArea: "Approximate area",
  areaHint: "Neighborhood and city only",
  accountNotice: "Your profile is saved. Phone verification is simulated.",
  forgotPassword: "Forgot password?",
  resetPassword: "Reset password",
  newPassword: "New password",
  registeredPhone: "Registered phone number",
  permanentPhone:
    "Your account is permanently tied to this phone number. Choose a number you can keep.",
  resetPhoneHelp:
    "Enter the phone number you registered with. You can only reset your password if you can receive SMS on that number.",
  resetCodeHelp:
    "If this number was verified on an account, check your SMS for a code. Enter it within 5 minutes.",
  recoveryDemo: "SMS password recovery is unavailable in demo mode.",
  passwordResetComplete:
    "Password reset. You’ve been signed out on all devices. Sign in with your new password.",
  passwordResetUncertain:
    "We couldn’t confirm the reset. Try signing in with your new password. If it doesn’t work, request a new code.",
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
  profileSaving: "Saving…",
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
    "Review lessons in order and pass each lesson group's quiz with at least 80%. You can then continue to the badge payment step.",
  courseQuizCount: "{groups} quizzes · {questions} questions in total",
  groupQuizContext:
    "Next quiz: {title} · covers {count} lessons. Pass it before continuing.",
  quizReviewRequired:
    "Review this quiz group's lessons in order before starting the quiz.",
  groupFailedDetail:
    "At least 80% is needed. Review this quiz group's lessons before another attempt.",
  continueLearning: "Continue lessons",
  groupPassedDetail:
    "Quiz passed! Return to the badge to see your progress and continue.",
  courseCompleted:
    "You passed all course quizzes. Return to your profile to see your badge and payment options.",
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
  moduleSafety: "প্রাথমিক নিরাপত্তা",
  moduleFundamental: "প্রাথমিক দক্ষতা",
  moduleUnlockTitle: "{module} ব্যাজ আনলক করুন!",
  moduleEarnedTitle: "{module} ব্যাজ আনলক হয়েছে!",
  moduleProgress: "{percent}% শেষ",
  moduleProgressLabel: "ব্যাজের অগ্রগতি",
  moduleLessonCount: "{count}টি পাঠ",
  moduleQuizCount: "{count}টি কুইজ",
  moduleLesson: "পাঠ {number}",
  moduleQuiz: "কুইজ {number}",
  moduleQuizLessons: "পাঠ {range}",
  moduleCompleted: "সম্পন্ন",
  modulePending: "বাকি",
  moduleProgressHelp: "ব্যাজ আনলক করতে আপনার অগ্রগতি ১০০% পর্যন্ত নিয়ে যান!",
  moduleCompleteHelp: "সব পাঠ ও কুইজ সম্পন্ন! ব্যাজ আনলক করতে এগিয়ে যান।",
  moduleEarnedHelp:
    "সকল পাঠ ও কুইজ সম্পন্ন। আপনার ব্যাজ প্রোফাইলে দেখা যাচ্ছে!",
  moduleReviewHelp: "১০০% পৌঁছাতে বর্তমান পাঠ ও কুইজগুলো সম্পন্ন করুন।",
  moduleAwardUnavailable:
    "ব্যাজের অবস্থা কনফার্ম করা যায়নি। আবার লোড করে চেষ্টা করুন।",
  moduleStartLesson: "পাঠ {number} শুরু করুন",
  moduleStartQuiz: "কুইজ {number} শুরু করুন",
  moduleDone: "শেষ",
  modulePayment: "আপনার ব্যাজ আনলক করুন",
  viewModule: "ব্যাজ দেখুন",
  presentAddress: "বর্তমান ঠিকানা",
  permanentAddress: "স্থায়ী ঠিকানা",
  optionalWorkshopAddress: "ওয়ার্কশপের ঠিকানা (যদি থাকে)",
  privateDetailsHelp:
    "এই তথ্য ব্যক্তিগত থাকবে। গ্রাহক শুধু আপনার আনুমানিক এলাকা দেখবেন।",
  birthDateHelp: "আপনার জন্মতারিখ বেছে নিন। ভবিষ্যতের তারিখ বাছাই করা যাবে না।",
  chooseBirthDate: "তারিখ বেছে নিন",
  confirmDate: "তারিখ কনফার্ম করুন",
  notProvided: "দেওয়া হয়নি",
  confirmPassword: "পাসওয়ার্ড আবার লিখুন",
  signupContinue: "পরবর্তী",
  signupProgress: "ধাপ {step} / {total}",
  signupServiceHelp: "আপনি কোন সার্ভিস দেন?",
  signupLocationContinue: "লোকেশন কনফার্ম করে এগিয়ে যান",
  signupPinSelected: "লোকেশন বদলাতে পিন সরান।",
  signupAreaLoading: "আপনার এলাকা খোঁজা হচ্ছে…",
  signupAreaUnavailable:
    "এই পিনের এলাকার নাম পাওয়া যায়নি। আবার চেষ্টা করুন বা অন্য জায়গায় পিন বসান।",
  signupPhotoTitle: "প্রোফাইলের ছবি যোগ করুন",
  signupPhotoHelp:
    "ছবি দিলে গ্রাহক আপনাকে সহজে চিনতে পারবেন। চাইলে পরেও ছবি যোগ করতে পারেন।",
  signupPhotoPreview: "প্রোফাইলের জন্য নির্বাচিত ছবি",
  signupPhotoRetry:
    "আপনার অ্যাকাউন্ট তৈরি হয়েছে। আবার ছবি আপলোড করুন, অথবা ছবি ছাড়াই প্রোফাইলে যান।",
  signupSkip: "এড়িয়ে যান",
  otpSignupWithoutPhoto: "নম্বর যাচাই করে ছবি ছাড়া প্রোফাইল তৈরি করুন",
  otpDestination: "{phone} নম্বরে এসএমএসে যাচাইয়ের কোড পাঠানো হবে।",
  otpSend: "এসএমএস কোড পাঠান",
  otpResend: "আবার কোড পাঠান",
  otpResendWait: "{seconds} সেকেন্ড পর আবার কোড চাইতে পারবেন",
  otpCode: "৬ সংখ্যার এসএমএস কোড",
  otpSentHelp: "এসএমএসে পাওয়া কোডটি লিখুন। কোডের মেয়াদ ৫ মিনিট।",
  otpDeliveryUnknown:
    "এসএমএস পৌঁছেছে কি না জানা যায়নি। কোড পেলে এখানে লিখুন। না পেলে কিছুক্ষণ অপেক্ষা করে আবার কোড চান।",
  otpExpiredHelp: "এই কোডের মেয়াদ শেষ। নতুন কোড চান।",
  otpVerify: "ফোন নম্বর যাচাই করুন",
  otpVerified: "ফোন নম্বর যাচাই করা হয়েছে",
  otpProfileHidden:
    "কাছাকাছি সার্চে আপনার প্রোফাইল দেখাতে ফোন নম্বর যাচাই করুন।",
  otpCheckAccountHelp:
    "অ্যাকাউন্ট তৈরি হয়েছে কি না বোঝা যাচ্ছে না। আপনার নম্বর আর পাসওয়ার্ড দিয়ে সাইন ইন করে দেখুন।",
  otpCheckAccount: "সাইন ইন করে অ্যাকাউন্ট দেখুন",
  loading: "লোড হচ্ছে…",
  retry: "আবার চেষ্টা করুন",
  save: "সেভ করুন",
  cancel: "বাতিল",
  password: "পাসওয়ার্ড",
  passwordHint: "১০–১২৮ অক্ষর",
  approximateArea: "আনুমানিক এলাকা",
  areaHint: "শুধু মহল্লা ও পাড়া",
  accountNotice:
    "আপনার প্রোফাইল সেভ হয়েছে। এই ডেমোতে আসল ফোন নম্বর যাচাই করা হয় না।",
  forgotPassword: "পাসওয়ার্ড ভুলে গেছেন?",
  resetPassword: "পাসওয়ার্ড রিসেট করুন",
  newPassword: "নতুন পাসওয়ার্ড",
  registeredPhone: "অ্যাকাউন্টের ফোন নম্বর",
  permanentPhone:
    "অ্যাকাউন্ট খোলার পর এই ফোন নম্বর আর বদলানো যাবে না। যে নম্বরটি নিজের কাছে রাখবেন সেটি দিন।",
  resetPhoneHelp:
    "যে ফোন নম্বর দিয়ে অ্যাকাউন্ট খুলেছিলেন সেটি লিখুন। পাসওয়ার্ড রিসেট করতে সেই নম্বরে এসএমএস পাওয়ার সুযোগ থাকতে হবে।",
  resetCodeHelp:
    "এই নম্বরটি কোনো অ্যাকাউন্টে যাচাই করা থাকলে এসএমএসে কোডটি দেখুন। কোড পেলে ৫ মিনিটের মধ্যে লিখুন।",
  recoveryDemo: "ডেমো মোডে এসএমএস দিয়ে পাসওয়ার্ড রিসেট করা যায় না।",
  passwordResetComplete:
    "পাসওয়ার্ড রিসেট হয়েছে। সব ডিভাইস থেকে সাইন আউট করা হয়েছে। নতুন পাসওয়ার্ড দিয়ে সাইন ইন করুন।",
  passwordResetUncertain:
    "পাসওয়ার্ড রিসেট হয়েছে কি না জানা যায়নি। নতুন পাসওয়ার্ড দিয়ে সাইন ইন করে দেখুন। সাইন ইন না হলে নতুন কোড চান।",
  locationTitle: "লোকেশন বেছে নিন",
  useGps: "আমার বর্তমান লোকেশন ব্যবহার করুন",
  searchPlace: "লোকেশন সার্চ করুন",
  search: "সার্চ করুন",
  selectLocation: "আপনার লোকেশন বেছে নিন",
  searchingPlaces: "লোকেশন খোঁজা হচ্ছে…",
  selectLocationHelp:
    "জায়গার নাম লিখে সার্চ করুন, নিজের লোকেশন ব্যবহার করুন বা ম্যাপে পিন বসান।",
  pinSelected: "লোকেশন সিলেক্ট হয়েছে। বদলাতে পিন সরান।",
  placeHint: "এলাকা বা পাড়ার নাম লিখুন",
  confirmLocation: "এই পিন কনফার্ম করুন",
  locationConfirmed: "লোকেশন কনফার্ম হয়েছে",
  locationHelp:
    "ম্যাপে ট্যাপ করে বা পিন সরিয়ে লোকেশন কনফার্ম করুন। পিন থেকে ৫০০ মিটার পর্যন্ত এলাকা বৃত্তের ভেতরে দেখানো হয়েছে।",
  gpsUnavailable:
    "বর্তমান লোকেশন পাওয়া যায়নি। ম্যাপে পিন বসিয়ে লোকেশন বেছে নিন।",
  publicLocationNote:
    "কাছাকাছি টেকনিশিয়ান খুঁজতে ম্যাপের পিন ব্যবহার করা হয়। গ্রাহক শুধু আপনার এলাকার নাম দেখতে পান।",
  noPlaces: "জায়গাটি পাওয়া যায়নি। অন্য নামে খুঁজুন বা ম্যাপে পিন বসান।",
  nearbyTitle: "৫০০ মিটারের মধ্যে টেকনিশিয়ান",
  nearbyOrder:
    "যাঁর ব্যাজ বেশি, তাঁকে আগে দেখানো হয়। ব্যাজ সমান হলে যিনি কাছে, তাঁকে আগে দেখবেন। টেকনিশিয়ান অফলাইনে থাকলেও তাঁকে খুঁজে পাবেন।",
  noProviders: "৫০০ মিটারের মধ্যে কাউকে পাওয়া যায়নি",
  noProvidersDetail: "অন্য সার্ভিস বা নতুন লোকেশন বেছে নিয়ে আবার চেষ্টা করুন।",
  findNearby: "টেকনিশিয়ান খুঁজুন",
  findCategory: "{category} খুঁজুন",
  changeLocation: "লোকেশন বদলান",
  loadMore: "আরও দেখুন",
  demoVerification: "ডেমো ফোন যাচাই",
  verificationExplanation:
    "এই ডেমোতে এসএমএস যায় না, নম্বরটি আপনার কি না তাও যাচাই হয় না। এই ধাপ শেষ করলে আশপাশের গ্রাহক আপনার প্রোফাইল খুঁজে পাবেন।",
  verifyDemo: "ডেমো যাচাই শেষ করুন",
  verifiedDemo: "ডেমো যাচাই শেষ হয়েছে",
  profileVisible:
    "আপনার দেওয়া লোকেশনের ৫০০ মিটারের মধ্যে কেউ টেকনিশিয়ান খুঁজলে আপনার প্রোফাইল দেখতে পাবেন।",
  profileHidden:
    "আশপাশের গ্রাহক যেন আপনাকে খুঁজে পান, সে জন্য ডেমো যাচাই শেষ করুন।",
  editProfile: "প্রোফাইল এডিট করুন",
  fullProfileTitle: "পুরো প্রোফাইল",
  profilePhotoSaveHelp:
    "এখন ছবির প্রিভিউ দেখছেন। প্রোফাইল আর ছবি আপডেট করতে ‘সেভ করুন’ চাপুন।",
  profilePhotoPartial:
    "প্রোফাইলের তথ্য সেভ হয়েছে। ছবি আপলোড হয়নি। আবার ‘সেভ করুন’ চাপুন।",
  profileChangeLocation: "লোকেশন বদলান",
  profileLocationContinue: "এই লোকেশন ব্যবহার করুন",
  addPhoto: "প্রোফাইলের ছবি বেছে নিন",
  photoHint: "জেপিইজি বা পিএনজি, সর্বোচ্চ ৩ এমবি।",
  photoPermission: "প্রোফাইলের ছবি বেছে নিতে গ্যালারি ব্যবহারের অনুমতি দিন।",
  providerAccount: "টেকনিশিয়ানের অ্যাকাউন্ট",
  profileSaved: "প্রোফাইল সেভ হয়েছে",
  profileSaving: "সেভ হচ্ছে…",
  badgeCount: "{count}টি অর্জিত ব্যাজ",
  noBadges: "এখনো কোনো ব্যাজ পাননি",
  viewFullProfile: "পুরো প্রোফাইল দেখুন",
  hideFullProfile: "প্রোফাইল সংক্ষিপ্ত করুন",
  selectedService: "নির্বাচিত সার্ভিস",
  unlockBadge: "আনলক করুন",
  safetyBadgeBenefit: "নিরাপদ কাজের জ্ঞান তুলে ধরুন",
  fundamentalBadgeBenefit: "নির্বাচিত সার্ভিসে আপনার দক্ষতা দেখান",
  badgeVisibilityBenefit: "টেকনিশিয়ান লিস্টে এগিয়ে থাকুন",
  contentEmpty: "কোর্সের উপকরণ শিগগির আসছে",
  contentEmptyDetail:
    "পাঠ ও কুইজ এখনো যোগ করা হয়নি। কোর্স প্রকাশ হলে ব্যাজ অর্জন করা যাবে।",
  learningRules:
    "পাঠগুলো একে একে পড়ুন। প্রতিটি কুইজে অন্তত ৮০% নম্বর পেয়ে পাস করলে ব্যাজের পেমেন্ট করতে পারবেন।",
  courseQuizCount: "{groups}টি কুইজ · মোট {questions}টি প্রশ্ন",
  groupQuizContext:
    "পরের কুইজ: {title} · {count}টি পাঠ নিয়ে। এগোতে এই কুইজ পাস করুন।",
  quizReviewRequired: "কুইজ শুরু করার আগে এর পাঠগুলো একে একে পড়ুন।",
  groupFailedDetail:
    "অন্তত ৮০% নম্বর প্রয়োজন। আবার চেষ্টা করার আগে এই কুইজের পাঠগুলো পড়ুন।",
  continueLearning: "পরের পাঠ পড়ুন",
  groupPassedDetail:
    "কুইজে পাস করেছেন! কতটা শেষ হলো দেখতে আর পরের ধাপে যেতে ব্যাজের পাতায় ফিরুন।",
  courseCompleted:
    "কোর্সের সব কুইজ পাস করেছেন। ব্যাজ ও পেমেন্টের অপশন দেখতে প্রোফাইলে ফিরুন।",
  reloadCourse: "কোর্স আবার লোড করুন",
  lessonCount: "{count}টি পাঠ",
  reviewLessons: "পাঠগুলো আবার পড়ুন",
  quizFailed: "আবার পড়ে চেষ্টা করুন",
  quizFailedDetail:
    "পাস করতে ১০-এর মধ্যে অন্তত ৮ পেতে হবে। আবার কুইজ দেওয়ার আগে সব পাঠ আরেকবার পড়ুন।",
  demoUnlock: "বিকাশে ডেমো পেমেন্ট · ২০০ টাকা",
  demoPaymentNotice:
    "এটা ডেমো পেমেন্ট। টাকা লাগবে না। বিকাশ অ্যাকাউন্ট, পিন বা ওটিপিও দিতে হবে না।",
  badgeAwarded: "আপনি ব্যাজ পেয়েছেন",
  badgeAwardedDetail:
    "ব্যাজটি এখন আপনার প্রোফাইলে দেখা যাবে। কাছাকাছি টেকনিশিয়ানের তালিকায় আপনার অবস্থান ঠিক করতে এই ব্যাজও ধরা হবে।",
  returnProfile: "প্রোফাইলে ফিরুন",
  resumePayment: "ব্যাজের পেমেন্টে যান",
  quizPass: "আপনি পাস করেছেন!",
  errors: "তথ্য যাচাই করে আবার চেষ্টা করুন।",
  mapAttribution: "লোকেশন সার্চ: Nominatim · © OpenStreetMap contributors",
};
export const errorMessages: Record<string, [string, string]> = {
  pdf_storage_unavailable: [
    "PDF storage is unavailable. Check free disk space and resume the upload.",
    "পিডিএফ রাখার জায়গা পাওয়া যাচ্ছে না। ডিস্কে খালি জায়গা দেখে আপলোড চালিয়ে যান।",
  ],
  pdf_upload_changed: [
    "The upload changed. Reselect the same file and resume.",
    "আপলোড বদলেছে। একই ফাইল আবার বেছে চালিয়ে যান।",
  ],
  pdf_upload_incomplete: [
    "Finish uploading each PDF before starting the import.",
    "আমদানি শুরুর আগে প্রতিটি পিডিএফের আপলোড শেষ করুন।",
  ],
  pdf_checksum_mismatch: [
    "The uploaded bytes do not match the selected PDF.",
    "আপলোডের ডেটা নির্বাচিত পিডিএফের সঙ্গে মেলেনি।",
  ],
  encrypted_or_empty_pdf: [
    "Choose an unlocked PDF with readable pages.",
    "পড়ার মতো পৃষ্ঠা আছে এমন পাসওয়ার্ড ছাড়া পিডিএফ বাছুন।",
  ],
  mathematical_content: [
    "Mathematical material was detected. Use conceptual content.",
    "গাণিতিক উপকরণ পাওয়া গেছে। মূল ধারণাভিত্তিক উপকরণ ব্যবহার করুন।",
  ],
  review_ocr: [
    "Check this reading against the original page.",
    "মূল পৃষ্ঠার সঙ্গে এই লেখাটি মিলিয়ে দেখুন।",
  ],
  ocr_unavailable: [
    "Local OCR could not read this page.",
    "স্থানীয় ওসিআরে পৃষ্ঠাটি পড়া যায়নি।",
  ],
  vision_conflict: [
    "Gemini Vision and the local reading disagree. Review the original page.",
    "জেমিনি ভিশনের ফল ও স্থানীয় লেখার মধ্যে অমিল আছে। মূল পৃষ্ঠা যাচাই করুন।",
  ],
  vision_part_unreadable: [
    "The visual region needs manual review.",
    "ছবির এই অংশটি নিজে যাচাই করুন।",
  ],

  encrypted_or_page_limit: [
    "Use an unlocked PDF with 300 pages or fewer.",
    "পাসওয়ার্ড ছাড়া সর্বোচ্চ ৩০০ পৃষ্ঠার পিডিএফ দিন।",
  ],
  unreadable_pdf: [
    "The PDF could not be read. Upload a working copy.",
    "পিডিএফ পড়া যায়নি। একটি সচল কপি আপলোড করুন।",
  ],
  no_text: [
    "No readable text could be extracted. Try a clearer copy.",
    "পড়ার মতো লেখা পাওয়া যায়নি। আরও পরিষ্কার কপি দিন।",
  ],
  pdf_timeout: [
    "Extraction took too long. Try a shorter PDF.",
    "লেখা বের করতে অতিরিক্ত সময় লেগেছে। ছোট পিডিএফ দিন।",
  ],
  invalid_citations: [
    "The draft contains unverified source pages. Review the PDFs and try again.",
    "খসড়ার কিছু উৎস পৃষ্ঠা যাচাই করা যায়নি। পিডিএফগুলো যাচাই করে আবার চেষ্টা করুন।",
  ],

  ai_unavailable: [
    "The quiz service is temporarily unavailable. Your saved progress is safe.",
    "কুইজ সেবা এখন পাওয়া যাচ্ছে না। আপনার অগ্রগতি সংরক্ষিত আছে।",
  ],
  ai_pending: [
    "Your quiz is being processed. Try to resume in a moment.",
    "কুইজ প্রক্রিয়া চলছে। একটু পরে আবার চালু করুন।",
  ],
  ai_busy: [
    "The quiz service is busy. Try again later.",
    "কুইজ সেবা ব্যস্ত। পরে আবার চেষ্টা করুন।",
  ],
  ai_reply_required: [
    "Write a reply before continuing.",
    "এগোনোর আগে উত্তর লিখুন।",
  ],
  ai_private_reply: [
    "Remove contact details from your answer and try again.",
    "উত্তর থেকে যোগাযোগের তথ্য সরিয়ে আবার চেষ্টা করুন।",
  ],
  ai_turn_changed: [
    "This quiz changed on another device. Check your latest saved answers.",
    "অন্য ডিভাইসে কুইজটি বদলেছে। সর্বশেষ সংরক্ষিত উত্তর দেখুন।",
  ],
  ai_course_required: [
    "Import PDFs to prepare the replacement lessons.",
    "নতুন পাঠ তৈরির জন্য পিডিএফ আমদানি করুন।",
  ],
  invalid_pdf: [
    "Check the PDF, size, edition and permission details.",
    "পিডিএফ, আকার, সংস্করণ ও অনুমতির বিবরণ যাচাই করুন।",
  ],
  duplicate_pdf: [
    "Remove duplicate PDFs.",
    "একই পিডিএফ একাধিকবার যোগ করবেন না।",
  ],
  pdf_size_limit: [
    "Select fewer or shorter PDFs.",
    "কম সংখ্যক বা ছোট পিডিএফ বাছুন।",
  ],
  pdf_coverage: [
    "The sources need more material for five lessons.",
    "পাঁচটি পাঠ তৈরির জন্য আরও উৎস দরকার।",
  ],
  pdf_not_ready: [
    "Wait for the PDF draft to finish.",
    "পিডিএফ খসড়া তৈরি হওয়া পর্যন্ত অপেক্ষা করুন।",
  ],
  pilot_unavailable: [
    "AI practice is unavailable. Try again later.",
    "এআই অনুশীলন এখন চালু নেই। পরে আবার চেষ্টা করুন।",
  ],
  pilot_retry: [
    "AI practice was interrupted. Resume to continue from your saved replies.",
    "এআই অনুশীলনে সাময়িক সমস্যা হয়েছে। সেভ করা উত্তরগুলো থেকে আবার অনুশীলন চালিয়ে যান।",
  ],
  pilot_conflict: [
    "This practice was updated elsewhere. Check the latest question before continuing.",
    "এই অনুশীলন অন্য জায়গা থেকে আপডেট হয়েছে। চালিয়ে যাওয়ার আগে বর্তমান প্রশ্নটি দেখুন।",
  ],
  pilot_exhausted: [
    "The AI couldn’t finish this practice. You can start a new one.",
    "এআই এই অনুশীলনটি শেষ করতে পারেনি। নতুন অনুশীলন শুরু করতে পারেন।",
  ],
  pilot_daily_limit: [
    "You’ve reached the daily practice limit. You can start another tomorrow.",
    "আজকের অনুশীলনের সীমা শেষ হয়েছে। আগামীকাল আবার নতুন অনুশীলন শুরু করতে পারবেন।",
  ],
  otp_code_length: [
    "Enter all six digits of the code.",
    "কোডের ৬টি সংখ্যাই লিখুন।",
  ],
  otp_invalid: [
    "The code is incorrect. Check the latest SMS and try again.",
    "কোডটি ভুল। সর্বশেষ এসএমএস দেখে আবার লিখুন।",
  ],
  otp_expired: [
    "This code has expired. Request another code.",
    "কোডের মেয়াদ শেষ। নতুন কোড চান।",
  ],
  otp_attempts_exhausted: [
    "Too many incorrect attempts. Request a new code.",
    "বেশ কয়েকবার ভুল কোড দেওয়া হয়েছে। নতুন কোড চান।",
  ],
  otp_required: [
    "Request an SMS code to verify your phone number.",
    "ফোন নম্বর যাচাই করতে এসএমএস কোড চান।",
  ],
  otp_send_limit: [
    "The SMS limit has been reached. Try again in 30 minutes.",
    "এসএমএস পাঠানোর সীমা শেষ হয়েছে। ৩০ মিনিট পর আবার চেষ্টা করুন।",
  ],
  otp_cooldown: [
    "Please wait a minute before requesting another code.",
    "আরেকটি কোড চাওয়ার আগে এক মিনিট অপেক্ষা করুন।",
  ],
  otp_unavailable: [
    "Phone verification is temporarily unavailable. Try again later.",
    "ফোন নম্বর যাচাই আপাতত সম্ভব হচ্ছে না। পরে আবার চেষ্টা করুন।",
  ],
  otp_delivery_rejected: [
    "The SMS service could not send the code. Check the phone number and try again later.",
    "এসএমএস সার্ভিস কোডটি পাঠাতে পারেনি। নম্বরটি দেখে পরে আবার চেষ্টা করুন।",
  ],
  otp_send_uncertain: [
    "The SMS request could not be confirmed. Wait a minute, then request a new code.",
    "এসএমএসের অনুরোধ কনফার্ম করা যায়নি। এক মিনিট পর নতুন কোড চান।",
  ],
  otp_registration_unconfirmed: [
    "We could not sign in with those details. Check your details or try creating your profile again.",
    "এই তথ্য দিয়ে সাইন ইন করা যায়নি। তথ্য যাচাই করুন অথবা আবার প্রোফাইল তৈরি করার চেষ্টা করুন।",
  ],
  phone_already_verified: [
    "Your phone number is already verified.",
    "আপনার ফোন নম্বর আগেই যাচাই করা হয়েছে।",
  ],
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
    "ছবি বেছে নিতে গ্যালারি ব্যবহারের অনুমতি দিন।",
  ],
  call_unavailable: [
    "No calling app is available. Use the phone number shown on the card.",
    "কল করার অ্যাপ পাওয়া যায়নি। কার্ডে দেওয়া ফোন নম্বর ব্যবহার করুন।",
  ],
  network_error: [
    "Cannot connect. Check your connection and try again.",
    "সার্ভারে সংযোগ করা যাচ্ছে না। ইন্টারনেট চালু আছে কি না দেখে আবার চেষ্টা করুন।",
  ],
  service_unavailable: [
    "The service is temporarily unavailable.",
    "সার্ভিসটি আপাতত পাওয়া যাচ্ছে না।",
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
    "ম্যাপে লোকেশন বেছে নিয়ে কনফার্ম করুন।",
  ],
  invalid_service: ["Choose your service.", "আপনার সার্ভিস বেছে নিন।"],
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
    "পরের কুইজ খুলতে কোর্সটি আবার লোড করুন।",
  ],
  quiz_not_passed: [
    "Pass all required quizzes with at least 80% first.",
    "আগে প্রয়োজনীয় সব কুইজে অন্তত ৮০% পেয়ে পাস করুন।",
  ],
  answer_all: ["Answer every question.", "প্রতিটি প্রশ্নের উত্তর দিন।"],
  rate_limited: [
    "Too many requests. Wait a minute and try again.",
    "অনেকবার চেষ্টা করা হয়েছে। এক মিনিট পর আবার চেষ্টা করুন।",
  ],
  geocoding_unavailable: [
    "Place search is unavailable. You can still select on the map.",
    "এখন জায়গার নাম দিয়ে খোঁজা যাচ্ছে না। ম্যাপে পিন বসিয়ে লোকেশন বেছে নিতে পারেন।",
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
    "এই সার্ভারে ডেমো মোড বন্ধ আছে।",
  ],
};
