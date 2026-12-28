# DIY Project Supply List App

An iPhone app for planning home projects. Start a project (deck, fence, shed, tile floor…),
pick the materials you need by picture, set quantities, save measurements and notes, and
check items off at the store.

Built with Expo (React Native), SDK 58. Everything is saved on the phone; there is no server.

## What's in the first version
- **My Projects**: all saved projects with "3 of 12 in the cart" progress.
- **New project**: name it and pick one of 32 starter templates (each with its own picture), or start blank.
- **Pick materials**: picture cards grouped by category. Tap to add, set the quantity, skip the rest.
  Tips help with quantities (e.g. "2 to 3 bags per post hole"). Add your own items too.
- **Shopping list**: big checkboxes for the store, hide what's in the cart, add size/brand details,
  share or text the list, uncheck everything for the next trip.
  At the bottom: **Mark project done** (moves it to a Done section on the home screen; tap it to move it back) and **Delete project** (asks first).
- **Work out amounts** (on the Measurements tab): enter a few sizes, like a deck's length and depth,
  and the app suggests how many boards, joists, bags of concrete and so on, then puts them on your
  list in one tap. Each amount says how it was worked out. Available for every project type except "Something else". 
  Odd shapes: turn on "Odd shape? Build it from pieces" to add up rectangles, triangles, circles, half and
  quarter circles, and cut out things like a hot tub (decks, patios, floors, rooms, lawn, sidewalks,
  backsplashes). Fences, baseboard and gutters can be entered as several separate runs. Shape math is in
  `src/data/shapes.ts`. Formulas are in `src/data/calculators.ts`.
- **Bring in sizes from Claude 3D Builds** (Measurements tab): open an STL or 3MF file exported from
  3D Builds (overall size and the area seen from above; STL asks which units), or paste a parts list or
  sizes copied from it (needs units, like 16 ft x 12 ft or 1800 mm). You see what was found and choose
  whether it goes into Measurements and the calculator. STEP files can't be read. Parsers are in
  `src/data/importers.ts`; uses expo-document-picker, expo-file-system and fflate.
- **Measurements**: free-form sizes and notes for anything else, add your own.
- **Notes**: name, planned start ("Spring 2027"), free notes.
- **About**: the in-app privacy statement Apple requires.

Templates: Deck build, Wood fence, Storage shed, Raised garden bed, Bathroom tile floor,
Drywall repair, Paint a room, Vinyl plank flooring, Replace a bathroom fan, Fix a leaky faucet,
Install a new sink faucet, Reseed your lawn, Repair cracked concrete, Resurface a sidewalk,
Replace a screen door, Install a dishwasher, Install a new front door, Install a new window,
Caulk a kitchen backsplash, Build a fence or deck gate, Replace an outlet or switch,
Install a ceiling fan, Replace a toilet, Replace a light fixture, Install a garbage disposal,
Tile a kitchen backsplash, Regrout and recaulk a shower, Install baseboard trim, Hang wall shelves,
Clean and repair gutters, Weatherstrip doors and windows, Lay a paver patio,
plus "Something else" (blank). Project pictures are in `assets/projects/` (`src/data/projectImages.ts`).
To add more, edit `src/data/templates.ts`.

## Material pictures
Every material has its own drawn illustration in `assets/materials/` (400 x 400 PNG, named after
the material's id). Items people add themselves show their icon.

To use a real product photo instead:
1. Put the photo in `assets/materials/` (square JPG or PNG, about 400 x 400 px).
2. Open `src/data/materialImages.ts` and point that material's line at it, for example:
   `'deck-boards': require('../../assets/materials/deck-boards.jpg'),`
That material then shows the photo everywhere in the app.
Use photos you took yourself or have permission to use: product photos on store and brand
websites are usually owned by those companies.

## Try it on your iPhone (free, no Apple fee)
You need a computer (Mac or Windows) and your iPhone on the same Wi-Fi.
1. On the iPhone, install **Expo Go** from the App Store.
2. On the computer, install **Node.js** (the "LTS" version) from nodejs.org.
3. Unzip this folder, open a terminal (Mac: Terminal; Windows: PowerShell) in it, and run:
   ```
   npm install
   npx expo start
   ```
4. A QR code appears. Scan it with the iPhone's Camera app; it opens the app in Expo Go.
   If Expo Go says the project needs a newer version, update Expo Go from the App Store.

You can also preview it in a web browser with `npx expo start --web`.

## For developers
```
npm test           # walk-through test of the main flow
npx tsc --noEmit   # type check
```
Files: `App.tsx` (screen switching), `src/screens/*`, `src/data/templates.ts`, `src/store.tsx` (saving).

See **APP_STORE_GUIDE.md** for publishing steps and **PRIVACY_POLICY.md** for a privacy policy draft.
