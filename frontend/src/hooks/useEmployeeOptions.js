import { useEffect, useState } from 'react';
import employeeService from '../services/employeeService';
import { useAuth } from './useAuth';

export function useEmployeeOptions() {
  const { isAdmin } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAdmin) {
      setEmployees([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    employeeService
      .getEmployeeOptions()
      .then((res) => {
        if (active) setEmployees(res.data?.employees || []);
      })
      .catch(() => {
        if (active) setEmployees([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin]);

  return { employees, loading };
}

export function mergeAssigneeOption(employees = [], currentAssignee = null) {
  if (!currentAssignee?.id) return employees;
  if (employees.some((emp) => emp.id === currentAssignee.id)) {
    return employees;
  }
  return [
    ...employees,
    {
      ...currentAssignee,
      isCurrentInactive: currentAssignee.isActive === false,
    },
  ];
}
