// Firebase web settings for the published app. Not secret: Firebase web config is public by design.
// Security comes from firestore.rules. Fill the firebase block from
// Firebase console > Project settings > General > Your apps > Web app.
window.EDI_CONFIG = {
  appName: "Prevention Services Insight",
  firebase: {
    apiKey: "AIzaSyBMDAodjXWvQwpii2akZrbHcPfFhmqAIh0",
    authDomain: "hcfmo-insight.firebaseapp.com",
    projectId: "hcfmo-insight",
    storageBucket: "hcfmo-insight.firebasestorage.app",
    messagingSenderId: "1095240954181",
    appId: "1:1095240954181:web:c0ca8a625d5033892c0e2c",
  },
  openRead: false,                                 // locked Nov 17 2026: only people on access/leaders (firestore.rules) can open it
  owners: ["Cameron.Wharton@fmo.hctx.net"],       // may load the data bundle and edit everything
  allowedEmailDomains: ["fmo.hctx.net"],
  microsoftTenant: "",
  useEmulators: false,
};
