export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  MODULE_ADMIN: 'module_admin',
  UNIT_MANAGER: 'unit_manager',
  NASABAH: 'nasabah',
};

export const ALL_ROLES = Object.values(ROLES);

export const ADMIN_ROLES = [ROLES.SUPER_ADMIN, ROLES.MODULE_ADMIN];

export const MANAGER_ROLES = [ROLES.SUPER_ADMIN, ROLES.UNIT_MANAGER];

export const NASABAH_STATUS = {
  PENDING: 'pending',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
};
