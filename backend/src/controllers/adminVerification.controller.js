import { sendData } from '../utils/response.js';
import * as adminVerificationService from '../services/adminVerification.service.js';
import { bodyValue } from '../middlewares/validate.js';

function paramValue(req, field) {
  const raw = req.validatedParams?.[field] ?? req.params[field];
  return Number(raw);
}

export async function createFacility(req, res) {
  const facility = await adminVerificationService.createFacility({
    facilityCode: bodyValue(req, 'facility_code'),
    name: bodyValue(req, 'name'),
    facilityType: bodyValue(req, 'facility_type'),
    address: bodyValue(req, 'address'),
    district: bodyValue(req, 'district'),
    subdistrict: bodyValue(req, 'subdistrict'),
    latitude: bodyValue(req, 'latitude'),
    longitude: bodyValue(req, 'longitude'),
    operationalStatus: bodyValue(req, 'operational_status'),
    priceDataStatus: bodyValue(req, 'price_data_status'),
  });
  return res.status(201).json({ data: facility });
}

export async function getFacility(req, res) {
  return sendData(res, await adminVerificationService.getFacility(paramValue(req, 'id')));
}

export async function updateFacility(req, res) {
  const facility = await adminVerificationService.updateFacility(paramValue(req, 'id'), {
    name: bodyValue(req, 'name'),
    facilityType: bodyValue(req, 'facility_type'),
    address: bodyValue(req, 'address'),
    district: bodyValue(req, 'district'),
    subdistrict: bodyValue(req, 'subdistrict'),
    latitude: bodyValue(req, 'latitude'),
    longitude: bodyValue(req, 'longitude'),
    operationalStatus: bodyValue(req, 'operational_status'),
    priceDataStatus: bodyValue(req, 'price_data_status'),
  });
  return sendData(res, facility);
}

export async function deactivateFacility(req, res) {
  const facility = await adminVerificationService.deactivateFacility(paramValue(req, 'id'));
  return sendData(res, facility);
}

export async function updateFacilityMaterial(req, res) {
  const material = await adminVerificationService.updateFacilityMaterial(
    paramValue(req, 'id'),
    paramValue(req, 'materialId'),
    {
      acceptanceStatus: bodyValue(req, 'acceptance_status'),
      verificationStatus: bodyValue(req, 'verification_status'),
    },
  );
  return sendData(res, material);
}

export async function updatePrice(req, res) {
  const price = await adminVerificationService.updatePrice(paramValue(req, 'id'), {
    unit: bodyValue(req, 'unit'),
    verificationStatus: bodyValue(req, 'verification_status'),
  });
  return sendData(res, price);
}

export async function listMaterialMappings(req, res) {
  return sendData(res, await adminVerificationService.listMaterialMappings());
}

export async function updateMaterialMapping(req, res) {
  const mapping = await adminVerificationService.updateMaterialMapping(paramValue(req, 'id'), {
    wasteClassId: bodyValue(req, 'waste_class_id'),
    mappingStatus: bodyValue(req, 'mapping_status'),
    verificationNotes: bodyValue(req, 'verification_notes'),
  });
  return sendData(res, mapping);
}

export async function updateWasteClass(req, res) {
  const wasteClass = await adminVerificationService.updateWasteClassInstructions(
    paramValue(req, 'id'),
    {
      sortingInstruction: bodyValue(req, 'sorting_instruction'),
      handlingInstruction: bodyValue(req, 'handling_instruction'),
    },
  );
  return sendData(res, wasteClass);
}