import { test, expect } from '@playwright/test';

const DETECTION_ID = '11111111-1111-4111-8111-111111111111';
const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/lK3Q6wAAAABJRU5ErkJggg==';

const detection = {
  id: DETECTION_ID,
  detected_at: '2026-11-16T10:00:00.000Z',
  detection_status: 'completed',
  detected_count: 1,
  notes: [],
  annotated_image_url: null,
  items: [
    {
      id: 1,
      waste_class_id: '5',
      class_code: 'ldpe_containers',
      display_name: 'Botol Plastik PET',
      category: 'Plastik',
      confidence: 0.92,
      needs_review: false,
      actual_weight_kg: null,
    },
  ],
};

const priceOption = {
  id: 1,
  facility_id: 77,
  facility_name: 'Bank Sampah Uji',
  material_name: 'PET',
  price: 2000,
  unit: 'kg',
  source_type: 'admin_verified',
  source_url: null,
  scraped_at: null,
  verification_status: 'verified',
};

async function uploadDetection(page) {
  await page.goto('/deteksi');
  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'sampah.png',
    mimeType: 'image/png',
    buffer: Buffer.from(TINY_PNG, 'base64'),
  });
  await page.getByRole('button', { name: 'Deteksi sekarang' }).click();
}

function estimationResponse({ facilityId }) {
  const selected = facilityId === null ? null : priceOption;
  const computed = facilityId !== null;
  return {
    detection_id: DETECTION_ID,
    items: [
      {
        item_id: 1,
        waste_class_id: '5',
        class_code: 'ldpe_containers',
        display_name: 'Botol Plastik PET',
        actual_weight_kg: 2.5,
        estimation: {
          waste_class: {
            id: '5',
            class_code: 'ldpe_containers',
            display_name: 'Botol Plastik PET',
            category: 'Plastik',
          },
          material: 'Botol Plastik PET',
          actual_weight_kg: 2.5,
          facility: selected === null ? null : { id: selected.facility_id, name: selected.facility_name },
          price_reference: selected === null ? null : selected.price,
          unit: selected === null ? null : selected.unit,
          source_type: selected === null ? null : selected.source_type,
          source_url: null,
          price_range: { min: 2000, max: 2000, unit: 'kg' },
          price_options: [priceOption],
          estimated_value: selected === null ? null : 5000,
          estimation_status: computed ? 'computed' : 'price_selection_required',
          notes: computed
            ? ['Estimasi dihitung dari berat aktual dikali harga per satuan berat.']
            : ['Tersedia harga dari beberapa fasilitas. Pilih fasilitas atau harga referensi terlebih dahulu.'],
        },
      },
    ],
    total_estimated_value: selected === null ? null : 5000,
    computed_count: selected === null ? 0 : 1,
    pending_count: selected === null ? 1 : 0,
    is_partial: false,
  };
}

test('estimasi per objek deteksi menyimpan berat dan menghitung total', async ({ page }) => {
  const payloads = [];

  await page.route('**/api/v1/detections', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ data: detection }),
    });
  });

  await page.route(`**/api/v1/detections/${DETECTION_ID}/estimations`, async (route) => {
    const payload = route.request().postDataJSON();
    payloads.push(payload);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: estimationResponse({ facilityId: payload.items[0].facility_id }) }),
    });
  });

  await uploadDetection(page);

  await expect(page.getByRole('heading', { name: 'Estimasi nilai sampah' })).toBeVisible();
  await page.getByLabel('Berat total Botol Plastik PET dalam kilogram').fill('2.5');
  await page.getByRole('button', { name: 'Hitung estimasi' }).click();

  const facilitySelect = page.getByLabel('Fasilitas referensi harga Botol Plastik PET');
  await expect(facilitySelect).toBeVisible();
  await expect.poll(() => payloads.length).toBe(1);
  expect(payloads[0].items).toEqual([
    { item_id: 1, actual_weight_kg: 2.5, facility_id: null, material_name: null },
  ]);

  await facilitySelect.selectOption('1');
  await expect.poll(() => payloads.length).toBe(2);
  expect(payloads[1].items).toEqual([
    { item_id: 1, actual_weight_kg: 2.5, facility_id: 77, material_name: 'PET' },
  ]);
  await expect(page.getByText(/Total estimasi: Rp\s*5\.000/)).toBeVisible();
});

