import { computed, reactive } from 'vue';
import * as usersApi from '../api/users.js';
import * as transactionsApi from '../api/transactions.js';
import { listUnitWastePrices } from '../api/wastePrices.js';
import { listWasteClasses } from '../api/wasteClasses.js';
import { formatPrice } from '../utils/format.js';

export const MANAGER_UNIT_KEY = Symbol('managerUnit');

export function createManagerUnit() {
  const state = reactive({
    unit: null,
    stats: null,
    rows: [],
    loading: true,
    error: null,
    actionError: '',
    creating: false,
    createFormKey: 0,
    createdCredentials: null,
    showDepositForm: false,
    showImportForm: false,
    previewing: false,
    previewError: '',
    importPreview: null,
    importing: false,
    importError: '',
    importResult: null,
    wasteClasses: [],
    wastePrices: [],
    deposits: [],
    withdrawals: [],
    transactionSummary: null,
    transactionsLoading: false,
    transactionsError: null,
    depositSaving: false,
    depositError: '',
    depositSuccess: '',
    voidingDepositId: null,
    withdrawalBusyId: null,
    withdrawalError: '',
    withdrawalSuccess: '',
    filters: { search: '', status: '' },
  });

  const activeNasabahOptions = computed(() =>
    state.rows.filter((row) => row.status === 'active'),
  );

  async function fetchUnitData() {
    const [unitData, list] = await Promise.all([
      usersApi.getManagerUnit(),
      usersApi.listUnitNasabah({
        search: state.filters.search.trim() || undefined,
        status: state.filters.status || undefined,
        limit: 50,
      }),
    ]);
    state.unit = unitData.unit;
    state.stats = unitData.stats;
    state.rows = list.rows;
  }

  async function loadData() {
    state.loading = true;
    state.error = null;
    try {
      await fetchUnitData();
    } catch (caught) {
      state.error = caught;
    } finally {
      state.loading = false;
    }
  }

  async function refreshData() {
    try {
      await fetchUnitData();
    } catch (caught) {
      state.actionError = caught.message;
    }
  }

  async function applyFilters(filters) {
    state.actionError = '';
    state.filters.search = filters.search ?? '';
    state.filters.status = filters.status ?? '';
    try {
      const list = await usersApi.listUnitNasabah({
        search: state.filters.search.trim() || undefined,
        status: state.filters.status || undefined,
        limit: 50,
      });
      state.rows = list.rows;
    } catch (caught) {
      state.actionError = caught.message;
    }
  }

  async function loadTransactions() {
    state.transactionsLoading = true;
    state.transactionsError = null;
    try {
      const [classList, priceData, depositList, withdrawalList, summary] = await Promise.all([
        listWasteClasses(),
        listUnitWastePrices(),
        transactionsApi.listUnitDeposits({ limit: 20 }),
        transactionsApi.listUnitWithdrawals({ limit: 50 }),
        transactionsApi.getUnitTransactionSummary(),
      ]);
      state.wasteClasses = classList;
      state.wastePrices = priceData.prices;
      state.deposits = depositList.rows;
      state.withdrawals = withdrawalList.rows;
      state.transactionSummary = summary;
    } catch (caught) {
      state.transactionsError = caught;
    } finally {
      state.transactionsLoading = false;
    }
  }

  async function createDeposit(payload) {
    state.depositError = '';
    state.depositSuccess = '';
    state.depositSaving = true;
    try {
      const deposit = await transactionsApi.createUnitDeposit(payload);
      state.depositSuccess = `Setoran ${formatPrice(deposit.total_amount)} berhasil dicatat${
        deposit.points_earned > 0
          ? ` · ${deposit.points_earned} poin nasabah`
          : ''
      }.`;
      state.showDepositForm = false;
      await Promise.all([refreshData(), loadTransactions()]);
    } catch (caught) {
      state.depositError = caught.message;
    } finally {
      state.depositSaving = false;
    }
  }

  async function previewImport(file) {
    state.previewError = '';
    state.importPreview = null;
    state.importError = '';
    state.importResult = null;
    state.previewing = true;
    try {
      state.importPreview = await transactionsApi.previewUnitDeposits(file);
    } catch (caught) {
      state.previewError = caught.message;
    } finally {
      state.previewing = false;
    }
  }

  async function importDeposits(file) {
    state.importError = '';
    state.importResult = null;
    state.importing = true;
    try {
      state.importResult = await transactionsApi.importUnitDeposits(file);
      state.importPreview = null;
      await Promise.all([refreshData(), loadTransactions()]);
    } catch (caught) {
      state.importError = caught.message;
    } finally {
      state.importing = false;
    }
  }

  function resetImportPreview() {
    state.importPreview = null;
    state.previewError = '';
    state.importError = '';
    state.importResult = null;
  }

  function toggleImportForm() {
    state.showImportForm = !state.showImportForm;
    if (state.showImportForm) {
      state.showDepositForm = false;
      resetImportPreview();
    }
  }

  function toggleDepositForm() {
    state.showDepositForm = !state.showDepositForm;
    if (state.showDepositForm) {
      state.showImportForm = false;
    }
  }

  function openDepositForm() {
    state.showDepositForm = true;
    state.showImportForm = false;
  }

  function openImportForm() {
    state.showImportForm = true;
    state.showDepositForm = false;
    resetImportPreview();
  }

  async function voidDeposit({ id, reason }) {
    state.depositError = '';
    state.depositSuccess = '';
    state.voidingDepositId = id;
    try {
      await transactionsApi.voidUnitDeposit(id, reason);
      state.depositSuccess = 'Setoran berhasil dibatalkan dan saldo nasabah disesuaikan.';
      await Promise.all([refreshData(), loadTransactions()]);
    } catch (caught) {
      state.depositError = caught.message;
    } finally {
      state.voidingDepositId = null;
    }
  }

  async function payWithdrawal({ id, file }) {
    state.withdrawalError = '';
    state.withdrawalSuccess = '';
    state.withdrawalBusyId = id;
    try {
      await transactionsApi.payUnitWithdrawal(id, file);
      state.withdrawalSuccess = 'Pencairan ditandai sudah dibayar.';
      await loadTransactions();
    } catch (caught) {
      state.withdrawalError = caught.message;
    } finally {
      state.withdrawalBusyId = null;
    }
  }

  async function rejectWithdrawal({ id, reason }) {
    state.withdrawalError = '';
    state.withdrawalSuccess = '';
    state.withdrawalBusyId = id;
    try {
      await transactionsApi.rejectUnitWithdrawal(id, reason);
      state.withdrawalSuccess = 'Pencairan ditolak dan saldo nasabah dikembalikan.';
      await Promise.all([refreshData(), loadTransactions()]);
    } catch (caught) {
      state.withdrawalError = caught.message;
    } finally {
      state.withdrawalBusyId = null;
    }
  }

  async function reverseWithdrawal({ id, reason }) {
    state.withdrawalError = '';
    state.withdrawalSuccess = '';
    state.withdrawalBusyId = id;
    try {
      await transactionsApi.reverseUnitWithdrawal(id, reason);
      state.withdrawalSuccess = 'Pencairan dikoreksi dan saldo nasabah dikembalikan.';
      await Promise.all([refreshData(), loadTransactions()]);
    } catch (caught) {
      state.withdrawalError = caught.message;
    } finally {
      state.withdrawalBusyId = null;
    }
  }

  async function createNasabah(payload) {
    state.actionError = '';
    state.createdCredentials = null;
    state.creating = true;
    try {
      const result = await usersApi.createUnitNasabah(payload);
      state.createdCredentials = result;
      state.createFormKey += 1;
      await refreshData();
    } catch (caught) {
      state.actionError = caught.message;
    } finally {
      state.creating = false;
    }
  }

  async function verify(id) {
    state.actionError = '';
    try {
      await usersApi.verifyUnitNasabah(id);
      await refreshData();
    } catch (caught) {
      state.actionError = caught.message;
    }
  }

  async function changeStatus(id, status) {
    state.actionError = '';
    try {
      await usersApi.setUnitNasabahStatus(id, status);
      await refreshData();
    } catch (caught) {
      state.actionError = caught.message;
    }
  }

  return reactive({
    state,
    activeNasabahOptions,
    loadData,
    applyFilters,
    loadTransactions,
    createDeposit,
    previewImport,
    importDeposits,
    resetImportPreview,
    toggleImportForm,
    toggleDepositForm,
    openDepositForm,
    openImportForm,
    voidDeposit,
    payWithdrawal,
    rejectWithdrawal,
    reverseWithdrawal,
    createNasabah,
    verify,
    changeStatus,
  });
}
