/** Every place a person can go by name. Search reads this list. */
import type MaterialIcons from "@expo/vector-icons/MaterialIcons";

export interface Destination {
  title: string;
  route: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  /** Other words people might type for it. */
  words: string;
}

export const DESTINATIONS: Destination[] = [
  { title: "Home", route: "/(tabs)", icon: "home", words: "start today dashboard" },
  { title: "Train", route: "/(tabs)/plans", icon: "directions-run", words: "plan plans workout week schedule session" },
  { title: "Fuel", route: "/(tabs)/meals", icon: "restaurant", words: "meals food diary eat calories nutrition log water" },
  { title: "Progress", route: "/(tabs)/progress", icon: "bar-chart", words: "trends statistics results" },
  { title: "You", route: "/(tabs)/you", icon: "person", words: "account companion egg level" },

  { title: "Build or change my plan", route: "/plan-setup", icon: "tune", words: "weekly plan goal days equipment new regenerate" },
  { title: "One exercise", route: "/quick-exercise", icon: "bolt", words: "quick short tired pick random" },
  { title: "How are you feeling?", route: "/energy-checkin", icon: "mood", words: "energy check-in adjust tired session" },
  { title: "Exercise library", route: "/exercise-library", icon: "menu-book", words: "exercises browse demo how to" },
  { title: "Exercises by muscle", route: "/browse-by-muscle", icon: "accessibility-new", words: "muscle map body anatomy chest back legs arms" },
  { title: "Create a workout", route: "/create-workout", icon: "add", words: "custom own build" },
  { title: "Workout templates", route: "/workout-templates", icon: "content-copy", words: "ready made hiit yoga running" },
  { title: "Log a workout", route: "/log-workout", icon: "edit-note", words: "manual add past run cycle swim" },
  { title: "Workout history", route: "/workout-history", icon: "history", words: "past sessions done" },
  { title: "Workout calendar", route: "/workout-calendar", icon: "calendar-month", words: "month days" },
  { title: "Workout analytics", route: "/workout-analytics", icon: "insights", words: "volume frequency personal records bests charts" },
  { title: "Share a workout", route: "/share-workout", icon: "ios-share", words: "card picture post" },
  { title: "AI coach", route: "/ai-coach", icon: "chat-bubble-outline", words: "chat ask question assistant" },
  { title: "Find a gym", route: "/gym-finder", icon: "place", words: "nearby map location" },
  { title: "Form check", route: "/form-checker", icon: "videocam", words: "technique video camera" },

  { title: "Scan a barcode", route: "/barcode-scanner", icon: "qr-code-scanner", words: "food label product" },
  { title: "Scan a receipt", route: "/scan-receipt", icon: "receipt-long", words: "groceries shopping" },
  { title: "Pantry", route: "/pantry", icon: "kitchen", words: "ingredients cupboard fridge" },
  { title: "Meal prep", route: "/meal-prep", icon: "outdoor-grill", words: "batch cook recipes" },
  { title: "Calorie target", route: "/food-target", icon: "calculate", words: "goal macros protein tdee daily energy needs" },
  { title: "Meal timeline", route: "/meal-timeline", icon: "schedule", words: "today eaten when" },
  { title: "Nutrition charts", route: "/nutrition-charts", icon: "pie-chart-outline", words: "macros protein carbs fat trends" },
  { title: "Meal photos", route: "/meal-photo-gallery", icon: "photo-library", words: "gallery pictures" },
  { title: "All food tools", route: "/nutrition-hub", icon: "apps", words: "nutrition hub" },

  { title: "Body trends", route: "/progress-dashboard", icon: "monitor-weight", words: "weight body fat chart measurements" },
  { title: "Add a check-in", route: "/progress-checkin", icon: "add-a-photo", words: "weight photo progress" },
  { title: "Daily check-in", route: "/daily-checkin", icon: "check-circle-outline", words: "mood weight today" },
  { title: "Progress photos", route: "/progress-photos", icon: "photo-camera", words: "before after pictures" },
  { title: "Body scan", route: "/(tabs)/scan", icon: "center-focus-weak", words: "photo estimate composition" },
  { title: "Compare scans", route: "/body-scan-compare", icon: "compare", words: "side by side body" },
  { title: "Weekly report", route: "/weekly-report", icon: "summarize", words: "week review recap summary" },
  { title: "Weekly goals", route: "/weekly-goals", icon: "flag", words: "targets week" },
  { title: "Health trends", route: "/health-trends", icon: "favorite-border", words: "sleep steps heart rate" },
  { title: "Achievements", route: "/achievements", icon: "emoji-events", words: "badges milestones awards" },
  { title: "Level and XP", route: "/xp-rewards", icon: "star-outline", words: "points rewards badges" },
  { title: "Streaks", route: "/streak-details", icon: "local-fire-department", words: "days in a row" },

  { title: "Your profile", route: "/(tabs)/profile", icon: "account-circle", words: "name photo height weight sign out delete account privacy" },
  { title: "Settings", route: "/settings", icon: "settings", words: "dark light theme appearance version" },
  { title: "Reminders", route: "/reminders", icon: "notifications-none", words: "notifications alerts times water meals training" },
  { title: "Voice during workouts", route: "/voice-coach-settings", icon: "record-voice-over", words: "audio spoken cues countdown" },
  { title: "Rest timer", route: "/rest-timer-settings", icon: "timer", words: "seconds between sets" },
  { title: "Rest timer sounds", route: "/rest-timer-sounds", icon: "volume-up", words: "chime alert" },
  { title: "Watches and health apps", route: "/wearable-sync", icon: "watch", words: "wearable sync apple health connect garmin fitbit" },
  { title: "Membership", route: "/subscription", icon: "workspace-premium", words: "subscription upgrade premium pro billing price cancel" },
  { title: "User guide", route: "/user-guide", icon: "help-outline", words: "help how to support" },
  { title: "Send feedback", route: "/feedback", icon: "rate-review", words: "bug problem idea contact" },
  { title: "Invite a friend", route: "/referral", icon: "card-giftcard", words: "referral share code" },
];

/** Best matches first: titles that start with the text, then any title, then other words. */
export function searchDestinations(text: string): Destination[] {
  const wanted = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return DESTINATIONS;
  const score = ({ title, words }: Destination): number => {
    const name = title.toLowerCase();
    const inTitle = name.split(/\s+/);
    const others = words.split(/\s+/);
    let total = 0;
    for (const word of wanted) {
      if (inTitle.some((w) => w.startsWith(word))) total += 3;
      else if (others.some((w) => w.startsWith(word))) total += 2;
      else if (name.includes(word)) total += 1;
      else return 0;
    }
    return name.startsWith(wanted.join(" ")) ? total + 5 : total;
  };
  return DESTINATIONS.map((destination) => ({ destination, points: score(destination) }))
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points)
    .map(({ destination }) => destination);
}
