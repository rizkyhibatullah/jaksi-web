import { computed, reactive } from 'vue';
import * as nasabahApi from '../api/nasabah.js';
import * as transactionsApi from '../api/transactions.js';

export const NASABAH_ACCOUNT_KEY = Symbol('nasabahAccount');

export function createNasabahAccount() {
  const state = reactive({
    dashboard: null,
    growth: null,
    growthMonths: 12,
    loading: true,
    growthLoading: false,
    growthError: null,
    error: null,
    accountError: '',
    savingAccount: false,
    accountFormKey: 0,
    deposits: [],
    withdrawals: [],
    transactionsLoading: false,
    transactionsError: null,
    withdrawalSaving: false,
    withdrawalError: '',
    cancellingId: null,
    withdrawalFormKey: 0,
  });

  const statusMeta = computed(() => {
    const status = state.dashboard?.profile?.status;
    if (status === 'active') return { label: 'Aktif', tone: 'eco' };
    if (status === 'suspended') return { label: 'Ditangguhkan', tone: 'danger' };
    return { label: 'Menunggu verifikasi', tone: 'warn' };
  });

  const balance = computed(() => Number(state.dashboard?.profile?.balance ?? 0));
  const bankAccounts = computed(() => state.dashboard?.bank_accounts ?? []);

  async function loadTransactions() {
    state.transactionsLoading = true;
    state.transactionsError = null;
    try {
      const [depositList, withdrawalList] = await Promise.all([
        transactionsApi.listNasabahDeposits({ limit: 20 }),
        transactionsApi.listNasabahWithdrawals({ limit: 20 }),
      ]);
      state.deposits = depositList.rows;
      state.withdrawals = withdrawalList.rows;
    } catch (caught) {
      state.transactionsError = caught;
    } finally {
      state.transactionsLoading = false;
    }
  }

  async function loadGrowth(months = state.growthMonths) {
    const parsedMonths = Number.parseInt(months, 10);
    state.growthMonths = Number.isInteger(parsedMonths)
      ? Math.min(24, Math.max(1, parsedMonths))
      : state.growthMonths;
    state.growthLoading = true;
    state.growthError = null;
    try {
      state.growth = await nasabahApi.getGrowth({ months: state.growthMonths });
    } catch (caught) {
      state.growthError = caught;
    } finally {
      state.growthLoading = false;
    }
  }

  async function loadDashboard() {
    state.loading = true;
    state.error = null;
    try {
      state.dashboard = await nasabahApi.getDashboard();
      await loadGrowth();
      if (state.dashboard?.profile?.status === 'active') {
        await loadTransactions();
      } else {
        state.deposits = [];
        state.withdrawals = [];
      }
    } catch (caught) {
      state.error = caught;
    } finally {
      state.loading = false;
    }
  }

  async function submitWithdrawal(payload) {
    state.withdrawalError = '';
    state.withdrawalSaving = true;
    try {
      await transactionsApi.createNasabahWithdrawal(payload);
      state.withdrawalFormKey += 1;
      await loadDashboard();
    } catch (caught) {
      state.withdrawalError = caught.message;
    } finally {
      state.withdrawalSaving = false;
    }
  }

  async function cancelWithdrawal(id) {
    state.withdrawalError = '';
    state.cancellingId = id;
    try {
      await transactionsApi.cancelNasabahWithdrawal(id);
      await loadDashboard();
    } catch (caught) {
      state.withdrawalError = caught.message;
    } finally {
      state.cancellingId = null;
    }
  }

  async function addAccount(payload) {
    state.accountError = '';
    state.savingAccount = true;
    try {
      await nasabahApi.addBankAccount({
        bank_name: payload.bank_name.trim(),
        account_number: payload.account_number.trim(),
        account_holder: payload.account_holder.trim(),
        is_primary: bankAccounts.value.length === 0,
      });
      state.accountFormKey += 1;
      await loadDashboard();
    } catch (caught) {
      state.accountError = caught.message;
    } finally {
      state.savingAccount = false;
    }
  }

  async function removeAccount(id) {
    state.accountError = '';
    try {
      await nasabahApi.deleteBankAccount(id);
      await loadDashboard();
    } catch (caught) {
      state.accountError = caught.message;
    }
  }

  async function makePrimary(id) {
    state.accountError = '';
    try {
      await nasabahApi.setPrimaryBankAccount(id);
      await loadDashboard();
    } catch (caught) {
      state.accountError = caught.message;
    }
  }

  return reactive({
    state,
    statusMeta,
    balance,
    bankAccounts,
    loadDashboard,
    loadGrowth,
    loadTransactions,
    submitWithdrawal,
    cancelWithdrawal,
    addAccount,
    removeAccount,
    makePrimary,
  });
}
