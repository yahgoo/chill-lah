# ❄️ Chill Lah!

> Can your space data centre survive? Design the cheapest orbital data centre that doesn't cook itself.

**Chill Lah!** is an interactive orbital thermal-engineering game built to show why cooling a data centre in space is surprisingly hard—and expensive in Singapore dollars. Tune your server power load, radiator panel area (measured in 4-room HDB flats), orbital sunlight exposure, and surface paint to keep your hardware cool enough to survive at the lowest possible launch cost.

## Game Rules

- **Minimum mission power:** Your data centre must run at **at least 1 MW** to submit an entry.
- **Survive under 60 °C:** Only designs that equilibrate **under 60 °C** can be submitted. Designs above **100 °C** show **MELTED** and cannot be submitted.
- **Fair contest sunlight (60%):** The sunlight slider is available as a **practice mode** so you can experiment from 0% eclipse to 100% sun, but every submitted design is judged at a fixed **60% sunlight**.
- **Cheapest survivor wins:** Launch cost is based on radiator mass (`10 kg/m² × S$3,500/kg`), so smaller radiators cost less to put in orbit.
- **One best entry per nickname:** The Top 10 leaderboard displays each nickname's **single cheapest surviving design** only.

## The Physics (In Plain English)

On Earth, data centres rely on air and fans to carry heat away by convection. In orbit, there is **no air**—turning on the fans spins the blades furiously and does absolutely nothing to the temperature.

Heat can only leave a spacecraft by **infrared thermal radiation** from both faces of its radiator panels:

- **Heat out:** `P_out = ε · σ · A · 2 · (T⁴ − 3⁴)` (Stefan-Boltzmann law, with `σ = 5.67 × 10⁻⁸ W·m⁻²·K⁻⁴`, radiating to 3 K deep space from both sides of area `A`)
- **Heat in:** `P_in = Power load + 1,361 W/m² × absorptivity × A × sunlight fraction`
- **Paint matters:** Both **Black paint** (`ε = 0.9, α = 0.9`) and **White paint** (`ε = 0.9, α = 0.2`) radiate infrared heat equally well, but white paint reflects 80% of incoming sunlight—dramatically lowering your equilibrium temperature without adding a single kilogram of launch mass.
- **Singapore scale:** Radiator size is shown in equivalent 4-room HDB flats (`≈ 90 m²` each), and launch cost is calculated in Singapore dollars (`10 kg/m² × S$3,500/kg`).

## Tech Stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS
- **Backend & Live Sync:** Supabase Database (PostgreSQL + RLS) and Supabase Realtime

## How It Uses Supabase

- **Database (`designs` table):** Valid contest submissions insert a row into `public.designs(id, nickname, power_mw, area_m2, sun_pct, coating, temp_c, cost_sgd, survived, created_at)` with Row Level Security enabled for anonymous `INSERT` and `SELECT`.
- **Realtime Leaderboard:** The client subscribes to Supabase Realtime `postgres_changes` (`INSERT` events on `designs`). Whenever anyone submits a surviving design, all connected viewers immediately see the Top 10 cheapest surviving leaderboard update live, deduplicated to one best entry per nickname.

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and add your Supabase project URL and publishable anon key:
   ```bash
   cp .env.example .env
   ```
   ```env
   VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
   VITE_SUPABASE_ANON_KEY="your-supabase-anon-key"
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

## Credits

Built at **Supabase Builder Day Singapore** with **Google AI Studio**.
