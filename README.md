# Music Subculture Tastemaker Map

## Deploy in 5 minutes

### 1. Push to GitHub
1. Go to github.com → New repository → name it `tastemaker-map` → Create
2. On your computer, open Terminal (Mac) or Command Prompt (Windows)
3. Unzip this folder, then run:

```bash
cd tastemaker-map
git init
git add .
git commit -m "initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/tastemaker-map.git
git push -u origin main
```

### 2. Deploy to Vercel
1. Go to vercel.com → New Project
2. Import your `tastemaker-map` GitHub repo
3. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://bzrypqyztbuqjesataub.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ6cnlwcXl6dGJ1cWplc2F0YXViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0MDg2MjYsImV4cCI6MjA5Nzk4NDYyNn0.I8ktynvO0wzawylWvOUOzeUoxgOSQtulPccoKz4e7Lk`
4. Click **Deploy**
5. You get a live URL like `tastemaker-map.vercel.app`

Share that URL with your team. Everyone edits the same database in real time.

### Local development
```bash
npm install
npm run dev
# Open http://localhost:3000
```
