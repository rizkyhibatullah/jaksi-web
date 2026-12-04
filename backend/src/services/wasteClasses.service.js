import * as wasteClassesRepository from '../repositories/wasteClasses.repository.js';
import { notFoundError } from '../utils/httpError.js';

function attachMaterials(classes, mappings) {
  const materialsByClass = new Map();
  for (const mapping of mappings) {
    if (mapping.waste_class_id === null) {
      continue;
    }
    const list = materialsByClass.get(mapping.waste_class_id) ?? [];
    list.push({ material_name: mapping.material_name, mapping_status: mapping.mapping_status });
    materialsByClass.set(mapping.waste_class_id, list);
  }
  return classes.map((wasteClass) => ({
    ...wasteClass,
    materials: materialsByClass.get(wasteClass.id) ?? [],
  }));
}

export async function listWasteClasses() {
  const [classes, mappings] = await Promise.all([
    wasteClassesRepository.findAll(),
    wasteClassesRepository.findAllMappings(),
  ]);
  return attachMaterials(classes, mappings);
}

export async function getWasteClass(id) {
  const [wasteClass, mappings] = await Promise.all([
    wasteClassesRepository.findById(id),
    wasteClassesRepository.findAllMappings(),
  ]);
  if (!wasteClass) {
    throw notFoundError('Kelas sampah tidak ditemukan.');
  }
  return attachMaterials([wasteClass], mappings)[0];
}