test('mengelompokkan berat total per kelas untuk objek yang sama', async ({ page }) => {
  const payloads = [];
  const groupedDetection = {
    ...detection,
    items: [
      { ...detection.items[0], id: 1, confidence: 0.92 },
      { ...detection.items[0], id: 2, confidence: 0.85 },
      { ...detection.items[0], id: 3, confidence: 0.8 },
    ],
  };

  await page.route('**/api/v1/detections', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ data: groupedDetection }),
    });
  });

  await page.route(`**/api/v1/detections/${DETECTION_ID}/estimations`, async (route) => {
    const payload = route.request().postDataJSON();
    payloads.push(payload);
    const facilityId = payload.items[0].facility_id;
    const selected = facilityId === null ? null : priceOption;
    const computed = facilityId !== null;
    const items = payload.items.map((item) => ({
      item_id: item.item_id,
      waste_class_id: '5',
      class_code: 'ldpe_containers',
      display_name: 'Botol Plastik PET',
      actual_weight_kg: item.actual_weight_kg,
      estimation: {
        waste_class: {
          id: '5',
          class_code: 'ldpe_containers',
          display_name: 'Botol Plastik PET',
          category: 'Plastik',
        },
        material: 'Botol Plastik PET',
        actual_weight_kg: item.actual_weight_kg,
        facility:
          selected === null
            ? null
            : { id: selected.facility_id, name: selected.facility_name },
        price_reference: selected === null ? null : selected.price,
        unit: selected === null ? null : selected.unit,
        source_type: selected === null ? null : selected.source_type,
        source_url: null,
        price_range: { min: 2000, max: 2000, unit: 'kg' },
        price_options: [priceOption],
        estimated_value: selected === null ? null : item.actual_weight_kg * selected.price,
        estimation_status: computed ? 'computed' : 'price_selection_required',
        notes: computed
          ? ['Estimasi dihitung dari berat aktual dikali harga per satuan berat.']
          : ['Tersedia harga dari beberapa fasilitas. Pilih fasilitas atau harga referensi terlebih dahulu.'],
      },
    }));

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          detection_id: DETECTION_ID,
          items,
          total_estimated_value: computed
            ? items.reduce((sum, row) => sum + row.estimation.estimated_value, 0)
            : null,
          computed_count: computed ? items.length : 0,
          pending_count: computed ? 0 : items.length,
          is_partial: false,
        },
      }),
    });
  });

  await uploadDetection(page);

  await expect(page.getByRole('heading', { name: 'Estimasi nilai sampah' })).toBeVisible();
  const groupRow = page.getByRole('row', { name: /Botol Plastik PET.*3 objek/ });
  await expect(groupRow).toBeVisible();

  await page.getByLabel('Berat total Botol Plastik PET dalam kilogram').fill('3');
  await page.getByRole('button', { name: 'Rinci per objek' }).click();
  const detailWeights = page.getByLabel('Berat aktual Botol Plastik PET dalam kilogram');
  await expect(detailWeights).toHaveCount(3);
  await expect(detailWeights.first()).toHaveValue('1');
  await page.getByRole('button', { name: 'Per kelas' }).click();
  await expect(page.getByLabel('Berat total Botol Plastik PET dalam kilogram')).toHaveValue('3');

  await page.getByRole('button', { name: 'Hitung estimasi' }).click();
  await expect.poll(() => payloads.length).toBe(1);
  expect(payloads[0].items).toHaveLength(3);
  expect(payloads[0].items.map((item) => item.actual_weight_kg)).toEqual([1, 1, 1]);
  expect(payloads[0].items.every((item) => item.facility_id === null)).toBe(true);
});

test('menampilkan rekomendasi per kelas dan gambar asli tanpa duplikasi', async ({ page }) => {
  const imageDataUrl = `data:image/png;base64,${TINY_PNG}`;
  const instructions = {
    sorting_instruction: 'Pisahkan botol PET dari tutup dan labelnya.',
    handling_instruction: 'Setorkan botol ke bank sampah atau TPS3R terdekat.',
  };
  const detectionWithInstructions = {
    ...detection,
    image_url: imageDataUrl,
    annotated_image_url: imageDataUrl,
    items: [
      { ...detection.items[0], ...instructions },
      { ...detection.items[0], id: 2, confidence: 0.75, ...instructions },
    ],
  };

  await page.route('**/api/v1/detections', async (route) => {
    if (route.request().method() !== 'POST') {
      return route.continue();
    }
    await route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ data: detectionWithInstructions }),
    });
  });

  await uploadDetection(page);

  const recommendations = page.locator('section.card', { hasText: 'Rekomendasi pemilahan' });
  await expect(page.getByRole('heading', { name: 'Rekomendasi pemilahan' })).toBeVisible();
  await expect(recommendations.getByText('1 kelas unik')).toBeVisible();
  await expect(recommendations.getByText('2 objek', { exact: true })).toBeVisible();
  await expect(recommendations.getByText('Pisahkan botol PET dari tutup dan labelnya.')).toHaveCount(1);
  await expect(recommendations.getByText('Setorkan botol ke bank sampah atau TPS3R terdekat.')).toHaveCount(1);
  await expect(page.getByAltText('Gambar anotasi deteksi')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Asli' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Anotasi' })).toBeVisible();

  await page.getByRole('button', { name: 'Asli' }).click();
  await expect(page.getByAltText('Gambar asli yang diunggah')).toBeVisible();
});
