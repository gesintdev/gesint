export type AdmissionStatus = "DRAFT" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type Gender = "MALE" | "FEMALE" | "OTHER" | "NOT_INFORMED";

export type MaritalStatus = "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED" | "OTHER";

export type ContractType = "CLT" | "PJ" | "INTERMITTENT" | "APPRENTICE" | "INTERN";

export type AdmissionExperiencePeriod = "NONE" | "DAYS_30_60" | "DAYS_45_45" | "DAYS_90";

export type RecessFinancialMode = "FULLY_PAID" | "UNPAID" | "PROPORTIONAL" | "CUSTOM";

export type AdmissionEmergencyContact = {
    name: string;
    phone: string;
    relationship?: string;
};

export type AdmissionDependent = {
    fullName: string;
    birthDate?: string;
    relationship?: string;
    cpf?: string;
};

export class AdmissionProcess {
    id!: string;
    code!: number;
    status!: "ACTIVE" | "INACTIVE" | "DELETED";
    collaboratorId?: string;
    collaboratorStatus?: "ACTIVE" | "INACTIVE" | "DELETED";
    collaboratorAccessCode?: string;
    photoObjectId?: string;
    admissionStatus!: AdmissionStatus;
    inVacation?: boolean;
    onLeave?: boolean;
    onLeaveActive?: boolean;
    completedStepCount?: number;
    requiredStepCount?: number;
    completedStepIds?: string[];
    startedAt?: string;
    completedAt?: string;
    notes?: string;
    fullName!: string;
    socialName?: string;
    cpf!: string;
    rg?: string;
    rgIssuer?: string;
    rgStateCode?: string;
    birthDate!: string;
    gender?: Gender;
    maritalStatus?: MaritalStatus;
    motherName?: string;
    fatherName?: string;
    nationality?: string;
    pisPasep?: string;
    email?: string;
    phone?: string;
    zipCode?: string;
    street?: string;
    number?: string;
    complement?: string;
    district?: string;
    cityId?: string;
    cityName?: string;
    stateId?: string;
    stateCode?: string;
    stateName?: string;
    expectedStartDate!: string;
    companyId?: string;
    departmentId?: string;
    departmentName?: string;
    /** Gestores do colaborador, vindos do cadastro do departamento. */
    responsibleManagerNames?: string;
    jobPositionId?: string;
    contractType!: ContractType;
    experiencePeriod?: AdmissionExperiencePeriod | null;
    baseSalary?: number;
    workloadSchedule?: string;
    workScheduleId?: string;
    emergencyContacts?: AdmissionEmergencyContact[];
    dependents?: AdmissionDependent[];
    raceColor?: string;
    educationLevel?: string;
    disabilityNotes?: string;
    bankCode?: string;
    bankAgency?: string;
    bankAccount?: string;
    bankAccountDigit?: string;
    bankAccountType?: string;
    pixKey?: string;
    pcdSelfDeclared?: boolean;
    contractStartDate?: string;
    contractEndDate?: string;
    providerCnpj?: string;
    providerLegalName?: string;
    providerTradeName?: string;
    recessEnabled?: boolean;
    recessTotalDaysPerCycle?: number;
    recessCycleMonths?: number;
    recessEligibilityAfterMonths?: number;
    recessFinancialMode?: RecessFinancialMode;
    recessPaidPercentage?: number;
    recessAllowSplit?: boolean;
    recessMaxSplitPeriods?: number;
    recessMinimumSplitDays?: number;
    recessAdvanceNoticeDays?: number;
    recessNotes?: string;
    createdAt?: string;
    updatedAt?: string;
}

export class AdmissionProcessCreateDto {
    admissionStatus?: AdmissionStatus;
    startedAt?: string;
    notes?: string;
    photoObjectId?: string;
    fullName!: string;
    socialName?: string;
    cpf!: string;
    rg?: string;
    rgIssuer?: string;
    rgStateCode?: string;
    birthDate!: string;
    gender?: Gender;
    maritalStatus?: MaritalStatus;
    motherName?: string;
    fatherName?: string;
    nationality?: string;
    pisPasep?: string;
    email?: string;
    phone?: string;
    zipCode?: string;
    street?: string;
    number?: string;
    complement?: string;
    district?: string;
    cityId?: string;
    stateId?: string;
    expectedStartDate!: string;
    companyId?: string;
    departmentId?: string;
    jobPositionId?: string;
    contractType!: ContractType;
    experiencePeriod?: AdmissionExperiencePeriod;
    /** Formulário: string (moeda/decimal); API: number */
    baseSalary?: string | number;
    workloadSchedule?: string;
    workScheduleId?: string;
    emergencyContacts?: AdmissionEmergencyContact[];
    dependents?: AdmissionDependent[];
    raceColor?: string;
    educationLevel?: string;
    disabilityNotes?: string;
    bankCode?: string;
    bankAgency?: string;
    bankAccount?: string;
    bankAccountDigit?: string;
    bankAccountType?: string;
    pixKey?: string;
    pcdSelfDeclared?: boolean;
    contractStartDate?: string;
    contractEndDate?: string;
    providerCnpj?: string;
    providerLegalName?: string;
    providerTradeName?: string;
    recessEnabled?: boolean;
    recessTotalDaysPerCycle?: string | number;
    recessCycleMonths?: string | number;
    recessEligibilityAfterMonths?: string | number;
    recessFinancialMode?: RecessFinancialMode;
    recessPaidPercentage?: string | number;
    recessAllowSplit?: boolean;
    recessMaxSplitPeriods?: string | number;
    recessMinimumSplitDays?: string | number;
    recessAdvanceNoticeDays?: string | number;
    recessNotes?: string;
}
