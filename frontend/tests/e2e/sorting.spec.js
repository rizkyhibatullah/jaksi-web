import { test, expect } from '@playwright/test';

const wasteClasses = [
  {
    id: '1',
    class_code: 'cardboard_box',
    class_name: 'Kardus',
    display_name: 'Kardus',
    category: 'Daur ulang',
    sorting_instruction: null,
    handling_instruction: '',
    materials: [],
  },
  {
    id: '2',
    class_code: 'pet_bottle',
    class_name: 'Botol PET',
    display_name: 'Botol PET',
    category: 'Daur ulang',
    sorting_instruction: 'Pisahkan botol dari tutup dan labelnya.',
    handling_instruction: 'Setorkan botol ke bank sampah terdekat.',
    materials: [{ material_name: 'PET', mapping_status: 'verified' }],
  },
];

test('menampilkan fallback saat instruksi pemilahan kosong', async ({ page }) => {
  await page.route('**/api/v1/waste-classes', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: wasteClasses }),
    });
  });

  await page.goto('/pemilahan');

  await expect(page.getByText('Instruksi pemilahan belum tersedia.')).toBeVisible();
  await expect(page.getByText('Instruksi penanganan belum tersedia.')).toBeVisible();
  await expect(page.getByText('Pisahkan botol dari tutup dan labelnya.')).toBeVisible();
  await expect(page.getByText('Setorkan botol ke bank sampah terdekat.')).toBeVisible();
});
