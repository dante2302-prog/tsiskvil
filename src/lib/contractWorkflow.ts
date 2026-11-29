export type ContractSignatureStage = "none" | "awaiting_employer" | "awaiting_employee" | "signed" | string;

export interface ContractSigningAccess {
  employee_id: string;
  employer_signer_employee_id: string | null;
  signature_status: ContractSignatureStage;
}

export function canSignAsEmployer(contract: ContractSigningAccess, currentEmployeeId: string): boolean {
  return contract.signature_status === "awaiting_employer"
    && contract.employer_signer_employee_id === currentEmployeeId
    && contract.employee_id !== currentEmployeeId;
}

export function canSignAsEmployee(contract: ContractSigningAccess, currentEmployeeId: string): boolean {
  return contract.signature_status === "awaiting_employee"
    && contract.employee_id === currentEmployeeId;
}
