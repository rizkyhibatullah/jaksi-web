CREATE INDEX facilities_geom_gist ON facilities USING GIST (geom);
CREATE INDEX administrative_boundaries_geom_gist ON administrative_boundaries USING GIST (geom);
CREATE INDEX road_network_geom_gist ON road_network USING GIST (geom);

CREATE INDEX facilities_facility_type_idx ON facilities (facility_type);
CREATE INDEX facilities_district_idx ON facilities (district);
CREATE INDEX facilities_subdistrict_idx ON facilities (subdistrict);
CREATE INDEX facilities_coordinate_status_idx ON facilities (coordinate_status);
CREATE INDEX facilities_price_data_status_idx ON facilities (price_data_status);

CREATE INDEX facility_materials_facility_idx ON facility_materials (facility_id);
CREATE INDEX facility_materials_waste_class_idx ON facility_materials (waste_class_id);

CREATE INDEX facility_material_prices_facility_idx ON facility_material_prices (facility_id);
CREATE INDEX facility_material_prices_material_idx ON facility_material_prices (material_name);
CREATE INDEX facility_material_prices_waste_class_idx ON facility_material_prices (waste_class_id);
CREATE INDEX facility_material_prices_verification_idx ON facility_material_prices (verification_status);

CREATE INDEX material_mapping_waste_class_idx ON material_mapping (waste_class_id);

CREATE INDEX detection_items_report_idx ON detection_items (report_id);
CREATE INDEX detection_items_waste_class_idx ON detection_items (waste_class_id);

CREATE INDEX road_network_highway_type_idx ON road_network (highway_type);
