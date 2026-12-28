/**
 * English texts — the MASTER list of keys (spec section 13).
 * ml.ts must have exactly the same keys; TypeScript checks it.
 * {name} parts are filled in by t("key", { name: … }).
 *
 * Phase 11A: shared parts + the customer (card holder) app.
 * The Super Admin panel stays English (decision of 2026-12-19).
 */
import { ownerEn } from "./en-owner";

export const en = {
  common: {
    tryAgain: "Something went wrong. Please try again.",
    couldNotSave: "Could not save. Please try again.",
    couldNotSend: "Could not send. Please try again.",
    checkForm: "Please check the form and try again.",
    cancel: "Cancel",
    close: "Close",
    save: "Save",
    send: "Send",
    ok: "OK",
    call: "Call",
    search: "Search",
    select: "Select",
    seeAll: "See all",
    later: "Later",
    ard: "ARD {ard}",
  },

  language: {
    switchTo: "Change language",
    label: "Language",
  },

  brand: {
    tagline: "Know before you go.",
    cardHolder: "Card holder",
    shopOwner: "Shop owner",
    welcome: "Welcome",
  },

  landing: {
    intro:
      "See whether your ration shop is open and which stock has arrived for your card type — before you walk there.",
    getStarted: "Get started",
    features: "Features",
    liveStatusTitle: "Live shop status",
    liveStatusBody: "Open, lunch break, closed or holiday — at a glance.",
    voiceTitle: "Voice stock updates",
    voiceBody: "Shop owners update stock by speaking Malayalam or English.",
    alertsTitle: "Stock alerts",
    alertsBody: "Get a notification when stock arrives at your shop.",
    everyCard: "For every ration card",
  },

  login: {
    title: "Login",
    cancelled: "Login was cancelled. Please try again.",
    failed: "Login failed. Please try again.",
    everyone: "Card holders, shop owners and admins all log in with Google.",
    continueGoogle: "Continue with Google",
    googleFailed: "Could not start Google login. Please try again.",
  },

  nav: {
    main: "Main",
    home: "Home",
    notifications: "Notifications",
    help: "Help",
    profile: "Profile",
    quickActions: "Quick actions",
    newCount: ", {count} new",
  },

  logout: {
    button: "Logout",
    title: "Log out?",
    body: "Are you sure you want to log out?",
    confirm: "Log out",
    failed: "Couldn't log out. Please try again.",
  },

  install: {
    button: "Install app",
    title: "Install RationStock",
    body: "Add RationStock to your home screen to open it like an app.",
    step1Before: "Tap the Share button",
    step1After: "in Safari.",
    share: "Share",
    step2: "Choose",
    addToHome: "Add to Home Screen",
    step3Before: "Tap",
    add: "Add",
  },

  offline: {
    band: "You are offline — what you see may be old. Saving needs internet.",
    title: "You are offline",
    body: "This page needs the internet. It will open by itself when your connection is back.",
    tryAgain: "Try again",
    lastSaved: "Showing the last saved stock — it may have changed.",
    savedAt: "Saved {time}",
  },

  card: {
    otherTypes: "Other card types",
    typeAria: "Ration card type",
  },

  days: {
    "0": "Sunday",
    "1": "Monday",
    "2": "Tuesday",
    "3": "Wednesday",
    "4": "Thursday",
    "5": "Friday",
    "6": "Saturday",
  },

  daysShort: {
    "0": "Sun",
    "1": "Mon",
    "2": "Tue",
    "3": "Wed",
    "4": "Thu",
    "5": "Fri",
    "6": "Sat",
  },

  openStatus: {
    openNow: "Open now",
    special: " (special working day)",
    closes: "closes {time}",
    lunch: "Lunch break · reopens {time}",
    closed: "Closed",
    closedWeeklyOff: "Closed today (weekly off)",
    holidayToday: "Holiday today",
    opens: "opens {day} {time}",
    today: "today",
    tomorrow: "tomorrow",
    lunchTimes: "Lunch {from} – {to}",
    weeklyOff: "Weekly off: {days}",
  },

  time: {
    updated: "Updated {ago}",
  },

  /** Units stay as the stored values; only their display changes. */
  units: {
    kg: "kg",
    litre: "litre",
    packet: "packet",
  },

  stock: {
    available: "Available",
    low: "Low",
    out: "Out of stock",
    expected: "Expected",
    expectedOn: "Expected on {date}",
    noItems: "No items to show yet. Please check again later.",
    notUpdated: "Not updated yet",
    aging: " · may have changed",
    stale: " · Outdated — confirm at shop",
    itemsOne: "{n} item",
    itemsOther: "{n} items",
    availableNow: "Available now",
    lastUpdate: "Last update",
    noData: "No data yet",
    disclaimer: "Stock is updated by the shop and may not be exact.",
    live: "Live",
  },

  home: {
    hello: "Hello, {name}!",
    helloNoName: "Hello!",
    timings: "Timings: {text}",
    complaintsHelp: "Complaints & help",
    changeShop: "Change shop",
    stockForCard: "Stock for your card",
    announcements: "Announcements",
    upcomingHolidays: "Upcoming holidays",
    noHolidays:
      "No holidays in the next 7 days. The shop keeps its usual timings.",
    openSpecial: "Open (special working day)",
    cardGets: "What your {code} card gets",
    rateShop: "Rate this shop",
    unavailableTitle: "This shop is not available right now",
    unavailableBody:
      "Your selected ration shop can't be shown at the moment. Please choose another shop.",
    chooseAnother: "Choose another shop",
  },

  banner: {
    region: "Offers and notices",
    slide: "{n} of {total}",
    show: "Show banner {n}",
    alt: "Shop banner",
  },

  announcements: {
    none: "No announcements yet. When your shop posts news, you'll see it here.",
    stockArrival: "Stock arrived",
    holiday: "Holiday",
    deadline: "Deadline",
    notice: "Notice",
  },

  report: {
    reported: "Reported",
    trigger: "Report wrong info",
    title: "Report wrong info: {item}",
    body: "What did you find at the shop? The Super Admin reviews reports.",
    label: "What is wrong?",
    placeholder: "e.g. Shown as available, but the shop said it is over.",
    send: "Send report",
    sent: "Thank you. The report was sent.",
    alreadyReported: "You have already reported this item.",
    notYourShop: "This item is not from your shop.",
  },

  review: {
    yourRating: "Your rating",
    rating: "Rating",
    starOne: "{n} star",
    starOther: "{n} stars",
    comment: "Comment (optional)",
    hiddenNote:
      "Your review is hidden by the admin, so other people don't see it.",
    update: "Update review",
    submit: "Submit review",
    updated: "Review updated.",
    thanks: "Thank you for your review!",
    yours: "Your review",
    outOf5: "{n} out of 5 stars",
    noComment: "No comment written.",
    edit: "Edit",
  },

  complaint: {
    trigger: "Write a complaint",
    title: "Complaint about {shop}",
    body: "The shop owner and the RationStock admin can read it. The owner does not see your name. It can't be changed after sending.",
    label: "Your complaint",
    placeholder:
      "e.g. Kerosene was not given today though it showed available.",
    urgent: "For urgent problems, call toll free 1967.",
    sent: "Complaint sent. Thank you.",
    tooMany:
      "You can send at most {max} complaints a day. Please try tomorrow, or call 1967.",
  },

  help: {
    title: "Complaints & help",
    intro: "Whom to call about your ration shop, and how to write a complaint.",
    region: "Complaints and help",
    callAria: "Call {label}, {phone}",
    bookAvailable: "Complaint book is available at the shop",
    unavailable: "Your selected ration shop can't be shown right now.",
  },

  notificationsPage: {
    title: "Notifications",
    intro: "Announcements from your ration shop, newest first.",
  },

  push: {
    title: "Notifications on this phone",
    purposeCustomer:
      "Get a message when stock arrives or your shop has a holiday.",
    purposeOwner: "Get a reminder when you haven't updated stock for a day.",
    unsupported:
      "This browser can't show notifications. Try Chrome on Android, or the latest Safari.",
    iosInstall:
      "On iPhone: tap Share → “Add to Home Screen”, open RationStock from the home screen, then turn this on.",
    noWorker:
      "Notifications work only in the installed/production app (not in development mode).",
    denied:
      "Notifications are blocked for this site. Allow them in your browser's site settings, then reload.",
    turnedOn: "Notifications turned on",
    turnedOff: "Notifications turned off",
    promptTitle: "Get stock alerts on this phone?",
    promptBody:
      "We'll tell you when stock arrives or your shop has a holiday. You don't have to open the app to check.",
    turnOn: "Turn on",
    turningOn: "Turning on…",
    laterToast:
      "OK. You can turn them on any time from Notifications. We'll ask again in {days} days.",
    blocked: "Notifications are blocked. Allow them in your browser settings.",
    needsApp:
      "Notifications need the installed app. Please reload and try again.",
  },

  profile: {
    title: "Profile",
    cardHolder: "Card holder",
    myShop: "My ration shop",
    notAvailable: "Not available",
    cardAndLanguage: "Card and language",
    name: "Name",
    nameSaved: "Name saved.",
    saved: "Profile saved.",
  },

  shops: {
    resultsFor: "Results for “{q}”",
    nearYou: "Shops near you",
    inDistrict: "Shops in {district}",
    yourDistrict: "your district",
    backHome: "Back to home",
    change: "Change ration shop",
    choose: "Choose your ration shop",
    pickIntro: "Pick the shop where your ration card is registered.",
    searchLabel: "Search shops",
    searchPlaceholder: "Shop name, ARD number or place",
    noneNearby:
      "No shop found within 10 km of your location. Showing shops in your district instead.",
    clearSearch: "Clear search",
    noMatch: "No approved shop matches. Try the ARD number or a nearby place.",
    noneHere: "No approved shops here yet. Try searching by name or place.",
    kmAway: "{km} km away",
    yourShop: "Your shop",
    confirmTitle: "Set “{shop}” as my ration shop?",
    confirmBody: "ARD {ard}, {place}. You can change it later from Profile.",
    confirm: "Set as my ration shop",
    saved: "Shop saved.",
    invalid: "Invalid shop.",
    cardFirst: "Please fill in your card details first.",
    notSelectable: "This shop can't be selected right now.",
    chooseFirst: "Choose your ration shop first.",
  },

  onboarding: {
    welcome: "Welcome to RationStock",
    welcomeBody: "Tell us how you'll use the app.",
    haveCard: "I have a ration card",
    haveCardBody: "Check the stock at your ration shop before you go.",
    ownShop: "I own a ration shop",
    ownShopBody: "Register your shop and update stock for your customers.",
    aboutYou: "About you",
    aboutYouBody: "This helps us show the right stock and the nearest shops.",
    yourCard: "Your ration card",
    cardHelp:
      "Pick the colour of your ration card. You'll see the stock for this card first.",
    district: "District",
    chooseDistrict: "Choose your district",
    place: "Place",
    placePlaceholder: "Town or village",
    location: "Location (optional)",
    locationHelp: "Helps us show the ration shops nearest to you.",
    locationAdded: "Location added",
    removeLocation: "Remove location",
    useLocation: "Use my current location",
    mobile: "Mobile number (optional)",
    mobilePlaceholder: "10-digit mobile number",
    saveChanges: "Save changes",
    saveAndChoose: "Save and choose my ration shop",
  },

  location: {
    denied:
      "Location permission was denied. Allow it in your browser settings, or tap the map instead.",
    unavailable:
      "Your location is not available right now. Tap the map instead.",
    timeout: "Finding your location took too long. Try again, or tap the map.",
    failed: "Could not get your location.",
    unsupported: "This browser can't share your location.",
  },

  /** Form errors. The Zod schemas use these KEYS as their messages. */
  /** Error and "not found" pages (Phase 11C). */
  errors: {
    title: "Something went wrong",
    body: "This page couldn't load. Please try again in a moment.",
    offlineTitle: "No internet connection",
    offlineBody:
      "Check your mobile data or Wi-Fi. The page will load again by itself when the internet is back.",
    tryAgain: "Try again",
    goHome: "Go to home",
    code: "Error code: {code}",
    notFoundTitle: "Page not found",
    notFoundBody: "The link may be wrong, or this page was removed.",
  },

  validation: {
    chooseCard: "Choose your ration card type",
    chooseDistrict: "Choose a district",
    place: "Enter your place (town or village)",
    mobile: "Enter a 10-digit mobile number starting with 6, 7, 8 or 9",
    locationIncomplete: "Location is incomplete. Please try again.",
    reasonMin: "Tell us what is wrong (at least 3 letters)",
    max80: "Keep it under 80 characters",
    max500: "Keep it under 500 characters",
    max1000: "Keep it under 1000 characters",
    stars: "Choose 1 to 5 stars",
    name: "Enter your name",
    complaintMin: "Write your complaint (at least 5 letters)",
  },

  /** Shop owner screens (Phase 11B) — see en-owner.ts. */
  owner: ownerEn,
} as const;
