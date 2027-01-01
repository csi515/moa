import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pilatesBookingAdapter } from './bookingAdapter';
import { pilatesExpenseCategories } from './expenseCategories';
import { pilatesPayrollExpenseCategory } from './payrollExpenseCategory';
import { pilatesPluginManifest } from './plugin';

describe('pilates industry manifest and domain config', () => {
  it('declares appointment-based studio manifest invariants', () => {
    assert.equal(pilatesPluginManifest.id, 'pilates');
    assert.equal(pilatesPluginManifest.isAppointment, true);
    assert.equal(pilatesPluginManifest.usesClassBasedSchedule, false);
    assert.equal(pilatesPluginManifest.customerListTab, 'members');
    assert.equal(pilatesPluginManifest.supportsDeposit, true);
    assert.equal(pilatesPluginManifest.runsPinCheckInSideEffects, false);
    assert.ok(pilatesPluginManifest.adminTabs.includes('bookings'));
    assert.ok(pilatesPluginManifest.adminTabs.includes('services'));
    assert.ok(pilatesPluginManifest.adminTabs.includes('members'));
    assert.ok(pilatesPluginManifest.staffTabs.includes('bookings'));
  });

  it('configures classSlots booking adapter with no-show pass consumption', () => {
    assert.equal(pilatesBookingAdapter.flow, 'classSlots');
    assert.equal(pilatesBookingAdapter.consumePassOnNoShow, true);
    assert.deepEqual(pilatesBookingAdapter.notifyOnStatus, [
      'confirmed',
      'cancelled',
      'completed',
      'no_show',
    ]);
    assert.equal(pilatesBookingAdapter.categoryLabels.reformer, '기구');
  });

  it('provides non-empty expense categories including payroll category', () => {
    const categories = pilatesExpenseCategories();
    assert.ok(categories.length > 0);
    const values = new Set(categories.map((c) => c.value));
    assert.equal(values.size, categories.length);
    const payrollCategory = pilatesPayrollExpenseCategory();
    assert.ok(payrollCategory.length > 0);
  });
});
