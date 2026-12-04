import { test, expect } from '@playwright/test';

const boundaries = { type: 'FeatureCollection', features: [] };

function facilityFeature({
  id,
  name,
  materialCount,
  verifiedMaterialCount,
  priceCount,
  verifiedPriceCount,
}) {
  return {
    type: 'Feature',
    properties: {
      id,
      facility_code: `F-${id}`,
      name,
      facility_type: 'BSU',
      district: 'Kecamatan Uji',
      subdistrict: 'Kelurahan Uji',
      operational_status: 'active',
      price_data_status: 'available',
      coordinate_status: 'inside_boundary',
      material_count: materialCount,
      verified_material_count: verifiedMaterialCount,
      price_count: priceCount,
      verified_price_count: verifiedPriceCount,
      materials: ['PET'],
    },
    geometry: {
      type: 'Point',
      coordinates: [106.7587 + id * 0.001, -6.1683],
    },
  };
}

const facilities = {
  type: 'FeatureCollection',
  features: [
    facilityFeature({
      id: 1,
      name: 'Fasilitas Data Terverifikasi',
      materialCount: 2,
      verifiedMaterialCount: 2,
      priceCount: 1,
      verifiedPriceCount: 1,
    }),
    facilityFeature({
      id: 2,
      name: 'Fasilitas Data Sebagian',
      materialCount: 2,
      verifiedMaterialCount: 1,
      priceCount: 2,
      verifiedPriceCount: 0,
    }),
    facilityFeature({
      id: 3,
      name: 'Fasilitas Data Belum',
      materialCount: 2,
      verifiedMaterialCount: 0,
      priceCount: 2,
      verifiedPriceCount: 0,
    }),
  ],
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/gis/boundaries*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: boundaries }),
    });
  });
  await page.route('**/api/v1/gis/facilities*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: facilities }),
    });
  });
});

test('menampilkan status verifikasi data fasilitas', async ({ page }) => {
  await page.goto('/peta');

  await expect(page.getByText('Data terverifikasi', { exact: true })).toBeVisible();
  await expect(page.getByText('Data terverifikasi sebagian', { exact: true })).toBeVisible();
  await expect(page.getByText('Data belum terverifikasi', { exact: true })).toBeVisible();
});

test('menggunakan geolokasi pengguna pada peta', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -6.1683, longitude: 106.7587 });

  await page.goto('/peta');
  await page.getByRole('button', { name: 'Gunakan lokasi saya' }).click();

  await expect(page.getByTestId('user-location-coordinates')).toContainText('-6.168300');
  await expect(page.getByRole('button', { name: 'Hapus lokasi' })).toBeVisible();

  await page.getByRole('button', { name: 'Hapus lokasi' }).click();
  await expect(page.getByTestId('user-location-coordinates')).toHaveCount(0);
});
