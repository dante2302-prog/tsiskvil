import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { isOfflineStandalone } from "@/offline/localStore";

interface FeatureAccess {
  enabledFeatures: string[];
  isLoading: boolean;
  hasFeature: (featureKey: string) => boolean;
  refreshFeatures: () => void;
}

// Map route paths to feature keys
export const routeFeatureMap: Record<string, string> = {
  '/personnel': 'core_hr',
  '/employees': 'employees',
  '/employee-details': 'employees',
  '/organizational-structure': 'org_structure',
  '/documents': 'documents',
  '/contract-templates': 'contracts',
  '/contacts': 'contacts',
  '/attendance': 'attendance',
  '/mobile-attendance': 'attendance',
  '/work-schedules': 'work_schedules',
  '/schedules': 'work_schedules',
  '/shift-schedules': 'shifts',
  '/work-time-tracking': 'work_time',
  '/work-time-report': 'work_time',
  '/leave-requests': 'leave',
  '/leave-statistics': 'leave',
  '/leave-types': 'leave_types',
  '/public-holidays': 'public_holidays',
  '/payroll': 'payroll',
  '/pension-payments': 'payroll',
  '/finance': 'payroll',
  '/recruitment': 'recruitment',
  '/vacancies': 'vacancies',
  '/candidates': 'candidates',
  '/job-applications': 'candidates',
  '/job-descriptions': 'recruitment',
  '/sms-settings': 'sms',
  '/sms-reports': 'sms',
  '/okr-management': 'okr',
  '/training': 'training',
  '/budget-planning': 'budget',
  '/budget-expenses': 'budget',
  '/overtime-requests': 'overtime',
  '/overtime-reports': 'overtime',
  '/benefits': 'benefits',
  '/benefits-admin': 'benefits',
  '/compensation': 'compensation',
  '/employee-wellness': 'wellness',
  '/hr-analytics': 'hr_analytics',
  '/engagement-analytics': 'engagement',
  '/headcount-planning': 'headcount',
  '/skills-matrix': 'skills_matrix',
  '/exit-interview': 'exit_interview',
  '/internal-mobility': 'internal_mobility',
  '/hr-tools': 'wellness',
  '/compliance-dashboard': 'compliance',
  '/data-protection': 'data_protection',
  '/audit-logs': 'audit_logs',
};

// Map sidebar item URLs to feature keys
export const sidebarFeatureMap: Record<string, string> = {
  ...routeFeatureMap,
};

export function useFeatureAccess(): FeatureAccess {
  const { user, userRole } = useAuth();
  const [enabledFeatures, setEnabledFeatures] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchFeatures = useCallback(async () => {
    if (isOfflineStandalone()) {
      setEnabledFeatures(['__all__']);
      setIsLoading(false);
      return;
    }

    if (!user) {
      setEnabledFeatures([]);
      setIsLoading(false);
      return;
    }

    try {
      // Server-side helper: only enabled feature keys, no direct table read
      const { data: features, error } = await supabase.rpc('get_enabled_features');
      if (error) throw error;

      if (features === null || !features || features.length === 0) {
        // No company or no features configured = all features enabled (default)
        setEnabledFeatures(['__all__']);
      } else {
        setEnabledFeatures(features as string[]);
      }
    } catch (error) {
      console.error('Error fetching features:', error);
      setEnabledFeatures(['__all__']);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchFeatures();
  }, [fetchFeatures]);

  const hasFeature = useCallback((featureKey: string): boolean => {
    // Admins always have access
    if (userRole === 'admin') return true;
    // If all features enabled
    if (enabledFeatures.includes('__all__')) return true;
    return enabledFeatures.includes(featureKey);
  }, [enabledFeatures, userRole]);

  return {
    enabledFeatures,
    isLoading,
    hasFeature,
    refreshFeatures: fetchFeatures,
  };
}
