import { describe, expect, test } from 'vitest';
import { emptyScheduleFilters, filterScheduleEmployees, schedulePositionOptions } from './scheduleEmployeeFilters';

const employees = [
  { id: '1', full_name: 'ანა გელაშვილი', department: 'ადმინისტრაცია', position: 'მენეჯერი' },
  { id: '2', full_name: 'ნინო ბერიძე', department: 'ადმინისტრაცია', position: 'ბუღალტერი' },
  { id: '3', full_name: 'David Smith', department: 'სამზარეულო', position: 'მენეჯერი' },
  { id: '4', full_name: 'გიორგი', department: null, position: null },
];
describe('Schedule employee filters', () => {
  test('department limits employees to that department', () => {
    expect(filterScheduleEmployees(employees, { ...emptyScheduleFilters, department: 'ადმინისტრაცია' }).map(e => e.id)).toEqual(['1', '2']);
  });
  test('position is combined with department', () => {
    expect(filterScheduleEmployees(employees, { ...emptyScheduleFilters, department: 'ადმინისტრაცია', position: 'მენეჯერი' }).map(e => e.id)).toEqual(['1']);
  });
  test('search matches names ignoring whitespace and case', () => {
    expect(filterScheduleEmployees(employees, { ...emptyScheduleFilters, search: '  DAVID  ' }).map(e => e.id)).toEqual(['3']);
  });
  test('search matches departments and positions', () => {
    expect(filterScheduleEmployees(employees, { ...emptyScheduleFilters, search: 'ბუღალტერი' }).map(e => e.id)).toEqual(['2']);
    expect(filterScheduleEmployees(employees, { ...emptyScheduleFilters, search: 'სამზარეულო' }).map(e => e.id)).toEqual(['3']);
  });
  test('position options depend on department and are unique', () => {
    expect(schedulePositionOptions(employees, 'სამზარეულო')).toEqual(['მენეჯერი']);
    expect(schedulePositionOptions(employees, 'all')).toHaveLength(2);
  });
  test('reset restores all employees including unset fields', () => {
    expect(filterScheduleEmployees(employees, emptyScheduleFilters)).toHaveLength(4);
    expect(filterScheduleEmployees(employees, { ...emptyScheduleFilters, search: 'არარსებული' })).toEqual([]);
  });
});