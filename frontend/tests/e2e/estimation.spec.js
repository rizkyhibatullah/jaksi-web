import { test, expect } from '@playwright/test';

const kardusOption = {
  id: 1780,
  facility_id: 165,
  facility_name: 'Bank Sampah Anggrek Indah',
  material_name: 'Kardus',
  price: 2000,
  unit: 'kg',
  source_type: 'direct_facility',
  source_url: null,
  scraped_at: '2026-11-12T03:38:08.000Z',
  verification_status: 'verified',
};

const duplekOption = {
  ...kardusOption,
  id: 1781,
  material_name: 'Duplek',
  price: 500,
  unit: null,
  verification_status: 'unverified_unit',
};

function estimationResponse({ materialName }) {
  const selected = materialName === 'Kardus' ? kardusOption : null;
  const options = selected === null ? [kardusOption, duplekOption] : [selected];
  return {
    waste_class: {
      id: '1',
      class_code: 'cardboard_box',
      display_name: 'Kardus',
      category: 'Daur ulang',
    },
    material: selected?.material_name ?? 'Kardus',
    actual_weight_kg: 2.5,
    facility: selected === null ? null : { id: selected.facility_id, name: selected.facility_name },
    price_reference: selected === null ? null : selected.price,
    unit: selected === null ? null : selected.unit,
    source_type: selected === null ? null : selected.source_type,
    source_url: null,
    price_range: selected === null ? null : { min: selected.price, max: selected.price, unit: selected.unit },
    price_options: options,
    estimated_value: selected === null ? null : 5000,
    estimation_status: selected === null ? 'price_selection_required' : 'computed',
    notes: selected === null
      ? ['Tersedia harga dari beberapa fasilitas. Pilih fasilitas atau harga referensi terlebih dahulu.']
      : ['Estimasi dihitung dari berat aktual dikali harga per satuan berat.'],
  };
}

test('memilih opsi harga mengirim fasilitas dan material yang tepat', async ({ page }) => {
  const payloads = [];

  await page.route('**/api/v1/estimations', async (route) => {
    const payload = route.request().postDataJSON();
    payloads.push(payload);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: estimationResponse({ materialName: payload.material_name }),
      }),
    });
  });

  await page.goto('/estimasi');
  await page.getByLabel('Kelas sampah').selectOption({ label: 'Kardus (cardboard_box)' });
  await page.getByLabel('Berat aktual (kg)').fill('2.5');
  await page.getByRole('button', { name: 'Hitung estimasi' }).click();

  await expect(page.getByRole('heading', { name: 'Opsi harga' })).toBeVisible();
  const kardusRow = page.getByRole('row', { name: /Bank Sampah Anggrek Indah.*Kardus/ });
  await expect(kardusRow).toBeVisible();
  await expect(page.getByRole('row', { name: /Bank Sampah Anggrek Indah.*Duplek/ })).toBeVisible();

  await kardusRow.getByRole('button', { name: 'Pilih' }).click();

  await expect.poll(() => payloads.length).toBe(2);
  expect(payloads[0]).toMatchObject({ facility_id: null, material_name: null });
  expect(payloads[1]).toMatchObject({ facility_id: 165, material_name: 'Kardus' });
  await expect(page.getByText('Nilai dihitung')).toBeVisible();
  await expect(page.getByText(/Rp\s*5\.000/).first()).toBeVisible();
});

test('menampilkan harga belum terverifikasi tanpa nilai estimasi', async ({ page }) => {
  const unverifiedOption = {
    ...kardusOption,
    verification_status: 'unverified_unit',
  };

  await page.route('**/api/v1/estimations', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          waste_class: {
            id: '1',
            class_code: 'cardboard_box',
            display_name: 'Kardus',
            category: 'Daur ulang',
          },
          material: 'Kardus',
          actual_weight_kg: 2.5,
          facility: { id: unverifiedOption.facility_id, name: unverifiedOption.facility_name },
          price_reference: unverifiedOption.price,
          unit: unverifiedOption.unit,
          source_type: unverifiedOption.source_type,
          source_url: null,
          price_range: { min: unverifiedOption.price, max: unverifiedOption.price, unit: unverifiedOption.unit },
          price_options: [unverifiedOption],
          estimated_value: null,
          estimation_status: 'price_unverified',
          notes: [
            'Harga belum diverifikasi oleh administrator sehingga estimasi nilai tidak dihitung. Pilih harga terverifikasi atau minta verifikasi.',
          ],
        },
      }),
    });
  });

  await page.goto('/estimasi');
  await page.getByLabel('Kelas sampah').selectOption({ label: 'Kardus (cardboard_box)' });
  await page.getByLabel('Berat aktual (kg)').fill('2.5');
  await page.getByRole('button', { name: 'Hitung estimasi' }).click();

  await expect(page.getByText('Harga belum terverifikasi', { exact: true })).toBeVisible();
  await expect(page.getByText('Tidak dihitung', { exact: true })).toBeVisible();
  await expect(page.getByText(/belum diverifikasi oleh administrator/)).toBeVisible();
  await expect(page.getByText(/Rentang dapat memuat harga yang belum diverifikasi/)).toBeVisible();
});