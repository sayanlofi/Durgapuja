<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Galada&size=44&duration=3500&pause=1200&color=B8252A&center=true&vCenter=true&width=700&lines=%E0%A6%AC%E0%A6%BE%E0%A6%A6%E0%A6%BE%E0%A6%AE%E0%A6%A4%E0%A6%B2%E0%A6%BE+%E0%A6%A6%E0%A7%81%E0%A6%B0%E0%A7%8D%E0%A6%97%E0%A6%BE+%E0%A6%AC%E0%A6%BE%E0%A6%A1%E0%A6%BC%E0%A6%BF;Badamtala+Durga+Bari" alt="Badamtala Durga Bari" />

### 🪔 একটি পাড়া - একটি পরিবার 🪔
*One family. Four festivals. A lifetime of memories.*

<br/>

![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-E8590C?style=for-the-badge&logo=framer&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)

**[🌐 Visit the website](https://your-site.vercel.app)** &nbsp;·&nbsp; **[📖 About](#-about-the-club)** &nbsp;·&nbsp; **[✨ Features](#-features)** &nbsp;·&nbsp; **[🚀 Run it locally](#-run-it-locally)**

</div>

---

## 🌸 About the club

**Badamtala Durga Bari** is not a company, and this is not a corporate website.
It is the emotional home of a club of friends and family.

Four times a year, we leave our daily work behind and celebrate together:

| | Festival | What it means to us |
|---|---|---|
| 🌟 | **Durga Puja** | The heart of everything. Dhak, dhunuchi, shiuli, and the whole family under one pandal. |
| 🎨 | **Dol / Gopal Puja** | Abir, laughter and colour all over everyone. |
| 🪔 | **Kali Puja** | A night of diyas, lights and togetherness. |
| 🏞️ | **Annual Tour** | One trip a year, somewhere new, everyone together. |

This website is our **scrapbook**. Opening it should feel like opening a handmade diary,
with photos pasted in with washi tape, polaroid frames, handwritten notes, ticket stubs,
pressed shiuli flowers, slightly tilted cards and paper texture.
Every visitor should feel **warmth, nostalgia and festival joy.**

---

## ✨ Features

### 📖 The experience
- 🌅 **Opening film.** A dawn sky, swaying kash phool, falling shiuli and Maa Durga appear one after another, followed by *দুর্গা বাড়ি* in colourful Bengali calligraphy. No tap needed, and it plays once per visit.
- 🏠 **Diary-page hero.** Cream paper, a faded Maa Durga boron picture, agarbati and dhuno smoke rising softly, shiuli falling, and four taped polaroids.
- 🔖 **Diary-tab navigation.** Coloured bookmark tabs on the page edge.
- 🌐 **Bilingual.** Bengali and English, switchable from the top bar.

### 🗂️ Sections
| Section | What you'll find |
|---|---|
| 🎊 **Next Festival** | The upcoming festival with photos, date, venue and schedule |
| 🧳 **Next Tour** | Destination, dates, and the group's travel plan |
| 📸 **Memories** | Albums from past pujas and tours |
| 👨‍👩‍👧‍👦 **Our Community** | Slowly moving member cards with photo, name and a small quote |
| ✅ **Next Target** | What we have finished and what is still pending |
| 💌 **About** | The club's story, plus YouTube, WhatsApp and email links |
| 📝 **Wish Wall** | Visitors leave a wish ("Shubho Bijoya!") as a sticky note |

### 🔐 Admin mode
- Only club admins can sign in (no public sign-up).
- Admins can upload, replace and delete photos, edit text, manage members, and tick targets off, all from the site itself.
- Visitors see everything read-only, except for posting wishes.

### ⚡ Built to be light
- Particle effects use a lightweight 2D canvas rather than heavy 3D models.
- The number of particles is cut on low-end phones.
- Animations pause when the section is off-screen or the tab is hidden.
- Respects **`prefers-reduced-motion`** for people who prefer less movement.
- Fully responsive. Most of our family opens this on a phone.

---

## 🛠️ Tech stack

| Area | Tools |
|---|---|
| Framework | React + TypeScript, built with Vite |
| Styling | Tailwind CSS, custom paper / washi-tape / polaroid styles |
| Animation | Framer Motion, Canvas 2D, SVG |
| Backend | Firebase (Authentication, Firestore, Storage) |
| Fonts | Galada, Hind Siliguri, Playfair Display, Caveat |
| Hosting | GitHub → Vercel |

---

## 📁 Project structure

```
Durgapuja/
└── Durga/                      ← the app lives in this folder
    ├── public/
    │   ├── images/             ← hero-boron.jpg, polaroid-*.jpg
    │   └── audio/              ← optional music files
    ├── src/
    │   ├── components/
    │   │   ├── IntroSequence.tsx    🌅 opening film
    │   │   ├── Hero3DCanvas.tsx     🏠 hero section
    │   │   ├── BengaliTitle.tsx     🖋️ "দুর্গা বাড়ি" calligraphy title
    │   │   ├── DurgaMaa.tsx         ✨ Maa Durga illustration
    │   │   ├── ShiuliCanvas.tsx     🌼 falling shiuli
    │   │   ├── SmokeCanvas.tsx      💨 agarbati and dhuno smoke
    │   │   ├── KashField.tsx        🌾 swaying kash phool
    │   │   ├── FestivalSection.tsx
    │   │   ├── TourSection.tsx
    │   │   ├── MemoriesSection.tsx
    │   │   ├── CommunitySection.tsx
    │   │   ├── TargetsSection.tsx
    │   │   ├── AboutSection.tsx
    │   │   ├── WishWallSection.tsx
    │   │   ├── AdminModal.tsx
    │   │   ├── Navbar.tsx
    │   │   └── Footer.tsx
    │   ├── contexts/           ← admin authentication
    │   ├── lib/                ← translations, auth helpers
    │   ├── App.tsx
    │   └── main.tsx
    └── package.json
```

---

## 🚀 Run it locally

**You need:** Node.js 18 or newer, and a Firebase project.

```bash
# 1. Clone the repo
git clone https://github.com/sayanlofi/Durgapuja.git
cd Durgapuja/Durga

# 2. Install packages
npm install

# 3. Add your Firebase keys (see below)
cp .env.example .env

# 4. Start the site
npm run dev
```

Then open the local address shown in the terminal.

### 🔑 Environment variables

Create a `.env` file in the `Durga/` folder (copy it from `.env.example`):

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

> ⚠️ Never commit your real `.env` file. Only `.env.example` (with empty values) belongs on GitHub.

---

## 🔥 Firebase setup

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. **Authentication** → turn on *Email/Password* (or Google), then add your admin accounts yourself. There is no public sign-up.
3. **Firestore Database** → create a database.
4. **Storage** → turn it on. New Firebase projects may need the pay-as-you-go (Blaze) plan for Storage. You can also use a free image host such as Cloudinary instead.
5. **Security rules.** Everyone can *read*, and only admins can *write*:

```js
// Firestore: example, replace the email with your admin's
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read: if true;
      allow write: if request.auth != null
        && request.auth.token.email in ["admin@example.com"];
    }
  }
}
```

> Visitors posting to the Wish Wall need a separate, stricter rule. Keep those writes limited to creating a short message.

---

## 🖼️ Adding your own photos and music

The site looks best with **your own photos**. Put these files in `Durga/public/`:

| File | What it is |
|---|---|
| `images/hero-boron.jpg` | Big Maa Durga / boron photo behind the hero (landscape, 1600px or wider, under 300 KB) |
| `images/polaroid-durga.jpg` | Durga Puja polaroid |
| `images/polaroid-dol.jpg` | Dol Utsav polaroid |
| `images/polaroid-kali.jpg` | Kali Puja polaroid |
| `images/polaroid-tour.jpg` | Annual tour polaroid |
| `audio/ambient.mp3` | Optional soft background music |

If a photo is missing, the site shows a pretty placeholder instead, so nothing breaks.

---

## 👑 Using admin mode

1. Click **Admin Login** at the top of the site and sign in.
2. Use the edit buttons on each section to change text or photos.
3. Add, edit or remove members in the Community section.
4. Tick targets as done in **Next Target**.
5. Remove unwanted wishes from the Wish Wall.

---

## ☁️ Deploy (GitHub → Vercel)

1. Push the project to GitHub.
2. In [Vercel](https://vercel.com), click **Add New → Project** and import the repo.
3. Set **Root Directory** to `Durga`.
4. Vercel should detect **Vite**. Build command: `npm run build`. Output directory: `dist`.
5. Add every `VITE_FIREBASE_*` variable under **Settings → Environment Variables**.
6. In Firebase → Authentication → Settings → **Authorized domains**, add your Vercel domain.
7. Deploy. 🎉

Every push to `main` will redeploy the site automatically.

---

## 🗺️ Roadmap

- [x] Scrapbook look with polaroids, washi tape and paper texture
- [x] Auto-playing opening film with the Bengali name
- [x] Falling shiuli, agarbati and dhuno smoke in the hero
- [x] Admin editing for photos, text, members and targets
- [x] Wish Wall
- [ ] Our own soft dhak and shankha audio
- [ ] Photo albums for each year's Durga Puja
- [ ] Live countdown to the next festival
- [ ] Offline support so photos open without internet

---

---

## 📄 License & Security

- Licensed under the [**MIT License**](LICENSE).
- Found a security issue? Check our [**Security Policy**](SECURITY.md) to report it responsibly.

---

## 🙏 Credits

Made with love, chai and a lot of late-night adda by the **Badamtala Durga Bari family**. ✨

All club photos belong to the club and its members. Please don't reuse them without asking.

<div align="center">

### 💜 Built by [Sayan Chatterjee](https://x.com/sayanshin) 🎶

<br/>

**শুভ বিজয়া · Shubho Bijoya · See you at the next pandal!**

🪔 &nbsp; 🌼 &nbsp; 🌟 &nbsp; 🌼 &nbsp; 🪔

</div>
