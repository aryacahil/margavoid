# VOID Member Form — Panduan Setup

## 1. Setup Supabase

### Buat Akun & Project
1. Daftar di https://supabase.com (gratis)
2. Klik **New Project** → isi nama, password, pilih region **Southeast Asia (Singapore)**
3. Tunggu project selesai dibuat (~1 menit)

---

### Buat Tabel `members`
Pergi ke **SQL Editor** → klik **New Query** → paste SQL ini, lalu **Run**:

```sql
create table members (
  id uuid default gen_random_uuid() primary key,
  nama text not null,
  umur integer not null,
  no_wa text not null,
  ss_tiktok_url text not null,
  foto_muka_url text not null,
  status text default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamp with time zone default now()
);

alter table members enable row level security;

-- Izinkan siapa saja submit form
create policy "Public insert" on members for insert with check (true);

-- Izinkan admin baca dan update (kamu bisa perketat ini nanti)
create policy "Public read" on members for select using (true);
create policy "Public update" on members for update using (true);
```

---

### Buat Storage Bucket
1. Pergi ke **Storage** → klik **New bucket**
2. Nama bucket: `void-members`
3. **Centang "Public bucket"** → Save
4. Masuk ke bucket `void-members` → tab **Policies**
5. Klik **New policy** → **For full customization**:
   - Policy name: `Public upload`
   - Allowed operations: **INSERT** & **SELECT**
   - Target roles: *(kosongkan = semua user)*
   - USING expression: `true`
   - WITH CHECK expression: `true`
   - Save

---

### Buat Akun Admin
1. Pergi ke **Authentication** → **Users** → **Add user** → **Create new user**
2. Masukkan email dan password untuk admin kamu
3. **Simpan email & password ini** — ini yang dipakai login di `/admin`

---

### Ambil API Keys
Pergi ke **Settings** → **API**:
- Copy **Project URL** (contoh: `https://abcdefgh.supabase.co`)
- Copy **anon/public** key (string panjang yang dimulai `eyJ...`)

---

## 2. Konfigurasi Project

Edit file `.env.local` di folder project:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 3. Deploy ke Vercel

### Cara Termudah (via GitHub):
1. Upload folder project ini ke GitHub (buat repo baru)
2. Buka https://vercel.com → klik **Add New Project** → import repo kamu
3. Di bagian **Environment Variables**, tambahkan:
   ```
   NEXT_PUBLIC_SUPABASE_URL  =  https://xxxxxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY  =  eyJ...
   ```
4. Klik **Deploy** ✓

### Atau via Vercel CLI:
```bash
npm i -g vercel
cd void-member
vercel
# ikuti instruksi, masukkan env variables saat diminta
```

---

## 4. Selesai!

| URL | Keterangan |
|-----|------------|
| `https://domain.vercel.app/` | Form pendaftaran (publik) |
| `https://domain.vercel.app/admin` | Dashboard admin (login Supabase Auth) |

Login admin menggunakan email & password yang kamu buat di **Supabase → Authentication → Users**.

---

## Fitur Admin Panel
- ✓ Login aman via Supabase Auth (email + password)
- ✓ Logout
- ✓ Lihat semua pendaftar
- ✓ Filter: All / Pending / Approved / Rejected
- ✓ Cari berdasarkan nama atau no WA
- ✓ Detail pendaftar (foto, data lengkap)
- ✓ Tombol Approve / Reject
- ✓ Link langsung ke WhatsApp pendaftar
