import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gymExpenseCategories } from './expenseCategories';
import { gymPayrollExpenseCategory } from './payrollExpenseCategory';
import { gymPluginManifest } from './plugin';
import { GYM_CLASS_LEVELS, isGymClassLevel } from './types/classLevel';

describe('gym industry manifest and domain config', () => {
  it('declares class-based manifest with taekwondo and gym_fitness aliases', () => {
    assert.equal(gymPluginManifest.id, 'gym');
    assert.deepEqual(gymPluginManifest.aliases, ['taekwondo', 'gym_fitness']);
    assert.equal(gymPluginManifest.usesClassBasedSchedule, true);
    assert.equal(gymPluginManifest.isAppointment, false);
    assert.equal(gymPluginManifest.showPickupFields, true);
    assert.equal(gymPluginManifest.runsPinCheckInSideEffects, false);
    assert.ok(gymPluginManifest.adminTabs.includes('shuttle'));
    assert.ok(gymPluginManifest.staffTabs.includes('shuttle'));
  });

  it('validates gym class levels strictly', () => {
    assert.ok(GYM_CLASS_LEVELS.length >= 5);
    for (const level of GYM_CLASS_LEVELS) {
      assert.equal(isGymClassLevel(level), true);
    }
    assert.equal(isGymClassLevel(''), false);
    assert.equal(isGymClassLevel(null), false);
    assert.equal(isGymClassLevel(undefined), false);
    assert.equal(isGymClassLevel('바이엘'), false);
  });

  it('provides unique expense categories and payroll category', () => {
    const categories = gymExpenseCategories();
    assert.ok(categories.length > 0);
    const values = new Set(categories.map((c) => c.value));
    assert.equal(values.size, categories.length);
    const payrollCategory = gymPayrollExpenseCategory();
    assert.ok(payrollCategory.length > 0);
  });
});
