"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

const API_URL =
  process.env.BACKEND_API_URL || "https://hris.maitreyawirads.dpdns.org";
// process.env.BACKEND_API_URL || "http://localhost:3434";

async function getAuthToken() {
  const cookieStore = await cookies();
  let token = cookieStore.get("access_token")?.value;

  if (!token) {
    token = cookieStore.get("token")?.value;
  }

  return token;
}

/**
 * Helper untuk menyusun Headers yang aman
 */
async function getHeaders() {
  const token = await getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  } else {
    console.warn("⚠️ PERINGATAN: access_token tidak ditemukan di cookies!");
  }

  return headers;
}

/**
 * Fungsi bantuan untuk membersihkan `dayName` dari array details
 * sebelum dikirim ke backend.
 */
function sanitizeDetails(details: any[]) {
  return details.map(({ dayName, ...rest }) => rest);
}

// ============================================================================
// 1. Ambil Semua Template Shift
// ============================================================================
export async function getAllShifts() {
  try {
    const headers = await getHeaders();
    const url = `${API_URL}/shifts`;

    const res = await fetch(url, {
      cache: "no-store",
      headers,
    });

    if (!res.ok) {
      return {
        success: false,
        error: `Backend merespons dengan status ${res.status}`,
      };
    }

    const data = await res.json();
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal mengambil data jadwal",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 2. Buat Template Shift Baru
// ============================================================================
export async function createShift(payload: any) {
  try {
    const sanitizedPayload = {
      ...payload,
      details: sanitizeDetails(payload.details),
    };
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/shifts`, {
      method: "POST",
      headers,
      body: JSON.stringify(sanitizedPayload),
    });
    const data = await res.json();
    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ============================================================================
// 3. Update Template Shift
// ============================================================================
export async function updateShift(id: string, payload: any) {
  try {
    const sanitizedPayload = {
      ...payload,
      details: sanitizeDetails(payload.details),
    };
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/shifts/${id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(sanitizedPayload),
    });
    const data = await res.json();

    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal memperbarui jadwal.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 4. Hapus Template Shift
// ============================================================================
export async function deleteShift(id: string) {
  try {
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/shifts/${id}`, {
      method: "DELETE",
      headers,
    });
    const data = await res.json();

    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal menghapus jadwal.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 5. Ambil Data Pegawai & Divisi untuk Modal Assign
// ============================================================================
export async function getEmployeesForAssign() {
  try {
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/shifts/employees`, {
      cache: "no-store",
      headers,
    });
    const data = await res.json();
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal mengambil data pegawai",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 6. Batch Assign Pegawai ke Shift
// ============================================================================
export async function batchAssignShift(
  userIds: string[],
  shiftId: string,
  effectiveDate: string,
  endDate?: string | null,
  applyToAllNonGuru?: boolean,
) {
  try {
    const headers = await getHeaders();

    const payload: {
      userIds: string[];
      shiftId: string;
      effectiveDate: string;
      endDate?: string;
      applyToAllNonGuru?: boolean;
    } = {
      userIds,
      shiftId,
      effectiveDate,
    };

    const trimmedEndDate = endDate?.trim();
    if (trimmedEndDate) {
      payload.endDate = trimmedEndDate;
    }

    if (applyToAllNonGuru) {
      payload.applyToAllNonGuru = true;
    }

    const res = await fetch(`${API_URL}/shifts/assign`, {
      method: "POST",
      headers,
      // Sertakan effectiveDate serta field opsional (endDate & applyToAllNonGuru) bila diisi/aktif
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[Backend Error ${res.status}]:`, errorText);

      let errorMessage = `Gagal menyimpan (Status ${res.status})`;
      try {
        const errJson = JSON.parse(errorText);
        errorMessage = Array.isArray(errJson.message)
          ? errJson.message.join(", ")
          : errJson.message || errJson.error || errorMessage;
      } catch (e) {}

      return { success: false, error: errorMessage };
    }

    const data = await res.json();

    if (data.success) {
      revalidatePath("/admin/pengaturan-jadwal");
    }

    return {
      success: true,
      message: data.message || "Berhasil menyimpan data",
      updatedCount: data.updatedCount,
    };
  } catch (error: any) {
    console.error("Action Exception:", error);
    return {
      success: false,
      error: "Sistem gagal menghubungi server backend.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 7. Ambil Semua Hari Kerja Khusus (Special Work Dates)
// ============================================================================
export async function getSpecialWorkDates() {
  try {
    const headers = await getHeaders();
    // Sesuaikan URL endpoint backend Anda, misal: /special-work-dates
    const res = await fetch(`${API_URL}/special-work-dates`, {
      cache: "no-store",
      headers,
    });
    const data = await res.json();
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal mengambil data hari kerja khusus.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 8. Buat Hari Kerja Khusus Baru
// ============================================================================
export async function createSpecialWorkDate(payload: any) {
  try {
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/special-work-dates`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal membuat hari kerja khusus.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 9. Update Hari Kerja Khusus
// ============================================================================
export async function updateSpecialWorkDate(id: string, payload: any) {
  try {
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/special-work-dates/${id}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal memperbarui hari kerja khusus.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 10. Hapus Hari Kerja Khusus
// ============================================================================
export async function deleteSpecialWorkDate(id: string) {
  try {
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/special-work-dates/${id}`, {
      method: "DELETE",
      headers,
    });
    const data = await res.json();

    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal menghapus hari kerja khusus.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 11. Assign Pegawai ke Hari Kerja Khusus
// ============================================================================
export async function assignEmployeesToSpecialDate(
  specialDateId: string,
  userIds: string[],
) {
  try {
    const headers = await getHeaders();
    const res = await fetch(`${API_URL}/special-work-dates/assign`, {
      method: "POST",
      headers,
      body: JSON.stringify({ specialDateId, userIds }),
    });
    const data = await res.json();

    if (data.success) revalidatePath("/admin/pengaturan-jadwal");
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal menyimpan penugasan hari kerja khusus.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 12. Ambil Detail Penugasan Pegawai di Hari Kerja Khusus
// ============================================================================
export async function getAssignedSpecialDateEmployees(specialDateId: string) {
  try {
    const headers = await getHeaders();

    // Asumsi: Backend Anda memiliki endpoint GET /special-work-dates/{id}
    // yang mengembalikan detail agenda beserta relasi pegawainya
    const res = await fetch(`${API_URL}/special-work-dates/${specialDateId}`, {
      cache: "no-store",
      headers,
    });

    const data = await res.json();
    return data;
  } catch (error: any) {
    return {
      success: false,
      error: "Gagal mengambil detail hari kerja khusus.",
      errorDetail: error.message,
    };
  }
}

// ============================================================================
// 13. Custom Assign Pegawai ke Jadwal Khusus
// ============================================================================
export async function customShiftAssignment(payload: {
  userIds: string[];
  details: {
    dayOfWeek: number;
    checkIn?: string | null;
    checkOut?: string | null;
    dayName?: string;
  }[];
  isFlexible: boolean;
  effectiveDate: string;
  endDate?: string | null;
  applyToAllNonGuru?: boolean;
}) {
  try {
    const headers = await getHeaders();

    const sanitizedDetails = sanitizeDetails(payload.details).map((d) => ({
      ...d,
      checkIn:
        typeof d.checkIn === "string"
          ? d.checkIn.trim() || null
          : (d.checkIn ?? null),
      checkOut:
        typeof d.checkOut === "string"
          ? d.checkOut.trim() || null
          : (d.checkOut ?? null),
    }));

    const sanitizedPayload: {
      userIds: string[];
      details: typeof sanitizedDetails;
      isFlexible: boolean;
      effectiveDate: string;
      endDate?: string;
      applyToAllNonGuru?: boolean;
    } = {
      userIds: payload.userIds,
      details: sanitizedDetails,
      isFlexible: payload.isFlexible,
      effectiveDate: payload.effectiveDate,
    };

    const trimmedEndDate = payload.endDate?.trim();
    if (trimmedEndDate) {
      sanitizedPayload.endDate = trimmedEndDate;
    }

    if (payload.applyToAllNonGuru) {
      sanitizedPayload.applyToAllNonGuru = true;
    }

    const res = await fetch(`${API_URL}/shifts/assign-custom`, {
      method: "POST",
      headers,
      body: JSON.stringify(sanitizedPayload),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[Backend Error ${res.status}]:`, errorText);

      let errorMessage = `Gagal menyimpan jadwal khusus (Status ${res.status})`;
      try {
        const errJson = JSON.parse(errorText);
        // Tangkap pesan error berwujud array (umumnya dari class-validator NestJS)
        errorMessage = Array.isArray(errJson.message)
          ? errJson.message.join(", ")
          : errJson.message || errJson.error || errorMessage;
      } catch (e) {
        // Biarkan pesan default jika respon bukan JSON
      }

      return { success: false, error: errorMessage };
    }

    const data = await res.json();
    revalidatePath("/admin/pengaturan-jadwal");

    return {
      success: true,
      message: data.message || "Berhasil menyimpan penugasan jadwal khusus.",
      data: data,
    };
  } catch (error: any) {
    console.error("Custom Assign Exception:", error);
    return {
      success: false,
      error: "Sistem gagal menghubungi server backend.",
      errorDetail: error.message,
    };
  }
}