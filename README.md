# 🎯 Quizly

> **A little challenge. A lot of fun.**  
> An AI-hosted trivia and brain-break web app where **Nova**, your zero-judgment quiz companion, generates fresh rounds on demand.

---

## ✨ Features

- **AI Quiz Host (Nova):** Generates live, topic-specific question rounds with encouraging, zero-judgment commentary.
- **6 Curated Topics:** Choose from Science, History, Geography, Technology, Nature, and Arts & Culture.
- **3 Difficulty Levels:**
  - 🌱 **Easy Breezy** – A warm-up round.
  - 🎯 **In the Zone** – A fair challenge.
  - 🧠 **Brainiac** – Bring your A-game.
- **3 Lifelines per Round:**
  - **50/50:** Removes two incorrect answers.
  - **Give Me a Hint:** Offers a small nudge in the right direction.
  - **Skip Question:** Moves to the next question without losing points.
- **Timed 5-Question Rounds:** Track your progress with a 10-second countdown per question and keyboard shortcuts (`1`–`4`).
- **Round Summary:** View your final points, correct answers, best streak, and accuracy.
- **Audio Toggle & Dark UI:** Enjoy a clean dark-mode interface with a convenient sound toggle.

---

## 📸 Screenshots

### 1. Setup & Topic Selection

Choose a topic, meet Nova, and select your preferred difficulty.

<p align="center">
  <img src="Screenshot%202026-12-01%20130923.jpg" alt="Quizly Setup Screen" width="85%">
</p>

### 2. Live Gameplay & Lifelines

Answer timed multiple-choice questions while Nova cheers you on. Use lifelines whenever you need help.

<p align="center">
  <img src="Screenshot%202026-12-01%20131133.png" alt="Quizly Gameplay Screen" width="85%">
</p>

### 3. Round Complete Summary

Review your points, accuracy, correct answers, and best streak.

<p align="center">
  <img src="Screenshot%202026-12-01%20131012.png" alt="Quizly Round Complete Screen" width="85%">
</p>

---

## 🕹️ How It Works

1. **Choose Your Topic:** Select from six available categories.
2. **Set the Difficulty:** Pick Easy Breezy, In the Zone, or Brainiac.
3. **Play the Round:** Answer questions by clicking an option or pressing keys `1`–`4` before the timer runs out.
4. **Use Lifelines:** Get hints, eliminate incorrect answers, or skip difficult questions.
5. **Review Your Results:** Check your performance and replay or choose a new topic.

---

## 🚀 Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- An API key for your configured AI provider

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/<your-username>/quizly.git
```

**2. Navigate to the project directory**

```bash
cd quizly
```

**3. Install dependencies**

```bash
npm install
```

**4. Configure environment variables**

Create a `.env` file in the root directory and add your AI API key.

```env
VITE_API_KEY=your_api_key_here
```

> Use the environment variable name expected by your actual application. Never expose private API keys in frontend code or commit them to GitHub.

**5. Start the development server**

```bash
npm run dev
```

Open the local URL displayed in your terminal to access Quizly.

---

## 🛠️ Tech Stack

| Component | Technology |
|---|---|
| Frontend | Add your framework |
| Styling | Add your CSS framework |
| AI Integration | Add your LLM provider |
| Build Tool | Add your build tool |

---

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
