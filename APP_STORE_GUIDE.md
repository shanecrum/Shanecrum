# Getting DIY Project Supply List App into the App Store

Checked against Apple's and Expo's own sites on December 10, 2026. Prices and rules change,
so glance at the linked pages before you pay.

You do **not** need a Mac. Expo's cloud service (EAS) builds the iPhone app and sends it to Apple.

## What it costs
- **Apple Developer Program: $99 USD per year** (individual). Required to publish.
  https://developer.apple.com/programs/enroll/
- **Expo account and EAS: free plan** includes up to 15 iOS builds a month, which is plenty.
  https://expo.dev/pricing

## Step 1. Pick the details only you can decide
- **App name** on the App Store: "DIY Project Supply List App" (chosen Dec 22; Apple rejects a name that is already taken).
- **Bundle ID**: `com.shanecrum.diysupplylist` is set in `app.json`. It can be changed until the first upload to Apple, then it's permanent.
- **Seller name**: as an individual, Apple shows your legal name on the App Store.

## Step 2. Join the Apple Developer Program
1. Make sure your Apple Account has two-factor authentication on.
2. Enroll at https://developer.apple.com/programs/enroll/ as an Individual, using your legal
   first and last name (nicknames delay approval). P.O. boxes aren't accepted for the address.
3. Pay the $99 yearly fee and wait for Apple's approval email.
   (A company enrolls differently and needs a D-U-N-S number.)

## Step 3. Publish your privacy policy
Apple requires a privacy policy link for every app, in App Store Connect and inside the app.
Done (Dec 23, 2026): the policy is live at https://shanecrum.com/privacy.html and the support page at
https://shanecrum.com/ (hosted on Netlify, domain at Namecheap). The app links to the policy from its About
screen (`PRIVACY_POLICY_URL` in `src/screens/AboutScreen.tsx`). Use these two addresses as the privacy policy
URL and support URL in App Store Connect.

## Step 4. Create the app in App Store Connect
1. Sign in at https://appstoreconnect.apple.com with your developer Apple Account.
2. Apps > "+" > New App. Platform iOS, your app name, language, the bundle ID from step 1,
   and any SKU (e.g. `diysupplylist001`).
3. Fill in: subtitle, description, keywords, support URL, privacy policy URL, category
   (Productivity or Lifestyle), and the age rating questionnaire.
4. App Privacy: choose "No, we do not collect data from this app". (True for this version:
   everything stays on the phone.)
5. Price: Free (or set a price; paid apps need the Paid Apps agreement and bank/tax info).

## Step 5. Screenshots and icon
- The icon is already in `assets/icon.png` (1024 x 1024). EAS makes all sizes from it.
- Screenshots: at least 1 (up to 10) for the iPhone 6.9"/6.3" class. Apple accepts
  1179 x 2556 or 1206 x 2622 pixels (portrait), PNG or JPEG, no transparency.
  Easiest: run the app on a recent iPhone (Expo Go or TestFlight), take screenshots with
  side button + volume up. Good ones: My Projects, Pick materials, Shopping list.
- The app is set to iPhone only, so no iPad screenshots are needed.
  https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/

## Step 6. Build and send it to Apple (on your computer)
In the app folder:
```
npm install
npm install --global eas-cli
eas login                     # create a free Expo account first at expo.dev
eas build --platform ios --profile production --auto-submit
```
EAS asks for your Apple ID, sets up the signing certificates for you, builds in the cloud
(often 15-30 minutes on the free plan's queue), then uploads the build to App Store Connect.
https://docs.expo.dev/submit/ios/

## Step 7. Test with TestFlight (recommended)
After the upload finishes processing, the build appears under TestFlight in App Store Connect.
Install the TestFlight app on your iPhone and try the real app before review.

## Step 8. Submit for review
1. In App Store Connect, open your app's version page and choose the build you uploaded.
2. Answer the export compliance question (the app uses no special encryption; this is already
   set in `app.json`).
3. Click "Add for Review", then "Submit for Review".
4. Apple says it reviews 90% of submissions in under 48 hours. You'll get an email.
   If they reject it, the email says why; fix and resubmit.
   https://developer.apple.com/distribute/app-review/

## Step 9. Release
Choose to release automatically when approved, or release by hand. Updates later:
change `version` in `app.json`, then run the same `eas build ... --auto-submit` command.

## Common reasons apps get rejected (and how this app handles them)
- Missing privacy policy link: steps 3 and 4.
- Placeholder content (guideline 2.1): the bundle ID and contact email are filled in.
- Too little functionality (guideline 4.2): this app has real offline tools; adding more
  templates and real product photos makes it stronger.
