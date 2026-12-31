import { supabase, isSupabaseConfigured } from './supabase';
import { isValidUUID, isValidEmail, sanitizeText } from '../utils/security';
import { normalizeBudgetCategories, normalizeCategoryName } from '../constants/initialData';
import { getLocalDateString } from '../utils/formatters';
import { fetchAllRows } from '../utils/pagination';

/**
 * Supabase Service Layer: Menangani Otentikasi dan Sinkronisasi Database
 * Didesain aman, modular, dan bebas error dengan fallback lokal.
 */

// =========================================================================
// 1. OTENTIKASI PENGGUNA (SUPABASE AUTH)
// =========================================================================

export const authService = {
  // Ambil sesi aktif saat ini
  async getSession() {
    if (!isSupabaseConfigured() || !supabase) return { session: null, user: null };
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error) throw error;
      return { session, user: session?.user || null };
    } catch (err) {
      console.warn('Error fetching Supabase session:', err);
      return { session: null, user: null };
    }
  },

  // Masuk / Sign In
  async signIn(email, password) {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif atau sedang dalam pemeliharaan.');
    }
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Format alamat email tidak valid.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password
    });
    if (error) throw error;
    return data;
  },

  // Daftar / Sign Up
  async signUp(email, password, metadata = {}) {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif atau sedang dalam pemeliharaan.');
    }
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Format alamat email tidak valid.');
    }
    const cleanMetadata = {
      ...metadata,
      full_name: sanitizeText(metadata?.full_name || 'Mahasiswa', 150)
    };
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: cleanMetadata
      }
    });
    if (error) throw error;
    return data;
  },

  // Verifikasi Kode OTP (Pendaftaran / Konfirmasi Email)
  async verifyOtp(email, token, type = 'signup') {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const { data, error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: token.trim(),
      type
    });
    if (error) throw error;
    return data;
  },

  // Kirim ulang OTP / Tautan Konfirmasi Pendaftaran
  async resendSignupOtp(email) {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase()
    });
    if (error) throw error;
    return data;
  },

  // Keluar / Sign Out
  async signOut() {
    if (!isSupabaseConfigured() || !supabase) return { success: true };
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn('Error during sign out:', error);
        return { success: false, error };
      }
      return { success: true };
    } catch (err) {
      console.warn('Error during sign out:', err);
      return { success: false, error: err };
    }
  },

  // Listener perubahan status otentikasi
  onAuthStateChange(callback) {
    if (!isSupabaseConfigured() || !supabase) return { data: { subscription: { unsubscribe: () => { } } } };
    return supabase.auth.onAuthStateChange(callback);
  },

  // Masuk dengan Google OAuth
  async signInWithGoogle() {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent'
        }
      }
    });
    if (error) throw error;
    return data;
  },

  // Link akun Google ke user yang sudah login (misal email+pw)
  async linkGoogleIdentity() {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const { data, error } = await supabase.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });
    if (error) throw error;
    return data;
  },

  // Unlink identitas dari user
  async unlinkGoogleIdentity(identity) {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const { data, error } = await supabase.auth.unlinkIdentity(identity);
    if (error) throw error;
    return data;
  },

  // Dapatkan daftar identitas akun yang terhubung
  async getLinkedIdentities() {
    if (!isSupabaseConfigured() || !supabase) return [];
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || !user) return [];
      return user.identities || [];
    } catch {
      return [];
    }
  },

  // Kirim email pemulihan / reset kata sandi
  async resetPasswordForEmail(email) {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!isValidEmail(cleanEmail)) {
      throw new Error('Format alamat email tidak valid.');
    }
    const { data, error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}`
    });
    if (error) throw error;
    return data;
  },

  // Perbarui kata sandi pengguna (dipanggil setelah user buka recovery link)
  async updateUserPassword(newPassword) {
    if (!isSupabaseConfigured() || !supabase) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    });
    if (error) throw error;
    return data;
  },

  // Perbarui metadata pengguna (misal URL foto avatar)
  async updateUserMetadata(metadata = {}) {
    if (!isSupabaseConfigured() || !supabase) return null;
    try {
      const { data, error } = await supabase.auth.updateUser({
        data: metadata
      });
      if (error) throw error;
      return data;
    } catch (err) {
      console.warn('Failed to update user metadata:', err);
      return null;
    }
  },

  // Ambil data user segar langsung dari server Supabase (bukan hanya cache lokal)
  async getUser() {
    if (!isSupabaseConfigured() || !supabase) return null;
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;
      return user;
    } catch (err) {
      console.warn('Error fetching fresh Supabase user:', err);
      return null;
    }
  }
};

// =========================================================================
// 1.1 STORAGE SERVICE: FOTO PROFIL (AVATARS)
// =========================================================================

export const storageService = {
  // Upload avatar image blob to Supabase Storage bucket 'avatars'
  async uploadAvatar(userId, fileBlob) {
    if (!isSupabaseConfigured() || !supabase || !userId) {
      throw new Error('Layanan cloud saat ini belum aktif.');
    }
    if (!isValidUUID(userId)) {
      throw new Error('Format ID pengguna tidak valid.');
    }
    const filePath = `${userId}/avatar.jpg`;
    const { data, error } = await supabase.storage
      .from('avatars')
      .upload(filePath, fileBlob, {
        contentType: 'image/jpeg',
        upsert: true
      });

    if (error) throw error;

    // Ambil URL publik gambar
    const { data: publicUrlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    const publicUrl = `${publicUrlData.publicUrl}?t=${Date.now()}`;
    return { path: data.path, publicUrl };
  },

  // Ambil URL publik avatar pengguna
  getAvatarUrl(userId) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(userId)) return null;
    try {
      const filePath = `${userId}/avatar.jpg`;
      const { data } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
      return data?.publicUrl ? `${data.publicUrl}?t=${Date.now()}` : null;
    } catch {
      return null;
    }
  },

  // Cek apakah file avatar ada di Supabase Storage via HEAD request cepat (tanpa butuh SELECT policy)
  async checkAvatarExists(userId) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(userId)) return null;
    try {
      const filePath = `${userId}/avatar.jpg`;
      const { data } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
      const url = data?.publicUrl;
      if (!url) return null;
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) {
        return `${url}?t=${Date.now()}`;
      }
      return null;
    } catch {
      return null;
    }
  },

  // Hapus avatar dari storage
  async removeAvatar(userId) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(userId)) return;
    try {
      const filePath = `${userId}/avatar.jpg`;
      await supabase.storage.from('avatars').remove([filePath]);
    } catch (err) {
      console.warn('Failed to remove avatar from storage:', err);
    }
  }
};

// =========================================================================
// 2. DATA SERVICE: PROFIL & SEMESTER MANAGEMENT
// =========================================================================

export const profileService = {
  // Ambil profil mahasiswa
  async getProfile(userId) {
    if (!isSupabaseConfigured() || !supabase || !userId) return null;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.warn('Error fetching profile:', error);
      }
      return data || null;
    } catch (err) {
      console.warn('Catch profile fetch error:', err);
      return null;
    }
  },

  // Simpan / update profil mahasiswa (Safe Partial Upsert)
  async upsertProfile(userId, profileData) {
    if (!isSupabaseConfigured() || !supabase || !userId) return null;
    try {
      const payload = {
        id: userId,
        updated_at: new Date().toISOString()
      };

      if (profileData.fullName !== undefined || profileData.full_name !== undefined) {
        const val = (profileData.fullName || profileData.full_name || '').trim();
        if (val) payload.full_name = val;
      }
      if (profileData.university !== undefined) {
        const val = (profileData.university || '').trim();
        if (val) payload.university = val;
      }
      if (profileData.major !== undefined) {
        const val = (profileData.major || '').trim();
        if (val) payload.major = val;
      }
      const semNum = Number(profileData.activeSemester || profileData.active_semester || profileData.semester);
      if (semNum) {
        payload.active_semester = semNum;
      }
      if (profileData.unlockedSemesters || profileData.unlocked_semesters) {
        payload.unlocked_semesters = profileData.unlockedSemesters || profileData.unlocked_semesters;
      }
      if (profileData.targetGpa !== undefined || profileData.target_gpa !== undefined) {
        payload.target_gpa = Number(profileData.targetGpa || profileData.target_gpa || 3.80);
      }
      if (profileData.startDayOfMonth !== undefined || profileData.start_day_of_month !== undefined) {
        payload.start_day_of_month = Number(profileData.startDayOfMonth || profileData.start_day_of_month || 1);
      }
      if (profileData.monthlyBudget !== undefined || profileData.monthly_budget !== undefined) {
        payload.monthly_budget = Number(profileData.monthlyBudget || profileData.monthly_budget);
      }
      if (profileData.budgetCategories || profileData.budget_categories) {
        payload.budget_categories = profileData.budgetCategories || profileData.budget_categories;
      }
      if (profileData.avatarUrl !== undefined || profileData.avatar_url !== undefined) {
        payload.avatar_url = profileData.avatarUrl || profileData.avatar_url || null;
      }

      const { data, error } = await supabase
        .from('profiles')
        .upsert(payload)
        .select()
        .single();

      if (error) {
        if (error.message?.includes('avatar_url') || error.code === '42703') {
          console.warn('Kolom avatar_url belum dibuat di tabel profiles, upsert fallback tanpa avatar_url.');
          delete payload.avatar_url;
          const retryRes = await supabase.from('profiles').upsert(payload).select().single();
          if (retryRes.error) throw retryRes.error;
          return retryRes.data;
        }
        throw error;
      }
      return data;
    } catch (err) {
      console.error('Failed to upsert profile:', err);
      throw err;
    }
  },

  // Update Alokasi Budget & Siklus Keuangan Mahasiswa (Safe Partial Update)
  async updateBudget(userId, { monthlyBudget, startDayOfMonth, budgetCategories }) {
    if (!isSupabaseConfigured() || !supabase || !userId) return null;
    try {
      const updatePayload = {
        updated_at: new Date().toISOString()
      };
      if (monthlyBudget !== undefined && monthlyBudget !== null) {
        updatePayload.monthly_budget = Number(monthlyBudget);
      }
      if (startDayOfMonth !== undefined && startDayOfMonth !== null) {
        updatePayload.start_day_of_month = Number(startDayOfMonth);
      }
      if (budgetCategories && Array.isArray(budgetCategories)) {
        updatePayload.budget_categories = budgetCategories.map(c => ({
          id: c.id,
          name: c.name,
          percentage: Number(c.percentage) || 0,
          budget: Number(c.budget) || 0,
          icon: c.icon || '🏷️',
          color: c.color || '#1665D8'
        }));
      }

      // 1. Coba update penuh dengan budget_categories
      const { data, error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', userId)
        .select()
        .maybeSingle();

      if (error) {
        console.warn('Gagal update budget_categories di profiles, fallback ke monthly_budget saja:', error);
        delete updatePayload.budget_categories;
        const fallbackRes = await supabase
          .from('profiles')
          .update(updatePayload)
          .eq('id', userId)
          .select()
          .maybeSingle();
        if (fallbackRes.error) {
          console.error('Fallback budget update failed:', fallbackRes.error);
          throw fallbackRes.error;
        }
        return fallbackRes.data || null;
      }

      // Jika baris profil belum pernah ada, buat via upsert
      if (!data) {
        return await profileService.upsertProfile(userId, {
          monthlyBudget,
          startDayOfMonth,
          budgetCategories
        });
      }

      return data || null;
    } catch (err) {
      console.error('Failed to update budget in Supabase profiles:', err);
      throw err;
    }
  },

  // Update profil mahasiswa secara aman (Partial Update)
  async updateProfile(userId, profileFields) {
    if (!isSupabaseConfigured() || !supabase || !userId) return null;
    try {
      const updatePayload = {
        updated_at: new Date().toISOString()
      };

      if (profileFields.fullName !== undefined || profileFields.full_name !== undefined) {
        const name = (profileFields.fullName || profileFields.full_name || '').trim();
        if (name) updatePayload.full_name = name;
      }
      if (profileFields.university !== undefined) {
        const uni = (profileFields.university || '').trim();
        if (uni) updatePayload.university = uni;
      }
      if (profileFields.major !== undefined) {
        const maj = (profileFields.major || '').trim();
        if (maj) updatePayload.major = maj;
      }
      const semNum = Number(profileFields.activeSemester || profileFields.semester);
      if (semNum) {
        updatePayload.active_semester = semNum;
      }
      if (profileFields.unlockedSemesters && Array.isArray(profileFields.unlockedSemesters) && profileFields.unlockedSemesters.length > 0) {
        updatePayload.unlocked_semesters = profileFields.unlockedSemesters;
      }
      if (profileFields.targetGpa !== undefined || profileFields.target_gpa !== undefined) {
        updatePayload.target_gpa = Number(profileFields.targetGpa || profileFields.target_gpa || 3.80);
      }
      if (profileFields.monthlyBudget !== undefined || profileFields.monthly_budget !== undefined) {
        updatePayload.monthly_budget = Number(profileFields.monthlyBudget || profileFields.monthly_budget);
      }
      if (profileFields.startDayOfMonth !== undefined || profileFields.start_day_of_month !== undefined) {
        updatePayload.start_day_of_month = Number(profileFields.startDayOfMonth || profileFields.start_day_of_month);
      }
      if (profileFields.budgetCategories || profileFields.budget_categories) {
        updatePayload.budget_categories = profileFields.budgetCategories || profileFields.budget_categories;
      }
      if (profileFields.avatarUrl !== undefined || profileFields.avatar_url !== undefined) {
        updatePayload.avatar_url = profileFields.avatarUrl || profileFields.avatar_url || null;
      }

      const { data, error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', userId)
        .select()
        .maybeSingle();

      if (error) {
        if (error.message?.includes('avatar_url') || error.code === '42703') {
          console.warn('Kolom avatar_url belum dibuat di tabel profiles, update fallback tanpa avatar_url.');
          delete updatePayload.avatar_url;
          const retryRes = await supabase
            .from('profiles')
            .update(updatePayload)
            .eq('id', userId)
            .select()
            .maybeSingle();
          if (retryRes.error) throw retryRes.error;
          return retryRes.data || null;
        }
        console.error('Failed to update profile in Supabase:', error);
        throw error;
      }

      // Jika baris profil belum pernah ada, buat baru via upsert
      if (!data) {
        return await profileService.upsertProfile(userId, profileFields);
      }

      return data || null;
    } catch (err) {
      console.error('Catch updateProfile error:', err);
      throw err;
    }
  },

  // Update semester aktif & daftar semester terbuka
  async updateSemesters(userId, activeSemester, unlockedSemesters) {
    if (!isSupabaseConfigured() || !supabase || !userId) return null;
    try {
      const semNum = Number(activeSemester || 1);
      const safeUnlocked = Array.isArray(unlockedSemesters) && unlockedSemesters.length > 0
        ? Array.from(new Set([...unlockedSemesters, semNum])).sort((a, b) => a - b)
        : [semNum];

      const { data, error } = await supabase
        .from('profiles')
        .update({
          active_semester: semNum,
          unlocked_semesters: safeUnlocked,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select()
        .maybeSingle();

      if (error) throw error;
      return data;
    } catch (err) {
      console.error('Failed to update semester status:', err);
      throw err;
    }
  }
};

// =========================================================================
// 3. FULL SYNC & BACKUP SERVICE
// =========================================================================

export const dataSyncService = {
  // Muat seluruh data user dari Supabase
  async loadUserData(userId) {
    if (!isSupabaseConfigured() || !supabase || !userId) return null;
    try {
      const [
        profileRes,
        accountsRes,
        transactionsRes,
        coursesRes,
        assignmentsRes,
        notesRes,
        attendanceRes,
        billsRes,
        targetsRes,
        fuelLogsRes,
        fuelSettingsRes,
        debtsRes,
        doctorVisitsRes,
        medicationsRes,
        wellnessRes,
        maintenanceSchedulesRes,
        maintenanceLogsRes
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        fetchAllRows(() => supabase.from('accounts').select('*').eq('user_id', userId).order('created_at', { ascending: true }).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('transactions').select('*').eq('user_id', userId).order('date', { ascending: false }).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('courses').select('*').eq('user_id', userId).order('created_at', { ascending: true }).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('assignments').select('*').eq('user_id', userId).order('deadline', { ascending: true }).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('course_notes').select('*').eq('user_id', userId).order('week_number', { ascending: true }).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('attendance').select('*').eq('user_id', userId).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('bills').select('*').eq('user_id', userId).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('savings_targets').select('*').eq('user_id', userId).order('id', { ascending: true })),
        fetchAllRows(() => supabase.from('fuel_logs').select('*').eq('user_id', userId).order('date', { ascending: false }).order('id', { ascending: true })).then(r => r, () => ({ data: [] })),
        supabase.from('fuel_settings').select('*').eq('user_id', userId).maybeSingle().then(r => r, () => ({ data: null })),
        fetchAllRows(() => supabase.from('debts').select('*').eq('user_id', userId).order('created_date', { ascending: false }).order('id', { ascending: true })).then(r => r, () => ({ data: [] })),
        fetchAllRows(() => supabase.from('doctor_visits').select('*').eq('user_id', userId).order('visit_date', { ascending: false }).order('id', { ascending: true })).then(r => r, () => ({ data: [] })),
        fetchAllRows(() => supabase.from('medications').select('*').eq('user_id', userId).order('created_at', { ascending: false }).order('id', { ascending: true })).then(r => r, () => ({ data: [] })),
        supabase.from('user_wellness').select('*').eq('user_id', userId).maybeSingle().then(r => r, () => ({ data: null })),
        fetchAllRows(() => supabase.from('maintenance_schedules').select('*').eq('user_id', userId).order('created_at', { ascending: true }).order('id', { ascending: true })).then(r => r, () => ({ data: [] })),
        fetchAllRows(() => supabase.from('maintenance_logs').select('*').eq('user_id', userId).order('date', { ascending: false }).order('id', { ascending: true })).then(r => r, () => ({ data: [] }))
      ]);

      if (!profileRes.data) {
        return null; // Pengguna baru, belum ada data profil
      }

      const prof = profileRes.data;
      const activeSemester = prof.active_semester || 1;
      let unlockedSemesters = prof.unlocked_semesters || [activeSemester];
      if (!Array.isArray(unlockedSemesters)) {
        unlockedSemesters = [activeSemester];
      }

      // Format ke struktur state App
      return {
        profile: {
          fullName: prof.full_name,
          university: prof.university,
          major: prof.major,
          semester: activeSemester,
          targetGpa: Number(prof.target_gpa) || 3.80,
          avatarUrl: prof.avatar_url || null
        },
        activeSemester,
        unlockedSemesters,
        budget: {
          startDayOfMonth: prof.start_day_of_month || 1,
          totalBudget: prof.monthly_budget !== null && prof.monthly_budget !== undefined && !isNaN(Number(prof.monthly_budget))
            ? Number(prof.monthly_budget)
            : 1000000,
          categories: (() => {
            const tot = prof.monthly_budget !== null && prof.monthly_budget !== undefined && !isNaN(Number(prof.monthly_budget))
              ? Number(prof.monthly_budget)
              : 1000000;
            return normalizeBudgetCategories(prof.budget_categories, tot);
          })()
        },
        accounts: (accountsRes.data || []).map(a => ({
          id: a.id,
          name: a.name,
          type: a.type,
          balance: Number(a.balance),
          icon: a.icon || '💳',
          color: a.color || '#1665D8',
          isPrimary: a.is_primary,
          accountNumber: a.account_number || '',
          notes: a.notes || '',
          archivedAt: a.archived_at || null
        })),
        transactions: (transactionsRes.data || []).map(t => {
          let txDate = t.date;
          // Auto-heal UTC timezone bug ONLY when transaction was actually created in early morning local time
          if (t.created_at && t.date) {
            const createdLocal = new Date(t.created_at);
            const localCreatedDate = getLocalDateString(createdLocal);
            if (!isNaN(createdLocal.getTime()) && localCreatedDate && localCreatedDate !== t.date) {
              const utcCreatedDate = createdLocal.toISOString().slice(0, 10);
              const tzOffsetHours = Math.ceil(-createdLocal.getTimezoneOffset() / 60);
              if (tzOffsetHours > 0 && utcCreatedDate === t.date && createdLocal.getHours() < tzOffsetHours) {
                txDate = localCreatedDate;
                supabase.from('transactions').update({ date: localCreatedDate }).eq('id', t.id).then();
              }
            }
          }
          return {
            id: t.id,
            type: t.type,
            amount: Number(t.amount),
            accountId: t.account_id || null,
            toAccountId: t.to_account_id || null,
            accountName: t.account_name || null,
            toAccountName: t.to_account_name || null,
            sourceAccountDeleted: Boolean(t.source_account_deleted),
            toAccountDeleted: Boolean(t.to_account_deleted),
            category: t.type === 'transfer' ? 'Transfer Antar Akun' : normalizeCategoryName(t.category),
            merchant: t.merchant || '',
            note: t.note || '',
            date: txDate,
            icon: t.icon || (t.type === 'transfer' ? '🔄' : '💸'),
            debtId: t.debt_id || null,
            createdAt: t.created_at
          };
        }),
        courses: (coursesRes.data || []).map(c => {
          const courseAtt = (attendanceRes.data || [])
            .filter(att => att.course_id === c.id && att.status && att.status !== 'unrecorded')
            .map(att => ({
              meeting: Number(att.meeting_number),
              status: att.status,
              date: att.created_at ? getLocalDateString(new Date(att.created_at)) : getLocalDateString()
            }));

          return {
            id: c.id,
            semester: Number(c.semester),
            code: c.code,
            name: c.name,
            sks: Number(c.sks),
            lecturer: c.lecturer,
            room: c.room,
            dayOfWeek: c.day_of_week,
            startTime: c.start_time?.slice(0, 5) || '08:00',
            endTime: c.end_time?.slice(0, 5) || '10:30',
            color: c.color || '#1665D8',
            grade: {
              letter: c.is_graded ? (c.grade_letter || 'A') : null,
              point: c.is_graded
                ? (Number.isFinite(Number(c.grade_point)) ? Number(c.grade_point) : 0.0)
                : 0.0,
              isGraded: Boolean(c.is_graded)
            },
            attendance: courseAtt
          };
        }),
        assignments: (assignmentsRes.data || []).map(asg => ({
          id: asg.id,
          courseId: asg.course_id,
          courseName: asg.course_name,
          semester: Number(asg.semester),
          title: asg.title,
          description: asg.description,
          deadline: asg.deadline,
          priority: asg.priority,
          status: asg.status
        })),
        courseNotes: (notesRes.data || []).map(n => ({
          id: n.id,
          courseId: n.course_id,
          courseName: n.course_name,
          semester: Number(n.semester),
          weekNumber: Number(n.week_number),
          topic: n.topic,
          content: n.content,
          materialUrl: n.material_url
        })),
        semesters: [],
        attendance: (attendanceRes.data || []).map(att => ({
          id: att.id,
          courseId: att.course_id,
          meetingNumber: Number(att.meeting_number),
          status: att.status
        })),
        bills: (billsRes.data || []).map(b => ({
          id: b.id,
          name: b.name,
          title: b.name,
          amount: Number(b.amount),
          dueDate: b.due_date,
          category: b.category,
          isPaid: Boolean(b.is_paid),
          paidAt: b.paid_at || null,
          paidAccountId: b.paid_account_id || null,
          paidAccountName: b.paid_account_name || null,
          paidAmount: b.paid_amount !== null && b.paid_amount !== undefined ? Number(b.paid_amount) : null,
          paidTransactionId: b.paid_transaction_id || null
        })),
        savingsTargets: (targetsRes.data || []).map(st => ({
          id: st.id,
          title: st.title,
          targetAmount: Number(st.target_amount),
          currentAmount: Number(st.current_amount),
          deadline: st.deadline,
          category: st.category,
          icon: st.icon || '🎯',
          history: Array.isArray(st.history) ? st.history : []
        })),
        fuelLogs: (fuelLogsRes?.data || []).map(fl => ({
          id: fl.id,
          date: fl.date,
          fuelType: fl.fuel_type,
          amount: Number(fl.amount),
          liters: Number(fl.liters),
          pricePerLiter: Number(fl.price_per_liter),
          station: fl.station || '',
          odometer: fl.odometer !== null && fl.odometer !== undefined ? Number(fl.odometer) : null,
          tankLevel: fl.tank_level !== null && fl.tank_level !== undefined ? Number(fl.tank_level) : 100,
          note: fl.note || '',
          accountId: fl.account_id || null,
          accountName: fl.account_name || null,
          transactionId: fl.transaction_id || null
        })),
        fuelSettings: fuelSettingsRes?.data ? {
          motorName: fuelSettingsRes.data.motor_name || 'Motor Saya',
          motorType: fuelSettingsRes.data.motor_type || 'Matic',
          tankCapacity: Number(fuelSettingsRes.data.tank_capacity) || 4.2,
          currentTankLevel: (
            fuelSettingsRes.data.current_tank_level !== null &&
            fuelSettingsRes.data.current_tank_level !== undefined &&
            fuelSettingsRes.data.current_tank_level !== '' &&
            Number.isFinite(Number(fuelSettingsRes.data.current_tank_level))
          )
            ? Number(fuelSettingsRes.data.current_tank_level)
            : 50,
          currentOdometer: Number(fuelSettingsRes.data.current_odometer) || 0,
          provinceSlug: fuelSettingsRes.data.province_slug || 'jawa-timur',
          provinceName: fuelSettingsRes.data.province_name || 'Jawa Timur',
          lastPriceSync: fuelSettingsRes.data.last_price_sync || null,
          fuelPrices: fuelSettingsRes.data.fuel_prices || {
            pertalite: 10000,
            pertamax_90: 15950,
            pertamax_green: 19150,
            pertamax_turbo: 19600
          }
        } : null,
        debts: (debtsRes?.data || []).map(d => ({
          id: d.id,
          type: d.type,
          affectsBalance: Boolean(d.affects_balance),
          personName: d.person_name,
          personAvatar: d.person_avatar || (d.type === 'receivable' ? '🧑' : '🤝'),
          description: d.description || '',
          totalAmount: Number(d.total_amount),
          remainingAmount: Number(d.remaining_amount),
          accountId: d.account_id || null,
          accountName: d.account_name || null,
          createdDate: d.created_date,
          dueDate: d.due_date || null,
          status: d.status || 'active',
          settledDate: d.settled_date || null,
          payments: Array.isArray(d.payments) ? d.payments : []
        })),
        doctorVisits: (doctorVisitsRes?.data || []).map(v => ({
          id: v.id,
          visitDate: v.visit_date,
          doctorName: v.doctor_name || '',
          facilityName: v.facility_name || '',
          specialty: v.specialty || '',
          diagnosis: v.diagnosis || '',
          notes: v.notes || '',
          cost: Number(v.cost) || 0,
          accountId: v.account_id || null,
          accountName: v.account_name || null,
          transactionId: v.transaction_id || null,
          nextVisitDate: v.next_visit_date || null
        })),
        medications: (medicationsRes?.data || []).map(m => ({
          id: m.id,
          name: m.name,
          dosage: m.dosage || '',
          form: m.form || 'tablet',
          instructions: m.instructions || '',
          scheduleTimes: Array.isArray(m.schedule_times) ? m.schedule_times : [],
          startDate: m.start_date,
          endDate: m.end_date || null,
          stockRemaining: m.stock_remaining !== null && m.stock_remaining !== undefined ? Number(m.stock_remaining) : null,
          status: m.status || 'active',
          doseLogs: Array.isArray(m.dose_logs) ? m.dose_logs : [],
          doctorVisitId: m.doctor_visit_id || null,
          cost: Number(m.cost) || 0,
          accountId: m.account_id || null,
          accountName: m.account_name || null,
          transactionId: m.transaction_id || null
        })),
        waterIntakeLogs: Array.isArray(wellnessRes?.data?.water_intake_logs) ? wellnessRes.data.water_intake_logs : [],
        waterIntakeTarget: Number(wellnessRes?.data?.water_intake_target) || 2000,
        sleepLogs: Array.isArray(wellnessRes?.data?.sleep_logs) ? wellnessRes.data.sleep_logs : [],
        bmiLogs: Array.isArray(wellnessRes?.data?.bmi_logs) ? wellnessRes.data.bmi_logs : [],
        moodLogs: Array.isArray(wellnessRes?.data?.mood_logs) ? wellnessRes.data.mood_logs : [],
        dailyHabits: Array.isArray(wellnessRes?.data?.daily_habits) && wellnessRes.data.daily_habits.length > 0 ? wellnessRes.data.daily_habits : [],
        habitLogs: Array.isArray(wellnessRes?.data?.habit_logs) ? wellnessRes.data.habit_logs : [],
        symptomLogs: Array.isArray(wellnessRes?.data?.symptom_logs) ? wellnessRes.data.symptom_logs : [],
        focusBreathLogs: Array.isArray(wellnessRes?.data?.focus_breath_logs) ? wellnessRes.data.focus_breath_logs : [],
        wellnessPreferences: (wellnessRes?.data?.wellness_preferences && typeof wellnessRes.data.wellness_preferences === 'object')
          ? wellnessRes.data.wellness_preferences
          : {},
        maintenanceSchedules: (maintenanceSchedulesRes?.data || []).map(ms => ({
          id: ms.id,
          componentKey: ms.component_key,
          label: ms.label,
          category: ms.category || 'fluid',
          intervalKm: Number(ms.interval_km) || 0,
          intervalMonths: Number(ms.interval_months) || 0,
          lastServiceKm: ms.last_service_km !== null && ms.last_service_km !== undefined ? Number(ms.last_service_km) : null,
          lastServiceDate: ms.last_service_date || null,
          lastBrand: ms.last_brand || '',
          estimatedCost: Number(ms.estimated_cost) || 0,
          tip: ms.tip || '',
          isActive: ms.is_active !== false,
          isCustom: Boolean(ms.is_custom)
        })),
        maintenanceLogs: (maintenanceLogsRes?.data || []).map(ml => ({
          id: ml.id,
          date: ml.date,
          odometer: ml.odometer !== null && ml.odometer !== undefined ? Number(ml.odometer) : null,
          items: Array.isArray(ml.items) ? ml.items : [],
          totalCost: Number(ml.total_cost) || 0,
          workshopName: ml.workshop_name || '',
          oilBrand: ml.oil_brand || '',
          note: ml.note || '',
          accountId: ml.account_id || null,
          accountName: ml.account_name || null,
          transactionId: ml.transaction_id || null,
          createdAt: ml.created_at || null
        }))
      };
    } catch (err) {
      console.error('Failed to load user data from Supabase:', err);
      return null;
    }
  },

  // Simpan data inisial onboarding ke Supabase
  async initializeNewUser(userId, { profile, startDayOfMonth, initialAccounts, initialBudget }) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      // 1. Profil
      await profileService.upsertProfile(userId, {
        fullName: profile.fullName,
        university: profile.university,
        major: profile.major,
        activeSemester: profile.semester,
        unlockedSemesters: [profile.semester],
        targetGpa: Number(profile.targetGpa) || 3.80,
        startDayOfMonth,
        monthlyBudget: initialBudget
      });

      // 2. Akun / Dompet
      if (initialAccounts && initialAccounts.length > 0) {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        const accPayload = initialAccounts.map(a => ({
          ...(a.id && uuidRegex.test(a.id) ? { id: a.id } : {}),
          user_id: userId,
          name: a.name,
          type: a.type || 'bank',
          balance: Number(a.balance) || 0,
          icon: a.icon || '💳',
          color: a.color || '#1665D8',
          is_primary: Boolean(a.isPrimary)
        }));
        await supabase.from('accounts').insert(accPayload);
      }
    } catch (err) {
      console.error('Failed to initialize user in Supabase:', err);
      throw err;
    }
  }
};

// =========================================================================
// 4. HELPER UUID GENERATOR (STANDAR RFC4122 V4)
// =========================================================================
export const generateUUID = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

// =========================================================================
// 5. DIRECT CLOUD AUTO-SYNC SERVICE (INSTANT MUTATION PERSISTENCE)
// =========================================================================
export const cloudService = {
  // COURSES
  async insertCourse(userId, course) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: course.id,
        user_id: userId,
        semester: Number(course.semester) || 1,
        code: course.code || 'MK',
        name: course.name,
        sks: Number(course.sks) || 3,
        lecturer: course.lecturer || '',
        room: course.room || '',
        day_of_week: course.dayOfWeek || 'Senin',
        start_time: course.startTime || '08:00',
        end_time: course.endTime || '10:30',
        color: course.color || '#1665D8',
        grade_letter: course.grade?.letter || 'E',
        grade_point: Number(course.grade?.point) || 0.0,
        is_graded: Boolean(course.grade?.isGraded)
      };
      const { error } = await supabase.from('courses').insert(payload);
      if (error) console.error('Cloud insert course error:', error);
    } catch (e) {
      console.error('Catch insertCourse:', e);
    }
  },

  async updateCourse(courseId, fields) {
    if (!isSupabaseConfigured() || !supabase || !courseId) return;
    try {
      const payload = {};
      if (fields.semester !== undefined) payload.semester = Number(fields.semester);
      if (fields.name !== undefined) payload.name = fields.name;
      if (fields.code !== undefined) payload.code = fields.code;
      if (fields.sks !== undefined) payload.sks = Number(fields.sks);
      if (fields.lecturer !== undefined) payload.lecturer = fields.lecturer;
      if (fields.room !== undefined) payload.room = fields.room;
      if (fields.dayOfWeek !== undefined) payload.day_of_week = fields.dayOfWeek;
      if (fields.startTime !== undefined) payload.start_time = fields.startTime;
      if (fields.endTime !== undefined) payload.end_time = fields.endTime;
      if (fields.color !== undefined) payload.color = fields.color;
      if (fields.grade !== undefined) {
        payload.grade_letter = fields.grade.letter;
        payload.grade_point = Number(fields.grade.point);
        payload.is_graded = Boolean(fields.grade.isGraded);
      }
      const { error } = await supabase.from('courses').update(payload).eq('id', courseId);
      if (error) console.error('Cloud update course error:', error);
    } catch (e) {
      console.error('Catch updateCourse:', e);
    }
  },

  async deleteCourse(courseId) {
    if (!isSupabaseConfigured() || !supabase || !courseId) return;
    try {
      const { error } = await supabase.from('courses').delete().eq('id', courseId);
      if (error) console.error('Cloud delete course error:', error);
    } catch (e) {
      console.error('Catch deleteCourse:', e);
    }
  },

  async setCourseGrade(courseId, letter, point) {
    if (!isSupabaseConfigured() || !supabase || !courseId) return;
    try {
      const { error } = await supabase.from('courses').update({
        grade_letter: letter,
        grade_point: Number(point),
        is_graded: true
      }).eq('id', courseId);
      if (error) console.error('Cloud set course grade error:', error);
    } catch (e) {
      console.error('Catch setCourseGrade:', e);
    }
  },

  // ASSIGNMENTS
  async insertAssignment(userId, asg) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: asg.id,
        user_id: userId,
        course_id: asg.courseId,
        course_name: asg.courseName,
        semester: Number(asg.semester) || 1,
        title: asg.title,
        description: asg.description || '',
        deadline: asg.deadline,
        priority: asg.priority || 'medium',
        status: asg.status || 'pending'
      };
      const { error } = await supabase.from('assignments').insert(payload);
      if (error) console.error('Cloud insert assignment error:', error);
    } catch (e) {
      console.error('Catch insertAssignment:', e);
    }
  },

  async updateAssignment(asgId, fields) {
    if (!isSupabaseConfigured() || !supabase || !asgId) return;
    try {
      const payload = {};
      if (fields.title !== undefined) payload.title = fields.title;
      if (fields.description !== undefined) payload.description = fields.description;
      if (fields.deadline !== undefined) payload.deadline = fields.deadline;
      if (fields.priority !== undefined) payload.priority = fields.priority;
      if (fields.status !== undefined) payload.status = fields.status;
      const { error } = await supabase.from('assignments').update(payload).eq('id', asgId);
      if (error) console.error('Cloud update assignment error:', error);
    } catch (e) {
      console.error('Catch updateAssignment:', e);
    }
  },

  async deleteAssignment(asgId) {
    if (!isSupabaseConfigured() || !supabase || !asgId) return;
    try {
      const { error } = await supabase.from('assignments').delete().eq('id', asgId);
      if (error) console.error('Cloud delete assignment error:', error);
    } catch (e) {
      console.error('Catch deleteAssignment:', e);
    }
  },

  // COURSE NOTES
  async insertNote(userId, note) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: note.id,
        user_id: userId,
        course_id: note.courseId,
        course_name: note.courseName,
        semester: Number(note.semester) || 1,
        week_number: Number(note.weekNumber) || 1,
        topic: note.topic,
        content: note.content || '',
        material_url: note.materialUrl || null
      };
      const { error } = await supabase.from('course_notes').insert(payload);
      if (error) console.error('Cloud insert note error:', error);
    } catch (e) {
      console.error('Catch insertNote:', e);
    }
  },

  async updateNote(noteId, fields) {
    if (!isSupabaseConfigured() || !supabase || !noteId) return;
    try {
      const payload = {};
      if (fields.topic !== undefined) payload.topic = fields.topic;
      if (fields.content !== undefined) payload.content = fields.content;
      if (fields.weekNumber !== undefined) payload.week_number = Number(fields.weekNumber);
      if (fields.materialUrl !== undefined) payload.material_url = fields.materialUrl;
      payload.updated_at = new Date().toISOString();
      const { error } = await supabase.from('course_notes').update(payload).eq('id', noteId);
      if (error) console.error('Cloud update note error:', error);
    } catch (e) {
      console.error('Catch updateNote:', e);
    }
  },

  async deleteNote(noteId) {
    if (!isSupabaseConfigured() || !supabase || !noteId) return;
    try {
      const { error } = await supabase.from('course_notes').delete().eq('id', noteId);
      if (error) console.error('Cloud delete note error:', error);
    } catch (e) {
      console.error('Catch deleteNote:', e);
    }
  },

  // ATTENDANCE
  async upsertAttendance(userId, { courseId, meetingNumber, status }) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      if (status === 'unrecorded') {
        await this.deleteAttendance(userId, courseId, meetingNumber);
        return;
      }
      const payload = {
        user_id: userId,
        course_id: courseId,
        meeting_number: Number(meetingNumber),
        status
      };
      const { error } = await supabase.from('attendance').upsert(payload, { onConflict: 'user_id,course_id,meeting_number' });
      if (error) console.error('Cloud upsert attendance error:', error);
    } catch (e) {
      console.error('Catch upsertAttendance:', e);
    }
  },

  async deleteAttendance(userId, courseId, meetingNumber) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const { error } = await supabase
        .from('attendance')
        .delete()
        .eq('user_id', userId)
        .eq('course_id', courseId)
        .eq('meeting_number', Number(meetingNumber));
      if (error) console.error('Cloud delete attendance error:', error);
    } catch (e) {
      console.error('Catch deleteAttendance:', e);
    }
  },

  // ACCOUNTS
  async insertAccount(userId, acc) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: acc.id,
        user_id: userId,
        name: acc.name,
        type: acc.type || 'bank',
        balance: Number(acc.balance) || 0,
        icon: acc.icon || '💳',
        color: acc.color || '#1665D8',
        is_primary: Boolean(acc.isPrimary),
        account_number: acc.accountNumber || null,
        notes: acc.notes || null,
        archived_at: acc.archivedAt || null
      };
      let { error } = await supabase.from('accounts').insert(payload);
      if (error && (error.code === '42703' || error.code === 'PGRST204' || String(error.message || '').includes('archived_at'))) {
        delete payload.archived_at;
        const retry = await supabase.from('accounts').insert(payload);
        error = retry.error;
      }
      if (error) {
        console.error('Cloud insert account error:', error);
        return { success: false, error: error.message, code: error.code };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch insertAccount:', e);
      return { success: false, error: e.message };
    }
  },

  async updateAccount(accId, fields, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !accId) return { success: false, error: 'Layanan cloud belum aktif.' };
    try {
      const payload = {};
      if (fields.name !== undefined) payload.name = fields.name;
      if (fields.balance !== undefined) payload.balance = Number(fields.balance);
      if (fields.type !== undefined) payload.type = fields.type;
      if (fields.icon !== undefined) payload.icon = fields.icon;
      if (fields.color !== undefined) payload.color = fields.color;
      if (fields.isPrimary !== undefined) payload.is_primary = Boolean(fields.isPrimary);
      if (fields.accountNumber !== undefined) payload.account_number = fields.accountNumber;
      if (fields.notes !== undefined) payload.notes = fields.notes;
      if (fields.archivedAt !== undefined) payload.archived_at = fields.archivedAt;
      let query = supabase.from('accounts').update(payload).eq('id', accId);
      if (userId) query = query.eq('user_id', userId);
      let { error } = await query;
      if (error && (error.code === '42703' || error.code === 'PGRST204' || String(error.message || '').includes('archived_at'))) {
        delete payload.archived_at;
        let retryQ = supabase.from('accounts').update(payload).eq('id', accId);
        if (userId) retryQ = retryQ.eq('user_id', userId);
        const retry = await retryQ;
        error = retry.error;
      }
      if (error) {
        console.error('Cloud update account error:', error);
        return { success: false, error: error.message, code: error.code };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch updateAccount:', e);
      return { success: false, error: e.message };
    }
  },

  async deleteAccount(accId, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !accId) return { success: false, error: 'Layanan cloud belum aktif.' };
    try {
      let query = supabase.from('accounts').delete().eq('id', accId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) {
        console.error('Cloud delete account error:', error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch deleteAccount:', e);
      return { success: false, error: e.message };
    }
  },

  async deleteAccountWithMode(userId, accId, mode = 'strict', transferToAccountId = null) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(accId)) {
      return { success: false, code: 'OFFLINE', retryable: true, error: 'Layanan cloud belum aktif atau ID tidak valid.' };
    }
    try {
      const { data, error } = await supabase.rpc('rpc_delete_account_with_mode', {
        p_account_id: accId,
        p_mode: mode,
        p_transfer_to_account_id: transferToAccountId || null
      });
      if (error) {
        return this._classifyRpcError(error);
      }
      return { success: true, data };
    } catch (e) {
      return { success: false, code: 'NETWORK_ERROR', retryable: true, error: e.message || 'Gagal terhubung ke cloud.' };
    }
  },

  // TRANSACTIONS (STRICT ATOMIC RPCs — NO silent fallback to non-atomic insert+update)
  _classifyRpcError(error) {
    const code = String(error?.code || '');
    const msg = String(error?.message || 'Gagal sinkronisasi transaksi ke cloud.');
    const isRpcMissing =
      code === 'PGRST202' ||
      code === '42883' ||
      msg.toLowerCase().includes('could not find the function') ||
      msg.toLowerCase().includes('does not exist');
    if (isRpcMissing) {
      return {
        success: false,
        code: 'RPC_MISSING',
        retryable: true,
        error: 'Fungsi RPC atomik belum tersedia di database Supabase. Transaksi disimpan di antrean lokal (pending) sampai migrasi diterapkan.'
      };
    }
    const isNonRetryable = code === '42501' || code === '22023' || code === '23505';
    return {
      success: false,
      code: code || 'RPC_ERROR',
      retryable: !isNonRetryable,
      error: msg
    };
  },

  async createTransactionAtomic(userId, tx) {
    if (!isSupabaseConfigured() || !supabase || !userId) {
      return { success: false, code: 'OFFLINE', retryable: true, error: 'Layanan cloud belum aktif.' };
    }
    if (!tx?.accountId) {
      return { success: false, code: '22023', retryable: false, error: 'Dompet sumber wajib memiliki ID valid.' };
    }
    try {
      const txId = isValidUUID(tx.id) ? tx.id : generateUUID();
      const { data, error } = await supabase.rpc('rpc_create_transaction', {
        p_id: txId,
        p_type: tx.type,
        p_amount: Number(tx.amount),
        p_category: tx.category || 'Lainnya',
        p_account_id: tx.accountId,
        p_to_account_id: tx.type === 'transfer' ? (tx.toAccountId || null) : null,
        p_merchant: tx.merchant || '-',
        p_note: tx.note || '',
        p_icon: tx.icon || '💸',
        p_date: tx.date || getLocalDateString(),
        p_debt_id: tx.debtId || null
      });
      if (error) {
        return this._classifyRpcError(error);
      }
      return { success: true, data };
    } catch (e) {
      return { success: false, code: 'NETWORK_ERROR', retryable: true, error: e.message || 'Gagal terhubung ke cloud.' };
    }
  },

  async updateTransactionAtomic(userId, txId, tx) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(txId)) {
      return { success: false, code: 'OFFLINE', retryable: true, error: 'Layanan cloud belum aktif atau ID tidak valid.' };
    }
    if (!tx?.accountId) {
      return { success: false, code: '22023', retryable: false, error: 'Dompet sumber wajib memiliki ID valid.' };
    }
    try {
      const { data, error } = await supabase.rpc('rpc_update_transaction', {
        p_id: txId,
        p_type: tx.type,
        p_amount: Number(tx.amount),
        p_category: tx.category || 'Lainnya',
        p_account_id: tx.accountId,
        p_to_account_id: tx.type === 'transfer' ? (tx.toAccountId || null) : null,
        p_merchant: tx.merchant || '-',
        p_note: tx.note || '',
        p_icon: tx.icon || '💸',
        p_date: tx.date || getLocalDateString(),
        p_debt_id: tx.debtId || null
      });
      if (error) {
        return this._classifyRpcError(error);
      }
      return { success: true, data };
    } catch (e) {
      return { success: false, code: 'NETWORK_ERROR', retryable: true, error: e.message || 'Gagal terhubung ke cloud.' };
    }
  },

  async deleteTransactionAtomic(userId, txId, rollbackBalance = true) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(txId)) {
      return { success: false, code: 'OFFLINE', retryable: true, error: 'Layanan cloud belum aktif atau ID tidak valid.' };
    }
    try {
      const { data, error } = await supabase.rpc('rpc_delete_transaction', {
        p_id: txId,
        p_rollback_balance: Boolean(rollbackBalance)
      });
      if (error) {
        return this._classifyRpcError(error);
      }
      return { success: true, data };
    } catch (e) {
      return { success: false, code: 'NETWORK_ERROR', retryable: true, error: e.message || 'Gagal terhubung ke cloud.' };
    }
  },

  async resolveTransactionAccount(userId, txId, accountId, toAccountId = null) {
    if (!isSupabaseConfigured() || !supabase || !userId || !isValidUUID(txId)) {
      return { success: false, code: 'OFFLINE', retryable: true, error: 'Layanan cloud belum aktif atau ID tidak valid.' };
    }
    try {
      const { data, error } = await supabase.rpc('rpc_resolve_transaction_account', {
        p_id: txId,
        p_account_id: accountId,
        p_to_account_id: toAccountId || null
      });
      if (error) {
        return this._classifyRpcError(error);
      }
      return { success: true, data };
    } catch (e) {
      return { success: false, code: 'NETWORK_ERROR', retryable: true, error: e.message || 'Gagal terhubung ke cloud.' };
    }
  },

  // TRANSACTIONS (strict atomic wrappers — NEVER fall back to non-atomic insert+update)
  async insertTransaction(userId, tx) {
    return this.createTransactionAtomic(userId, tx);
  },

  async updateTransaction(arg1, arg2, arg3 = [], arg4 = null) {
    let userId = null;
    let txId = null;
    let fields = {};
    if (typeof arg2 === 'string') {
      userId = arg1;
      txId = arg2;
      fields = arg3 || {};
    } else {
      txId = arg1;
      fields = arg2 || {};
      userId = arg4;
    }
    return this.updateTransactionAtomic(userId, txId, fields);
  },

  async deleteTransaction(arg1, arg2 = [], arg3 = []) {
    let txId = null;
    let userId = null;
    if (typeof arg2 === 'string') {
      userId = arg1;
      txId = arg2;
    } else {
      txId = arg1;
      userId = arg3;
    }
    return this.deleteTransactionAtomic(userId, txId, true);
  },

  // BILLS
  async insertBill(userId, bill) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: bill.id,
        user_id: userId,
        name: bill.title || bill.name,
        amount: Number(bill.amount),
        due_date: bill.dueDate || bill.due_date,
        category: bill.category || 'Kost & Rumah',
        is_paid: Boolean(bill.isPaid)
      };
      const { error } = await supabase.from('bills').insert(payload);
      if (error) console.error('Cloud insert bill error:', error);
    } catch (e) {
      console.error('Catch insertBill:', e);
    }
  },

  async updateBill(billId, updates, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !billId) return { success: false, error: 'Layanan cloud belum aktif.' };
    try {
      const payload = {};
      if (updates.title !== undefined || updates.name !== undefined) {
        payload.name = updates.title || updates.name;
      }
      if (updates.amount !== undefined) payload.amount = Number(updates.amount);
      if (updates.dueDate !== undefined) payload.due_date = updates.dueDate;
      if (updates.category !== undefined) payload.category = updates.category;
      if (updates.isPaid !== undefined) payload.is_paid = Boolean(updates.isPaid);
      if (Object.keys(payload).length === 0) return { success: true };

      let query = supabase.from('bills').update(payload).eq('id', billId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) {
        console.error('Cloud update bill error:', error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch updateBill:', e);
      return { success: false, error: e.message };
    }
  },

  async toggleBill(billId, isPaid, meta = null, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !billId) return { success: false, error: 'Layanan cloud belum aktif.' };
    try {
      const basePayload = { is_paid: Boolean(isPaid) };
      const fullPayload = meta
        ? {
            ...basePayload,
            paid_at: meta.paidAt ?? null,
            paid_account_id: meta.paidAccountId ?? null,
            paid_account_name: meta.paidAccountName ?? null,
            paid_amount: meta.paidAmount !== null && meta.paidAmount !== undefined ? Number(meta.paidAmount) : null,
            paid_transaction_id: meta.paidTransactionId ?? null
          }
        : (isPaid
            ? basePayload
            : {
                ...basePayload,
                paid_at: null,
                paid_account_id: null,
                paid_account_name: null,
                paid_amount: null,
                paid_transaction_id: null
              });

      let query = supabase.from('bills').update(fullPayload).eq('id', billId);
      if (userId) query = query.eq('user_id', userId);
      let { error } = await query;
      if (error && (error.code === '42703' || error.code === 'PGRST204' || String(error.message || '').includes('paid_'))) {
        let retryQuery = supabase.from('bills').update(basePayload).eq('id', billId);
        if (userId) retryQuery = retryQuery.eq('user_id', userId);
        const retry = await retryQuery;
        error = retry.error;
      }
      if (error) {
        console.error('Cloud toggle bill error:', error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch toggleBill:', e);
      return { success: false, error: e.message };
    }
  },

  async deleteBill(billId, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !billId) return { success: false, error: 'Layanan cloud belum aktif.' };
    try {
      let query = supabase.from('bills').delete().eq('id', billId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) {
        console.error('Cloud delete bill error:', error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch deleteBill:', e);
      return { success: false, error: e.message };
    }
  },

  // SAVINGS TARGETS
  async insertTarget(userId, target) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: target.id,
        user_id: userId,
        title: target.title,
        target_amount: Number(target.targetAmount),
        current_amount: Number(target.currentAmount || 0),
        deadline: target.deadline || null,
        category: target.category || 'Pendidikan',
        icon: target.icon || '🎯'
      };
      const { error } = await supabase.from('savings_targets').insert(payload);
      if (error) console.error('Cloud insert target error:', error);
    } catch (e) {
      console.error('Catch insertTarget:', e);
    }
  },

  async updateTargetAmount(targetId, currentAmount, history = undefined) {
    if (!isSupabaseConfigured() || !supabase || !targetId) return;
    try {
      const basePayload = { current_amount: Number(currentAmount) };
      const fullPayload = Array.isArray(history) ? { ...basePayload, history } : basePayload;
      let { error } = await supabase.from('savings_targets').update(fullPayload).eq('id', targetId);
      if (error && (error.code === '42703' || error.code === 'PGRST204' || String(error.message || '').includes('history'))) {
        const retry = await supabase.from('savings_targets').update(basePayload).eq('id', targetId);
        error = retry.error;
      }
      if (error) console.error('Cloud update target error:', error);
    } catch (e) {
      console.error('Catch updateTargetAmount:', e);
    }
  },

  async deleteTarget(targetId) {
    if (!isSupabaseConfigured() || !supabase || !targetId) return;
    try {
      const { error } = await supabase.from('savings_targets').delete().eq('id', targetId);
      if (error) console.error('Cloud delete target error:', error);
    } catch (e) {
      console.error('Catch deleteTarget:', e);
    }
  },

  // FUEL TRACKER
  async insertFuelLog(userId, log) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        id: log.id,
        user_id: userId,
        date: log.date || getLocalDateString(),
        fuel_type: log.fuelType,
        amount: Number(log.amount),
        liters: Number(log.liters),
        price_per_liter: Number(log.pricePerLiter),
        station: log.station || '',
        odometer: log.odometer !== null && log.odometer !== undefined ? Number(log.odometer) : null,
        tank_level: log.tankLevel !== null && log.tankLevel !== undefined ? Number(log.tankLevel) : 100,
        note: log.note || ''
      };
      if (log.transactionId) payload.transaction_id = log.transactionId;
      if (log.accountId) payload.account_id = log.accountId;
      if (log.accountName) payload.account_name = log.accountName;

      let { error } = await supabase.from('fuel_logs').insert(payload);
      if (error && (error.code === 'PGRST204' || error.message?.includes('column'))) {
        delete payload.transaction_id;
        delete payload.account_id;
        delete payload.account_name;
        const retryRes = await supabase.from('fuel_logs').insert(payload);
        error = retryRes.error;
      }
      if (error) console.error('Cloud insert fuel log error:', error);
    } catch (e) {
      console.error('Catch insertFuelLog:', e);
    }
  },

  async updateFuelLog(userId, logId, log) {
    if (!isSupabaseConfigured() || !supabase || !logId) return;
    try {
      const payload = {};
      if (log.date !== undefined) payload.date = log.date;
      if (log.fuelType !== undefined) payload.fuel_type = log.fuelType;
      if (log.amount !== undefined) payload.amount = Number(log.amount);
      if (log.liters !== undefined) payload.liters = Number(log.liters);
      if (log.pricePerLiter !== undefined) payload.price_per_liter = Number(log.pricePerLiter);
      if (log.station !== undefined) payload.station = log.station || '';
      if (log.odometer !== undefined) payload.odometer = log.odometer !== null && log.odometer !== '' ? Number(log.odometer) : null;
      if (log.tankLevel !== undefined) payload.tank_level = log.tankLevel !== null && log.tankLevel !== '' ? Number(log.tankLevel) : 100;
      if (log.note !== undefined) payload.note = log.note || '';
      if (log.transactionId !== undefined) payload.transaction_id = log.transactionId;
      if (log.accountId !== undefined) payload.account_id = log.accountId;
      if (log.accountName !== undefined) payload.account_name = log.accountName;

      let query = supabase.from('fuel_logs').update(payload).eq('id', logId);
      if (userId) {
        query = query.eq('user_id', userId);
      }
      let { data: updatedRows, error } = await query.select();
      if (error && (error.code === 'PGRST204' || error.message?.includes('column'))) {
        delete payload.transaction_id;
        delete payload.account_id;
        delete payload.account_name;
        let retryQuery = supabase.from('fuel_logs').update(payload).eq('id', logId);
        if (userId) retryQuery = retryQuery.eq('user_id', userId);
        const retryRes = await retryQuery.select();
        updatedRows = retryRes.data;
        error = retryRes.error;
      }

      if (error) {
        console.error('Cloud update fuel log error:', error);
      } else if ((!updatedRows || updatedRows.length === 0) && userId) {
        // Fallback: If record does not exist yet in cloud (e.g. created offline), insert it now
        const insertPayload = {
          id: logId,
          user_id: userId,
          date: log.date || getLocalDateString(),
          fuel_type: log.fuelType || 'pertalite',
          amount: Number(log.amount) || 0,
          liters: Number(log.liters) || 0,
          price_per_liter: Number(log.pricePerLiter) || 10000,
          station: log.station || '',
          odometer: (log.odometer !== null && log.odometer !== undefined && log.odometer !== '' && Number.isFinite(Number(log.odometer)))
            ? Number(log.odometer)
            : null,
          tank_level: (log.tankLevel !== null && log.tankLevel !== undefined && log.tankLevel !== '' && Number.isFinite(Number(log.tankLevel)))
            ? Number(log.tankLevel)
            : 100,
          note: log.note || '',
          account_name: log.accountName || null,
          transaction_id: log.transactionId || null
        };
        let { error: insErr } = await supabase.from('fuel_logs').insert(insertPayload);
        if (insErr && insErr.message && (insErr.message.includes('transaction_id') || insErr.message.includes('account_name'))) {
          delete insertPayload.transaction_id;
          delete insertPayload.account_name;
          await supabase.from('fuel_logs').insert(insertPayload);
        }
      }
    } catch (e) {
      console.error('Catch updateFuelLog:', e);
    }
  },

  async deleteFuelLog(logId) {
    if (!isSupabaseConfigured() || !supabase || !logId) return;
    try {
      const { error } = await supabase.from('fuel_logs').delete().eq('id', logId);
      if (error) console.error('Cloud delete fuel log error:', error);
    } catch (e) {
      console.error('Catch deleteFuelLog:', e);
    }
  },

  async upsertFuelSettings(userId, settings) {
    if (!isSupabaseConfigured() || !supabase || !userId) return;
    try {
      const payload = {
        user_id: userId,
        motor_name: settings.motorName || 'Motor Saya',
        motor_type: settings.motorType || 'Matic',
        tank_capacity: Number(settings.tankCapacity) || 4.2,
        current_tank_level: (
          settings.currentTankLevel !== null &&
          settings.currentTankLevel !== undefined &&
          settings.currentTankLevel !== '' &&
          Number.isFinite(Number(settings.currentTankLevel))
        )
          ? Number(settings.currentTankLevel)
          : 50,
        current_odometer: Number(settings.currentOdometer) || 0,
        province_slug: settings.provinceSlug || 'jawa-timur',
        province_name: settings.provinceName || 'Jawa Timur',
        last_price_sync: settings.lastPriceSync || null,
        fuel_prices: settings.fuelPrices,
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase.from('fuel_settings').upsert(payload, { onConflict: 'user_id' });
      if (error) console.error('Cloud upsert fuel settings error:', error);
    } catch (e) {
      console.error('Catch upsertFuelSettings:', e);
    }
  },

  // UTANG & PIUTANG (DEBTS)
  async insertDebt(userId, debt) {
    if (!isSupabaseConfigured() || !supabase || !userId || !debt) {
      return { success: false, error: 'Layanan cloud belum aktif.' };
    }
    try {
      const validId = isValidUUID(debt.id) ? debt.id : generateUUID();
      const payload = {
        id: validId,
        user_id: userId,
        type: debt.type,
        affects_balance: Boolean(debt.affectsBalance),
        person_name: debt.personName,
        person_avatar: debt.personAvatar || (debt.type === 'receivable' ? '🧑' : '🤝'),
        description: debt.description || '',
        total_amount: Number(debt.totalAmount || debt.amount || 0),
        remaining_amount: Number(debt.remainingAmount ?? debt.totalAmount ?? 0),
        account_id: debt.accountId || null,
        account_name: debt.accountName || null,
        created_date: debt.createdDate || getLocalDateString(),
        due_date: debt.dueDate || null,
        status: debt.status || 'active',
        settled_date: debt.settledDate || null,
        payments: Array.isArray(debt.payments) ? debt.payments : []
      };
      const { error } = await supabase.from('debts').insert(payload);
      if (error) {
        console.error('Cloud insert debt error:', error);
        return { success: false, error: error.message };
      }
      return { success: true, id: validId };
    } catch (e) {
      console.error('Catch insertDebt:', e);
      return { success: false, error: e.message };
    }
  },

  async updateDebt(debtId, fields, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !debtId || !isValidUUID(debtId)) {
      return { success: false, error: 'ID catatan tidak valid.' };
    }
    try {
      const payload = {
        updated_at: new Date().toISOString()
      };
      if (fields.personName !== undefined) payload.person_name = fields.personName;
      if (fields.personAvatar !== undefined) payload.person_avatar = fields.personAvatar;
      if (fields.description !== undefined) payload.description = fields.description;
      if (fields.totalAmount !== undefined) payload.total_amount = Number(fields.totalAmount);
      if (fields.remainingAmount !== undefined) payload.remaining_amount = Number(fields.remainingAmount);
      if (fields.accountId !== undefined) payload.account_id = fields.accountId || null;
      if (fields.accountName !== undefined) payload.account_name = fields.accountName;
      if (fields.dueDate !== undefined) payload.due_date = fields.dueDate || null;
      if (fields.status !== undefined) payload.status = fields.status;
      if (fields.settledDate !== undefined) payload.settled_date = fields.settledDate || null;
      if (fields.payments !== undefined) payload.payments = Array.isArray(fields.payments) ? fields.payments : [];

      let query = supabase.from('debts').update(payload).eq('id', debtId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) {
        console.error('Cloud update debt error:', error);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (e) {
      console.error('Catch updateDebt:', e);
      return { success: false, error: e.message };
    }
  },

  async deleteDebt(debtId, userId = null, updatedAccounts = []) {
    if (!isSupabaseConfigured() || !supabase || !debtId) {
      return { success: false, error: 'Layanan cloud belum aktif.' };
    }
    try {
      if (!isValidUUID(debtId)) {
        return { success: true, localOnly: true };
      }

      // 1. Explicitly delete any linked transactions (also backed by ON DELETE CASCADE in db)
      let txQuery = supabase.from('transactions').delete().eq('debt_id', debtId);
      if (userId) txQuery = txQuery.eq('user_id', userId);
      const { error: txError } = await txQuery;
      if (txError) {
        console.error('Cloud delete linked debt transactions error:', txError);
        return { success: false, error: txError.message };
      }

      // 2. Delete the debt record and confirm execution
      let query = supabase.from('debts').delete().eq('id', debtId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query.select('id');
      if (error) {
        console.error('Cloud delete debt error:', error);
        return { success: false, error: error.message };
      }

      // 3. Update ONLY affected account balances if provided
      if (updatedAccounts && updatedAccounts.length > 0) {
        for (const acc of updatedAccounts) {
          const accIsUUID = isValidUUID(acc.id);
          if (accIsUUID) {
            let accQuery = supabase.from('accounts').update({ balance: Number(acc.balance) }).eq('id', acc.id);
            if (userId) accQuery = accQuery.eq('user_id', userId);
            const { error: accErr } = await accQuery;
            if (accErr) {
              console.error('Cloud balance update error (deleteDebt):', accErr);
              return { success: false, error: accErr.message };
            }
          }
        }
      }

      return { success: true };
    } catch (e) {
      console.error('Catch deleteDebt:', e);
      return { success: false, error: e.message };
    }
  },

  // SEHATKU: RIWAYAT KUNJUNGAN DOKTER (DOCTOR VISITS)
  async insertDoctorVisit(userId, visit) {
    if (!isSupabaseConfigured() || !supabase || !userId || !visit) return;
    try {
      const payload = {
        id: visit.id,
        user_id: userId,
        visit_date: visit.visitDate || getLocalDateString(),
        doctor_name: visit.doctorName || '',
        facility_name: visit.facilityName || '',
        specialty: visit.specialty || '',
        diagnosis: visit.diagnosis || '',
        notes: visit.notes || '',
        cost: Number(visit.cost) || 0,
        account_id: visit.accountId || null,
        account_name: visit.accountName || null,
        transaction_id: visit.transactionId || null,
        next_visit_date: visit.nextVisitDate || null
      };
      const { error } = await supabase.from('doctor_visits').insert(payload);
      if (error) console.error('Cloud insert doctor visit error:', error);
    } catch (e) {
      console.error('Catch insertDoctorVisit:', e);
    }
  },

  async updateDoctorVisit(visitId, fields, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !visitId) return;
    try {
      const payload = {
        updated_at: new Date().toISOString()
      };
      if (fields.visitDate !== undefined) payload.visit_date = fields.visitDate;
      if (fields.doctorName !== undefined) payload.doctor_name = fields.doctorName;
      if (fields.facilityName !== undefined) payload.facility_name = fields.facilityName;
      if (fields.specialty !== undefined) payload.specialty = fields.specialty;
      if (fields.diagnosis !== undefined) payload.diagnosis = fields.diagnosis;
      if (fields.notes !== undefined) payload.notes = fields.notes;
      if (fields.cost !== undefined) payload.cost = Number(fields.cost) || 0;
      if (fields.accountId !== undefined) payload.account_id = fields.accountId || null;
      if (fields.accountName !== undefined) payload.account_name = fields.accountName || null;
      if (fields.transactionId !== undefined) payload.transaction_id = fields.transactionId || null;
      if (fields.nextVisitDate !== undefined) payload.next_visit_date = fields.nextVisitDate || null;

      let query = supabase.from('doctor_visits').update(payload).eq('id', visitId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) console.error('Cloud update doctor visit error:', error);
    } catch (e) {
      console.error('Catch updateDoctorVisit:', e);
    }
  },

  async deleteDoctorVisit(visitId, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !visitId) return;
    try {
      let query = supabase.from('doctor_visits').delete().eq('id', visitId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) console.error('Cloud delete doctor visit error:', error);
    } catch (e) {
      console.error('Catch deleteDoctorVisit:', e);
    }
  },

  // SEHATKU: OBAT & JADWAL MINUM (MEDICATIONS)
  async insertMedication(userId, med) {
    if (!isSupabaseConfigured() || !supabase || !userId || !med) return;
    try {
      const payload = {
        id: med.id,
        user_id: userId,
        name: med.name,
        dosage: med.dosage || '',
        form: med.form || 'tablet',
        instructions: med.instructions || '',
        schedule_times: Array.isArray(med.scheduleTimes) ? med.scheduleTimes : [],
        start_date: med.startDate || getLocalDateString(),
        end_date: med.endDate || null,
        stock_remaining: med.stockRemaining !== null && med.stockRemaining !== undefined ? Number(med.stockRemaining) : null,
        status: med.status || 'active',
        dose_logs: Array.isArray(med.doseLogs) ? med.doseLogs : [],
        doctor_visit_id: med.doctorVisitId || null,
        cost: Number(med.cost) || 0,
        account_id: med.accountId || null,
        account_name: med.accountName || null,
        transaction_id: med.transactionId || null
      };
      const { error } = await supabase.from('medications').insert(payload);
      if (error) console.error('Cloud insert medication error:', error);
    } catch (e) {
      console.error('Catch insertMedication:', e);
    }
  },

  async updateMedication(medId, fields, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !medId) return;
    try {
      const payload = {
        updated_at: new Date().toISOString()
      };
      if (fields.name !== undefined) payload.name = fields.name;
      if (fields.dosage !== undefined) payload.dosage = fields.dosage;
      if (fields.form !== undefined) payload.form = fields.form;
      if (fields.instructions !== undefined) payload.instructions = fields.instructions;
      if (fields.scheduleTimes !== undefined) payload.schedule_times = Array.isArray(fields.scheduleTimes) ? fields.scheduleTimes : [];
      if (fields.startDate !== undefined) payload.start_date = fields.startDate;
      if (fields.endDate !== undefined) payload.end_date = fields.endDate || null;
      if (fields.stockRemaining !== undefined) payload.stock_remaining = fields.stockRemaining !== null && fields.stockRemaining !== undefined ? Number(fields.stockRemaining) : null;
      if (fields.status !== undefined) payload.status = fields.status;
      if (fields.doseLogs !== undefined) payload.dose_logs = Array.isArray(fields.doseLogs) ? fields.doseLogs : [];
      if (fields.doctorVisitId !== undefined) payload.doctor_visit_id = fields.doctorVisitId || null;
      if (fields.cost !== undefined) payload.cost = Number(fields.cost) || 0;
      if (fields.accountId !== undefined) payload.account_id = fields.accountId || null;
      if (fields.accountName !== undefined) payload.account_name = fields.accountName || null;
      if (fields.transactionId !== undefined) payload.transaction_id = fields.transactionId || null;

      let query = supabase.from('medications').update(payload).eq('id', medId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) console.error('Cloud update medication error:', error);
    } catch (e) {
      console.error('Catch updateMedication:', e);
    }
  },

  async deleteMedication(medId, userId = null) {
    if (!isSupabaseConfigured() || !supabase || !medId) return;
    try {
      let query = supabase.from('medications').delete().eq('id', medId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error) console.error('Cloud delete medication error:', error);
    } catch (e) {
      console.error('Catch deleteMedication:', e);
    }
  },

  // =========================================================================
  // SEHATKU: WELLNESS (AIR, TIDUR, BMI, MOOD + V2 HABITS, GEJALA, BREATHING)
  // =========================================================================
  async syncUserWellness(userId, wellnessData) {
    if (!isSupabaseConfigured() || !supabase || !userId || !wellnessData) return;
    if (!this._wellnessSyncQueue) this._wellnessSyncQueue = new Map();
    const prevChain = this._wellnessSyncQueue.get(userId) || Promise.resolve();
    const runTask = async () => {
      try {
        const basePayload = {
          user_id: userId,
          water_intake_target: Number(wellnessData.waterIntakeTarget) || 2000,
          water_intake_logs: Array.isArray(wellnessData.waterIntakeLogs) ? wellnessData.waterIntakeLogs : [],
          sleep_logs: Array.isArray(wellnessData.sleepLogs) ? wellnessData.sleepLogs : [],
          bmi_logs: Array.isArray(wellnessData.bmiLogs) ? wellnessData.bmiLogs : [],
          mood_logs: Array.isArray(wellnessData.moodLogs) ? wellnessData.moodLogs : [],
          updated_at: new Date().toISOString()
        };

        const v2Payload = {
          ...basePayload,
          daily_habits: Array.isArray(wellnessData.dailyHabits) ? wellnessData.dailyHabits : [],
          habit_logs: Array.isArray(wellnessData.habitLogs) ? wellnessData.habitLogs : [],
          symptom_logs: Array.isArray(wellnessData.symptomLogs) ? wellnessData.symptomLogs : [],
          focus_breath_logs: Array.isArray(wellnessData.focusBreathLogs) ? wellnessData.focusBreathLogs : [],
          wellness_preferences: (wellnessData.wellnessPreferences && typeof wellnessData.wellnessPreferences === 'object')
            ? wellnessData.wellnessPreferences
            : {}
        };

        const { error } = await supabase
          .from('user_wellness')
          .upsert(v2Payload, { onConflict: 'user_id' });

        if (error) {
          const msg = String(error.message || '');
          const code = String(error.code || '');
          if (code === '42703' || code === 'PGRST204' || msg.includes('column') || msg.includes('schema cache')) {
            const { error: fallbackErr } = await supabase
              .from('user_wellness')
              .upsert(basePayload, { onConflict: 'user_id' });
            if (fallbackErr) {
              console.warn('Supabase syncUserWellness fallback error:', fallbackErr);
            }
          } else {
            console.warn('Supabase syncUserWellness error:', error);
          }
        }
      } catch (e) {
        console.warn('Catch syncUserWellness:', e);
      }
    };
    const nextChain = prevChain.then(runTask, runTask);
    this._wellnessSyncQueue.set(userId, nextChain);
    return nextChain;
  },

  // =========================================================================
  // SERVIS & GANTI OLI (MAINTENANCE SCHEDULES & LOGS)
  // =========================================================================
  async upsertMaintenanceSchedule(userId, schedule) {
    if (!isSupabaseConfigured() || !supabase || !userId || !schedule?.componentKey) return;
    try {
      const payload = {
        user_id: userId,
        component_key: schedule.componentKey,
        label: schedule.label || schedule.componentKey,
        category: schedule.category || 'fluid',
        interval_km: Number(schedule.intervalKm) || 0,
        interval_months: Number(schedule.intervalMonths) || 0,
        last_service_km: schedule.lastServiceKm !== null && schedule.lastServiceKm !== undefined && schedule.lastServiceKm !== ''
          ? Number(schedule.lastServiceKm)
          : null,
        last_service_date: schedule.lastServiceDate || null,
        last_brand: schedule.lastBrand || '',
        estimated_cost: Number(schedule.estimatedCost) || 0,
        tip: schedule.tip || '',
        is_active: schedule.isActive !== false,
        is_custom: Boolean(schedule.isCustom),
        updated_at: new Date().toISOString()
      };
      if (schedule.id) payload.id = schedule.id;

      const { error } = await supabase
        .from('maintenance_schedules')
        .upsert(payload, { onConflict: 'user_id,component_key' });
      if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
        console.warn('Cloud upsert maintenance schedule error:', error);
      }
    } catch (e) {
      console.warn('Catch upsertMaintenanceSchedule:', e);
    }
  },

  async deleteMaintenanceSchedule(userId, componentKey) {
    if (!isSupabaseConfigured() || !supabase || !userId || !componentKey) return;
    try {
      const { error } = await supabase
        .from('maintenance_schedules')
        .delete()
        .eq('user_id', userId)
        .eq('component_key', componentKey);
      if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
        console.warn('Cloud delete maintenance schedule error:', error);
      }
    } catch (e) {
      console.warn('Catch deleteMaintenanceSchedule:', e);
    }
  },

  async insertMaintenanceLog(userId, log) {
    if (!isSupabaseConfigured() || !supabase || !userId || !log?.id) return;
    try {
      const payload = {
        id: log.id,
        user_id: userId,
        date: log.date || getLocalDateString(),
        odometer: log.odometer !== null && log.odometer !== undefined && log.odometer !== ''
          ? Number(log.odometer)
          : null,
        items: Array.isArray(log.items) ? log.items : [],
        total_cost: Number(log.totalCost) || 0,
        workshop_name: log.workshopName || '',
        oil_brand: log.oilBrand || '',
        note: log.note || '',
        account_id: log.accountId || null,
        account_name: log.accountName || null,
        transaction_id: log.transactionId || null
      };
      const { error } = await supabase.from('maintenance_logs').insert(payload);
      if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
        console.warn('Cloud insert maintenance log error:', error);
      }
    } catch (e) {
      console.warn('Catch insertMaintenanceLog:', e);
    }
  },

  async updateMaintenanceLog(userId, logId, log) {
    if (!isSupabaseConfigured() || !supabase || !logId) return;
    try {
      const payload = {
        updated_at: new Date().toISOString()
      };
      if (log.date !== undefined) payload.date = log.date;
      if (log.odometer !== undefined) {
        payload.odometer = log.odometer !== null && log.odometer !== '' ? Number(log.odometer) : null;
      }
      if (log.items !== undefined) payload.items = Array.isArray(log.items) ? log.items : [];
      if (log.totalCost !== undefined) payload.total_cost = Number(log.totalCost) || 0;
      if (log.workshopName !== undefined) payload.workshop_name = log.workshopName || '';
      if (log.oilBrand !== undefined) payload.oil_brand = log.oilBrand || '';
      if (log.note !== undefined) payload.note = log.note || '';
      if (log.accountId !== undefined) payload.account_id = log.accountId || null;
      if (log.accountName !== undefined) payload.account_name = log.accountName || null;
      if (log.transactionId !== undefined) payload.transaction_id = log.transactionId || null;

      let query = supabase.from('maintenance_logs').update(payload).eq('id', logId);
      if (userId) query = query.eq('user_id', userId);
      const { data: updatedRows, error } = await query.select();
      if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
        console.warn('Cloud update maintenance log error:', error);
      } else if ((!updatedRows || updatedRows.length === 0) && userId) {
        await this.insertMaintenanceLog(userId, { ...log, id: logId });
      }
    } catch (e) {
      console.warn('Catch updateMaintenanceLog:', e);
    }
  },

  async deleteMaintenanceLog(userId, logId) {
    if (!isSupabaseConfigured() || !supabase || !logId) return;
    try {
      let query = supabase.from('maintenance_logs').delete().eq('id', logId);
      if (userId) query = query.eq('user_id', userId);
      const { error } = await query;
      if (error && error.code !== '42P01' && error.code !== 'PGRST205') {
        console.warn('Cloud delete maintenance log error:', error);
      }
    } catch (e) {
      console.warn('Catch deleteMaintenanceLog:', e);
    }
  },

  // ACCOUNT DELETION (via server-side Edge Function — NO service_role in frontend)
  async deleteOwnAccount({ confirmText = 'HAPUS' } = {}) {
    if (!isSupabaseConfigured() || !supabase) {
      return { success: false, error: 'Layanan cloud belum aktif.' };
    }
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', {
        body: { confirmText }
      });
      if (error) {
        const msg = String(error.message || '');
        const ctx = error.context;
        const status = typeof ctx?.status === 'number' ? ctx.status : error.status;
        let payload = null;
        if (ctx && typeof ctx.json === 'function') {
          try {
            const reader = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
            payload = await reader.json();
          } catch {
            // Non-JSON error body
          }
        }
        const serverError = String(payload?.error || payload?.message || payload?.msg || '').trim();
        const serverCode = String(payload?.code || '').trim();
        const isFetchError =
          error.name === 'FunctionsFetchError' ||
          msg.toLowerCase().includes('failed to send a request');
        const isNotDeployed =
          status === 404 ||
          serverCode === 'NOT_FOUND' ||
          msg.toLowerCase().includes('not found') ||
          serverError.toLowerCase().includes('not found');
        if (isNotDeployed) {
          return {
            success: false,
            code: 'FUNCTION_UNAVAILABLE',
            error: 'Fitur hapus akun otomatis belum aktif di server cloud. Silakan ajukan penghapusan akun ke admin@mykuliahlife.web.id (diproses maksimal 3×24 jam).'
          };
        }
        if (isFetchError) {
          return {
            success: false,
            code: 'NETWORK_ERROR',
            error: 'Tidak dapat menghubungi layanan hapus akun. Silakan coba lagi atau hubungi admin@mykuliahlife.web.id.'
          };
        }
        const isGenericSdkMsg = msg.toLowerCase().includes('non-2xx status code');
        return {
          success: false,
          code: serverCode || 'DELETE_FAILED',
          error: serverError || (!isGenericSdkMsg ? msg : '') || 'Gagal menghapus akun cloud.'
        };
      }
      if (data?.error) {
        return { success: false, code: data.code || 'DELETE_FAILED', error: data.error };
      }
      return { success: true, data };
    } catch (e) {
      return {
        success: false,
        code: 'NETWORK_ERROR',
        error: 'Tidak dapat menghubungi layanan hapus akun. Silakan coba lagi atau hubungi admin@mykuliahlife.web.id.'
      };
    }
  }
};
